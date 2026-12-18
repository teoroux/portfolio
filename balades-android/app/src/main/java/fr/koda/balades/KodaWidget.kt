package fr.koda.balades

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.max

/** Widget d'écran d'accueil : 3 jours passés, aujourd'hui, 3 jours à venir, et la coche du jour. */
class KodaWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, m: AppWidgetManager, ids: IntArray) {
        render(ctx, m, ids)
        if (System.currentTimeMillis() - Store(ctx).lastSync > 15 * 60_000L) syncLater(ctx)
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, m: AppWidgetManager, id: Int, o: Bundle?) = render(ctx, m, intArrayOf(id))

    override fun onReceive(ctx: Context, i: Intent) {
        super.onReceive(ctx, i)
        if (i.action == ACTION_TOGGLE) {
            toggleToday(ctx)
            updateAll(ctx)
            syncLater(ctx)
        }
    }

    /** Le widget se met à jour toutes les 30 min : on va chercher les coches de l'autre téléphone. */
    private fun syncLater(ctx: Context) {
        val app = ctx.applicationContext; val r = goAsync()
        Thread { try { Sync.run(app) } catch (e: Exception) { } finally { r.finish() } }.start()
    }

    companion object {
        const val ACTION_TOGGLE = "fr.koda.balades.TOGGLE"
        private val FR = Locale.FRANCE
        private val CELLS = intArrayOf(R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5, R.id.c6)
        private val DAYS = intArrayOf(R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5, R.id.d6)
        private val PAWS = intArrayOf(R.id.p0, R.id.p1, R.id.p2, R.id.p3, R.id.p4, R.id.p5, R.id.p6)
        private val KMS = intArrayOf(R.id.k0, R.id.k1, R.id.k2, R.id.k3, R.id.k4, R.id.k5, R.id.k6)

        fun updateAll(ctx: Context) {
            val m = AppWidgetManager.getInstance(ctx) ?: return
            val ids = m.getAppWidgetIds(ComponentName(ctx, KodaWidget::class.java))
            if (ids.isNotEmpty()) render(ctx, m, ids)
        }

        private fun km(e: JSONObject?) = (e?.opt("km") as? Number)?.takeIf { it.toDouble() > 0 }?.let { String.format(FR, "%.1f", it.toDouble()).removeSuffix(",0") }
        private fun facts(e: JSONObject?) = listOfNotNull(km(e)?.let { "$it km" }, (e?.opt("min") as? Number)?.takeIf { it.toInt() > 0 }?.let { Fmt.dur(it.toInt()) }).joinToString(" · ")

        private fun render(ctx: Context, m: AppWidgetManager, ids: IntArray) {
            val log = Store(ctx).log()
            for (id in ids) {
                val h = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
                m.updateAppWidget(id, views(ctx, log, compact = h in 1..149))
            }
        }

        private fun views(ctx: Context, log: JSONObject, compact: Boolean): RemoteViews {
            val today = dayOf(System.currentTimeMillis())
            val v = RemoteViews(ctx.packageName, R.layout.koda_widget)
            v.setViewVisibility(R.id.today, if (compact) View.GONE else View.VISIBLE)
            val e = log.optJSONObject(today.toString()); val done = e?.optBoolean("w") == true
            val f = facts(e)
            v.setTextViewText(R.id.today, if (done) "Aujourd'hui : faite" + (if (f.isNotEmpty()) " · $f" else "") else "Aujourd'hui : pas encore faite")
            v.setTextViewText(R.id.toggle, if (done) "Annuler" else "Marquer faite")
            v.setContentDescription(R.id.toggle, if (done) "Annuler la balade d'aujourd'hui" else "Marquer la balade d'aujourd'hui comme faite")
            for (i in 0..6) {
                val d = today - 3 + i; val x = log.optJSONObject(d.toString()); val w = x?.optBoolean("w") == true
                val date = LocalDate.ofEpochDay(d)
                v.setTextViewText(DAYS[i], DateTimeFormatter.ofPattern("EEE", FR).format(date).removeSuffix("."))
                v.setImageViewResource(PAWS[i], if (w) R.drawable.ic_paw_on else if (d > today) R.drawable.ic_paw_later else R.drawable.ic_paw_off)
                v.setTextViewText(KMS[i], if (w) km(x) ?: "" else "")
                v.setInt(CELLS[i], "setBackgroundResource", if (d == today) R.drawable.widget_today else 0)
                val name = DateTimeFormatter.ofPattern("EEEE d", FR).format(date)
                v.setContentDescription(CELLS[i], "$name : " + if (w) "faite" + facts(x).let { if (it.isNotEmpty()) ", $it" else "" } else if (d > today) "à venir" else "pas faite")
            }
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            v.setOnClickPendingIntent(R.id.toggle, PendingIntent.getBroadcast(ctx, 2, Intent(ctx, KodaWidget::class.java).setAction(ACTION_TOGGLE), PendingIntent.FLAG_IMMUTABLE))
            return v
        }

        /** Coche ou décoche aujourd'hui (comme les widgets Claude) ; l'envoi se fait au prochain échange. */
        private fun toggleToday(ctx: Context) {
            val s = Store(ctx); val log = s.log(); val now = System.currentTimeMillis(); val today = dayOf(now).toString()
            val old = log.optJSONObject(today)
            val e = if (old != null) JSONObject(old.toString()) else JSONObject()
            e.put("w", !(old?.optBoolean("w") ?: false))
            e.put("t", max(now, (old?.optLong("t") ?: 0L) + 1))
            log.put(today, e); s.saveLog(log); s.addManual(today, e)
        }
    }
}
