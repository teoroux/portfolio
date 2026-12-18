// Balades de Koda : enregistre le trajet au GPS, garde chaque trajet sur le téléphone,
// ajoute km + durée du jour au canal des widgets, et partage les trajets chiffrés entre vos téléphones.
{
const CHANNEL = "https://ntfy.sh/balades-00b6e9ddd2737dd490"; // carnet des widgets : dates, km, minutes
const NTFY = "https://ntfy.sh/";
const DAY = 86400000, KEEP = 30, GOOD = 35, HOME_R = 120, SHARE_DAYS = 7, REPUB = 8 * 3600e3, PART = 3000;
const $ = id => document.getElementById(id);
const NUM1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const NUM2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDay = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const fmtWd = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const fmtLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", timeZone: "UTC" });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const hm = ms => new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayOf = ms => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };
const dur = m => (m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""));
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; };
const facts = e => [e?.km != null ? NUM1.format(e.km) + " km" : null, e?.min != null ? dur(e.min) : null].filter(Boolean).join(" · ");
const store = {
  get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(k); } catch { } },
};
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const hex = b => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
const me = store.get("appareil", null) || (() => { const id = "web-" + hex(rnd(4)); store.set("appareil", id); return id; })();
const nat = window.KodaNative || null; // dans l'app Android : elle détecte les balades, cette page les montre

