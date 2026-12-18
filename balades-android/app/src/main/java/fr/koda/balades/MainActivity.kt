package fr.koda.balades

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import org.json.JSONObject

/** Réglages : autorisations, maison, code des téléphones, dernières balades. */
class MainActivity : Activity() {
    private val bg = Color.parseColor("#045A7E")
    private val card = Color.parseColor("#014867")
    private val acc = Color.parseColor("#FED48C")
    private val accInk = Color.parseColor("#00324A")
    private val soft = Color.parseColor("#C2FFFFFF")
    private lateinit var store: Store
    private lateinit var box: LinearLayout

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        store = Store(this)
        window.statusBarColor = bg
        window.navigationBarColor = bg
    }

    override fun onResume() {
        super.onResume()
        render()
        WalkService.start(this, WalkService.ACTION_REGISTER)
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        render()
        WalkService.start(this, WalkService.ACTION_REGISTER)
    }

    private fun dp(x: Int) = (x * resources.displayMetrics.density).toInt()
    private fun granted(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()
    private fun round(color: Int, r: Int = 16) = GradientDrawable().apply { setColor(color); cornerRadius = dp(r).toFloat() }
    private fun lp(top: Int = 12) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }

    private fun text(s: String, size: Float = 16f, bold: Boolean = false, color: Int = Color.WHITE, into: LinearLayout = box, top: Int = 12) =
        TextView(this).apply { text = s; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD; setLineSpacing(0f, 1.15f) }.also { into.addView(it, lp(top)) }

    private fun button(label: String, primary: Boolean = false, into: LinearLayout = box, act: () -> Unit) =
        Button(this).apply {
            text = label; isAllCaps = false; textSize = 16f; minHeight = dp(52); stateListAnimator = null
            setTextColor(if (primary) accInk else Color.WHITE); background = round(if (primary) acc else card)
            setOnClickListener { act() }
        }.also { into.addView(it, lp(10)) }

    private fun section(title: String) = text(title, 20f, bold = true, top = 28)

    private fun render() {
        box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(32), dp(20), dp(48)) }
        setContentView(ScrollView(this).apply { setBackgroundColor(bg); addView(box) })
        text("Balades de Koda", 28f, bold = true, top = 0)

        val steps = missing()
        if (steps.isEmpty()) text("Détection active. Une marche de plus de 10 minutes hors de la maison devient une balade avec Koda : trajet, km et durée vont dans les widgets.", color = soft)
        else {
            text("Encore ${steps.size} réglage${if (steps.size > 1) "s" else ""} pour que la détection marche toute seule, même app fermée :", color = soft)
            for ((label, act) in steps) button(label, primary = true, act = act)
            button("Ouvrir les réglages de l'app") { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }
        }

        section("Maison")
        val home = store.home()
        text(if (home != null) "Enregistrée. Une balade compte dès qu'on sort d'un rayon de 120 m autour, et se termine au retour."
             else "Pas encore enregistrée : toute marche de plus de 10 minutes comptera, où qu'elle soit.", 15f, color = soft)
        button("Je suis à la maison : l'enregistrer ici", primary = home == null) { setHome() }

        section("Code des téléphones")
        val linked = store.link() != null
        text(if (linked) "Reliés : les trajets partent chiffrés vers l'app web de vos téléphones."
             else "Crée le code dans l'app web (Réglages › Relier les téléphones), copie-le, puis colle-le ici.", 15f, color = soft)
        val field = EditText(this).apply {
            hint = "koda:…"; setSingleLine(); textSize = 16f; setTextColor(Color.WHITE); setHintTextColor(soft)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
            background = round(card, 12); setPadding(dp(14), dp(12), dp(14), dp(12))
        }
        box.addView(field, lp(10))
        button(if (linked) "Remplacer par ce code" else "Valider le code", primary = !linked) { useCode(field.text.toString()) }

        section("Balades")
        button("Voir la carte et l'historique") { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(WEB_APP))) }
        val pend = store.pending().toSet()
        val list = store.walks().filter { it.optString("id") !in pend }.sortedByDescending { it.optLong("start") }.take(15)
        if (list.isEmpty()) text("Aucune balade pour l'instant.", 15f, color = soft)
        for (w in list) row(w)
        if (store.lastSync > 0) text("Dernier échange avec les widgets : ${Fmt.day(store.lastSync)} à ${Fmt.hm(store.lastSync)}", 13f, color = soft, top = 20)
    }

    private fun row(w: JSONObject) {
        val r = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; background = round(card); setPadding(dp(16), dp(12), dp(10), dp(12)) }
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val mine = w.optString("by") == store.me
        text("${Fmt.day(w.optLong("start"))} · ${Fmt.hm(w.optLong("start"))}", 16f, bold = true, into = col, top = 0)
        text("${Fmt.km(w.optDouble("m"))} · ${Fmt.dur(Sync.minOf(w))}" + if (mine) "" else " · de l'autre téléphone", 15f, color = soft, into = col, top = 2)
        r.addView(col, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        if (mine) {
            val b = Button(this).apply {
                text = "Pas avec Koda"; isAllCaps = false; textSize = 14f; setTextColor(Color.WHITE); background = round(bg, 12); stateListAnimator = null
                setOnClickListener { confirmRemove(w) }
            }
            r.addView(b, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(44)))
        }
        box.addView(r, lp(10))
    }

    private fun confirmRemove(w: JSONObject) {
        AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
            .setMessage("Retirer cette balade ? Ses km sont enlevés des widgets et le trajet disparaît de l'autre téléphone.")
            .setNegativeButton("Garder", null)
            .setPositiveButton("Retirer") { _, _ -> store.addPending(w.optString("id")); WalkService.start(this, WalkService.ACTION_SYNC); render() }
            .show()
    }

    private fun missing(): List<kotlin.Pair<String, () -> Unit>> {
        val l = ArrayList<kotlin.Pair<String, () -> Unit>>()
        val fine = Manifest.permission.ACCESS_FINE_LOCATION
        if (!granted(fine)) l.add("Autoriser la localisation précise" to { requestPermissions(arrayOf(fine, Manifest.permission.ACCESS_COARSE_LOCATION), 1) })
        else if (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION))
            l.add("Localisation : choisir « Toujours autoriser »" to {
                AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
                    .setMessage("Sur l'écran suivant, choisis « Toujours autoriser ». Sans ça, la détection s'arrête quand l'app est fermée.")
                    .setPositiveButton("Continuer") { _, _ -> requestPermissions(arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), 2) }.show()
            })
        if (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACTIVITY_RECOGNITION))
            l.add("Autoriser « Activité physique »" to { requestPermissions(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), 3) })
        if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS))
            l.add("Autoriser les notifications" to { requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 4) })
        if (!getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName))
            l.add("Ne pas limiter la batterie de l'app" to { requestBattery() })
        return l
    }

    @SuppressLint("BatteryLife")
    private fun requestBattery() {
        try { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
        catch (e: Exception) { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
    }

    @SuppressLint("MissingPermission")
    private fun setHome() {
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION)) { toast("Autorise d'abord la localisation."); return }
        toast("Recherche de la position…")
        LocationServices.getFusedLocationProviderClient(this).getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
            .addOnSuccessListener { l ->
                if (l == null || l.accuracy > 80) toast("Signal trop faible : réessaie près d'une fenêtre.")
                else { store.setHome(l.latitude, l.longitude); toast("Maison enregistrée (précision ±${l.accuracy.toInt()} m)."); render() }
            }
            .addOnFailureListener { toast("Position introuvable : réessaie dehors.") }
    }

    private fun useCode(s: String) {
        val c = Link.parse(s)
        if (c == null) { toast("Ce code n'est pas valide : il commence par koda: et fait plus de 40 caractères."); return }
        store.setKey(c.first)
        if (store.home() == null) c.second?.let { store.setHome(it[0], it[1]) }
        toast("Téléphones reliés.")
        render()
        WalkService.start(this, WalkService.ACTION_SYNC)
    }
}
