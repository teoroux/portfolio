// ICONS. `Icon(name, {style, fill})` draws Phosphor Icons by their names ("arrow-up-right"), in a square of 1.2 x the font. No SF Symbols, no logos. The drawing is smaller than its square: font 17 beside words and in buttons, 20 in a tile. Find a name: `check.mjs --icons coffee rain`.
// STYLES. No `style`: lines, for controls and beside words; bold at weight semibold or more, also an inherited one ("bold" and "regular" force it). "fill": solid, for the on state, tiny sizes and busy ground. "duotone": thin lines over a pale shape, for things (sun, cup, pet) from font 17 on: take it where icons tell rows or cells apart, and for an empty state. The prop `fill` gives that shape a second color: the thing's own or the accent. Keep it far from the lines' color in both modes, as in `Icon("sun", {font: 28, style: "duotone", color: "#3A2A00", fill: "#FFC53D"})`; under white lines take a middle or deep tone. A tinted or clear Home Screen drops that color: never show a state by it. 1 style for the things of a widget, plus "fill" for on. plus, minus, x, check, checks and dots-three keep lines: fill and duotone put them in a box. fill does so with waves, chart-line and list-checks too, and puts snowflake on a disc.
// AN IDEA that you may use, not a rule: if the widget is about 1 thing that an icon shows well (a cat, a plant, a coffee, a race, a target), 1 duotone icon of it in 2 colors, font 40 to 56, can name the subject in the FIRST picture. Pick its place by the direction: beside the title, beside the number, in a corner, in a ring, on a badge or a stamp. Look the thing up with `--icons`. Leave it out where you draw the thing, or where the number or the manner needs the room.
// Actions: plus minus x check checks plus-circle x-circle check-circle circle play pause stop shuffle arrow-clockwise (refresh) arrow-counter-clockwise (reset) arrow-bend-up-left (undo) arrows-clockwise pencil-simple trash copy export (share) magnifying-glass gear-six dots-three
// Arrows: arrow-up arrow-down arrow-left arrow-right arrow-up-right arrow-square-out caret-up caret-down caret-left caret-right trend-up trend-down
// State: warning warning-circle info question prohibit seal-check lock lock-open eye eye-slash bell bell-slash cloud-slash (offline) star heart flag push-pin thumbs-up smiley crown target trophy lightning lightbulb fire sparkle
// Time, sky, place: clock timer alarm hourglass calendar sun sun-horizon moon moon-stars cloud cloud-sun cloud-rain cloud-snow cloud-fog cloud-lightning drop wind snowflake umbrella thermometer globe map-pin house buildings tree leaf mountains waves
// Things: envelope chat phone user users book-open note file folder list-checks gift ticket key coffee fork-knife pill barbell bed bicycle car train airplane person-simple-run paw-print plant credit-card wallet coins chart-bar chart-line gauge camera music-note headphones game-controller dice-five cake wrench broom brain
// 4 names draw another thing than in Phosphor: memory a brain, notification a bell, share an arrow out of a box, book an open book. Names in older widgets (add, starFilled) still work. Weather in 2 or 3 colors: `skyGlyph` of parts.js, not mixed with the cloud icons. If no icon shows the thing: draw it, say it in a word, or leave it out: no icon of another meaning, no emoji in its place. A thin icon over 40 pt is no hero: take duotone or fill, or draw it.

// 1. FUNCTIONS. Copy into widget.js only those that you use, as they are, with those that they call. x, y, w, h, d, r are points from the top left. A part with x and y goes into pin(...).
// PARTS. Copy the ones that you need, as they are. x, y, w, h, d are points from the top left of the widget. A part with x and y goes into pin(...).
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const pin = (...kids) => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading" }, kids);
const box = (x, y, w, h, ...kids) => ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", offset: { x, y } }, kids);   // a part with its own 0...1 room for Paths
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;                                       // the same chance at each render
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
// system(): the parts of TYPE AND GRID in 1 palette, each color a {light, dark} pair or 1 value. With no argument: the white card. root: the props of the root. t: a text in the ink, second: in gray. hero: a value under its label. pair: a title over its gray line. chip: a value on a flat sign. tile: an icon on a plate. box: a group on the well color. main and quiet take o.icon and o.font. round: a button with only an icon. Its code is in the example.
// DATES AND COUNTS. Do not work out a date, a count of days, a streak or the moon anew: copy these, as they are. The first 5 (DAY, dayAt, FORMATS and formatOf, dayOf, partsOf) go with each of the others.
// A day is a whole number here: the count of calendar days since Jan 1 1970. Days add and subtract as numbers, with no hours, no zone and no change of the clocks between them. dayAt, dayOf, nextOccurrence and nextWeekday give such a day.
// now is ctx.now and zone is ctx.timeZone, each time. when: ms, seconds (as many APIs send them), a Date, a day, or a text of an API ("2026-11-30", "2026-11-30T18:00": the day as it stands there. With "Z" or "+01:00" at its end: that moment, in the zone).
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);                                        // calendar days: 0 is today, 1 is tomorrow, below 0 is past
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const nextOccurrence = (month, n, now, zone) => { const today = dayOf(now, zone), year = partsOf(today).year; for (let y = year; y <= year + 8; y++) { const day = dayAt(y, +month, +n); if (day >= today && partsOf(day).n === +n) return day; } return undefined; };   // a birthday, a holiday: today counts. Feb 29 waits for a leap year. Feb 30: undefined
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };   // today counts
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
// For `timeline`: 1 picture ahead at the start of each of the next n days, by the iPhone's own clock and zone. No code runs by itself at midnight. With `refreshMinutes: 720` the list is made anew long before it ends, and each entry costs memory and time, so 3 are enough: timeline(ctx) { return midnights(ctx.now); }
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };   // ISO 8601
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
// markOf(day): true (or 1, or a time) when the day is done, false when it has failed, undefined when it has no mark. Today with no mark is still open and does not end the streak. Today failed gives 0. The count stops at the first day that is not done, and after 10 years.
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));   // the % for the words, rounded. 100 only when all is done, 0 only when nothing is. The bar takes part / whole