// DISTANCES
const R = 6371008.8, rad = x => (x * Math.PI) / 180;
const hav = (a, b) => { const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
// Douglas-Peucker : garde la forme du trajet à `tol` mètres près, avec bien moins de points.
function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const k = Math.cos(rad(pts[0][0])), xy = pts.map(p => [rad(p[1]) * R * k, rad(p[0]) * R]);
  const keep = new Uint8Array(pts.length), stack = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = xy[a], dx = xy[b][0] - ax, dy = xy[b][1] - ay, L2 = dx * dx + dy * dy;
    let best = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const u = L2 ? Math.max(0, Math.min(1, ((xy[i][0] - ax) * dx + (xy[i][1] - ay) * dy) / L2)) : 0;
      const ex = ax + u * dx - xy[i][0], ey = ay + u * dy - xy[i][1], d = ex * ex + ey * ey;
      if (d > best) { best = d; at = i; }
    }
    if (best > tol * tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// Points [lat, lon, secondes] <-> entiers en différences (court à envoyer)
const enc = pts => { const q = []; let a = 0, b = 0, c = 0; for (const [la, lo, t] of pts) { const A = Math.round(la * 1e5), B = Math.round(lo * 1e5); q.push(A - a, B - b, t - c); a = A; b = B; c = t; } return q; };
const dec = q => { const p = []; let a = 0, b = 0, c = 0; for (let i = 0; i + 2 < q.length; i += 3) { a += q[i]; b += q[i + 1]; c += q[i + 2]; p.push([a / 1e5, b / 1e5, c]); } return p; };

// TRAJETS : IndexedDB, sur ce téléphone
const idb = new Promise((ok, ko) => {
  try { const r = indexedDB.open("balades", 1); r.onupgradeneeded = () => r.result.createObjectStore("trajets", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }
  catch (e) { ko(e); }
});
const tx = async (mode, fn) => { const d = await idb; return new Promise((ok, ko) => { const t = d.transaction("trajets", mode), q = fn(t.objectStore("trajets")); t.oncomplete = () => ok(q.result); t.onerror = () => ko(t.error); }); };
const saveWalk = w => tx("readwrite", s => s.put(w));
const dropWalk = id => tx("readwrite", s => s.delete(id)).catch(() => { });
let walks = [], gone = store.get("supprimes", {}); // gone : trajets supprimés, pour ne pas les recevoir à nouveau

// CHIFFREMENT : une clé AES-GCM de 256 bits que seuls vos téléphones connaissent
const toB64 = b => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
let pair = store.get("paire", null), aes = null, home = store.get("maison", null);
async function usePair(key) {
  const raw = fromB64(key);
  if (raw.length !== 32) throw new Error("clé");
  aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("koda-topic:" + key)));
  pair = { key, topic: "koda-" + hex(h).slice(0, 24) };
  store.set("paire", pair);
}
const codeOf = () => "koda:" + pair.key + (home ? ":" + home[0].toFixed(5) + "," + home[1].toFixed(5) : "");
const parseCode = s => { const m = /^koda:([A-Za-z0-9_-]{43})(?::(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?))?$/.exec(s.trim()); return m && { key: m[1], home: m[2] ? [+m[2], +m[3]] : null }; };
async function publishEnc(items) {
  const iv = rnd(12), body = new TextEncoder().encode(JSON.stringify({ items }));
  const c = toB64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, body)));
  const m = hex(rnd(6)), n = Math.ceil(c.length / PART);
  for (let p = 0; p < n; p++) { // un message ntfy fait 4 Ko au plus : on découpe
    const r = await fetch(NTFY + pair.topic, { method: "POST", body: JSON.stringify({ v: 1, m, p, n, iv: toB64(iv), c: c.slice(p * PART, (p + 1) * PART) }) });
    if (!r.ok) throw new Error("HTTP " + r.status);
  }
}
async function pullEnc() {
  const r = await fetch(NTFY + pair.topic + "/json?poll=1&since=all", { cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const groups = {}, items = [];
  for (const row of (await r.text()).split("\n")) {
    let m, x; try { m = JSON.parse(row); x = JSON.parse(m.message); } catch { continue; }
    if (m.event !== "message" || x?.v !== 1 || typeof x.c !== "string" || typeof x.m !== "string" || !(Number.isInteger(x.n) && x.n > 0 && x.n <= 60 && Number.isInteger(x.p) && x.p >= 0 && x.p < x.n)) continue;
    (groups[x.m] ??= { n: x.n, iv: x.iv, parts: [] }).parts[x.p] = x.c;
  }
  for (const g of Object.values(groups)) {
    if (g.parts.filter(s => typeof s === "string").length !== g.n) continue;
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(g.iv) }, aes, fromB64(g.parts.join("")));
      const o = JSON.parse(new TextDecoder().decode(plain));
      if (Array.isArray(o?.items)) items.push(...o.items);
    } catch { } // pas notre clé, ou abîmé
  }
  return items;
}
const num = (x, lo, hi) => typeof x === "number" && isFinite(x) && x >= lo && x <= hi;
function fromShared(it) {
  if (it?.type !== "walk" || typeof it.id !== "string" || it.id.length > 80 || typeof it.by !== "string" || !num(it.start, 1e12, 1e13) || !num(it.end, it.start, it.start + DAY) || !num(it.m, 0, 2e5) || !Array.isArray(it.q) || it.q.length > 60000 || !it.q.every(n => Number.isInteger(n))) return null;
  return { id: it.id, by: it.by.slice(0, 40), auto: !!it.auto, start: it.start, end: it.end, day: dayOf(it.start), m: Math.round(it.m), km: Math.round(it.m / 100) / 10,
    min: Math.max(1, Math.round((it.end - it.start) / 60000)), gaps: num(it.gaps, 0, 1e4) ? it.gaps : 0, gapSec: num(it.gapSec, 0, 1e6) ? it.gapSec : 0, pts: dec(it.q), logged: true, pub: 0 };
}
const toShared = w => ({ type: "walk", id: w.id, by: w.by, auto: !!w.auto, start: w.start, end: w.end, m: w.m, gaps: w.gaps, gapSec: w.gapSec, q: enc(w.pts) });
async function apply(items) {
  for (const it of items) if (it?.type === "del" && Array.isArray(it.ids)) for (const id of it.ids) {
    if (typeof id !== "string" || gone[id]) continue;
    gone[id] = Date.now();
    if (walks.some(w => w.id === id)) { walks = walks.filter(w => w.id !== id); await dropWalk(id); }
  }
  for (const it of items) {
    const w = fromShared(it);
    if (!w || gone[w.id] || walks.some(x => x.id === w.id)) continue;
    walks.push(w); await saveWalk(w).catch(() => { });
  }
  store.set("supprimes", gone);
}

