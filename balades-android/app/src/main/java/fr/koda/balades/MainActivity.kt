package fr.koda.balades

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray

/**
 * L'écran des balades : la même page que sur l'iPhone (jours, trajets, cartes), affichée dans l'app.
 * Elle reçoit de l'app le code, la maison et les balades détectées, sans attendre le réseau.
 */
class MainActivity : Activity() {
    private val bg = Color.parseColor("#045A7E")
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        window.statusBarColor = bg
        window.navigationBarColor = bg
        web = WebView(this).apply {
            setBackgroundColor(bg)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            addJavascriptInterface(Bridge(), "KodaNative")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    val url = r.url.toString()
                    if (url.startsWith(WEB_APP) && !url.endsWith(".apk")) return false
                    if (!url.endsWith(".apk")) try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (e: Exception) { }
                    return true
                }
                override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) {
                    if (r.isForMainFrame) v.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null)
                }
            }
        }
        setContentView(web)
        web.loadUrl(WEB_APP)
        if (needsSetup()) startActivity(Intent(this, SettingsActivity::class.java))
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        WalkService.start(this, WalkService.ACTION_REGISTER)
        web.evaluateJavascript("window.kodaRefresh && kodaRefresh()", null)
    }

    override fun onPause() {
        web.onPause(); super.onPause()
        WalkService.start(this, WalkService.ACTION_SYNC) // ce qui a changé dans la page arrive au widget
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.kodaBack ? kodaBack() : false") { r -> if (r != "true") finish() }
    }

    private fun granted(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    private fun needsSetup() = Store(this).link() == null || !granted(Manifest.permission.ACCESS_FINE_LOCATION) ||
        (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION))

    /** Ce que la page peut demander à l'app (rien d'autre). */
    inner class Bridge {
        @JavascriptInterface fun me(): String = Store(this@MainActivity).me
        @JavascriptInterface fun code(): String {
            val s = Store(this@MainActivity); val link = s.link() ?: return ""
            return "koda:" + link.key + (s.home()?.let { ":%.5f,%.5f".format(java.util.Locale.ROOT, it[0], it[1]) } ?: "")
        }
        @JavascriptInterface fun log(): String = Store(this@MainActivity).log().toString()
        @JavascriptInterface fun walks(): String {
            val s = Store(this@MainActivity); val pend = s.pending().toSet()
            return JSONArray(s.walks().filter { it.optString("id") !in pend }.map { Sync.toShared(it) }).toString()
        }
        @JavascriptInterface fun status(): String = WalkService.state
        @JavascriptInterface fun settings() = runOnUiThread { startActivity(Intent(this@MainActivity, SettingsActivity::class.java)) }
        @JavascriptInterface fun remove(id: String) {
            if (id.length > 80) return
            Store(this@MainActivity).addPending(id)
            WalkService.start(this@MainActivity, WalkService.ACTION_SYNC)
            KodaWidget.updateAll(this@MainActivity)
        }
    }

    companion object {
        private const val OFFLINE = """<!DOCTYPE html><html lang="fr"><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#045A7E;color:#fff;font:17px/1.5 sans-serif;text-align:center;padding:24px">
<div><p style="font-size:22px;font-weight:700">Pas de réseau</p><p>Les balades continuent d'être détectées.<br>Rouvre l'app quand le réseau revient pour voir leurs cartes.</p></div></body></html>"""
    }
}
