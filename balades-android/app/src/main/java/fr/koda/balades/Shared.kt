package fr.koda.balades

import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.time.ZoneId
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.sin
import kotlin.math.sqrt

// Même canal et même format que les widgets et l'app web.
const val CHANNEL = "https://ntfy.sh/balades-00b6e9ddd2737dd490"
const val NTFY = "https://ntfy.sh/"
const val WEB_APP = "https://teoroux.github.io/portfolio/balades/"
const val DAY = 86_400_000L
const val HOUR = 3_600_000L
const val KEEP = 30
const val HOME_R = 120.0
const val SHARE_DAYS = 7
const val PART = 3000

fun dayOf(ms: Long): Long = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault()).toLocalDate().toEpochDay()
fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
fun b64(b: ByteArray): String = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
fun unb64(s: String): ByteArray = Base64.decode(s, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
fun random(n: Int) = ByteArray(n).also { SecureRandom().nextBytes(it) }

object Fmt {
    private val FR = java.util.Locale.FRANCE
    private fun at(ms: Long) = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault())
    fun km(m: Double) = String.format(FR, "%.1f km", m / 1000)
    fun dur(min: Int) = if (min < 60) "$min min" else "${min / 60} h" + (if (min % 60 > 0) " %02d".format(min % 60) else "")
    fun hm(ms: Long): String = java.time.format.DateTimeFormatter.ofPattern("HH:mm").format(at(ms))
    fun day(ms: Long): String = java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM", FR).format(at(ms)).replaceFirstChar { it.uppercase() }
}

object Geo {
    private const val R = 6371008.8
    private fun rad(x: Double) = x * Math.PI / 180
    fun dist(la1: Double, lo1: Double, la2: Double, lo2: Double): Double {
        val h = sin(rad(la2 - la1) / 2).let { it * it } + cos(rad(la1)) * cos(rad(la2)) * sin(rad(lo2 - lo1) / 2).let { it * it }
        return 2 * R * asin(sqrt(min(1.0, h)))
    }
    fun length(p: List<DoubleArray>) = (1 until p.size).sumOf { dist(p[it - 1][0], p[it - 1][1], p[it][0], p[it][1]) }

    // Douglas-Peucker : la forme du trajet à `tol` mètres près, avec bien moins de points.
    fun simplify(p: List<DoubleArray>, tol: Double): List<DoubleArray> {
        if (p.size < 3) return p
        val k = cos(rad(p[0][0]))
        val xy = p.map { doubleArrayOf(rad(it[1]) * R * k, rad(it[0]) * R) }
        val keep = BooleanArray(p.size).also { it[0] = true; it[p.size - 1] = true }
        val stack = ArrayDeque<IntArray>().also { it.add(intArrayOf(0, p.size - 1)) }
        while (stack.isNotEmpty()) {
            val (a, b) = stack.removeLast().let { it[0] to it[1] }
            val ax = xy[a][0]; val ay = xy[a][1]; val dx = xy[b][0] - ax; val dy = xy[b][1] - ay; val l2 = dx * dx + dy * dy
            var best = 0.0; var at = -1
            for (i in a + 1 until b) {
                val u = if (l2 > 0) max(0.0, min(1.0, ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / l2)) else 0.0
                val ex = ax + u * dx - xy[i][0]; val ey = ay + u * dy - xy[i][1]; val d = ex * ex + ey * ey
                if (d > best) { best = d; at = i }
            }
            if (best > tol * tol) { keep[at] = true; stack.add(intArrayOf(a, at)); stack.add(intArrayOf(at, b)) }
        }
        return p.filterIndexed { i, _ -> keep[i] }
    }

    // Points [lat, lon, ms] -> entiers en différences, secondes depuis le départ (format de l'app web)
    fun encode(p: List<DoubleArray>, start: Long): JSONArray {
        val q = JSONArray(); var a = 0L; var b = 0L; var c = 0L
        for (pt in p) {
            val la = (pt[0] * 1e5).roundToLong(); val lo = (pt[1] * 1e5).roundToLong(); val t = ((pt[2].toLong() - start) / 1000.0).roundToLong()
            q.put(la - a); q.put(lo - b); q.put(t - c); a = la; b = lo; c = t
        }
        return q
    }
}

// Le code des téléphones : une clé AES-GCM de 256 bits, et la maison si elle est connue.
class Link(val key: String) {
    private val raw = unb64(key)
    val topic = "koda-" + hex(MessageDigest.getInstance("SHA-256").digest("koda-topic:$key".toByteArray())).take(24)
    init { require(raw.size == 32) }