// CARNET DES WIDGETS : { jour: { w, km, min, t } }, le plus récent gagne jour par jour
let log = store.get("carnet", {}), offline = false, syncing = false;
const clean = e => ({ w: !!e.w, km: typeof e.km === "number" ? e.km : null, min: typeof e.min === "number" ? e.min : null, t: e.t });
const merge = other => { for (const [d, e] of Object.entries(other ?? {})) if (/^\d+$/.test(d) && e && typeof e.t === "number" && !(log[d]?.t >= e.t)) log[d] = clean(e); };
const trim = () => { const today = dayOf(Date.now()); for (const d of Object.keys(log)) if (+d < today - KEEP || +d > today + 3) delete log[d]; };
function addWalk(target, w, sign = 1) { // une 2e balade le même jour s'ajoute à la 1re ; sign -1 la retire
  if (w.day < dayOf(Date.now()) - KEEP) return;
  const old = target[w.day], e = { w: false, km: null, min: null, ...old };
  const km = Math.round(((e.km ?? 0) + sign * w.km) * 10) / 10, min = (e.min ?? 0) + sign * w.min;
  if (sign > 0) Object.assign(e, { w: true, km, min });
  else Object.assign(e, km > 0 || min > 0 ? { km: Math.max(0, km), min: Math.max(0, min) } : { w: false, km: null, min: null });
  e.t = Math.max(Date.now(), (old?.t ?? 0) + 1);
  target[w.day] = e;
}
async function pull() {
  const r = await fetch(CHANNEL + "/json?poll=1&since=all", { cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  let newest = 0;
  for (const row of (await r.text()).split("\n")) {
    let m = null; try { m = JSON.parse(row); } catch { continue; }
    if (m?.event !== "message" || typeof m.message !== "string") continue;
    try { const s = JSON.parse(m.message); if (s?.app === "balades") { merge(s.log); newest = Math.max(newest, (m.time ?? 0) * 1000); } } catch { }
  }
  trim(); store.set("carnet", log);
  return newest;
}
async function push() {
  const r = await fetch(CHANNEL, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ app: "balades", log }) });
  if (!r.ok) throw new Error("HTTP " + r.status);
}
async function sync() {
  if (syncing) return;
  syncing = true;
  try {
    const newest = await pull();
    if (aes) await apply(await pullEnc());
    const mine = walks.filter(w => w.by === me), todo = mine.filter(w => !w.logged).sort((a, b) => a.start - b.start);
    // ntfy.sh ne garde les messages que 12 h : on renvoie le carnet s'il n'y a rien de récent, pour les widgets
    if (todo.length || (Object.keys(log).length && Date.now() - newest > 6 * 3600e3)) {
      const before = JSON.stringify(log);
      todo.forEach(w => addWalk(log, w));
      try { await push(); } catch (e) { log = JSON.parse(before); throw e; }
      store.set("carnet", log);
      for (const w of todo) { w.logged = true; await saveWalk(w).catch(() => { }); }
    }
    if (aes) { // nos trajets des 7 derniers jours, renvoyés chiffrés toutes les 8 h au plus
      const since = Date.now() - SHARE_DAYS * DAY, out = mine.filter(w => w.start > since && Date.now() - (w.pub || 0) > REPUB);
      if (out.length) {
        const dels = Object.keys(gone).filter(id => gone[id] > since);
        await publishEnc([...out.map(toShared), ...(dels.length ? [{ type: "del", ids: dels }] : [])]);
        for (const w of out) { w.pub = Date.now(); await saveWalk(w).catch(() => { }); }
      }
    }
    offline = false;
  } catch { offline = true; }
  syncing = false;
  renderHome();
  if (current && !$("detail").hidden) renderMore(current);
}
async function removeWalk(w) { // retire ses km des widgets et le trajet des autres téléphones
  await pull();
  const before = JSON.stringify(log);
  if (w.logged) addWalk(log, w, -1);
  try { await push(); } catch (e) { log = JSON.parse(before); throw e; }
  store.set("carnet", log);
  gone[w.id] = Date.now(); store.set("supprimes", gone);
  if (aes) await publishEnc([{ type: "del", ids: [w.id] }]).catch(() => { });
  walks = walks.filter(x => x.id !== w.id); await dropWalk(w.id);
}

