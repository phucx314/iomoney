// Builds the component docs from scripts/docs-data-*.js, tokens.json and icons/.
// Usage (from the skill folder or anywhere): node scripts/build-docs.js [skillDir]
// Writes components/<id>.md, components/README.md and docs/index.html. Needs no packages.
// Run scripts/gen-tokens.js and scripts/gen-icons.js first when the reference app changed.
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.argv[2] ?? path.join(__dirname, ".."));
const specs = [...require("./docs-data-1"), ...require("./docs-data-2"), ...require("./docs-data-3")];
const tokens = JSON.parse(fs.readFileSync(path.join(root, "tokens.json"), "utf8"));
const icons = JSON.parse(fs.readFileSync(path.join(root, "icons/icons.json"), "utf8"));
const sprite = fs.readFileSync(path.join(root, "icons/sprite.svg"), "utf8");

const GROUPS = [
  ["Actions", "Things the user taps to act."],
  ["Inputs", "Controls that take or change a value."],
  ["Display", "Surfaces and pieces that show content."],
  ["Navigation", "Headers and moving between places."],
  ["Feedback", "Telling the user what happened or is happening."],
  ["Overlays", "Layers above the page."],
  ["Layout", "Page and form structure."]
];
const STATE_KEYS = ["default", "pressed", "focus", "disabled", "loading", "error", "selected"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const md = (s) => String(s).replace(/\|/g, "\\|");
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

for (const s of specs) {
  if (!GROUPS.some(([g]) => g === s.group)) throw new Error(`${s.id}: unknown group ${s.group}`);
}

// ---------------- components/*.md ----------------
const compDir = path.join(root, "components");
fs.rmSync(compDir, { recursive: true, force: true });
fs.mkdirSync(compDir, { recursive: true });

function pageMd(s) {
  const L = [];
  L.push(`# ${s.name}`, "", `**Group:** ${s.group} · [All components](README.md)`, "", s.summary, "");
  L.push("## When to use", "", ...s.use.map((x) => `- ${x}`), "", "## When not to use", "", ...s.avoid.map((x) => `- ${x}`), "");
  L.push("## Anatomy", "", ...s.anatomy.map((x) => `- ${x}`), "");
  L.push("## Variants", "", "| Variant | Description |", "|---|---|", ...s.variants.map(([a, b]) => `| ${md(a)} | ${md(b)} |`), "");
  if (s.sizes?.length) L.push("## Sizes", "", "| Size | Spec |", "|---|---|", ...s.sizes.map(([a, b]) => `| ${md(a)} | ${md(b)} |`), "");
  L.push("## States", "", "| State | Look and behaviour |", "|---|---|", ...STATE_KEYS.map((k) => `| ${k} | ${md(s.states[k] ?? "Not applicable.")} |`), "");
  L.push("## API", "", "Neutral props for any implementation (React Native names shown; map them to your stack).", "", "| Prop | Type | Default | Notes |", "|---|---|---|---|", ...s.props.map(([a, b, c, d]) => `| \`${md(a)}\` | \`${md(b)}\` | ${md(c)} | ${md(d)} |`), "");
  L.push("## Tokens", "", s.tokens.map((t) => `\`${t}\``).join(", "), "");
  L.push("## Accessibility", "", ...s.a11y.map((x) => `- ${x}`), "");
  L.push("## Do and don't", "", ...s.dos.map((x) => `- **Do:** ${x}`), ...s.donts.map((x) => `- **Don't:** ${x}`), "");
  L.push("## Web", "", "Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).", "", "```html", s.html, "```", "");
  L.push("## React Native", "", "```tsx", s.rn, "```", "");
  if (s.invented?.length) L.push("## Not from the reference app", "", "House defaults added here; the reference implementation has no such value:", "", ...s.invented.map((x) => `- ${x}`), "");
  L.push(`Reference: IOMoney ${s.source}.`, "");
  return L.join("\n");
}
for (const s of specs) fs.writeFileSync(path.join(compDir, `${s.id}.md`), pageMd(s));

const readme = ["# Components", "", `${specs.length} components. Every page has the same parts: when to use, anatomy, variants and sizes, states, API, tokens, accessibility, do/don't, web and React Native code.`, "", "Web: include `tokens.css`, `components.css` and the icon sprite. A browsable version with live demos is `docs/index.html`.", ""];
for (const [g, desc] of GROUPS) {
  readme.push(`## ${g}`, "", desc, "", "| Component | What it is |", "|---|---|");
  for (const s of specs.filter((x) => x.group === g)) readme.push(`| [${s.name}](${s.id}.md) | ${md(s.summary)} |`);
  readme.push("");
}
const invented = specs.filter((s) => s.invented?.length);
readme.push("## House defaults (not from the reference app)", "", "Each page lists these under \"Not from the reference app\". In short:", "", ...invented.map((s) => `- **${s.name}:** ${s.invented.join(" ")}`), "");
fs.writeFileSync(path.join(compDir, "README.md"), readme.join("\n"));

// ---------------- docs/index.html ----------------
const COLOR_GROUPS = [
  ["Canvas and surfaces", "background surface surfaceRaised surfaceSoft surfaceSunken control controlStrong"],
  ["Lines", "border borderStrong divider"],
  ["Text", "text subtle muted placeholder"],
  ["Accent and highlight", "accent accentStrong accentSoft onAccent highlight highlightSoft onHighlight"],
  ["Status", "positive positiveSoft negative negativeSoft neutral neutralSoft warning warningSoft info infoSoft tertiary tertiarySoft danger dangerSoft dangerText onSignal"],
  ["Selection", "selection segmentTrack segmentActive onSegmentActive"],
  ["Feature card", "heroStart heroEnd onHero onHeroMuted heroChip onHeroPositive onHeroNegative"],
  ["Tab bar", "tabBar tabBarBorder tabActive tabActiveBackground tabInactive"],
  ["Overlays and glass", "overlay confirmOverlay blurBackdrop frosted heroFrosted floatingSurface floatingBorder"],
  ["Misc", "fadeStart fadeEnd badgeRing shadow"]
];
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

function table(head, rows) {
  return `<div class="docs-table-wrap"><table class="docs-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function componentPage(s) {
  const frame = s.demoHeight ? ` style="height:${s.demoHeight}px"` : "";
  const states = s.statesDemo
    ? `<h3>States</h3><div class="docs-states">${s.statesDemo.map(([label, html]) => `<figure class="docs-state"><div class="docs-state__demo">${html}</div><figcaption>${esc(label)}</figcaption></figure>`).join("")}</div>`
    : "";
  return `<section class="docs-page" data-page="c-${s.id}" data-title="${esc(s.name)}">
<div class="docs-eyebrow">${esc(s.group)}</div>
<h1>${esc(s.name)}</h1>
<p class="docs-lead">${inline(s.summary)}</p>
<div class="docs-demo${s.demoHeight ? " docs-demo--overlay" : ""}"${frame}><div class="docs-demo__inner">${s.html}</div></div>
${states}
<div class="docs-two">
  <div><h3>When to use</h3><ul>${s.use.map((x) => `<li>${inline(x)}</li>`).join("")}</ul></div>
  <div><h3>When not to use</h3><ul>${s.avoid.map((x) => `<li>${inline(x)}</li>`).join("")}</ul></div>
</div>
<h3>Anatomy</h3><ul>${s.anatomy.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>
<h3>Variants</h3>${table(["Variant", "Description"], s.variants.map(([a, b]) => [`<b>${esc(a)}</b>`, inline(b)]))}
${s.sizes?.length ? `<h3>Sizes</h3>${table(["Size", "Spec"], s.sizes.map(([a, b]) => [`<b>${esc(a)}</b>`, inline(b)]))}` : ""}
<h3>States</h3>${table(["State", "Look and behaviour"], STATE_KEYS.map((k) => [`<b>${k}</b>`, inline(s.states[k] ?? "Not applicable.")]))}
<h3>API</h3>${table(["Prop", "Type", "Default", "Notes"], s.props.map(([a, b, c, d]) => [`<code>${esc(a)}</code>`, `<code>${esc(b)}</code>`, esc(c), inline(d)]))}
<h3>Tokens</h3><div class="docs-tokens">${s.tokens.map((t) => `<code>${esc(t)}</code>`).join(" ")}</div>
<h3>Accessibility</h3><ul>${s.a11y.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>
<div class="docs-two">
  <div class="ds-callout ds-callout--positive"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Do</div>${s.dos.map((x) => `<div class="ds-callout__text">${inline(x)}</div>`).join("")}</div></div>
  <div class="ds-callout ds-callout--negative"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Don't</div>${s.donts.map((x) => `<div class="ds-callout__text">${inline(x)}</div>`).join("")}</div></div>
</div>
<h3>Code</h3>
<div class="docs-code"><div class="docs-code__tabs"><button class="docs-code__tab is-on" data-tab="web">Web (HTML)</button><button class="docs-code__tab" data-tab="rn">React Native</button></div>
<pre data-pane="web"><code>${esc(s.html)}</code></pre><pre data-pane="rn" hidden><code>${esc(s.rn)}</code></pre></div>
${s.invented?.length ? `<h3>Not from the reference app</h3><ul class="docs-invented">${s.invented.map((x) => `<li>${inline(x)}</li>`).join("")}</ul>` : ""}
<p class="docs-source">Spec: <code>components/${s.id}.md</code> · Reference: IOMoney <code>${esc(s.source)}</code></p>
</section>`;
}

const sizes = tokens.typography.size;
const SPACE_USE = {
  xxs: "Hairline gaps: stat value to its label, tile chip gap",
  xs: "Icon to text in pills and tags; hint under a field; list-card top/bottom padding",
  label: "Field label to its control; small 6 gaps (chip icon gap, tab bar inner padding)",
  sm: "Button icon gap; chip wrap gap; stacked buttons; section header gap; group heading to its first field",
  md: "Between fields in a card; card children; gaps inside list rows; button row gap",
  inset: "Side padding of inputs, selects and chips; tile padding; menu rows",
  lg: "Screen side margin; card padding; list row padding (all four sides); between cards in a form; tab bar side padding",
  xl: "Sheet and dialog padding; feature-card padding",
  xxl: "Space above a section header",
  xxxl: "Large separations, empty pages",
  pageBottom: "Bottom padding of scroll pages under a floating tab bar",
  modalBottom: "Bottom padding of full-page modals with a sticky footer"
};
function spacingSection() {
  const scale = Object.entries(tokens.space);
  const rows = scale.map(([k, v]) => [`<code>space.${k}</code>`, `<span class="docs-space__cell"><b>${v}</b><span class="docs-space__bar" style="width:${v}px"></span></span>`, `<code>--ds-space-${kebab(k)}</code>`, esc(SPACE_USE[k] || "")]);
  const I = (n) => `<svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-${n}"/></svg>`;
  const gap = (v, label, kind = "gap") => `<div class="rh-sp rh-${kind}" style="height:var(--ds-space-${v})"><span class="rh-tag">${label}</span></div>`;
  const xgap = (v, label) => `<div class="rh-sp rh-gap rh-sp--x" style="width:var(--ds-space-${v})">${label ? `<span class="rh-tag">${label}</span>` : ""}</div>`;
  return `<h2 id="f-space">Spacing</h2>
<p class="docs-muted">A 4-based scale plus two named in-between steps (<code>label</code> 6 and <code>inset</code> 14). Components use these tokens only; never <code>calc()</code> or raw numbers.</p>
${table(["Token", "px", "CSS variable", "Used for"], rows)}
<h3 id="f-rhythm">Rhythm</h3>
<p class="docs-muted">Live, built from <code>components.css</code> with the real tokens. Colored bands are the spaces themselves.</p>
<div class="rh-legend"><span><i class="rh-margin"></i>margin between blocks</span><span><i class="rh-gap"></i>gap inside a block</span><span><i class="rh-pad"></i>padding</span></div>
<div class="rh-wrap">
  <figure class="rh-fig"><figcaption>Screen 360, form</figcaption>
  <div class="rh-screen">
    <span class="rh-side rh-side--l"><span class="rh-tag">16</span></span><span class="rh-side rh-side--r"><span class="rh-tag">16</span></span>
    ${gap("xxl", "24 above section header", "margin")}
    <div class="ds-section-header" style="margin:0"><div class="ds-section-header__titles"><h2 class="ds-section-header__title">New task</h2></div></div>
    ${gap("md", "12", "margin")}
    <section class="ds-card rh-card" style="gap:0"><span class="rh-tag rh-tag--pad">16 card padding</span>
      <div class="ds-field" style="gap:0"><label class="ds-field__label">Title</label>${gap("label", "6 label → control")}<input class="ds-input" placeholder="What needs doing?"></div>
      ${gap("md", "12 field → field")}
      <div class="ds-field" style="gap:0"><span class="ds-field__label">Due date</span>${gap("label", "6")}<button class="ds-select"><span class="ds-select__value">Fri, 11 Dec</span>${I("calendar")}</button></div>
    </section>
    ${gap("lg", "16 card → card", "margin")}
    <section class="ds-card rh-card"><label class="ds-check" style="min-height:0"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span><span class="ds-check__label">Remind me the day before</span></label></section>
    ${gap("lg", "16", "margin")}
    <div class="ds-btn-row" style="gap:0"><button class="ds-btn ds-btn--secondary">Cancel</button>${xgap("md", "12")}<button class="ds-btn ds-btn--primary">Save</button></div>
    ${gap("lg", "16", "margin")}
  </div></figure>
  <figure class="rh-fig"><figcaption>List row: padding 16 on every side, gaps 12</figcaption>
  <div class="rh-screen rh-screen--plain">
    <div class="ds-card ds-card--list">
      <div class="ds-row rh-row" style="gap:0">
        <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)">${I("note")}</span>${xgap("md", "")}
        <span class="ds-row__body"><span class="ds-row__title">Draft the weekly plan</span><span class="ds-row__meta"><span>Work</span><i class="ds-row__dot"></i><span>Due 14:00</span></span></span>${xgap("md", "")}
        <span class="ds-row__trail"><span class="ds-figure">45 min</span></span>
      </div>
      <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-3)">${I("book")}</span><span class="ds-row__body"><span class="ds-row__title">Read two chapters</span><span class="ds-row__meta"><span>Home</span></span></span><span class="ds-pill ds-pill--positive">Done</span></div>
    </div>
    <div class="rh-notes"><span><i class="rh-dot rh-dot--pad"></i><b>16</b> on top, bottom and both sides (row padding)</span><span><i class="rh-dot rh-gap"></i><b>12</b> between tile, text and trailing</span><span><b>3</b> title → meta; height = content + 32</span></div>
  </div></figure>
</div>`;
}
const EXAMPLES = tokens.paletteOrder.filter((id) => id !== tokens.defaultPalette);
const foundations = `<section class="docs-page" data-page="foundations" data-title="Foundations">
<div class="docs-eyebrow">Foundations</div><h1>Foundations</h1>
<p class="docs-lead">Colors follow the brand color and scheme chosen in the sidebar: the whole palette is computed from that one color with the same recipe as <code>scripts/make-palette.js</code>. Values are read live from the page.</p>
<h2 id="f-brand">Brand palette</h2>
<div class="docs-two docs-two--top">
  <div class="ds-card"><h3 class="ds-card__title">For a new app</h3>
    <p style="margin:0;color:var(--ds-subtle)">Run the script with the app's brand color, include the CSS after <code>tokens.css</code> and set <code>data-palette</code> on <code>&lt;html&gt;</code>. Do not pick one of the reference app's palettes.</p>
    <pre class="docs-pre"><code>node scripts/make-palette.js #7C3AED --name myapp --out .</code></pre>
    <div class="ds-btn-row"><button class="ds-btn ds-btn--primary" id="copy-css"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-copy"/></svg><span class="ds-btn__label">Copy CSS for this color</span></button></div>
    <div class="docs-source" id="brand-notes"></div>
  </div>
  <div class="ds-card"><h3 class="ds-card__title">Contrast checks <span id="check-pill"></span></h3><div id="checks"></div></div>
</div>
<h2 id="f-colors">Color roles</h2>
${COLOR_GROUPS.map(([g, roles]) => `<h3>${g}</h3><div class="docs-swatches">${roles.split(" ").map((r) => `<div class="docs-swatch"><div class="docs-swatch__color" style="background:var(--ds-${kebab(r)})"></div><div class="docs-swatch__name">${r}</div><div class="docs-swatch__value" data-var="--ds-${kebab(r)}"></div></div>`).join("")}</div>`).join("")}
<h3>Label palette</h3><div class="docs-swatches">${Array.from({ length: 10 }, (_, i) => `<div class="docs-swatch"><div class="docs-swatch__color" style="background:var(--ds-label-${i + 1})"></div><div class="docs-swatch__name">label-${i + 1}</div><div class="docs-swatch__value" data-var="--ds-label-${i + 1}"></div></div>`).join("")}</div>
<h2 id="f-type">Typography</h2>
<div class="ds-card">${Object.entries(sizes).reverse().map(([k, v]) => `<div class="docs-type"><span class="docs-type__meta">${k} · ${v}px</span><span style="font-size:${v}px;font-weight:${["hero", "display", "heading", "title"].includes(k) ? 800 : k === "caption" ? 700 : 500};${["hero", "display", "heading", "title"].includes(k) ? "font-family:var(--ds-font-display);letter-spacing:var(--ds-tracking-tight)" : ""}">${k === "hero" ? '<span class="ds-figure">12,480</span>' : k === "caption" ? '<span style="text-transform:uppercase;letter-spacing:var(--ds-tracking-wide)">Caption label</span>' : "The quick brown fox jumps"}</span></div>`).join("")}</div>
<div class="docs-weights">${[400, 500, 600, 700, 800].map((w) => `<span style="font-weight:${w}">Aa ${w}</span>`).join("")}</div>
${spacingSection()}
<h2 id="f-radius">Radius</h2>
<div class="docs-radii">${Object.keys(tokens.radius).map((k) => `<div class="docs-radius"><div class="docs-radius__box" style="border-radius:var(--ds-radius-${k})"></div><div class="docs-swatch__name">${k}</div><div class="docs-swatch__value" data-var="--ds-radius-${k}"></div></div>`).join("")}</div>
<h2 id="f-shadow">Shadows</h2>
<div class="docs-radii">${["card", "raised", "floating"].map((k) => `<div class="docs-radius"><div class="docs-radius__box" style="background:var(--ds-surface);box-shadow:var(--ds-shadow-${k});border-radius:var(--ds-radius-card)"></div><div class="docs-swatch__name">${k}</div></div>`).join("")}</div>
<h2 id="f-size">Sizes</h2>
${table(["Token", "px"], Object.entries(tokens.sizing).map(([k, v]) => [`<code>${k}</code>`, v]))}
<h2 id="f-examples">Examples from the reference app</h2>
<p class="docs-muted">Hand-made palettes from IOMoney, kept as examples of how far a palette can go (decorative moods, seasonal themes, a serif display face). They are not defaults and not choices for a new app: make your own from your brand color.</p>
<div class="docs-examples">${EXAMPLES.map((id) => `<button class="ds-chip" data-example="${id}"><span class="ds-chip__label">${esc(tokens.palettes[id].name)}</span></button>`).join("")}<button class="ds-chip ds-chip--suggestion" data-example=""><span class="ds-chip__label">Back to brand color</span></button></div>
</section>`;

const iconGroups = icons.groups.filter((g) => icons.icons.some((i) => i.group === g));
const iconsPage = `<section class="docs-page" data-page="icons" data-title="Icons">
<div class="docs-eyebrow">Foundations</div><h1>Icons</h1>
<p class="docs-lead">${icons.count} line icons on a 24 grid, stroke follows the palette (<code>--ds-icon-stroke</code>), color is <code>currentColor</code>. Click an icon to copy its markup. Rules for drawing new ones: <code>icons/README.md</code>.</p>
<div class="docs-icon-tools">
  <label class="ds-search" style="flex:1"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-search"/></svg><input class="ds-search__input" id="icon-search" type="search" placeholder="Search icons (name, group, tag)"></label>
  <div class="ds-segmented__track" role="radiogroup" aria-label="Icon size" id="icon-size">${[18, 20, 24, 32].map((n) => `<button class="ds-segmented__item" role="radio" aria-checked="${n === 24}" data-size="${n}">${n}</button>`).join("")}</div>
</div>
<div id="icon-count" class="docs-source"></div>
${iconGroups.map((g) => `<div class="docs-icon-group" data-group="${esc(g)}"><h3>${esc(g)}</h3><div class="docs-icons">${icons.icons.filter((i) => i.group === g).map((i) => `<button class="docs-icon" data-name="${i.name}" data-search="${esc([i.name, g, ...i.tags].join(" "))}" title="${i.name}"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-${i.name}"/></svg><span>${i.name}</span></button>`).join("")}</div></div>`).join("")}
</section>`;

const overview = `<section class="docs-page" data-page="overview" data-title="Overview">
<div class="docs-eyebrow">House design system</div><h1>One visual language for every app</h1>
<p class="docs-lead">Calm, friendly and modern: an off-white or deep dark canvas, solid cards with soft tinted shadows, pill buttons, one rounded grotesque typeface and tabular figures for the numbers that matter. Bring the content from your product; take the style from here.</p>
<div class="docs-overview">
  <div class="ds-feature"><div class="ds-feature__label">Components</div><div class="ds-figure ds-feature__value">${specs.length}</div><div class="ds-feature__stats"><div class="ds-feature__stat"><div class="ds-feature__stat-head"><span class="ds-feature__stat-label">Icons</span></div><div class="ds-figure ds-feature__stat-value">${icons.count}</div></div><div class="ds-feature__stat"><div class="ds-feature__stat-head"><span class="ds-feature__stat-label">Color roles</span></div><div class="ds-figure ds-feature__stat-value">${Object.keys(tokens.palettes[tokens.defaultPalette].light.colors).length}</div></div></div><div class="ds-feature__foot">Any brand color, light and dark</div></div>
  <div class="ds-card"><h3 class="ds-card__title">Use it on the web</h3>
<pre class="docs-pre"><code>${esc(`<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
<!-- paste icons/sprite.svg once in <body>, then: -->
<button class="ds-btn ds-btn--primary">
  <svg class="ds-icon"><use href="#ds-icon-check"/></svg>
  <span class="ds-btn__label">Save</span>
</button>`)}</code></pre>
<div class="docs-source">Brand color: <code>node scripts/make-palette.js #hex --name app</code>, then <code>&lt;html data-palette="app"&gt;</code>; force a scheme with <code>data-scheme="dark"</code>.</div></div>
</div>
<h2>Components</h2>
${GROUPS.map(([g, d]) => `<h3>${g}</h3><p class="docs-muted">${d}</p><div class="docs-cards">${specs.filter((s) => s.group === g).map((s) => `<a class="ds-card docs-cardlink" href="#c-${s.id}"><b>${esc(s.name)}</b><span>${inline(s.summary)}</span></a>`).join("")}</div>`).join("")}
</section>`;

const nav = `<nav class="docs-nav" aria-label="Docs">
<a href="#overview">Overview</a>
<div class="docs-nav__group">Foundations</div>
<a href="#f-brand">Brand color</a>
<a href="#foundations">Colors and type</a>
<a href="#f-space">Spacing and rhythm</a>
<a href="#f-examples">Reference-app examples</a>
<a href="#icons">Icons</a>
${GROUPS.map(([g]) => `<div class="docs-nav__group">${g}</div>${specs.filter((s) => s.group === g).map((s) => `<a href="#c-${s.id}">${esc(s.name)}</a>`).join("")}`).join("\n")}
</nav>`;

const PRESETS = [["Slate", ""], ["Blue", "#2563EB"], ["Violet", "#7C3AED"], ["Orange", "#EA580C"], ["Rose", "#E11D48"]];
const paletteCore = fs.readFileSync(path.join(__dirname, "palette-core.js"), "utf8");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>House design system</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Playfair+Display:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../tokens.css">
<link rel="stylesheet" href="../components.css">
<style>
/* Docs chrome, built from the same tokens. Generated by scripts/build-docs.js. */
html, body { margin: 0; }
body { display: grid; grid-template-columns: 272px 1fr; min-height: 100vh; }
.docs-side { position: sticky; top: 0; height: 100vh; overflow: auto; padding: 20px 16px 40px; border-right: 1px solid var(--ds-divider); background: var(--ds-surface); }
.docs-brand { display: flex; align-items: center; gap: 10px; font: 800 18px/22px var(--ds-font-display); margin-bottom: 16px; }
.docs-brand i { width: 32px; height: 32px; border-radius: 10px; background: var(--ds-hero-gradient); display: inline-block; }
.docs-controls { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
.docs-controls select { appearance: none; -webkit-appearance: none; }
.docs-nav { display: flex; flex-direction: column; gap: 1px; }
.docs-nav a { padding: 7px 12px; border-radius: 10px; color: var(--ds-subtle); text-decoration: none; font: 600 14px/18px var(--ds-font-sans); }
.docs-nav a:hover { background: var(--ds-surface-soft); }
.docs-nav a.is-on { background: var(--ds-accent-soft); color: var(--ds-accent); font-weight: 700; }
.docs-nav__group { margin: 14px 12px 4px; font: 700 11px/14px var(--ds-font-sans); text-transform: uppercase; letter-spacing: .6px; color: var(--ds-muted); }
.docs-main { min-width: 0; padding: 36px 48px 96px; }
.docs-page { display: none; max-width: 920px; }
.docs-page.is-on { display: block; }
.docs-page h1 { margin: 4px 0 8px; font: 800 34px/40px var(--ds-font-display); letter-spacing: -0.4px; }
.docs-page h2 { margin: 36px 0 12px; font: 800 24px/30px var(--ds-font-display); letter-spacing: -0.4px; }
.docs-page h3 { margin: 28px 0 10px; font: 800 18px/24px var(--ds-font-display); letter-spacing: -0.4px; }
.docs-page ul { margin: 0; padding-left: 20px; color: var(--ds-subtle); line-height: 22px; }
.docs-eyebrow { font: 700 11px/14px var(--ds-font-sans); text-transform: uppercase; letter-spacing: .6px; color: var(--ds-accent); }
.docs-lead { max-width: 680px; font-size: 16px; line-height: 24px; color: var(--ds-subtle); margin: 0 0 20px; }
.docs-muted { color: var(--ds-muted); margin: -4px 0 10px; }
.docs-demo { position: relative; transform: translateZ(0); overflow: hidden; border: 1px solid var(--ds-border); border-radius: 20px; background: var(--ds-background); padding: 24px; }
.docs-demo__inner { max-width: 360px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.docs-demo--overlay { padding: 0; }
.docs-demo--overlay .docs-demo__inner { max-width: 400px; height: 100%; position: relative; transform: translateZ(0); overflow: hidden; border-inline: 1px solid var(--ds-divider); }
.docs-states { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
.docs-state { margin: 0; padding: 16px; border: 1px solid var(--ds-border); border-radius: 16px; background: var(--ds-background); display: flex; flex-direction: column; gap: 10px; }
.docs-state__demo { min-height: 56px; display: flex; align-items: center; justify-content: center; }
.docs-state__demo > * { flex: 1; }
.docs-state__demo > .ds-icon-btn, .docs-state__demo > .ds-fab, .docs-state__demo > .ds-pill-btn, .docs-state__demo > .ds-chip, .docs-state__demo > .ds-switch { flex: 0 0 auto; }
.docs-state figcaption { font: 700 11px/14px var(--ds-font-sans); text-transform: uppercase; letter-spacing: .6px; color: var(--ds-muted); text-align: center; }
.docs-two { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 8px; }
.docs-two .ds-callout { margin-top: 20px; }
.docs-two .ds-callout__text + .ds-callout__text { margin-top: 6px; }
/* Wide tables scroll inside their own box on narrow screens, never the whole page. */
.docs-table-wrap { max-width: 100%; overflow-x: auto; border-radius: 16px; }
.docs-table { width: 100%; border-collapse: collapse; background: var(--ds-surface); border: 1px solid var(--ds-border); border-radius: 16px; overflow: hidden; font-size: 14px; }
.docs-table th { text-align: left; padding: 10px 14px; background: var(--ds-surface-soft); font: 700 12px/16px var(--ds-font-sans); color: var(--ds-subtle); }
.docs-table td { padding: 10px 14px; border-top: 1px solid var(--ds-divider); vertical-align: top; color: var(--ds-text); line-height: 20px; }
.docs-page code { font: 500 12.5px/18px ui-monospace, "Cascadia Code", Consolas, monospace; background: var(--ds-surface-soft); border: 1px solid var(--ds-border); border-radius: 6px; padding: 1px 5px; }
.docs-tokens { display: flex; flex-wrap: wrap; gap: 6px; }
.docs-code { border: 1px solid var(--ds-border); border-radius: 16px; overflow: hidden; background: var(--ds-surface); }
.docs-code__tabs { display: flex; gap: 4px; padding: 6px; border-bottom: 1px solid var(--ds-divider); background: var(--ds-surface-soft); }
.docs-code__tab { border: 0; background: transparent; padding: 6px 12px; border-radius: 999px; font: 700 13px var(--ds-font-sans); color: var(--ds-subtle); cursor: pointer; }
.docs-code__tab.is-on { background: var(--ds-surface); color: var(--ds-accent); box-shadow: var(--ds-shadow-card); }
.docs-code pre, .docs-pre { margin: 0; padding: 16px; overflow: auto; max-height: 420px; }
.docs-code pre code, .docs-pre code { background: none; border: 0; padding: 0; white-space: pre; }
.docs-pre { background: var(--ds-surface-soft); border-radius: 12px; }
.docs-invented li { color: var(--ds-tertiary); }
.docs-source { margin-top: 20px; color: var(--ds-muted); font-size: 13px; }
.docs-swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 12px; }
.docs-swatch__color { height: 64px; border-radius: 14px; border: 1px solid var(--ds-border); }
.docs-swatch__name { margin-top: 6px; font: 700 12px/16px var(--ds-font-sans); }
.docs-swatch__value { font: 500 11px/14px ui-monospace, Consolas, monospace; color: var(--ds-muted); }
.docs-type { display: flex; align-items: baseline; gap: 16px; padding: 6px 0; border-bottom: 1px solid var(--ds-divider); }
.docs-type:last-child { border-bottom: 0; }
.docs-type__meta { width: 130px; flex-shrink: 0; font: 600 12px var(--ds-font-sans); color: var(--ds-muted); }
.docs-weights { display: flex; gap: 24px; margin-top: 12px; font-size: 22px; }
.docs-space { display: flex; align-items: center; gap: 16px; padding: 4px 0; }
.docs-space__bar { height: 14px; border-radius: 4px; background: var(--ds-accent); }
.docs-radii { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 20px; }
.docs-radius__box { height: 84px; background: var(--ds-accent-soft); border: 1px solid var(--ds-border); }
.docs-icon-tools { display: flex; gap: 12px; align-items: center; position: sticky; top: 0; z-index: 2; padding: 8px 0; background: var(--ds-background); }
.docs-icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.docs-icon { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 6px 10px; border: 1px solid var(--ds-border); border-radius: 14px; background: var(--ds-surface); color: var(--ds-text); cursor: pointer; font: 600 11px/14px var(--ds-font-sans); }
.docs-icon span { color: var(--ds-muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.docs-icon[hidden], .docs-icon-group[hidden], .docs-code pre[hidden] { display: none; }
.docs-icon:hover { border-color: var(--ds-accent); color: var(--ds-accent); }
.docs-icon.is-copied { background: var(--ds-accent-soft); }
.docs-icons .ds-icon { width: var(--docs-icon-size, 24px); height: var(--docs-icon-size, 24px); }
.docs-overview { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); gap: 16px; align-items: start; }
.docs-overview > * { min-width: 0; }
.docs-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.docs-cardlink { text-decoration: none; color: var(--ds-text); gap: 4px; }
.docs-cardlink span { color: var(--ds-muted); font-size: 13px; line-height: 18px; }
.docs-cardlink:hover { border-color: var(--ds-accent); }
.docs-brand-input { display: flex; gap: 8px; }
.docs-brand-input input[type="color"] { width: 48px; height: 48px; padding: 0; border: 1px solid var(--ds-border); border-radius: var(--ds-radius-lg); background: none; cursor: pointer; flex-shrink: 0; }
.docs-brand-input input[type="color"]::-webkit-color-swatch-wrapper { padding: 4px; }
.docs-brand-input input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 10px; }
.docs-presets { display: flex; flex-wrap: wrap; gap: 6px; }
.docs-presets .ds-chip { min-height: 30px; padding: 0 10px; font-size: 12px; }
.docs-dot { width: 10px; height: 10px; border-radius: 999px; background: var(--sw, #0F766E); flex-shrink: 0; }
.docs-check-link { text-decoration: none; }
.docs-two--top { align-items: start; }
.docs-chk { display: inline-grid; place-items: center; width: 30px; height: 22px; border-radius: 6px; margin-right: 8px; font-weight: 800; font-size: 12px; border: 1px solid var(--ds-border); vertical-align: middle; }
#checks { max-height: 420px; overflow: auto; }
.docs-examples { display: flex; flex-wrap: wrap; gap: 8px; }
.docs-space__bar { display: inline-block; height: 14px; border-radius: 4px; background: var(--ds-accent); }
.rh-legend { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 12px; font: 600 13px var(--ds-font-sans); color: var(--ds-subtle); }
.rh-legend span { display: inline-flex; align-items: center; gap: 6px; }
.rh-legend i { width: 18px; height: 12px; border-radius: 3px; display: inline-block; }
.rh-wrap { display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start; }
.rh-fig { margin: 0; }
.rh-fig figcaption { font: 700 11px/14px var(--ds-font-sans); text-transform: uppercase; letter-spacing: .6px; color: var(--ds-muted); margin-bottom: 8px; }
.rh-screen { position: relative; width: 360px; box-sizing: border-box; padding: 0 var(--ds-space-lg); background: var(--ds-background); border: 1px solid var(--ds-border); border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; }
.rh-screen--plain { padding-top: 16px; padding-bottom: 16px; gap: 12px; }
.rh-margin, i.rh-margin { background: color-mix(in srgb, var(--ds-tertiary) 22%, transparent); }
.rh-gap, i.rh-gap { background: color-mix(in srgb, var(--ds-warning) 34%, transparent); }
i.rh-pad { background: color-mix(in srgb, var(--ds-info) 24%, transparent); }
.rh-side { position: absolute; top: 0; bottom: 0; width: var(--ds-space-lg); background: color-mix(in srgb, var(--ds-tertiary) 22%, transparent); display: flex; align-items: center; justify-content: center; }
.rh-side--l { left: 0; } .rh-side--r { right: 0; }
.rh-side .rh-tag { position: static; transform: none; }
.rh-sp { position: relative; flex-shrink: 0; }
.rh-sp--x { align-self: stretch; height: auto !important; }
.rh-tag { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); z-index: 2; padding: 1px 6px; border-radius: 999px; background: var(--ds-text); color: var(--ds-surface); font: 700 10px/13px var(--ds-font-sans); white-space: nowrap; pointer-events: none; }
.rh-sp--x .rh-tag { right: 50%; transform: translate(50%, -50%); }
.rh-card { position: relative; box-shadow: var(--ds-shadow-card), inset 0 0 0 var(--ds-space-lg) color-mix(in srgb, var(--ds-info) 24%, transparent); }
.rh-tag--pad { top: 1px; right: 16px; transform: none; background: var(--ds-info); color: var(--ds-on-signal); }
.rh-row { box-shadow: inset 0 var(--ds-space-lg) 0 0 color-mix(in srgb, var(--ds-info) 24%, transparent), inset 0 calc(-1 * var(--ds-space-lg)) 0 0 color-mix(in srgb, var(--ds-info) 24%, transparent), inset var(--ds-space-lg) 0 0 0 color-mix(in srgb, var(--ds-info) 24%, transparent), inset calc(-1 * var(--ds-space-lg)) 0 0 0 color-mix(in srgb, var(--ds-info) 24%, transparent); }
.rh-dot { display: inline-block; width: 12px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: middle; }
.rh-dot--pad { background: color-mix(in srgb, var(--ds-info) 24%, transparent); }
.docs-space__cell { display: inline-flex; align-items: center; gap: 10px; }
.rh-notes { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--ds-subtle); }
@media (max-width: 860px) {
  body { grid-template-columns: 1fr; }
  .docs-side { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--ds-divider); }
  .docs-nav { display: none; }
  .docs-main { padding: 20px 16px 80px; }
  .docs-two, .docs-overview { grid-template-columns: 1fr; }
}
</style>
</head>
<body class="ds-root">
${sprite.replace("<svg ", '<svg aria-hidden="true" ')}
<aside class="docs-side">
  <div class="docs-brand"><i></i>House design system</div>
  <div class="docs-controls">
    <div class="ds-field"><label class="ds-field__label" for="brand-hex">Brand color</label>
      <div class="docs-brand-input"><input type="color" id="brand-color" value="#0F766E" aria-label="Pick brand color"><input class="ds-input" id="brand-hex" value="Slate" spellcheck="false" autocomplete="off"></div>
      <div class="docs-presets">${PRESETS.map(([n, h]) => `<button class="ds-chip" data-brand="${h}"${h ? ` style="--sw:${h}"` : ""}><i class="docs-dot"></i><span class="ds-chip__label">${n}</span></button>`).join("")}</div>
      <a class="docs-check-link" href="#f-brand" id="check-summary"></a></div>
    <div class="ds-segmented"><span class="ds-field__label">Scheme</span><div class="ds-segmented__track" role="radiogroup" aria-label="Scheme" id="scheme">
      <button class="ds-segmented__item" role="radio" aria-checked="true" data-scheme="light">Light</button>
      <button class="ds-segmented__item" role="radio" aria-checked="false" data-scheme="dark">Dark</button>
      <button class="ds-segmented__item" role="radio" aria-checked="false" data-scheme="">System</button></div></div>
  </div>
  ${nav}
</aside>
<main class="docs-main">
${overview}
${foundations}
${iconsPage}
${specs.map(componentPage).join("\n")}
</main>
<script>
${paletteCore}
</script>
<script>
(() => {
  const root = document.documentElement;
  const pages = [...document.querySelectorAll(".docs-page")];
  const links = [...document.querySelectorAll(".docs-nav a")];
  function show() {
    const id = (location.hash || "#overview").slice(1);
    const anchor = document.getElementById(id);
    const page = document.querySelector('[data-page="' + id + '"]') || (anchor && anchor.closest(".docs-page")) || document.querySelector('[data-page="overview"]');
    pages.forEach((p) => p.classList.toggle("is-on", p === page));
    links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + page.dataset.page));
    document.title = page.dataset.title + " · House design system";
    if (anchor) anchor.scrollIntoView(); else window.scrollTo(0, 0);
    readValues();
  }
  function readValues() {
    const cs = getComputedStyle(root);
    document.querySelectorAll("[data-var]").forEach((el) => { el.textContent = cs.getPropertyValue(el.dataset.var).trim(); });
  }
  window.addEventListener("hashchange", show);
  const params = new URLSearchParams(location.search);
  // ---- brand color: the whole palette is computed in the page (same recipe as make-palette.js) ----
  const P = window.HousePalette;
  const hexIn = document.getElementById("brand-hex"), colorIn = document.getElementById("brand-color");
  let brand = "", generated = null, applied = [];
  const darkMq = matchMedia("(prefers-color-scheme: dark)");
  const effectiveScheme = () => root.dataset.scheme || (darkMq.matches ? "dark" : "light");
  function clearVars() { applied.forEach((k) => root.style.removeProperty(k)); applied = []; }
  function applyBrand() {
    clearVars();
    if (brand) {
      generated = P.make(brand);
      const v = P.vars(generated, effectiveScheme());
      for (const [k, x] of Object.entries(v)) if (k.startsWith("--")) { root.style.setProperty(k, x); applied.push(k); }
    } else generated = null;
    renderChecks();
    requestAnimationFrame(readValues);
  }
  function setBrand(hex) {
    delete root.dataset.palette;
    brand = /^#?[0-9a-f]{6}$/i.test(hex || "") ? (hex[0] === "#" ? hex : "#" + hex).toUpperCase() : "";
    hexIn.value = brand || "Slate";
    colorIn.value = brand || "#0F766E";
    document.querySelectorAll("[data-brand]").forEach((b) => b.classList.toggle("is-selected", (b.dataset.brand || "") === brand));
    applyBrand();
  }
  function renderChecks() {
    const box = document.getElementById("checks"), pill = document.getElementById("check-pill"), sum = document.getElementById("check-summary"), notes = document.getElementById("brand-notes");
    if (!generated) {
      box.innerHTML = '<p class="docs-muted">Slate is the hand-tuned default palette. Pick or type a brand color to generate and check a palette.</p>';
      pill.innerHTML = ""; sum.innerHTML = '<span class="ds-pill ds-pill--neutral">Default palette (Slate)</span>'; notes.textContent = ""; return;
    }
    const fails = generated.checks.filter((r) => !r.pass);
    const tone = fails.length ? "negative" : "positive";
    const label = (generated.checks.length - fails.length) + "/" + generated.checks.length + " contrast checks pass";
    pill.innerHTML = '<span class="ds-pill ds-pill--' + tone + '">' + label + "</span>";
    sum.innerHTML = '<span class="ds-pill ds-pill--' + tone + '">' + label + "</span>";
    notes.textContent = generated.notes.join(" ");
    box.innerHTML = '<div class="docs-table-wrap"><table class="docs-table"><thead><tr><th>Scheme</th><th>Pair</th><th>Ratio</th><th>Min</th></tr></thead><tbody>' + generated.checks.map((r) =>
      "<tr><td>" + r.scheme + '</td><td><span class="docs-chk" style="background:' + r.bg + ";color:" + r.fg + '">Aa</span>' + r.name + '</td><td><b style="color:var(--ds-' + (r.pass ? "positive" : "negative") + ')">' + r.ratio + "</b></td><td>" + r.min + "</td></tr>").join("") + "</tbody></table></div>";
  }
  hexIn.addEventListener("change", () => setBrand(hexIn.value.trim()));
  colorIn.addEventListener("input", () => setBrand(colorIn.value));
  document.querySelectorAll("[data-brand]").forEach((b) => b.addEventListener("click", () => setBrand(b.dataset.brand)));
  document.querySelectorAll("[data-example]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.example;
    if (!id) { setBrand(""); return; }
    brand = ""; clearVars(); generated = null; root.dataset.palette = id; hexIn.value = b.textContent + " (example)";
    document.querySelectorAll("[data-brand]").forEach((x) => x.classList.remove("is-selected"));
    renderChecks(); document.getElementById("check-summary").innerHTML = '<span class="ds-pill ds-pill--warning">Reference-app example</span>';
    requestAnimationFrame(readValues);
  }));
  document.getElementById("copy-css").addEventListener("click", (e) => {
    const name = "brand";
    const css = generated ? P.toCss(generated, name) : "/* Slate is the default in tokens.css; nothing to add. */";
    if (navigator.clipboard) navigator.clipboard.writeText(css).catch(() => {});
    const btn = e.currentTarget.querySelector(".ds-btn__label"); btn.textContent = "Copied"; setTimeout(() => { btn.textContent = "Copy CSS for this color"; }, 1200);
  });
  const scheme = document.getElementById("scheme");
  function setScheme(s) {
    if (s) root.dataset.scheme = s; else delete root.dataset.scheme;
    scheme.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.scheme === (s || ""))));
    applyBrand();
  }
  scheme.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setScheme(b.dataset.scheme); });
  darkMq.addEventListener("change", () => { if (!root.dataset.scheme) applyBrand(); });
  setScheme(params.has("scheme") ? params.get("scheme") : "light");
  setBrand(params.get("brand") ? "#" + params.get("brand").replace("#", "") : "");
  document.querySelectorAll(".docs-code").forEach((box) => box.addEventListener("click", (e) => {
    const t = e.target.closest(".docs-code__tab"); if (!t) return;
    box.querySelectorAll(".docs-code__tab").forEach((x) => x.classList.toggle("is-on", x === t));
    box.querySelectorAll("pre").forEach((p) => { p.hidden = p.dataset.pane !== t.dataset.tab; });
  }));
  const search = document.getElementById("icon-search");
  const count = document.getElementById("icon-count");
  function filterIcons() {
    const q = search.value.trim().toLowerCase();
    let n = 0;
    document.querySelectorAll(".docs-icon-group").forEach((g) => {
      let any = false;
      g.querySelectorAll(".docs-icon").forEach((i) => { const on = !q || i.dataset.search.includes(q); i.hidden = !on; if (on) { any = true; n++; } });
      g.hidden = !any;
    });
    count.textContent = n + " of ${icons.count} icons";
  }
  search.addEventListener("input", filterIcons);
  if (params.get("q")) search.value = params.get("q");
  filterIcons();
  document.getElementById("icon-size").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    document.querySelector('[data-page="icons"]').style.setProperty("--docs-icon-size", b.dataset.size + "px");
  });
  document.querySelectorAll(".docs-icon").forEach((b) => b.addEventListener("click", () => {
    const text = '<svg class="ds-icon"><use href="#ds-icon-' + b.dataset.name + '"/></svg>';
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    b.classList.add("is-copied"); setTimeout(() => b.classList.remove("is-copied"), 900);
  }));
  show();
})();
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/index.html"), html);
const counts = Object.fromEntries(GROUPS.map(([g]) => [g, specs.filter((s) => s.group === g).length]));
console.log("components:", specs.length, JSON.stringify(counts), "| icons:", icons.count);