    fun encrypt(plain: String): kotlin.Pair<String, String> {
        val iv = random(12)
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, SecretKeySpec(raw, "AES"), GCMParameterSpec(128, iv)) }
        return b64(iv) to b64(c.doFinal(plain.toByteArray()))
    }
    fun decrypt(iv: String, data: String): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, SecretKeySpec(raw, "AES"), GCMParameterSpec(128, unb64(iv))) }
        return String(c.doFinal(unb64(data)))
    }

    companion object {
        private val CODE = Regex("""^koda:([A-Za-z0-9_-]{43})(?::(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?))?$""")
        fun parse(s: String): kotlin.Pair<String, DoubleArray?>? {
            val m = CODE.matchEntire(s.trim()) ?: return null
            val home = if (m.groupValues[2].isNotEmpty()) doubleArrayOf(m.groupValues[2].toDouble(), m.groupValues[3].toDouble()) else null
            return m.groupValues[1] to home
        }
    }
}

object Net {
    fun get(url: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000; c.readTimeout = 20_000; c.useCaches = false
        try {
            if (c.responseCode !in 200..299) throw IOException("HTTP ${c.responseCode}")
            return c.inputStream.bufferedReader().readText()
        } finally { c.disconnect() }
    }
    fun send(url: String, method: String, body: String) {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000; c.readTimeout = 20_000; c.requestMethod = method; c.doOutput = true
        c.setRequestProperty("Content-Type", "text/plain; charset=utf-8")
        try {
            c.outputStream.use { it.write(body.toByteArray()) }
            if (c.responseCode !in 200..299) throw IOException("HTTP ${c.responseCode}")
        } finally { c.disconnect() }
    }
    fun messages(url: String): List<JSONObject> = get("$url/json?poll=1&since=all").lines().mapNotNull {
        try { JSONObject(it).takeIf { m -> m.optString("event") == "message" } } catch (e: Exception) { null }
    }
}

// Ce qui reste sur le téléphone : réglages, carnet des widgets, trajets des 30 derniers jours.
class Store(ctx: Context) {
    private val p = ctx.getSharedPreferences("koda", Context.MODE_PRIVATE)
    private val file = File(ctx.filesDir, "trajets.json")
    val me: String = p.getString("me", null) ?: ("and-" + hex(random(4))).also { p.edit().putString("me", it).apply() }

    fun link(): Link? = p.getString("key", null)?.let { try { Link(it) } catch (e: Exception) { null } }
    fun setKey(k: String) = p.edit().putString("key", k).apply()
    fun home(): DoubleArray? = p.getString("home", null)?.split(",")?.let { doubleArrayOf(it[0].toDouble(), it[1].toDouble()) }
    fun setHome(la: Double, lo: Double) = p.edit().putString("home", "%.5f,%.5f".format(java.util.Locale.ROOT, la, lo)).apply()
    fun log(): JSONObject = JSONObject(p.getString("log", "{}")!!)
    fun saveLog(o: JSONObject) = p.edit().putString("log", o.toString()).apply()
    fun gone(): JSONObject = JSONObject(p.getString("gone", "{}")!!)
    fun saveGone(o: JSONObject) = p.edit().putString("gone", o.toString()).apply()
    fun pending(): List<String> = JSONArray(p.getString("pending", "[]")!!).let { a -> (0 until a.length()).map { a.getString(it) } }
    @Synchronized fun addPending(id: String) = p.edit().putString("pending", JSONArray(pending() + id).toString()).apply()
    @Synchronized fun clearPending(done: List<String>) = p.edit().putString("pending", JSONArray(pending() - done.toSet()).toString()).apply()
    // Coches faites à la main dans le widget, en attente d'envoi.
    fun manual(): JSONObject = JSONObject(p.getString("manual", "{}")!!)
    @Synchronized fun addManual(day: String, e: JSONObject) = p.edit().putString("manual", manual().put(day, e).toString()).apply()
    @Synchronized fun clearManual(sent: JSONObject) {
        val m = manual()
        for (k in sent.keys().asSequence().toList()) if (m.optJSONObject(k)?.optLong("t") == sent.optJSONObject(k)?.optLong("t")) m.remove(k)
        p.edit().putString("manual", m.toString()).apply()
    }
    var lastRelay: Long
        get() = p.getLong("lastRelay", 0)
        set(v) = p.edit().putLong("lastRelay", v).apply()
    var lastSync: Long
        get() = p.getLong("lastSync", 0)
        set(v) = p.edit().putLong("lastSync", v).apply()