// ACCUEIL
function renderHome() {
  const today = dayOf(Date.now()), view = structuredClone(log);
  walks.filter(w => w.by === me && !w.logged).forEach(w => addWalk(view, w));
  const e = view[today], f = facts(e);
  $("todayLine").innerHTML = e?.w ? "Aujourd'hui : balade faite" + (f ? ` <span>· ${f}</span>` : "") : "Aujourd'hui : balade pas encore faite";
  $("strip").innerHTML = Array.from({ length: 7 }, (_, i) => today - 3 + i).map(d => {
    const x = view[d], cls = [d === today && "now", x?.w && "done", d > today && "later"].filter(Boolean).join(" ");
    const say = cap(fmtLong.format(new Date(d * DAY))) + " : " + (x?.w ? "faite" + (facts(x) ? ", " + facts(x) : "") : d > today ? "à venir" : "pas faite");
    return `<li class="${cls}" aria-label="${say}"><small>${fmtWd.format(new Date(d * DAY)).replace(".", "")}</small><svg aria-hidden="true"><use href="#paw"/></svg><b>${x?.w && x.km != null ? NUM1.format(x.km) : ""}</b></li>`;
  }).join("");
  $("list").innerHTML = walks.slice().sort((a, b) => b.start - a.start).map(w => {
    const tag = w.by !== me ? (w.auto ? " · détectée par l'app Android" : " · de l'autre téléphone") : w.logged ? "" : ' · <span class="wait">à envoyer aux widgets</span>';
    return `<li><button data-id="${w.id.replace(/[^\w-]/g, "")}">${thumb(w.pts)}<div><strong>${cap(fmtDay.format(w.start))} · ${hm(w.start)}</strong><span>${NUM2.format(w.m / 1000)} km · ${dur(w.min)}${tag}</span></div></button></li>`;
  }).join("");
  $("empty").hidden = walks.length > 0;
  $("sync").hidden = !offline;
  $("sync").textContent = "Hors ligne : les nouvelles balades seront envoyées au retour du réseau.";
  $("homeTxt").textContent = home ? "Départ et retour automatiques" : "À définir pour le départ et le retour automatiques";
  if (nat) $("natTxt").textContent = nat.status() || "Détection automatique active";
  $("pairTxt").textContent = pair ? "Reliés : trajets partagés, chiffrés" : "Trajets gardés sur ce téléphone seulement";
}
function thumb(pts, s = 56) {
  if (pts.length < 2) return `<svg class="th" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="4"/></svg>`;
  const k = Math.cos(rad(pts[0][0])), xs = pts.map(p => p[1] * k), ys = pts.map(p => -p[0]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, sc = (s - 14) / (Math.max(w, h) || 1);
  const ox = (s - w * sc) / 2, oy = (s - h * sc) / 2;
  const d = xs.map((x, i) => (i ? "L" : "M") + (ox + (x - x0) * sc).toFixed(1) + " " + (oy + (ys[i] - y0) * sc).toFixed(1)).join("");
  return `<svg class="th" viewBox="0 0 ${s} ${s}" aria-hidden="true"><path d="${d}"/></svg>`;
}
const views = ["home", "rec", "detail", "setup"];
const show = v => { for (const x of views) $(x).hidden = x !== v; scrollTo(0, 0); };
const tiles = m => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);

