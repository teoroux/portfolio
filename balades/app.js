// Balades de Koda : enregistre le trajet au GPS, garde chaque trajet sur le téléphone,
// et ajoute km + durée du jour au même canal ntfy.sh que les widgets iPhone et Android.
{
const CHANNEL = "https://ntfy.sh/balades-00b6e9ddd2737dd490";
const DAY = 86400000, KEEP = 30, GOOD = 35; // GOOD : précision GPS max (m) pour garder un point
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

// TRAJETS : IndexedDB, sur ce téléphone seulement
const idb = new Promise((ok, ko) => {
  try { const r = indexedDB.open("balades", 1); r.onupgradeneeded = () => r.result.createObjectStore("trajets", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }
  catch (e) { ko(e); }
});
const tx = async (mode, fn) => { const d = await idb; return new Promise((ok, ko) => { const t = d.transaction("trajets", mode), q = fn(t.objectStore("trajets")); t.oncomplete = () => ok(q.result); t.onerror = () => ko(t.error); }); };
const saveWalk = w => tx("readwrite", s => s.put(w));
let walks = [];

// CARNET PARTAGÉ : même format que les widgets, { jour: { w, km, min, t } }, le plus récent gagne jour par jour
let log = store.get("carnet", {}), offline = false, syncing = false;
const clean = e => ({ w: !!e.w, km: typeof e.km === "number" ? e.km : null, min: typeof e.min === "number" ? e.min : null, t: e.t });
const merge = other => { for (const [d, e] of Object.entries(other ?? {})) if (/^\d+$/.test(d) && e && typeof e.t === "number" && !(log[d]?.t >= e.t)) log[d] = clean(e); };
const trim = () => { const today = dayOf(Date.now()); for (const d of Object.keys(log)) if (+d < today - KEEP || +d > today + 3) delete log[d]; };
function addWalk(target, w) { // une 2e balade le même jour s'ajoute à la 1re
  if (w.day < dayOf(Date.now()) - KEEP) return;
  const old = target[w.day], e = { w: false, km: null, min: null, ...old };
  e.w = true; e.km = Math.round(((e.km ?? 0) + w.km) * 10) / 10; e.min = (e.min ?? 0) + w.min;
  e.t = Math.max(Date.now(), (old?.t ?? 0) + 1); target[w.day] = e;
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
    const newest = await pull(), todo = walks.filter(w => !w.sent).sort((a, b) => a.id - b.id);
    // ntfy.sh ne garde les messages que 12 h : on renvoie le carnet s'il n'y a rien de récent, pour les widgets
    if (todo.length || (Object.keys(log).length && Date.now() - newest > 6 * 3600e3)) {
      const before = JSON.stringify(log);
      todo.forEach(w => addWalk(log, w));
      try { await push(); } catch (e) { log = JSON.parse(before); throw e; }
      store.set("carnet", log);
      for (const w of todo) { w.sent = true; await saveWalk(w).catch(() => { }); }
    }
    offline = false;
  } catch { offline = true; }
  syncing = false;
  renderHome();
  if (current && !$("detail").hidden) renderMore(current);
}

// ACCUEIL
function renderHome() {
  const today = dayOf(Date.now()), view = structuredClone(log);
  walks.filter(w => !w.sent).forEach(w => addWalk(view, w));
  const e = view[today], f = facts(e);
  $("todayLine").innerHTML = e?.w ? "Aujourd'hui : balade faite" + (f ? ` <span>· ${f}</span>` : "") : "Aujourd'hui : balade pas encore faite";
  $("strip").innerHTML = Array.from({ length: 7 }, (_, i) => today - 3 + i).map(d => {
    const x = view[d], cls = [d === today && "now", x?.w && "done", d > today && "later"].filter(Boolean).join(" ");
    const say = cap(fmtLong.format(new Date(d * DAY))) + " : " + (x?.w ? "faite" + (facts(x) ? ", " + facts(x) : "") : d > today ? "à venir" : "pas faite");
    return `<li class="${cls}" aria-label="${say}"><small>${fmtWd.format(new Date(d * DAY)).replace(".", "")}</small><svg aria-hidden="true"><use href="#paw"/></svg><b>${x?.w && x.km != null ? NUM1.format(x.km) : ""}</b></li>`;
  }).join("");
  $("list").innerHTML = walks.slice().sort((a, b) => b.id - a.id).map(w =>
    `<li><button data-id="${w.id}">${thumb(w.pts)}<div><strong>${cap(fmtDay.format(w.start))} · ${hm(w.start)}</strong><span>${NUM2.format(w.m / 1000)} km · ${dur(w.min)}${w.sent ? "" : ' · <span class="wait">à envoyer aux widgets</span>'}</span></div></button></li>`).join("");
  $("empty").hidden = walks.length > 0;
  $("sync").hidden = !offline;
  $("sync").textContent = "Hors ligne : les nouvelles balades seront ajoutées aux widgets au retour du réseau.";
}
function thumb(pts, s = 56) {
  if (pts.length < 2) return `<svg class="th" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="4"/></svg>`;
  const k = Math.cos(rad(pts[0][0])), xs = pts.map(p => p[1] * k), ys = pts.map(p => -p[0]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, sc = (s - 14) / (Math.max(w, h) || 1);
  const ox = (s - w * sc) / 2, oy = (s - h * sc) / 2;
  const d = xs.map((x, i) => (i ? "L" : "M") + (ox + (x - x0) * sc).toFixed(1) + " " + (oy + (ys[i] - y0) * sc).toFixed(1)).join("");
  return `<svg class="th" viewBox="0 0 ${s} ${s}" aria-hidden="true"><path d="${d}"/></svg>`;
}
const views = ["home", "rec", "detail"];
const show = v => { for (const x of views) $(x).hidden = x !== v; scrollTo(0, 0); };
const tiles = m => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);

// ENREGISTREMENT
let rec = store.get("enCours", null), watch = null, timer = null, lock = null, fix = null, geoErr = "";
let map, line, here, ring, follow = true;
function startRec() {
  rec = { start: Date.now(), pts: [], m: 0, gaps: 0, gapSec: 0, lastFix: 0 };
  store.set("enCours", rec);
  openRec();
}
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
  setTimeout(() => { map.invalidateSize(); rec?.pts.length ? map.setView(rec.pts.at(-1).slice(0, 2), 17) : map.setView([46.6, 2.4], 5); }, 0);
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = navigator.geolocation.watchPosition(onFix, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  keepAwake(); tick(); clearInterval(timer); timer = setInterval(tick, 1000); status();
}
function onFix(p) {
  if (!rec) return;
  const { latitude: la, longitude: lo, accuracy: acc } = p.coords, now = Date.now();
  if (rec.lastFix && now - rec.lastFix > 30000) { rec.gaps++; rec.gapSec += (now - rec.lastFix) / 1000; } // écran verrouillé, app fermée
  rec.lastFix = now; fix = { la, lo, acc }; geoErr = "";
  const ll = [la, lo];
  if (!map.hasLayer(here)) { ring.addTo(map); here.addTo(map); map.setView(ll, 17); }
  ring.setLatLng(ll).setRadius(acc); here.setLatLng(ll);
  if (follow) map.panTo(ll, { animate: false });
  if (acc <= GOOD) {
    const pt = [la, lo, now], prev = rec.pts.at(-1);
    if (!prev) { rec.pts.push(pt); line.addLatLng(ll); }
    else {
      const d = hav(prev, pt), speed = d / Math.max((now - prev[2]) / 1000, 1);
      // assez loin pour ne pas compter le tremblement du GPS, et pas un saut impossible (> 25 km/h)
      if (d >= Math.max(5, acc * 0.6) && speed <= 7) { rec.m += d; rec.pts.push(pt); line.addLatLng(ll); }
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
  else if (fix.acc > GOOD) parts.push(`<em>GPS faible (±${Math.round(fix.acc)} m) : le tracé attend un meilleur signal</em>`);
  else parts.push(`GPS ±${Math.round(fix.acc)} m`);
  if (rec.gaps) parts.push(`${rec.gaps} coupure${rec.gaps > 1 ? "s" : ""} (${dur(Math.max(1, Math.round(rec.gapSec / 60)))}) complétée${rec.gaps > 1 ? "s" : ""} en ligne droite`);
  parts.push(lock ? "écran maintenu allumé" : "<em>touche l'écran pour le garder allumé, ou règle le verrouillage auto sur Jamais</em>");
  $("status").innerHTML = parts.join(" · ");
}
function tick() {
  if (!rec) return;
  const s = (Date.now() - rec.start) / 1000, km = rec.m / 1000;
  $("chrono").textContent = clock(s);
  $("dist").textContent = NUM2.format(km);
  $("pace").textContent = km >= 0.1 ? clock(s / km) : "–";
  $("blackText").textContent = clock(s) + " · " + NUM2.format(km) + " km";
}
async function finish() {
  if (watch != null) navigator.geolocation.clearWatch(watch);
  watch = null; clearInterval(timer); lock?.release().catch(() => { }); lock = null;
  const r = rec, end = Date.now();
  rec = null; fix = null; store.del("enCours"); $("black").hidden = true;
  if (r.m < 30) { show("home"); renderHome(); return; }
  const w = {
    id: r.start, start: r.start, end, day: dayOf(r.start), m: Math.round(r.m), km: Math.round(r.m / 100) / 10,
    min: Math.max(1, Math.round((end - r.start) / 60000)), gaps: r.gaps, gapSec: Math.round(r.gapSec), sent: false,
    pts: simplify(r.pts, 3).map(p => [+p[0].toFixed(5), +p[1].toFixed(5), Math.round((p[2] - r.start) / 1000)]),
  };
  walks.push(w);
  w.lost = await saveWalk(w).then(() => false, () => true);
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
  const sent = w.lost ? "<em>pas gardé : mémoire du téléphone indisponible</em>" : w.sent ? "ajoutée aux widgets" : "<em>pas encore ajoutée aux widgets (réseau)</em>";
  $("dMore").innerHTML = `Départ ${hm(w.start)}, retour ${hm(w.end)}${gap} · ${sent}`;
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

// FENÊTRE DE CONFIRMATION
function ask(text, no, yes, onYes) {
  $("askText").textContent = text; $("askNo").textContent = no; $("askYes").textContent = yes;
  $("ask").hidden = false; $("askNo").focus();
  $("askNo").onclick = () => { $("ask").hidden = true; };
  $("askYes").onclick = () => { $("ask").hidden = true; onYes(); };
}

// ÉVÉNEMENTS
$("go").onclick = startRec;
$("stop").onclick = () => (rec.m < 30
  ? ask("Aucun déplacement enregistré. Arrêter sans garder cette balade ?", "Continuer", "Arrêter", finish)
  : ask("Terminer la balade ?", "Continuer", "Terminer", finish));
$("center").onclick = () => { follow = true; if (fix) map.setView([fix.la, fix.lo], Math.max(map.getZoom(), 16)); };
$("pocket").onclick = () => { $("black").hidden = false; keepAwake(); };
$("rec").addEventListener("pointerdown", () => keepAwake());
let press = null;
$("black").addEventListener("pointerdown", () => { keepAwake(); clearTimeout(press); press = setTimeout(() => { $("black").hidden = true; }, 900); });
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) $("black").addEventListener(ev, () => clearTimeout(press));
$("black").addEventListener("contextmenu", e => e.preventDefault());
$("list").onclick = e => { const b = e.target.closest("button[data-id]"); if (b) openDetail(walks.find(w => w.id === +b.dataset.id)); };
$("back").onclick = () => { show("home"); renderHome(); };
$("gpx").onclick = () => current && exportGpx(current);
$("del").onclick = () => current && ask("Supprimer ce trajet de ce téléphone ? Ses km restent dans les widgets.", "Garder", "Supprimer", async () => {
  await tx("readwrite", s => s.delete(current.id)).catch(() => { });
  walks = walks.filter(w => w.id !== current.id); current = null; show("home"); renderHome();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (rec) keepAwake(); else sync();
});
addEventListener("online", () => sync());

// DÉMARRAGE
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (!("geolocation" in navigator) || !isSecureContext) { $("hint").textContent = "Le GPS n'est pas disponible sur cette page : ouvre-la en https dans Safari ou Chrome."; $("hint").hidden = false; $("go").disabled = true; }
else if (!standalone) { $("hint").textContent = /iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent) ? "Pour l'ouvrir comme une app : Partager › Sur l'écran d'accueil." : "Pour l'ouvrir comme une app : menu ⋮ › Ajouter à l'écran d'accueil."; $("hint").hidden = false; }
(async () => {
  try { walks = await tx("readonly", s => s.getAll()); } catch { walks = []; }
  navigator.storage?.persist?.().catch(() => { });
  if (rec) openRec(); else { show("home"); renderHome(); }
  sync();
})();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
}