    @Synchronized fun walks(): MutableList<JSONObject> = try {
        JSONArray(file.readText()).let { a -> (0 until a.length()).map { a.getJSONObject(it) }.toMutableList() }
    } catch (e: Exception) { mutableListOf() }
    @Synchronized fun saveWalks(w: List<JSONObject>) {
        val since = System.currentTimeMillis() - KEEP * DAY
        val tmp = File(file.path + ".tmp")
        tmp.writeText(JSONArray(w.filter { it.optLong("start") > since }).toString())
        tmp.renameTo(file)
    }
    @Synchronized fun addWalk(w: JSONObject) = saveWalks(walks() + w)
}

object Sync {
    private fun clean(e: JSONObject) = JSONObject().apply {
        put("w", e.optBoolean("w"))
        e.opt("km").let { if (it is Number) put("km", it) }
        e.opt("min").let { if (it is Number) put("min", it) }
        put("t", e.optLong("t"))
    }

    // Carnet des widgets : { jour: { w, km, min, t } }, le plus récent gagne jour par jour.
    private fun pullLog(log: JSONObject): Long {
        var newest = 0L
        for (m in Net.messages(CHANNEL)) {
            val s = try { JSONObject(m.optString("message")) } catch (e: Exception) { continue }
            if (s.optString("app") != "balades") continue
            newest = max(newest, m.optLong("time") * 1000)
            val other = s.optJSONObject("log") ?: continue
            for (d in other.keys()) {
                val e = other.optJSONObject(d) ?: continue
                if (!d.all { it.isDigit() } || e.opt("t") !is Number) continue
                if ((log.optJSONObject(d)?.optLong("t") ?: -1) >= e.optLong("t")) continue
                log.put(d, clean(e))
            }
        }
        val today = dayOf(System.currentTimeMillis())
        for (d in log.keys().asSequence().toList()) if (d.toLong() < today - KEEP || d.toLong() > today + 3) log.remove(d)
        return newest
    }

    // Une 2e balade le même jour s'ajoute à la 1re ; sign = -1 la retire.
    fun addWalk(log: JSONObject, w: JSONObject, sign: Int, now: Long) {
        val day = dayOf(w.optLong("start"))
        if (day < dayOf(now) - KEEP) return
        val old = log.optJSONObject(day.toString())
        val km0 = (old?.opt("km") as? Number)?.toDouble() ?: 0.0
        val min0 = (old?.opt("min") as? Number)?.toInt() ?: 0
        val km = ((km0 + sign * kmOf(w)) * 10).roundToLong() / 10.0
        val mn = min0 + sign * minOf(w)
        val e = JSONObject()
        if (sign > 0 || km > 0 || mn > 0) { e.put("w", true); e.put("km", max(0.0, km)); e.put("min", max(0, mn)) } else e.put("w", false)
        e.put("t", max(now, (old?.optLong("t") ?: 0L) + 1))
        log.put(day.toString(), e)
    }
    fun kmOf(w: JSONObject) = (w.optDouble("m") / 100).roundToLong() / 10.0
    fun minOf(w: JSONObject) = max(1, ((w.optLong("end") - w.optLong("start")) / 60000.0).roundToInt())

    private fun pullEnc(link: Link): List<JSONObject> {
        class Group(val n: Int, val iv: String) { val parts = arrayOfNulls<String>(n) }
        val groups = HashMap<String, Group>()
        for (m in Net.messages(NTFY + link.topic)) {
            val x = try { JSONObject(m.optString("message")) } catch (e: Exception) { continue }
            val n = x.optInt("n"); val p = x.optInt("p", -1)
            if (x.optInt("v") != 1 || n !in 1..60 || p !in 0 until n || x.optString("c").isEmpty()) continue
            val g = groups.getOrPut(x.optString("m")) { Group(n, x.optString("iv")) }
            if (g.n == n) g.parts[p] = x.optString("c")
        }
        val items = ArrayList<JSONObject>()
        for (g in groups.values) {
            if (g.parts.any { it == null }) continue
            try {
                val a = JSONObject(link.decrypt(g.iv, g.parts.joinToString(""))).optJSONArray("items") ?: continue
                for (i in 0 until a.length()) a.optJSONObject(i)?.let { items.add(it) }
            } catch (e: Exception) { } // pas notre clé, ou abîmé
        }
        return items
    }

    private fun publish(link: Link, items: JSONArray) {
        val (iv, c) = link.encrypt(JSONObject().put("items", items).toString())
        val id = hex(random(6)); val n = (c.length + PART - 1) / PART
        for (p in 0 until n) Net.send(NTFY + link.topic, "POST", JSONObject().put("v", 1).put("m", id).put("p", p).put("n", n).put("iv", iv)
            .put("c", c.substring(p * PART, min(c.length, (p + 1) * PART))).toString())
    }