// ENREGISTREMENT. Avec la maison : la balade démarre quand on la quitte et se termine quand on y revient.
let rec = store.get("enCours", null), watch = null, timer = null, lock = null, fix = null, geoErr = "";
let map, line, here, ring, follow = true;
const fresh = () => ({ start: home ? null : Date.now(), armed: Date.now(), pts: [], m: 0, gaps: 0, gapSec: 0, lastFix: 0, lastIn: null });
function startRec() { rec = fresh(); store.set("enCours", rec); openRec(); }
function openRec() {
  show("rec"); follow = true; fix = null; geoErr = "";
  if (!map) {
    map = L.map("map", { zoomControl: false }); tiles(map);
    line = L.polyline([], { color: "#FED48C", weight: 6, opacity: 0.95 }).addTo(map);
    ring = L.circle([0, 0], { radius: 1, color: "#fff", weight: 1, fillOpacity: 0.12, interactive: false });
    here = L.circleMarker([0, 0], { radius: 8, color: "#003A54", weight: 3, fillColor: "#fff", fillOpacity: 1 });
    map.on("dragstart", () => { follow = false; });
  }
  map.removeLayer(ring); map.removeLayer(here);
  line.setLatLngs(rec.pts.map(p => [p[0], p[1]]));
  setTimeout(() => { map.invalidateSize(); rec?.pts.length ? map.setView(rec.pts.at(-1).slice(0, 2), 17) : home ? map.setView(home, 17) : map.setView([46.6, 2.4], 5); }, 0);
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = navigator.geolocation.watchPosition(onFix, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  keepAwake(); tick(); clearInterval(timer); timer = setInterval(tick, 1000); status();
}
function addPoint(pt, acc) {
  const prev = rec.pts.at(-1);
  if (!prev) { rec.pts.push(pt); line.addLatLng(pt.slice(0, 2)); return; }
  const d = hav(prev, pt), speed = d / Math.max((pt[2] - prev[2]) / 1000, 1);
  // assez loin pour ne pas compter le tremblement du GPS, et pas un saut impossible (> 25 km/h)
  if (d >= Math.max(5, acc * 0.6) && speed <= 7) { rec.m += d; rec.pts.push(pt); line.addLatLng(pt.slice(0, 2)); }
}
function onFix(p) {
  if (!rec) return;
  const { latitude: la, longitude: lo, accuracy: acc } = p.coords, now = Date.now(), ll = [la, lo], pt = [la, lo, now];
  if (rec.start && rec.lastFix && now - rec.lastFix > 30000) { rec.gaps++; rec.gapSec += (now - rec.lastFix) / 1000; } // écran verrouillé, app fermée
  rec.lastFix = now; fix = { la, lo, acc }; geoErr = "";
  if (!map.hasLayer(here)) { ring.addTo(map); here.addTo(map); map.setView(ll, 17); }
  ring.setLatLng(ll).setRadius(acc); here.setLatLng(ll);
  if (follow) map.panTo(ll, { animate: false });
  const dHome = home ? hav(home, ll) : Infinity;
  if (!rec.start) { // en attente du départ
    if (dHome < HOME_R) rec.lastIn = pt;
    else if (acc <= GOOD) {
      rec.start = rec.lastIn ? rec.lastIn[2] : rec.armed;
      if (rec.lastIn) addPoint(rec.lastIn, GOOD);
      addPoint(pt, acc); navigator.vibrate?.(150);
    }
  } else if (acc <= GOOD) {
    addPoint(pt, acc);
    if (home && dHome < HOME_R - 20 && now - rec.start > 180000) { // de retour à la maison
      if (rec.m >= 300) { store.set("enCours", rec); return finish(true); }
      const armed = rec.armed; rec = { ...fresh(), armed }; line.setLatLngs([]); // fausse sortie : on attend à nouveau
    }
  }
  store.set("enCours", rec); status(); tick();
}
function onErr(e) {
  geoErr = e.code === 1 ? "Localisation refusée : autorise-la pour ce site dans les réglages du téléphone, puis rouvre la page" : "GPS indisponible pour l'instant, nouvel essai…";
  status();
}
async function keepAwake() {
  if (lock || !("wakeLock" in navigator) || document.visibilityState !== "visible") return status();
  try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; status(); }); }
  catch { lock = null; }
  status();
}
function status() {
  if (!rec) return;
  const parts = [];
  if (geoErr) parts.push(`<em>${geoErr}</em>`);
  else if (!fix) parts.push("Recherche du GPS…");
  else if (fix.acc > GOOD && rec.start) parts.push(`<em>GPS faible (±${Math.round(fix.acc)} m) : le tracé attend un meilleur signal</em>`);
  else parts.push(`GPS ±${Math.round(fix.acc)} m`);
  if (!rec.start) parts.push("<em>en attente du départ : la balade démarre quand tu quittes la maison</em>");
  else if (home) parts.push("se termine toute seule au retour à la maison");
  if (rec.gaps) parts.push(`${rec.gaps} coupure${rec.gaps > 1 ? "s" : ""} (${dur(Math.max(1, Math.round(rec.gapSec / 60)))}) complétée${rec.gaps > 1 ? "s" : ""} en ligne droite`);
  parts.push(lock ? "écran maintenu allumé" : "<em>touche l'écran pour le garder allumé, ou règle le verrouillage auto sur Jamais</em>");
  $("status").innerHTML = parts.join(" · ");
  $("stop").textContent = rec.start ? "Terminer" : "Annuler";
}
function tick() {
  if (!rec) return;
  const s = rec.start ? (Date.now() - rec.start) / 1000 : 0, km = rec.m / 1000;
  $("chrono").textContent = clock(s);
  $("dist").textContent = NUM2.format(km);
  $("pace").textContent = km >= 0.1 ? clock(s / km) : "–";
  $("blackText").textContent = rec.start ? clock(s) + " · " + NUM2.format(km) + " km" : "En attente du départ";
}
async function finish(autoEnd = false) {
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = null; clearInterval(timer); lock?.release().catch(() => { }); lock = null;
  const r = rec, end = autoEnd ? r.pts.at(-1)[2] : Date.now();
  rec = null; fix = null; store.del("enCours"); $("black").hidden = true;
  if (!r.start || r.m < 30) { show("home"); renderHome(); return; }
  const w = {
    id: me + "-" + r.start, by: me, start: r.start, end, day: dayOf(r.start), m: Math.round(r.m), km: Math.round(r.m / 100) / 10,
    min: Math.max(1, Math.round((end - r.start) / 60000)), gaps: r.gaps, gapSec: Math.round(r.gapSec), autoEnd, logged: false, pub: 0,
    pts: simplify(r.pts, 3).map(p => [+p[0].toFixed(5), +p[1].toFixed(5), Math.round((p[2] - r.start) / 1000)]),
  };
  walks.push(w);
  w.lost = await saveWalk(w).then(() => false, () => true);
  navigator.vibrate?.([120, 80, 120]);
  openDetail(w); sync();
}

