// Balades du chien : 3 jours passés, aujourd'hui, 3 jours à venir. Les 2 téléphones partagent le même canal ntfy.sh.
const CHANNEL = "https://ntfy.sh/balades-00b6e9ddd2737dd490";
const M = Modifier, P = ColorProvider;
const K = { ground: P("#045A7E", "#003A54"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#C8DBE3", "#B8C8CF"), box: P("#014867", "#012A3E"), accent: P("#FED48C", "#FED48C"), onAccent: P("#003A54", "#003A54"), track: P("#2F7694", "#3D697D") };
const SYMBOLS = { paw: [[0, "M24 25c7 0 13 9 13 14 0 4-3 6-7 6-3 0-4-1-6-1s-3 1-6 1c-4 0-7-2-7-6 0-5 6-14 13-14M14 11a4 5 0 1 0 8 0a4 5 0 1 0-8 0M26 11a4 5 0 1 0 8 0a4 5 0 1 0-8 0M5 21a4 5 0 1 0 8 0a4 5 0 1 0-8 0M35 21a4 5 0 1 0 8 0a4 5 0 1 0-8 0"]] };
const symbol = (name, s, tones, modifier = M) => Canvas(modifier.size(s), { viewport: [48, 48] }, d => (SYMBOLS[name] ?? []).forEach(([t, p]) => d.drawPath({ path: Path(p), color: tones[t] })));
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
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const { Normal, SemiBold, Bold } = FontWeight;
const LOC = "fr-FR", NUM = new Intl.NumberFormat(LOC, { maximumFractionDigits: 1 }), KEEP = 30;

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = (day, today) => (day === today ? "Aujourd'hui" : day === today - 1 ? "Hier" : day === today + 1 ? "Demain" : cap(sayDay(day, LOC, { weekday: "long", day: "numeric" })));
const short = day => sayDay(day, LOC, { weekday: "short" }).replace(".", "");
const dur = m => (m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""));
const facts = (e, sep = " · ") => [e?.km != null ? NUM.format(e.km) + " km" : null, e?.min != null ? dur(e.min) : null].filter(Boolean).join(sep);

// "3,2 km 45 min", "1h10", "4 km", "50" : la distance et la durée.
const parse = text => {
  let s = " " + String(text).toLowerCase().replace(/(\d),(\d)/g, "$1.$2") + " ", km = null, min = null;
  const k = s.match(/(\d+(?:\.\d+)?)\s*(?:km|kilom\w*)/); if (k) { km = +k[1]; s = s.replace(k[0], " "); }
  const h = s.match(/(\d+)\s*h(?:eures?)?\s*(\d{1,2})?(?!\d)/); if (h) { min = +h[1] * 60 + +(h[2] ?? 0); s = s.replace(h[0], " "); }
  const m = s.match(/(\d+)\s*(?:min\w*|mn|')/); if (m) { min = (min ?? 0) + +m[1]; s = s.replace(m[0], " "); }
  const rest = [...s.matchAll(/\d+(?:\.\d+)?/g)].map(x => x[0]);
  if (km == null && min == null && rest.length >= 2) { km = +rest[0]; min = Math.round(+rest[1]); }
  else if (rest.length) { const v = rest[0]; if (km == null && (min != null || v.includes(".") || +v < 10)) km = +v; else if (min == null) min = Math.round(+v); }
  if (km == null && min == null) throw new Error("Indiquez des km ou des minutes");
  if (km != null && !(km > 0 && km <= 100)) throw new Error("Distance entre 0 et 100 km");
  if (min != null && !(min > 0 && min <= 720)) throw new Error("Durée de 1 à 720 min");
  return { km: km == null ? null : Math.round(km * 10) / 10, min };
};

// SYNC : chaque téléphone garde tout le carnet et l'envoie entier au canal ; le plus récent gagne, jour par jour.
const clean = e => ({ w: !!e.w, km: typeof e.km === "number" ? e.km : null, min: typeof e.min === "number" ? e.min : null, t: e.t });
const merge = (log, other) => { for (const [d, e] of Object.entries(other ?? {})) if (/^\d+$/.test(d) && e && typeof e.t === "number" && !(log[d]?.t >= e.t)) log[d] = clean(e); };
const trim = (log, today) => { for (const d of Object.keys(log)) if (+d < today - KEEP || +d > today + 3) delete log[d]; };
async function pull(ctx) {
  const r = await fetch(CHANNEL + "/json?poll=1&since=all");
  if (!r.ok) throw new Error("Sync " + r.status);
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
  if (!(Number.isInteger(day) && day >= today - 3 && day <= today)) return;
  try { await pull(ctx); } catch { }
  const e = { w: false, km: null, min: null, ...ctx.state.log[day] };
  fn(e); e.t = Math.max(Date.now(), (ctx.state.log[day]?.t ?? 0) + 1);
  ctx.state.log[day] = e;
  await push(ctx);
}

widget = {
  initialState: { log: {}, pick: {}, dirty: false },
  refreshMinutes: 30,
  async load(ctx) { await pull(ctx); },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    pick(ctx, a) { const today = dayOf(ctx.now, ctx.timeZone); if (Number.isInteger(a?.day) && a.day >= today - 3 && a.day <= today) ctx.state.pick[ctx.size] = { day: a.day, on: today }; },
    async toggle(ctx, a) { await change(ctx, a?.day, e => { e.w = typeof a.value === "boolean" ? a.value : !e.w; }); },
    async log(ctx, a) { const v = parse(a?.text ?? ""); await change(ctx, a?.day ?? dayOf(ctx.now, ctx.timeZone), e => { e.w = true; if (v.km != null) e.km = v.km; if (v.min != null) e.min = v.min; }); },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["pick", "log", "refresh"] },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), R = W - 2 * E, log = ctx.state.log ?? {};
    const today = dayOf(ctx.now, ctx.timeZone), days = daysFrom(today - 3, 7);
    const p = ctx.state.pick?.[f], sel = p?.on === today && p.day >= today - 3 && p.day <= today ? p.day : today;
    const e = log[sel], done = !!e?.w, name = nameOf(sel, today), two = R < 130, flat = f === "wide" && H < 160, low = H < 180;
    const state = done ? "Faite" : sel === today ? "À faire" : "Pas faite", detailOf = lines => (done ? facts(e, lines ? "\n" : " · ") : ""), detail = detailOf(two);
    const lbl = say(f === "tall" && R < 120 ? cap(short(sel)) + " " + partsOf(sel).n : f === "small" || f === "tall" || R < 200 ? name : "Balade · " + name, 15, Normal, K.soft, M.weight(1));
    const heroT = (room, most) => say(state, heroSize("Pas faite", room, most), Bold, K.ink);   // 1 size for the 3 words: nothing moves
    const refresh = IconButton(M.size(20).requiredSize(32), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { tint: K.soft, contentDescription: "Actualiser" }));
    const tickD = Box((done ? M.size(40).clip(CircleShape).background(K.accent) : M.size(40).clip(CircleShape).border(2, K.accent, CircleShape)).toggleable(done, action("toggle", { day: sel }), { role: Role.Checkbox }).semantics({ contentDescription: (done ? "Balade faite, " : "Balade pas faite, ") + name.toLowerCase() }),
      { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(20), { tint: K.onAccent, bold: true }) : null);
    // The chosen day's km and time; a tap opens the sheet to note them.
    const note = w => { const lines = w < 160, text = detailOf(lines); return Row(M.fillMaxWidth().heightIn({ min: 32 }).clip(RoundedCornerShape(8)).clickable(action("log", { day: sel })), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) },
      Icon("edit", M.size(20), { tint: K.soft, contentDescription: "Noter, " + name.toLowerCase() }), say(text || "km et durée", 15, Normal, text ? K.ink : K.soft, M.weight(1), { maxLines: 2, minLines: lines ? 2 : 1 })); };
    // A day: its paw, lit when the walk is done.
    const paw = (day, s) => symbol("paw", s, [log[day]?.w ? K.accent : day > today ? K.box : K.track]);
    const says = day => nameOf(day, today) + ", " + (day > today ? "à venir" : log[day]?.w ? "faite" : "pas faite");
    const sp = R >= 7 * 36 ? E : 8, cellW = (W - 2 * sp) / 7;
    const kmOf = (day, unit) => { const x = log[day]; return x?.w && x.km != null ? NUM.format(x.km) + (unit ? " km" : "") : ""; };
    const cell = (day, s, words, km) => {
      const base = M.weight(1).heightIn({ min: 32 }).clip(RoundedCornerShape(12)).background(day === sel ? K.box : Color.Transparent);
      return Column((day > today ? base : base.selectable(day === sel, action("pick", { day }))).padding({ vertical: 6 }).semantics({ contentDescription: says(day) }), { horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4, Alignment.CenterVertically) },
        words ? say(short(day), 13, day === today ? Bold : Normal, day === today ? K.ink : K.soft) : null,
        paw(day, s),
        km ? say(kmOf(day, cellW >= 56) || " ", 13, Normal, K.soft, kmOf(day) ? M : M.alpha(0)) : null);
    };
    const strip = (s, words, km) => Row(M.fillMaxWidth().padding({ horizontal: sp }), days.map(d => cell(d, s, words, km)));
    const top = Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, lbl, refresh);
    const root = body => Surface({ color: K.ground, contentColor: K.ink }, body);

    if (f === "small") return root(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth(), lbl), heroT(R, 28),
      say(detail || " ", 15, Normal, K.soft, detail ? M : M.alpha(0), { maxLines: 2, minLines: two ? 2 : 1 }), Spacer(M.weight(1)),
      Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom }, paw(sel, R >= 130 && H >= 180 ? 52 : 44), Spacer(M.weight(1)), tickD)));
    if (flat) {
      const editD = FilledIconButton(M.size(40), { onClick: action("log", { day: sel }), colors: IconButtonDefaults.filledIconButtonColors({ containerColor: K.box, contentColor: K.ink }) }, Icon("edit", M.size(20), { contentDescription: "Noter, " + name.toLowerCase() }));
      return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.weight(1), say(name, 15, Normal, K.soft), heroT(R - 104, H < 90 ? 20 : 28), H >= 110 ? say(detail || " ", 15, Normal, K.soft, detail ? M : M.alpha(0)) : null), editD, tickD));
    }
    if (f === "tall") {
      const heroS = heroSize("Pas faite", R, 34), s = Math.min(72, R - 48);
      const room = H - 2 * E - (20 + 4 + heroS * 1.2 + (R < 160 ? 40 : 32) + 8 + s + 12) * Math.min(ctx.fontScale, 1.2);
      const k = Math.min(7, fits(room, 38, ctx)), past = k >= 7 ? 3 : Math.min(3, k - 1 - Math.min(3, Math.floor((k - 1) / 3))), shown = daysFrom(today - past, k);
      const dayRow = day => {
        const base = M.fillMaxWidth().heightIn({ min: 34 }).clip(RoundedCornerShape(12)).background(day === sel ? K.box : Color.Transparent);
        return Row((day > today ? base : base.selectable(day === sel, action("pick", { day }))).padding({ horizontal: 8 }).semantics({ contentDescription: says(day) }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
          paw(day, 20), say(R < 120 ? short(day) : short(day) + " " + partsOf(day).n, 15, day === today ? SemiBold : Normal, day > today ? K.soft : K.ink, M.weight(1)), R >= 130 && kmOf(day) ? say(kmOf(day, R >= 160), 15, Normal, K.soft) : null);
      };
      return root(Column(M.fillMaxSize().padding(E), top, Spacer(M.height(4)), heroT(R, 34), note(R), Spacer(M.height(8)),
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, tickD, Spacer(M.weight(1)), paw(sel, s)), Spacer(M.height(12)),
        Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, shown.map(dayRow))));
    }
    // wide and large: the head (state, km and time, big paw, tick), then the 7 days.
    const head = (most, s) => Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) },
      Column(M.weight(1), heroT(R - 56 - (s ? s + 8 : 0), most), note(R - 56 - (s ? s + 8 : 0))), s ? paw(sel, s) : null, tickD);
    if (f === "wide") return root(Column(M.fillMaxSize().padding({ vertical: E }), Column(M.padding({ horizontal: E }), top, Spacer(M.height(4)), head(low ? 20 : 28, low || R < 280 ? 0 : 72)),
      Spacer(M.weight(1)), strip(Math.min(low ? 22 : 30, Math.floor(cellW) - 10), !low, false)));
    // large: the 7 days with their km, the last 4 weeks as dots, the sums of the week.
    const week = daysFrom(today - 6, 7).map(d => log[d]).filter(x => x?.w);
    const kmSum = week.reduce((a, x) => a + (x.km ?? 0), 0), minSum = week.reduce((a, x) => a + (x.min ?? 0), 0);
    const sums = [week.length + (week.length > 1 ? " balades" : " balade"), kmSum ? NUM.format(Math.round(kmSum * 10) / 10) + " km" : null, minSum ? dur(minSum) : null].filter(Boolean).join(" · ");
    const big = H >= 340, s = Math.min(big ? 40 : 26, Math.floor(cellW) - 10), month = daysFrom(today - 27, 28).map(d => (log[d]?.w ? 1 : 0));
    const boxed = big && week.length > 0, cols = H >= 540 ? 7 : 14, dots = big && month.some(Boolean);
    const well = Column(M.fillMaxWidth().background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), { verticalArrangement: Arrangement.spacedBy(6) },
      say(sums, 15, SemiBold, K.ink, M, { maxLines: 2 }), say("7 derniers jours", 15, Normal, K.soft));
    return root(Column(M.fillMaxSize().padding({ vertical: E }),
      Column(M.padding({ horizontal: E }), top, Spacer(M.height(4)), head(big ? 34 : 28, big ? 72 : 0)), Spacer(M.height(12)), strip(s, true, cellW >= 40), Spacer(M.height(16)),
      Column(M.weight(1).padding({ horizontal: E }), { verticalArrangement: Arrangement.spacedBy(8) }, dots ? [say("4 dernières semaines", 15, Normal, K.soft),
        Dots(M.fillMaxWidth().semantics({ contentDescription: month.filter(Boolean).length + " balades en 4 semaines" }), { data: month, columns: cols, gap: 0.3, color: K.accent, today: 27 })] : null),
      boxed ? Column(M.padding({ horizontal: E, top: 12 }), well) : null));
  },
};