    fun toShared(w: JSONObject) = JSONObject().put("type", "walk").put("id", w.optString("id")).put("by", w.optString("by"))
        .put("auto", w.optBoolean("auto")).put("start", w.optLong("start")).put("end", w.optLong("end")).put("m", w.optLong("m"))
        .put("gaps", w.optInt("gaps")).put("gapSec", w.optInt("gapSec")).put("q", w.optJSONArray("q") ?: JSONArray())

    private fun apply(items: List<JSONObject>, walks: MutableList<JSONObject>, gone: JSONObject, now: Long) {
        for (it in items) if (it.optString("type") == "del") {
            val ids = it.optJSONArray("ids") ?: continue
            for (i in 0 until ids.length()) {
                val id = ids.optString(i)
                if (id.isEmpty() || gone.has(id)) continue
                gone.put(id, now); walks.removeAll { w -> w.optString("id") == id }
            }
        }
        for (it in items) if (it.optString("type") == "walk") {
            val id = it.optString("id")
            if (id.isEmpty() || id.length > 80 || gone.has(id) || walks.any { w -> w.optString("id") == id }) continue
            if (it.optLong("start") <= 0 || it.optLong("end") < it.optLong("start") || it.optJSONArray("q") == null) continue
            walks.add(JSONObject(toShared(it).toString()).put("logged", true).put("pub", 0L))
        }
    }

    // Tout le travail réseau : carnet des widgets, trajets chiffrés reçus et envoyés, suppressions.
    // Ce téléphone, toujours allumé, renvoie aussi les trajets de la semaine toutes les 8 h,
    // car ntfy.sh ne garde les messages que 12 h : l'app web les retrouve quand on l'ouvre.
    @Synchronized fun run(ctx: Context) = try { work(ctx) } finally { KodaWidget.updateAll(ctx) }

    private fun mergeManual(log: JSONObject, man: JSONObject) {
        for (k in man.keys()) { val e = man.getJSONObject(k); if (e.optLong("t") > (log.optJSONObject(k)?.optLong("t") ?: 0L)) log.put(k, JSONObject(e.toString())) }
    }

    private fun work(ctx: Context) {
        val s = Store(ctx); val now = System.currentTimeMillis()
        val log = s.log(); val newest = pullLog(log)
        val man = s.manual(); mergeManual(log, man)
        val walks = s.walks(); val gone = s.gone(); val link = s.link()
        if (link != null) apply(pullEnc(link), walks, gone, now)

        val pend = s.pending(); val dels = ArrayList<String>()
        for (id in pend) {
            walks.firstOrNull { it.optString("id") == id }?.let { w -> if (w.optBoolean("logged")) addWalk(log, w, -1, now); walks.remove(w) }
            gone.put(id, now); dels.add(id)
        }
        val todo = walks.filter { it.optString("by") == s.me && !it.optBoolean("logged") }
        todo.forEach { addWalk(log, it, 1, now) }
        if (todo.isNotEmpty() || dels.isNotEmpty() || man.length() > 0 || (log.length() > 0 && now - newest > 6 * HOUR)) {
            Net.send(CHANNEL, "PUT", JSONObject().put("app", "balades").put("log", log).toString())
            todo.forEach { it.put("logged", true) }
        }
        mergeManual(log, s.manual()); s.saveLog(log); s.saveWalks(walks); s.clearPending(pend); s.clearManual(man)

        if (link != null) {
            val since = now - SHARE_DAYS * DAY
            val relay = now - s.lastRelay > 8 * HOUR
            val out = walks.filter { it.optLong("start") > since && (relay || (it.optString("by") == s.me && it.optLong("pub") == 0L)) }
            val recent = gone.keys().asSequence().filter { gone.optLong(it) > since }.toList()
            val delIds = if (relay) recent else dels
            if (out.isNotEmpty() || delIds.isNotEmpty()) {
                val items = JSONArray(); out.forEach { items.put(toShared(it)) }
                if (delIds.isNotEmpty()) items.put(JSONObject().put("type", "del").put("ids", JSONArray(delIds)))
                publish(link, items)
                out.forEach { it.put("pub", now) }
                s.saveWalks(walks)
            }
            if (relay) s.lastRelay = now
        }
        for (id in gone.keys().asSequence().toList()) if (now - gone.optLong(id) > 40 * DAY) gone.remove(id)
        s.saveGone(gone)
        s.lastSync = now
    }
}