// DÉTAIL D'UN TRAJET
let map2, group, current = null;
function openDetail(w) {
  current = w; show("detail");
  $("dTitle").textContent = cap(fmtDay.format(w.start)) + " · " + hm(w.start);
  $("dStats").innerHTML = [[NUM2.format(w.m / 1000), "km"], [dur(w.min), "durée"], [w.m >= 100 ? clock((w.end - w.start) / 1000 / (w.m / 1000)) : "–", "min/km"]]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("");
  renderMore(w);
  if (!map2) { map2 = L.map("map2", { zoomControl: false }); tiles(map2); group = L.layerGroup().addTo(map2); }
  group.clearLayers();
  const ll = w.pts.map(p => [p[0], p[1]]);
  if (ll.length) {
    L.polyline(ll, { color: "#003A54", weight: 10, opacity: 0.5 }).addTo(group);
    L.polyline(ll, { color: "#FED48C", weight: 6 }).addTo(group);
    L.circleMarker(ll[0], { radius: 7, color: "#003A54", weight: 3, fillColor: "#fff", fillOpacity: 1 }).bindTooltip("Départ").addTo(group);
    L.circleMarker(ll.at(-1), { radius: 7, color: "#003A54", weight: 3, fillColor: "#FED48C", fillOpacity: 1 }).bindTooltip("Arrivée").addTo(group);
  }
  setTimeout(() => { map2.invalidateSize(); ll.length ? map2.fitBounds(L.latLngBounds(ll), { padding: [28, 28], maxZoom: 17 }) : map2.setView([46.6, 2.4], 5); }, 0);
}
function renderMore(w) {
  const gap = w.gaps ? ` · ${w.gaps} coupure${w.gaps > 1 ? "s" : ""} (${dur(Math.max(1, Math.round(w.gapSec / 60)))}) complétée${w.gaps > 1 ? "s" : ""} en ligne droite` : "";
  const from = w.by !== me ? (w.auto ? " · détectée automatiquement par l'app Android" : " · enregistrée sur l'autre téléphone") : w.autoEnd ? " · terminée au retour à la maison" : "";
  const sent = w.lost ? " · <em>pas gardé : mémoire du téléphone indisponible</em>" : w.by !== me ? "" : w.logged ? " · ajoutée aux widgets" : " · <em>pas encore ajoutée aux widgets (réseau)</em>";
  $("dMore").innerHTML = `Départ ${hm(w.start)}, retour ${hm(w.end)}${from}${gap}${sent}`;
}
const gpx = w => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Balades de Koda" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Balade du ${fmtDay.format(w.start)} à ${hm(w.start)}</name><trkseg>` +
  w.pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(w.start + p[2] * 1000).toISOString()}</time></trkpt>`).join("") + "</trkseg></trk></gpx>\n";
async function exportGpx(w) {
  const d = new Date(w.start), name = `balade-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${hm(w.start).replace(":", "h")}.gpx`;
  const file = new File([gpx(w)], name, { type: "application/gpx+xml" });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: name }); } catch (e) { if (e?.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// RÉGLAGES : maison et code des téléphones
let changing = false;
function renderSetup() {
  $("homeState").textContent = home ? "Maison enregistrée sur ce téléphone." : "Pas encore enregistrée.";
  $("clearHome").hidden = !home;
  $("paired").hidden = !pair;
  $("unpaired").hidden = !!pair && !changing;
  $("makeCode").hidden = !!pair;
  $("changeCode").hidden = !pair || changing;
  $("share").hidden = !navigator.share;
  if (pair) $("code").textContent = codeOf();
}
function setHome() {
  $("homeState").textContent = "Recherche de la position…";
  navigator.geolocation.getCurrentPosition(p => {
    if (p.coords.accuracy > 80) { $("homeState").textContent = `Signal trop faible (±${Math.round(p.coords.accuracy)} m) : réessaie près d'une fenêtre.`; return; }
    home = [+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)]; store.set("maison", home);
    renderSetup(); $("homeState").textContent = `Maison enregistrée sur ce téléphone (précision ±${Math.round(p.coords.accuracy)} m).`;
  }, e => { $("homeState").textContent = e.code === 1 ? "Localisation refusée : autorise-la pour ce site dans les réglages du téléphone." : "Position introuvable : réessaie dehors ou près d'une fenêtre."; },
  { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}

