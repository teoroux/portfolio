// Balades du chien (iPhone) : 3 jours passés, aujourd'hui, 3 jours à venir. Même canal ntfy.sh que le widget Android.
const CHANNEL = "https://ntfy.sh/balades-00b6e9ddd2737dd490";
// DATES
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// SYSTEM
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const S = system({ ground: { light: "#045A7E", dark: "#003A54" }, well: { light: "#014867", dark: "#012A3E" }, ink: { light: "#FFFFFF", dark: "#FFFFFF" }, gray: { light: "#FFFFFFB8", dark: "#FFFFFFB3" }, accent: { light: "#FED48C", dark: "#FED48C" }, muted: { light: "#FFFFFFA8", dark: "#FFFFFF9E" } });
const { t, second } = S;
const LOC = "fr-FR", NUM = new Intl.NumberFormat(LOC, { maximumFractionDigits: 1 }), KEEP = 30;

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = (day, today) => (day === today ? "Aujourd'hui" : day === today - 1 ? "Hier" : day === today + 1 ? "Demain" : cap(sayDay(day, LOC, { weekday: "long", day: "numeric" })));
const short = day => sayDay(day, LOC, { weekday: "short" }).replace(".", "");
const dur = m => (m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""));
const facts = (e, sep = " · ") => [e?.km != null ? NUM.format(e.km) + " km" : null, e?.min != null ? dur(e.min) : null].filter(Boolean).join(sep);

// SYNC : chaque téléphone garde tout le carnet et l'envoie entier au canal ; le plus récent gagne, jour par jour.
const clean = e => ({ w: !!e.w, km: typeof e.km === "number" ? e.km : null, min: typeof e.min === "number" ? e.min : null, t: e.t });
const merge = (log, other) => { for (const [d, e] of Object.entries(other ?? {})) if (/^\d+$/.test(d) && e && typeof e.t === "number" && !(log[d]?.t >= e.t)) log[d] = clean(e); };
const trim = (log, today) => { for (const d of Object.keys(log)) if (+d < today - KEEP || +d > today + 3) delete log[d]; };
async function pull(ctx) {
  const r = await fetch(CHANNEL + "/json?poll=1&since=all");
  if (!r.ok) throw new Error("HTTP " + r.status + " for the walk channel: " + (await r.text()).slice(0, 200));
  for (const row of (await r.text()).split("\n")) {
    let m = null; try { m = JSON.parse(row); } catch { continue; }
    if (m?.event !== "message" || typeof m.message !== "string") continue;
    try { const snap = JSON.parse(m.message); if (snap?.app === "balades") merge(ctx.state.log, snap.log); } catch { }
  }
  trim(ctx.state.log, dayOf(ctx.now, ctx.timeZone));
}
async function push(ctx) {
  try { const r = await fetch(CHANNEL, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ app: "balades", log: ctx.state.log }) }); ctx.state.dirty = !r?.ok; }
  catch (e) { ctx.state.dirty = true; }
}
async function change(ctx, day, fn) {
  const today = dayOf(ctx.now, ctx.timeZone);
  day = day ?? today;
  if (!(Number.isInteger(day) && day >= today - 3 && day <= today)) return;
  try { await pull(ctx); } catch { }
  const e = { w: false, km: null, min: null, ...ctx.state.log[day] };
  fn(e); e.t = Math.max(Date.now(), (ctx.state.log[day]?.t ?? 0) + 1);
  ctx.state.log[day] = e;
  await push(ctx);
}
const todayOf = ctx => { const log = ctx.state.log ?? {}, today = dayOf(ctx.now, ctx.timeZone), e = log[today]; return { log, today, e, done: !!e?.w }; };
const weekOf = (log, today) => daysFrom(today - 6, 7).map(d => log[d]).filter(x => x?.w);

