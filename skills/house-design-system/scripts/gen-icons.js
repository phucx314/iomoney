// Exports the house icon set from the reference implementation (IOMoney src/shared/icons/glyphs.ts).
// Usage (from the IOMoney repo root):
//   node skills/house-design-system/scripts/gen-icons.js . skills/house-design-system
// Writes icons/svg/<name>.svg, icons/sprite.svg and icons/icons.json. Needs no packages.
//
// The app's theme "leaf" flourish on category icons is decoration and is left out. A few names
// that only made sense in the app are renamed (RENAME); icons.json keeps the original as `source`.
const fs = require("fs");
const path = require("path");

const [repo, out] = process.argv.slice(2);
const src = fs.readFileSync(path.join(repo, "src/shared/icons/glyphs.ts"), "utf8");

const RENAME = { "owed-to-me": "hand-receive", "owed-by-me": "hand-give", debt: "settle" };

/** Group for icons in the app's first, mixed section and for app-specific ones elsewhere. */
const GROUP = {
  actions: "add close check minus edit trash trash-forever save copy share open download upload swap more more-vertical undo refresh refresh-circle search filter filter-reset lock key play pause calculator backspace repeat",
  navigation: "chevron-down chevron-up chevron-left chevron-right arrow-up arrow-down list grid home",
  status: "check-circle check-done add-circle minus-circle arrow-up-circle arrow-down-circle info help warning alert star star-filled bell shield",
  communication: "call message mail note person people organization image folder document qr phone",
  data: "trending-up trending-down pulse chart-bar chart-pie analytics speedometer trophy award percent",
  appearance: "sun moon contrast palette settings sprout sparkles leaf flash water wifi",
  "domain: finance": "wallet receipt owed-to-me owed-by-me cash card banknote piggy-bank landmark hand-coins pricetag debt"
};
/** Section comments in glyphs.ts -> group, for icons not listed above. */
const SECTION = {
  "Category icons": "everyday",
  "Food & drink": "food & drink",
  Transport: "transport",
  "Home and bills": "home",
  "Shopping and personal": "shopping & personal",
  Health: "health",
  "Leisure and travel": "leisure & travel",
  "Family and social": "people & family",
  Money: "domain: finance"
};
const GROUP_ORDER = ["actions", "navigation", "status", "communication", "data", "appearance", "everyday", "food & drink", "transport", "home", "shopping & personal", "health", "leisure & travel", "people & family", "domain: finance"];
const groupOf = {};
for (const [g, names] of Object.entries(GROUP)) for (const n of names.split(" ")) groupOf[n] = g;

/** Extra search words. Name parts are always tags too. */
const TAGS = {
  add: "plus new create", close: "x dismiss cancel", check: "done tick ok confirm", minus: "remove subtract",
  edit: "pencil write change", trash: "delete bin remove", "trash-forever": "delete permanently", save: "disk store",
  copy: "duplicate", share: "send export", open: "external link", swap: "exchange switch transfer", more: "menu dots ellipsis",
  undo: "back revert", refresh: "reload sync", search: "find magnifier", filter: "funnel", lock: "secure private",
  key: "password access", calculator: "math", backspace: "erase delete", repeat: "recurring loop",
  list: "rows lines", grid: "apps tiles dashboard", home: "house", bell: "notification alert", shield: "security protect safe",
  info: "information about", help: "question support", warning: "caution triangle", alert: "error attention",
  star: "favorite important rating", call: "phone ring", message: "chat comment", mail: "email envelope",
  note: "memo text", person: "user profile account", people: "users group team contacts", organization: "company building",
  image: "photo picture", folder: "directory", document: "file page", qr: "code scan", "chart-bar": "graph statistics",
  "chart-pie": "graph share", analytics: "insights statistics", speedometer: "gauge performance", trophy: "win goal achievement",
  award: "badge medal", sun: "light day", moon: "dark night", contrast: "theme mode", palette: "color theme paint",
  settings: "gear preferences", sprout: "grow plant start", sparkles: "magic ai new", leaf: "nature eco",
  flash: "electricity power energy", water: "drop utility", wifi: "internet network", wallet: "money purse",
  receipt: "bill invoice", "owed-to-me": "receive incoming lend", "owed-by-me": "give outgoing borrow",
  cash: "money banknote", card: "credit payment", "piggy-bank": "savings", landmark: "bank institution",
  "hand-coins": "pay give money", pricetag: "price label tag", debt: "two-way exchange balance owe",
  "calendar-today": "date now current", restaurant: "food meal dining", cafe: "coffee drink",
  cart: "shopping basket buy", medical: "health hospital", school: "education graduation", gift: "present",
  "game-controller": "games play", airplane: "flight travel", briefcase: "work job", "bubble-tea": "drink",
  fuel: "gas petrol", parking: "car park", motorbike: "scooter", taxi: "cab ride", sofa: "furniture living",
  wrench: "repair tool fix", "washing-machine": "laundry", shirt: "clothes", scissors: "cut haircut", lipstick: "beauty makeup",
  laptop: "computer work", pill: "medicine", tooth: "dental", dumbbell: "fitness gym sport", film: "movie cinema",
  music: "song audio", book: "reading library", ball: "sport", suitcase: "travel luggage", bed: "hotel sleep",
  baby: "child kid", paw: "pet animal", "heart-hand": "charity donate care", party: "celebration event"
};