// FENÊTRE DE CONFIRMATION
function ask(text, no, yes, onYes) {
  $("askText").textContent = text; $("askNo").textContent = no; $("askYes").textContent = yes;
  $("ask").hidden = false; $("askNo").focus();
  $("askNo").onclick = () => { $("ask").hidden = true; };
  $("askYes").onclick = () => { $("ask").hidden = true; onYes(); };
}

// ÉVÉNEMENTS
$("go").onclick = startRec;
$("stop").onclick = () => (!rec.start ? finish()
  : rec.m < 30 ? ask("Aucun déplacement enregistré. Arrêter sans garder cette balade ?", "Continuer", "Arrêter", () => finish())
  : ask("Terminer la balade ?", "Continuer", "Terminer", () => finish()));
$("center").onclick = () => { follow = true; if (fix) map.setView([fix.la, fix.lo], Math.max(map.getZoom(), 16)); };
$("pocket").onclick = () => { $("black").hidden = false; keepAwake(); };
$("rec").addEventListener("pointerdown", () => keepAwake());
let press = null;
$("black").addEventListener("pointerdown", () => { keepAwake(); clearTimeout(press); press = setTimeout(() => { $("black").hidden = true; }, 900); });
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) $("black").addEventListener(ev, () => clearTimeout(press));
$("black").addEventListener("contextmenu", e => e.preventDefault());
$("list").onclick = e => { const b = e.target.closest("button[data-id]"); const w = b && walks.find(x => x.id.replace(/[^\w-]/g, "") === b.dataset.id); if (w) openDetail(w); };
$("back").onclick = () => { show("home"); renderHome(); };
$("gpx").onclick = () => current && exportGpx(current);
$("del").onclick = () => current && ask("Supprimer ce trajet ? Il disparaît aussi de l'autre téléphone, et ses km sont retirés des widgets.", "Garder", "Supprimer", async () => {
  if (nat && current.by === nat.me()) { // trajet détecté par l'app Android : c'est elle qui le retire, même hors ligne
    nat.remove(current.id); gone[current.id] = Date.now(); store.set("supprimes", gone);
    walks = walks.filter(x => x.id !== current.id); await dropWalk(current.id); current = null; show("home"); renderHome(); return;
  }
  try { await removeWalk(current); current = null; show("home"); renderHome(); }
  catch { $("dMore").innerHTML = "<em>Pas de réseau : réessaie plus tard pour supprimer ce trajet.</em>"; }
});
$("homeBtn").onclick = $("pairBtn").onclick = () => { changing = false; renderSetup(); show("setup"); };
$("back2").onclick = () => { show("home"); renderHome(); };
$("setHome").onclick = setHome;
$("clearHome").onclick = () => ask("Oublier la maison ? Les balades ne démarreront et ne s'arrêteront plus toutes seules.", "Garder", "Oublier", () => { home = null; store.del("maison"); renderSetup(); });
$("makeCode").onclick = async () => { await usePair(toB64(rnd(32))); renderSetup(); sync(); };
$("changeCode").onclick = () => { changing = true; renderSetup(); $("paste").focus(); };
$("usePaste").onclick = async () => {
  const c = parseCode($("paste").value);
  $("pasteErr").hidden = !!c;
  if (!c) { $("pasteErr").textContent = "Ce code n'est pas valide : il commence par koda: et fait plus de 40 caractères."; return; }
  await usePair(c.key);
  if (c.home && !home) { home = c.home; store.set("maison", home); }
  $("paste").value = ""; changing = false; renderSetup(); sync();
};
$("copy").onclick = async () => { try { await navigator.clipboard.writeText(codeOf()); $("copy").textContent = "Copié"; setTimeout(() => { $("copy").textContent = "Copier"; }, 2000); } catch { getSelection().selectAllChildren($("code")); } };
$("share").onclick = () => navigator.share?.({ text: codeOf() }).catch(() => { });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (rec) keepAwake(); else sync();
});
addEventListener("online", () => sync());