// 2. THE EXAMPLE for your build. Take its build and its finish (type, gaps, parts, calm), not its colors. For the very same subject keep its motif too.
// EXAMPLE, level 3. Build: a question with a yes or no, from data. The request: "make me a widget: should i bike to work today? look at rain and wind for Amsterdam in the morning and around 6pm and give a yes / no / meh"
// Motif: a road sign, 1 flat block, holds the verdict: ONE word under its day. A sentence says why, the colors follow the verdict. Learn: `system` with a palette for each verdict, the conclusion first and the data after it, bars of 8 pt on a track, large adds the hours between the 2 rides as 13 capsules, a fixed place's times in its own zone.
// widget.json: "updates": [{"kind": "poll", "origin": "inferred", "minutes": 60}]
// look: {"idea":"Should I bike to work today","hero":"ONE word: Yes, Meh or No, on a road sign","verdict":"Yes / Meh / No","archetype":"headline","palette":"meaning: flat lime, marigold or sky, a deep sign","type":"rounded"}
const CITY = { name: "Amsterdam", lat: 52.37, lon: 4.9, zone: "Europe/Amsterdam" }, RIDES = [{ label: "Morning", hour: 8 }, { label: "Evening", hour: 18 }];
// 1 line of the palettes: ground, well, ink, gray, accent, light / dark.
const pal = s => { const c = s.match(/#\w+/g), [ground, well, ink, gray, accent] = [0, 1, 2, 3, 4].map(i => ({ light: c[i], dark: c[i + 5] })); return { ground, well, ink, gray, accent }; };
const LOOKS = { Yes: { ...pal("#D4F25A #BFE03C #1A2600 #475716 #17501F / #161C0A #25300F #F1FBCB #99A27E #D4F25A"), says: "Dry and calm both ways." },
  Meh: pal("#FFC93C #FFB71A #2A1C00 #5D460E #1D1A16 / #1C1710 #2E2514 #FFF3D0 #A0977F #FFC93C"), No: pal("#9FD6FF #7FC4F8 #06243D #254864 #0A4FB5 / #0B3050 #0F4170 #EAF6FF #A3B7C7 #7CC8FF") };
const grade = r => (r.rain >= 60 || r.mm >= 1 || r.wind >= 38 ? 2 : r.rain >= 35 || r.wind >= 25 ? 1 : 0);   // 0 fine, 1 so-so, 2 bad
const why = r => (r.rain >= 35 || r.mm >= 1 ? "rain" : "wind");
// from parts.js, as it is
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

widget = {
  layout: 2,
  initialState: { am: null, pm: null, rain: [], day: "" },
  refreshMinutes: 60,
  async load(ctx) {
    const d = await (await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + CITY.lat + "&longitude=" + CITY.lon + "&hourly=precipitation_probability,precipitation,wind_speed_10m&forecast_days=2&timezone=" + encodeURIComponent(CITY.zone) + "&timeformat=unixtime&wind_speed_unit=kmh")).json();
    const local = t => new Date((t + d.utc_offset_seconds) * 1000), today = local(ctx.now / 1000), late = today.getUTCHours() >= 19, want = new Date(today.getTime() + (late ? 86400000 : 0)).getUTCDate();   // after 7 PM: tomorrow
    const at = hour => d.hourly.time.findIndex(t => local(t).getUTCDate() === want && local(t).getUTCHours() === hour);
    [ctx.state.am, ctx.state.pm] = RIDES.map(r => { const i = at(r.hour); return i < 0 ? null : { ...r, rain: d.hourly.precipitation_probability[i], mm: d.hourly.precipitation[i], wind: d.hourly.wind_speed_10m[i] }; });
    ctx.state.rain = Array.from({ length: 13 }, (_, k) => d.hourly.precipitation_probability[at(7 + k)] ?? 0);   // 7 AM to 7 PM
    ctx.state.day = late ? "Tomorrow" : "Today";
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, rides = [ctx.state.am, ctx.state.pm].filter(Boolean), xl = f === "extraLarge", LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const worst = rides.length < 2 ? 2 : Math.max(...rides.map(grade)), verdict = ["Yes", "Meh", "No"][worst], look = LOOKS[verdict], bad = rides.filter(r => grade(r) === worst);
    const { t, second, root: base } = system(look), root = { ...base, design: "rounded", align: "leading", spacing: 0 }, gap = Spacer({ minLength: 8 });
    const ON = { color: look.ground }, SIGN = { align: "leading", spacing: 0, padding: 12, background: look.accent, cornerRadius: 16, margin: -4 }, bike = (font, o) => Icon("bicycle", { font, ...ON, style: "bold", margin: -6, ...o });
    if (rides.length < 2) return VStack(root, VStack({ ...SIGN, ...FULL, background: look.well }, bike(Math.min(W, H) / 3, { color: look.accent, ...FULL }), t(ctx.loadError ? "No forecast" : "Asking the sky", W > 200 ? 15 : 13, "semibold", LEFT)));
    const says = worst === 0 ? look.says : (bad.length === 2 ? (why(bad[0]) === "rain" ? "Rain" : "Wind") + " both ways." : (why(bad[0]) === "rain" ? "Rain" : "Wind") + " on the way " + (bad[0].hour < 12 ? "in." : "home."));
    const mph = ctx.units.system !== "metric", wind = r => Math.round(mph ? r.wind / 1.609 : r.wind) + (mph ? " mph" : " km/h");
    const med = f === "medium", size = med ? 13 : 15, wide = xl ? W - 40 : (W - (med ? 176 : 64)) / 2, day = t(ctx.state.day, 15, "semibold", ON), word = font => t(verdict, font, "bold", { ...ON, ...LEFT });
    const top = (...side) => ZStack({ align: "leading", height: 122 }, VStack({ ...SIGN, width: 108, height: 130 }, bike(40, { padding: { leading: 6 } }), Spacer(), day, word(34)), VStack({ spacing: 0, padding: { leading: 120 }, ...FULL }, side));
    // A ride: its name, 1 bar for the chance of rain, 2 numbers under it.
    const ride = r => VStack({ align: "leading", spacing: med ? 4 : 8, maxWidth: "infinity" },
      HStack({ spacing: med ? 4 : 8, maxWidth: "infinity" }, t(r.label, size, "semibold", LEFT), Icon(["check-circle", "warning-circle", "x-circle"][grade(r)], { label: ["Yes", "Meh", "No"][grade(r)], font: 17 })),
      ZStack({ align: "leading", height: 8, maxWidth: "infinity" }, Capsule({ fill: { color: look.ink, opacity: 0.15 }, height: 8, maxWidth: "infinity" }), Capsule({ fill: look.accent, height: 8, width: Math.max(8, wide * r.rain / 100) })),
      (med ? VStack : HStack)({ align: med ? "leading" : "center", spacing: 4, ...LEFT }, second(r.rain + "% rain", size, { monospacedDigit: true, ...LEFT }), second(wind(r), size, { monospacedDigit: true, fixedSize: true })));
    if (f === "small") return VStack(root, VStack({ ...SIGN, height: 70, padding: { horizontal: 12 } }, day, HStack({ spacing: 0 }, word(28), bike(40, { scale: 0.8 }))), Spacer({ minLength: 0 }),
      t(says, 13, "semibold", { lineLimit: 2, height: 35, maxWidth: "infinity", frameAlign: "bottomLeading" }),
      HStack({ spacing: 4, maxWidth: "infinity", padding: { top: 6 } }, rides.map(r => Capsule({ fill: look.accent, opacity: grade(r) === 0 ? 1 : grade(r) === 1 ? 0.6 : 0.3, height: 8, maxWidth: "infinity" }))));   // the 2 rides: full is fine, pale is bad
    const both = (xl ? VStack : HStack)({ spacing: med ? 16 : 24, maxWidth: "infinity" }, rides.map(ride));
    if (med) return VStack(root, top(t(says, 15, "semibold", LEFT), second(CITY.name, 13, { padding: { top: 6 }, ...LEFT }), gap, both));
    // The day between the 2 rides: the chance of rain for each hour, as 13 capsules. The rides are solid.
    const hours = VStack({ spacing: 8, maxWidth: "infinity" }, Chart({ type: "bar", data: ctx.state.rain.map((v, k) => ({ x: "h" + (7 + k), y: Math.max(4, v) })), color: look.accent, barWidth: 0.5, barRadius: "capsule", highlight: ["h8", "h18"], domain: [0, Math.max(60, ...ctx.state.rain)], xAxis: false, yAxis: false, height: H - (xl ? 384 : 290), maxWidth: "infinity", margin: { horizontal: -6 } }),
      HStack({ maxWidth: "infinity" }, second(ctx.units.hours === 12 ? "7 AM" : "7:00", 13), Spacer(), second("Chance of rain", 13), Spacer(), second(ctx.units.hours === 12 ? "7 PM" : "19:00", 13)));
    return VStack(root, top(second(CITY.name, 15, LEFT), Spacer({ minLength: 0 }), t(says, 20, "bold", { lineLimit: 3, ...LEFT })), gap, hours, gap, both);
  },
};