// --- parse: section per key, then the object literal itself ---
const sectionOf = {};
let section = "";
let inMap = false;
for (const line of src.split(/\r?\n/)) {
  if (line.startsWith("const glyphMap")) inMap = true;
  if (!inMap) continue;
  const c = line.match(/^  \/\/ (.+)$/);
  if (c) section = c[1].replace(/\s*\(.*\)$/, "").trim();
  const k = line.match(/^  "?([a-z0-9-]+)"?: \{/);
  if (k) sectionOf[k[1]] = section;
}
const start = src.indexOf("{", src.indexOf("const glyphMap"));
let depth = 0;
let end = start;
for (let i = start; i < src.length; i += 1) {
  if (src[i] === "{") depth += 1;
  else if (src[i] === "}") {
    depth -= 1;
    if (depth === 0) { end = i; break; }
  }
}
const glyphs = new Function("return (" + src.slice(start, end + 1) + ")")();

const n = (v) => +v.toFixed(2);
function shapes(g) {
  // Same drawing order as the app's <Icon>: fill, outline path, rects, circles, dots.
  const parts = [];
  if (g.fill) parts.push(`<path d="${g.fill}" fill="currentColor" stroke="none"/>`);
  if (g.d) parts.push(`<path d="${g.d}"/>`);
  for (const [x, y, w, h, r] of g.rects ?? []) parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}"/>`);
  for (const [cx, cy, r] of g.circles ?? []) parts.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`);
  for (const [cx, cy, r] of g.dots ?? []) parts.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="currentColor" stroke="none"/>`);
  return parts.join("");
}

const svgDir = path.join(out, "icons/svg");
fs.rmSync(svgDir, { recursive: true, force: true });
fs.mkdirSync(svgDir, { recursive: true });
const list = [];
const symbols = [];
for (const [source, g] of Object.entries(glyphs)) {
  const name = RENAME[source] ?? source;
  const group = groupOf[source] ?? SECTION[sectionOf[source]] ?? "everyday";
  const body = shapes(g);
  fs.writeFileSync(
    path.join(svgDir, `${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`
  );
  symbols.push(`<symbol id="ds-icon-${name}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${body}</g></symbol>`);
  const tags = [...new Set([...name.split("-"), ...(TAGS[source] ?? "").split(" ").filter(Boolean)])];
  list.push({ name, group, tags, ...(source !== name ? { source } : {}) });
}
list.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
fs.writeFileSync(
  path.join(out, "icons/sprite.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join("\n")}\n</svg>\n`
);
fs.writeFileSync(
  path.join(out, "icons/icons.json"),
  JSON.stringify(
    {
      _about: "House icon set: 24x24 grid, outline stroke (1.8 default), round caps and joins, color = currentColor. Generated by scripts/gen-icons.js from the reference implementation.",
      grid: 24,
      strokeWidth: 1.8,
      groups: GROUP_ORDER,
      count: list.length,
      icons: list
    },
    null,
    1
  ) + "\n"
);
const counts = {};
for (const i of list) counts[i.group] = (counts[i.group] ?? 0) + 1;
console.log("icons:", list.length, JSON.stringify(counts));