// DÉMARRAGE
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (!("geolocation" in navigator) || !isSecureContext) { $("hint").textContent = "Le GPS n'est pas disponible sur cette page : ouvre-la en https dans Safari ou Chrome."; $("hint").hidden = false; $("go").disabled = true; }
else if (!standalone) { $("hint").textContent = /iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent) ? "Pour l'ouvrir comme une app : Partager › Sur l'écran d'accueil." : "Pour l'ouvrir comme une app : menu ⋮ › Ajouter à l'écran d'accueil."; $("hint").hidden = false; }
$("apkRow").hidden = /iPhone|iPad/.test(navigator.userAgent);
async function fromNative() { // code, maison, carnet et trajets de l'app Android, sans attendre le réseau
  try {
    const c = parseCode(nat.code() || "");
    if (c && pair?.key !== c.key) await usePair(c.key);
    if (c?.home) { home = c.home; store.set("maison", home); }
    merge(JSON.parse(nat.log() || "{}")); store.set("carnet", log);
    await apply(JSON.parse(nat.walks() || "[]"));
  } catch { }
}
if (nat) {
  for (const id of ["go", "hint", "apkRow", "homeBtn", "pairBtn", "gpx"]) $(id).hidden = true;
  $("natRow").hidden = false;
  $("natRow").onclick = () => nat.settings();
  $("empty").textContent = "Les balades détectées apparaîtront ici, avec leur carte, leur distance et leur durée.";
  window.kodaRefresh = async () => { await fromNative(); if (!$("home").hidden) renderHome(); sync(); };
  window.kodaBack = () => { if (!$("home").hidden) return false; show("home"); renderHome(); return true; };
}
(async () => {
  try { walks = await tx("readonly", s => s.getAll()); } catch { walks = []; }
  for (const id of Object.keys(gone)) if (Date.now() - gone[id] > 40 * DAY) delete gone[id];
  if (pair) await usePair(pair.key).catch(() => { pair = null; store.del("paire"); });
  if (nat) await fromNative();
  navigator.storage?.persist?.().catch(() => { });
  if (rec) openRec(); else { show("home"); renderHome(); }
  sync();
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
}
