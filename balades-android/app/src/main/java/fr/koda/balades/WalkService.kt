package fr.koda.balades

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.location.Location
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import com.google.android.gms.location.ActivityRecognition
import com.google.android.gms.location.ActivityTransition
import com.google.android.gms.location.ActivityTransitionRequest
import com.google.android.gms.location.ActivityTransitionResult
import com.google.android.gms.location.DetectedActivity
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import org.json.JSONObject
import java.util.concurrent.Executors
import kotlin.math.max

/**
 * Tourne en permanence (notification discrète). En veille : position économe toutes les 2 min
 * et détection d'activité de Google. Quand elle se met à marcher : GPS précis toutes les 5 s.
 * Une marche de plus de 10 minutes hors de la maison devient une balade avec Koda.
 * Elle se termine au retour à la maison, après 6 minutes sans bouger, ou en voiture.
 */
class WalkService : Service() {
    companion object {
        const val ACTION_ACTIVITY = "fr.koda.balades.ACTIVITY"
        const val ACTION_SYNC = "fr.koda.balades.SYNC"
        const val ACTION_REGISTER = "fr.koda.balades.REGISTER"
        private const val CH_SERVICE = "service"
        private const val CH_WALK = "balades"
        private const val ID_SERVICE = 1
        private const val GOOD = 35f
        private const val MIN_WALK = 10 * 60_000L
        /** Ce que dit la notification permanente, affiché aussi dans l'app. */
        @Volatile var state = ""

        fun start(ctx: Context, action: String? = null, events: IntArray? = null) {
            if (ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return
            val i = Intent(ctx, WalkService::class.java).setAction(action)
            if (events != null) i.putExtra("ev", events)
            try { ctx.startForegroundService(i) } catch (e: Exception) { }
        }
    }

    private class Track(val armed: Long) {
        var start = 0L; val pts = ArrayList<DoubleArray>(); var m = 0.0
        var lastMove = 0L; var lastFix = 0L; var lastIn: DoubleArray? = null
        var fast = 0; var fastSince = 0L; var gaps = 0; var gapSec = 0.0
    }

    private lateinit var fused: FusedLocationProviderClient
    private lateinit var store: Store
    private var ok = false
    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private var track: Track? = null
    private var lastIdle: Location? = null
    private var lastIdleAt = 0L
    private var lastInside = 0L
    private val cb = object : LocationCallback() { override fun onLocationResult(r: LocationResult) { r.locations.forEach { onFix(it) } } }
    private val syncTick = object : Runnable { override fun run() { syncNow(); main.postDelayed(this, 3 * HOUR) } }
    private val watchdog = object : Runnable {
        override fun run() { track?.let { checkStill(it, System.currentTimeMillis()); updateNotif() }; main.postDelayed(this, 60_000) }
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        store = Store(this)
        fused = LocationServices.getFusedLocationProviderClient(this)
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_SERVICE, "Détection des balades", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CH_WALK, "Balades enregistrées", NotificationManager.IMPORTANCE_DEFAULT))
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID_SERVICE, serviceNotif(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
            else startForeground(ID_SERVICE, serviceNotif())
        } catch (e: Exception) { stopSelf(); return }
        ok = true
        request(false); register()
        main.postDelayed(syncTick, 15_000)
        main.postDelayed(watchdog, 60_000)
    }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (!ok) return START_NOT_STICKY
        when (i?.action) {
            ACTION_ACTIVITY -> onActivity(i)
            ACTION_SYNC -> syncNow()
            ACTION_REGISTER -> { register(); request(track != null) }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        if (ok) fused.removeLocationUpdates(cb)
        main.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    @SuppressLint("MissingPermission")
    private fun request(high: Boolean) {
        fused.removeLocationUpdates(cb)
        val req = if (high) LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 5_000).setMinUpdateIntervalMillis(3_000).build()
        else LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 120_000).setMinUpdateIntervalMillis(60_000).build()
        try { fused.requestLocationUpdates(req, cb, Looper.getMainLooper()) } catch (e: SecurityException) { }
    }

    @SuppressLint("MissingPermission")
    private fun register() {
        if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) return
        val wanted = listOf(
            DetectedActivity.WALKING to ActivityTransition.ACTIVITY_TRANSITION_ENTER,
            DetectedActivity.WALKING to ActivityTransition.ACTIVITY_TRANSITION_EXIT,
            DetectedActivity.RUNNING to ActivityTransition.ACTIVITY_TRANSITION_ENTER,
            DetectedActivity.IN_VEHICLE to ActivityTransition.ACTIVITY_TRANSITION_ENTER,
            DetectedActivity.STILL to ActivityTransition.ACTIVITY_TRANSITION_ENTER,
        ).map { ActivityTransition.Builder().setActivityType(it.first).setActivityTransition(it.second).build() }
        val pi = PendingIntent.getBroadcast(this, 1, Intent(this, ActivityReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
        try { ActivityRecognition.getClient(this).requestActivityTransitionUpdates(ActivityTransitionRequest(wanted), pi) } catch (e: Exception) { }
    }

    private fun onActivity(i: Intent) {
        for (x in i.getIntArrayExtra("ev") ?: return) {
            if (x % 10 != ActivityTransition.ACTIVITY_TRANSITION_ENTER) continue
            when (x / 10) {
                DetectedActivity.WALKING, DetectedActivity.RUNNING -> if (track == null) startTrack()
                DetectedActivity.IN_VEHICLE -> if (track != null) endTrack(vehicle = true)
            }
        }
    }

    private fun startTrack() { track = Track(System.currentTimeMillis()); request(true); updateNotif() }
    private fun stopTrack() { track = null; request(false); updateNotif() }

    private fun onFix(l: Location) {
        val now = System.currentTimeMillis()
        val acc = if (l.hasAccuracy()) l.accuracy else 99f
        val home = store.home()
        val dHome = if (home != null) Geo.dist(home[0], home[1], l.latitude, l.longitude) else Double.MAX_VALUE
        val t = track
        if (t == null) {
            val prev = lastIdle; val prevAt = lastIdleAt
            lastIdle = l; lastIdleAt = now
            if (dHome < HOME_R) { lastInside = now; return }
            // sans la détection d'activité : on s'éloigne à pied (moins de 9 km/h)
            if (prev != null && acc < 60 && prev.accuracy < 60) {
                val d = Geo.dist(prev.latitude, prev.longitude, l.latitude, l.longitude); val dt = (now - prevAt) / 1000.0
                if (d > 80 && dt in 20.0..400.0 && d / dt < 2.5) startTrack()
            }
            return
        }
        if (t.start > 0 && t.lastFix > 0 && now - t.lastFix > 60_000) { t.gaps++; t.gapSec += (now - t.lastFix) / 1000.0 }
        t.lastFix = now
        if (acc > GOOD) { checkStill(t, now); return }
        val pt = doubleArrayOf(l.latitude, l.longitude, now.toDouble())
        if (dHome < HOME_R) {
            if (t.start > 0) { add(t, pt, acc); endTrack(); return } // retour à la maison
            t.lastIn = pt; lastInside = now
            if (now - t.armed > 15 * 60_000) stopTrack() // on marche dans la maison ou le jardin
            return
        }
        if (t.start == 0L) { // on vient de quitter la maison, ou on marche ailleurs
            val inside = t.lastIn
            when {
                inside != null -> { t.start = inside[2].toLong(); add(t, inside, GOOD) }
                home != null && now - lastInside < 5 * 60_000 -> { t.start = lastInside; add(t, doubleArrayOf(home[0], home[1], lastInside.toDouble()), GOOD) }
                else -> t.start = now
            }
            t.lastMove = now; updateNotif()
        }
        if (l.hasSpeed() && l.speed > 6f) { // plus de 21 km/h plusieurs fois : en voiture
            if (t.fast++ == 0) t.fastSince = now
            if (t.fast >= 3) { endTrack(vehicle = true); return }
        } else t.fast = 0
        if (add(t, pt, acc)) t.lastMove = now
        checkStill(t, now)
        if (track != null && now - t.start > 4 * HOUR) endTrack()
    }

    private fun add(t: Track, pt: DoubleArray, acc: Float): Boolean {
        val prev = t.pts.lastOrNull()
        if (prev == null) { t.pts.add(pt); return true }
        val d = Geo.dist(prev[0], prev[1], pt[0], pt[1]); val speed = d / max((pt[2] - prev[2]) / 1000, 1.0)
        if (d < max(5.0, acc * 0.6) || speed > 7) return false // tremblement du GPS, ou saut impossible
        t.m += d; t.pts.add(pt); return true
    }

    private fun checkStill(t: Track, now: Long) {
        if (t.start == 0L) { if (now - t.armed > 15 * 60_000) stopTrack() }
        else if (now - t.lastMove > 6 * 60_000) endTrack()
    }

    private fun endTrack(vehicle: Boolean = false) {
        val t = track ?: return
        stopTrack()
        var pts: List<DoubleArray> = t.pts
        if (vehicle) {
            if (t.fastSince > 0) pts = pts.filter { it[2] < t.fastSince - 10_000 }
            while (pts.size >= 2) { // la voiture démarre doucement : on retire la fin trop rapide pour un piéton
                val a = pts[pts.size - 2]; val b = pts.last()
                if (Geo.dist(a[0], a[1], b[0], b[1]) / max((b[2] - a[2]) / 1000, 1.0) > 3) pts = pts.dropLast(1) else break
            }
        }
        if (t.start == 0L || pts.size < 2) return
        val end = pts.last()[2].toLong(); val m = Geo.length(pts)
        if (end - t.start < MIN_WALK || m < 300) return // moins de 10 minutes : pas une balade avec Koda
        val w = JSONObject().put("id", "${store.me}-${t.start}").put("by", store.me).put("auto", true)
            .put("start", t.start).put("end", end).put("m", Math.round(m)).put("gaps", t.gaps).put("gapSec", t.gapSec.toInt())
            .put("q", Geo.encode(Geo.simplify(pts, 3.0), t.start)).put("logged", false).put("pub", 0L)
        io.execute {
            store.addWalk(w)
            main.post { walkNotif(w) }
            try { Sync.run(this) } catch (e: Exception) { }
        }
    }

    private fun syncNow() = io.execute { try { Sync.run(this) } catch (e: Exception) { } }

    private fun openApp() = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
    private fun serviceNotif(): Notification {
        val t = track
        val text = when {
            t == null -> "En veille : une marche de plus de 10 minutes hors de la maison sera enregistrée."
            t.start == 0L -> "Tu marches : la balade commence en quittant la maison."
            else -> "Balade en cours depuis ${Fmt.hm(t.start)} · ${Fmt.km(t.m)}"
        }
        state = text
        return Notification.Builder(this, CH_SERVICE).setSmallIcon(R.drawable.ic_stat_paw).setContentTitle("Balades de Koda")
            .setContentText(text).setStyle(Notification.BigTextStyle().bigText(text)).setOngoing(true).setContentIntent(openApp()).build()
    }
    private fun updateNotif() { if (ok) getSystemService(NotificationManager::class.java).notify(ID_SERVICE, serviceNotif()) }

    private fun walkNotif(w: JSONObject) {
        val id = w.optString("id")
        val no = PendingIntent.getBroadcast(this, id.hashCode(), Intent(this, NotKodaReceiver::class.java).putExtra("id", id),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val text = "${Fmt.km(w.optDouble("m"))} · ${Fmt.dur(Sync.minOf(w))} · de ${Fmt.hm(w.optLong("start"))} à ${Fmt.hm(w.optLong("end"))}"
        val n = Notification.Builder(this, CH_WALK).setSmallIcon(R.drawable.ic_stat_paw).setContentTitle("Balade avec Koda enregistrée").setContentText(text)
            .setContentIntent(PendingIntent.getActivity(this, 1, Intent(Intent.ACTION_VIEW, Uri.parse(WEB_APP)), PendingIntent.FLAG_IMMUTABLE))
            .addAction(Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_stat_paw), "Pas avec Koda", no).build())
            .setAutoCancel(true).build()
        getSystemService(NotificationManager::class.java).notify(id.hashCode(), n)
    }
}

/** La détection d'activité de Google arrive ici, et réveille le service si besoin. */
class ActivityReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        val r = ActivityTransitionResult.extractResult(i) ?: return
        WalkService.start(ctx, WalkService.ACTION_ACTIVITY, r.transitionEvents.map { it.activityType * 10 + it.transitionType }.toIntArray())
    }
}

/** Relance la détection après un redémarrage du téléphone ou une mise à jour de l'app. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) = WalkService.start(ctx)
}

/** Bouton « Pas avec Koda » de la notification : retire la balade des widgets et de l'autre téléphone. */
class NotKodaReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        val id = i.getStringExtra("id") ?: return
        Store(ctx).addPending(id)
        ctx.getSystemService(NotificationManager::class.java).cancel(id.hashCode())
        WalkService.start(ctx, WalkService.ACTION_SYNC)
    }
}