widget = {
  layout: 2,
  initialState: { log: {}, pick: {}, dirty: false },
  refreshMinutes: 30,
  async load(ctx) { await pull(ctx); },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    pick(ctx, a) { const today = dayOf(ctx.now, ctx.timeZone); if (Number.isInteger(a?.day) && a.day >= today - 3 && a.day <= today) ctx.state.pick[ctx.family] = { day: a.day, on: today }; },
    async toggle(ctx, a) { await change(ctx, a?.day, e => { e.w = typeof a?.value === "boolean" ? a.value : !e.w; }); },
    async km(ctx, a) { await change(ctx, a?.day, e => { const v = Math.min(100, Math.max(0, Math.round(((e.km ?? 0) + (a?.by ?? 0.5)) * 10) / 10)); e.km = v || null; if (v) e.w = true; }); },
    async min(ctx, a) { await change(ctx, a?.day, e => { const v = Math.min(720, Math.max(0, (e.min ?? 0) + (a?.by ?? 5))); e.min = v || null; if (v) e.w = true; }); },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["pick", "km", "min", "refresh"], medium: ["km", "min"] },
  render(ctx) {
    const f = ctx.family, log = ctx.state.log ?? {}, today = dayOf(ctx.now, ctx.timeZone), days = daysFrom(today - 3, 7);
    const p = ctx.state.pick?.[f], sel = p?.on === today && p.day >= today - 3 && p.day <= today ? p.day : today;
    const e = log[sel], done = !!e?.w, name = nameOf(sel, today), state = done ? "Faite" : sel === today ? "À faire" : "Pas faite";
    const root = { ...S.root, align: "leading", spacing: 0 }, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, faint = o => ({ color: "#FFFFFF", opacity: o });
    const says = day => nameOf(day, today) + ", " + (day > today ? "à venir" : log[day]?.w ? "faite" : "pas faite");
    // A day: its paw, lit when the walk is done.
    const paw = (day, font, named) => Icon("paw-print", { font, style: "fill", color: log[day]?.w ? S.accent : faint(day > today ? 0.14 : 0.3), label: named ? says(day) : (day === sel ? "Choisi, " : "") + (day > today ? "à venir" : log[day]?.w ? "faite" : "pas faite") });
    const tick = (font = 34) => Button({ action: "toggle", args: { day: sel, value: !done } }, Icon(done ? "check-circle" : "circle", { font, style: done ? "fill" : "bold", color: S.accent, label: (done ? "Balade faite, " : "Balade pas faite, ") + name.toLowerCase() }));
    const refresh = S.round("arrow-clockwise", "Actualiser", "refresh", {}, { frameAlign: "topTrailing" });
    const kmOf = day => { const x = log[day]; return x?.w && x.km != null ? NUM.format(x.km) : ""; };
    const cell = (day, font, km) => {
      const body = VStack({ spacing: 2, maxWidth: "infinity", padding: { vertical: f === "medium" ? 4 : 6 }, background: day === sel ? S.well : "clear", cornerRadius: 12 },
        t(short(day), 13, day === today ? "bold" : "regular", { color: day === today ? S.ink : S.gray }), paw(day, font),
        km ? t(kmOf(day) || "0", 13, "regular", { color: S.gray, hidden: !kmOf(day) }) : null);
      return day > today ? body : Button({ action: "pick", args: { day } }, body);
    };
    const strip = (font, km) => HStack({ spacing: 0, maxWidth: "infinity", margin: { horizontal: -4 } }, days.map(d => cell(d, font, km)));
    const head = hero => HStack({ spacing: 12, maxWidth: "infinity" }, tick(), VStack({ align: "leading", spacing: 2, ...LEFT }, second("Balade · " + name, 15), hero), f === "extraWide" ? null : refresh);
    if (f === "small") return VStack(root,
      HStack({ align: "top", maxWidth: "infinity" }, VStack({ align: "leading", spacing: 2 }, second("Balade", 15), t(state, 17, "bold", { accentable: true })), Spacer({ minLength: 4 }), paw(sel, 34, true)),
      Spacer({ minLength: 0 }),
      HStack({ align: "bottom", maxWidth: "infinity" }, VStack({ align: "leading", spacing: 0 },
        second(done && e?.km != null ? NUM.format(e.km) + " km" : "0 km", 15, { hidden: !(done && e?.km != null) }), second(done && e?.min != null ? dur(e.min) : "0 min", 15, { hidden: !(done && e?.min != null) })), Spacer({ minLength: 4 }), tick(30)));
    if (f === "medium") {
      const hero = done && facts(e) ? t(facts(e), 20, "bold", { height: 34, accentable: true, ...LEFT }) : t(state, 28, "bold", { height: 34, accentable: true, ...LEFT });
      return VStack(root, head(hero), Spacer({ minLength: 8 }), strip(28, false));
    }
    // large, extraLarge, extraWide: the head, the 7 days with their km, the km and time of the chosen day to set.
    const RING = { color: S.ink, border: { color: faint(0.35), width: 1 }, cornerRadius: 16 };
    const step = (label, value, action, by) => HStack({ spacing: 8, maxWidth: "infinity", height: 36 }, t(label, 15, "semibold", LEFT), t(value, 15, "regular", { color: S.gray, fixedSize: true, monospacedDigit: true }),
      S.round("minus", "Moins, " + label.toLowerCase(), action, { day: sel, by: -by }, RING), S.round("plus", "Plus, " + label.toLowerCase(), action, { day: sel, by }, RING));
    const top = VStack({ spacing: 16, maxWidth: "infinity" }, head(t(state, 34, "bold", { height: 41, accentable: true, ...LEFT })), strip(28, true),
      VStack({ spacing: 8, maxWidth: "infinity" }, step("Distance", NUM.format(e?.km ?? 0) + " km", "km", 0.5), step("Durée", dur(e?.min ?? 0), "min", 5)));
    const week = weekOf(log, today), kmSum = week.reduce((a, x) => a + (x.km ?? 0), 0), minSum = week.reduce((a, x) => a + (x.min ?? 0), 0);
    const sums = week.length ? S.pair([week.length + (week.length > 1 ? " balades" : " balade"), kmSum ? NUM.format(Math.round(kmSum * 10) / 10) + " km" : null, minSum ? dur(minSum) : null].filter(Boolean).join(" · "), "7 derniers jours", 15) : null;
    const month = daysFrom(today - 27, 28).map(d => (log[d]?.w ? 1 : 0)), history = month.some(Boolean);
    const dots = h => VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, second("4 dernières semaines", 15),
      Dots({ data: month, columns: 7, gap: 0.3, color: S.accent, today: 27, maxWidth: "infinity", height: h, label: month.filter(Boolean).length + " balades en 4 semaines" }));
    if (f === "large") return VStack(root, top, Spacer({ minLength: 16 }), sums);
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 }, VStack({ spacing: 0, ...FULL }, top, Spacer({ minLength: 0 })),
      VStack({ align: "leading", spacing: 16, ...FULL }, HStack({ maxWidth: "infinity" }, history ? second("4 dernières semaines", 15, LEFT) : Spacer(), refresh), history ? Dots({ data: month, columns: 7, gap: 0.3, color: S.accent, today: 27, maxWidth: "infinity", height: 150, label: month.filter(Boolean).length + " balades en 4 semaines" }) : null, Spacer({ minLength: 0 }), sums));
    return VStack(root, top, Spacer({ minLength: 16 }), history ? dots(150) : null, Spacer({ minLength: 16 }), sums);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const { done } = todayOf(ctx); return VStack({ spacing: 0 }, Icon("paw-print", { font: 20, style: done ? "fill" : "regular", label: done ? "Balade faite" : "Balade à faire" }), Text(done ? "Faite" : "À faire", { font: 13, lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const { log, today, e, done } = todayOf(ctx), n = weekOf(log, today).length;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, HStack({ spacing: 4 }, Icon("paw-print", { font: 14, style: "fill" }), Text("Balade du chien", { font: 15, weight: "semibold", lineLimit: 1 })),
        Text(done ? ["Faite", facts(e)].filter(Boolean).join(" · ") : "À faire aujourd'hui", { font: 15, lineLimit: 1, minScale: 0.6 }), Text(n + (n > 1 ? " balades" : " balade") + " en 7 jours", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => Text(todayOf(ctx).done ? "Balade du chien faite" : "Balade du chien à faire"),
  },
  control: ctx => (todayOf(ctx).done ? { title: "Annuler", value: "Balade faite", icon: "check", action: "toggle", args: { value: false } } : { title: "Marquer faite", value: "Balade à faire", icon: "paw-print", action: "toggle", args: { value: true } }),
};
