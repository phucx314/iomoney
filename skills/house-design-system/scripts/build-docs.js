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
  return `<table class="docs-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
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
const foundations = `<section class="docs-page" data-page="foundations" data-title="Foundations">
<div class="docs-eyebrow">Foundations</div><h1>Foundations</h1>
<p class="docs-lead">Colors follow the palette and scheme chosen in the sidebar. Values are read live from <code>tokens.css</code>.</p>
<h2 id="f-colors">Color roles</h2>
${COLOR_GROUPS.map(([g, roles]) => `<h3>${g}</h3><div class="docs-swatches">${roles.split(" ").map((r) => `<div class="docs-swatch"><div class="docs-swatch__color" style="background:var(--ds-${kebab(r)})"></div><div class="docs-swatch__name">${r}</div><div class="docs-swatch__value" data-var="--ds-${kebab(r)}"></div></div>`).join("")}</div>`).join("")}
<h3>Label palette</h3><div class="docs-swatches">${Array.from({ length: 10 }, (_, i) => `<div class="docs-swatch"><div class="docs-swatch__color" style="background:var(--ds-label-${i + 1})"></div><div class="docs-swatch__name">label-${i + 1}</div><div class="docs-swatch__value" data-var="--ds-label-${i + 1}"></div></div>`).join("")}</div>
<h2 id="f-type">Typography</h2>
<div class="ds-card">${Object.entries(sizes).reverse().map(([k, v]) => `<div class="docs-type"><span class="docs-type__meta">${k} · ${v}px</span><span style="font-size:${v}px;font-weight:${["hero", "display", "heading", "title"].includes(k) ? 800 : k === "caption" ? 700 : 500};${["hero", "display", "heading", "title"].includes(k) ? "font-family:var(--ds-font-display);letter-spacing:var(--ds-tracking-tight)" : ""}">${k === "hero" ? '<span class="ds-figure">12,480</span>' : k === "caption" ? '<span style="text-transform:uppercase;letter-spacing:var(--ds-tracking-wide)">Caption label</span>' : "The quick brown fox jumps"}</span></div>`).join("")}</div>
<div class="docs-weights">${[400, 500, 600, 700, 800].map((w) => `<span style="font-weight:${w}">Aa ${w}</span>`).join("")}</div>
<h2 id="f-space">Spacing</h2>
<div class="ds-card">${Object.entries(tokens.space).map(([k, v]) => `<div class="docs-space"><span class="docs-type__meta">${k} · ${v}</span><span class="docs-space__bar" style="width:${v}px"></span></div>`).join("")}</div>
<h2 id="f-radius">Radius</h2>
<div class="docs-radii">${Object.keys(tokens.radius).map((k) => `<div class="docs-radius"><div class="docs-radius__box" style="border-radius:var(--ds-radius-${k})"></div><div class="docs-swatch__name">${k}</div><div class="docs-swatch__value" data-var="--ds-radius-${k}"></div></div>`).join("")}</div>
<h2 id="f-shadow">Shadows</h2>
<div class="docs-radii">${["card", "raised", "floating"].map((k) => `<div class="docs-radius"><div class="docs-radius__box" style="background:var(--ds-surface);box-shadow:var(--ds-shadow-${k});border-radius:var(--ds-radius-card)"></div><div class="docs-swatch__name">${k}</div></div>`).join("")}</div>
<h2 id="f-size">Sizes</h2>
${table(["Token", "px"], Object.entries(tokens.sizing).map(([k, v]) => [`<code>${k}</code>`, v]))}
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
  <div class="ds-feature"><div class="ds-feature__label">Components</div><div class="ds-figure ds-feature__value">${specs.length}</div><div class="ds-feature__stats"><div class="ds-feature__stat"><div class="ds-feature__stat-head"><span class="ds-feature__stat-label">Icons</span></div><div class="ds-figure ds-feature__stat-value">${icons.count}</div></div><div class="ds-feature__stat"><div class="ds-feature__stat-head"><span class="ds-feature__stat-label">Palettes</span></div><div class="ds-figure ds-feature__stat-value">${tokens.paletteOrder.length}</div></div></div><div class="ds-feature__foot">Light and dark for every palette</div></div>
  <div class="ds-card"><h3 class="ds-card__title">Use it on the web</h3>
<pre class="docs-pre"><code>${esc(`<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="components.css">
<!-- paste icons/sprite.svg once in <body>, then: -->
<button class="ds-btn ds-btn--primary">
  <svg class="ds-icon"><use href="#ds-icon-check"/></svg>
  <span class="ds-btn__label">Save</span>
</button>`)}</code></pre>
<div class="docs-source">Palettes: <code>&lt;html data-palette="jungle"&gt;</code>; force a scheme with <code>data-scheme="dark"</code>.</div></div>
</div>
<h2>Components</h2>
${GROUPS.map(([g, d]) => `<h3>${g}</h3><p class="docs-muted">${d}</p><div class="docs-cards">${specs.filter((s) => s.group === g).map((s) => `<a class="ds-card docs-cardlink" href="#c-${s.id}"><b>${esc(s.name)}</b><span>${inline(s.summary)}</span></a>`).join("")}</div>`).join("")}
</section>`;

const nav = `<nav class="docs-nav" aria-label="Docs">
<a href="#overview">Overview</a>
<div class="docs-nav__group">Foundations</div>
<a href="#foundations">Colors, type, spacing</a>
<a href="#icons">Icons</a>
${GROUPS.map(([g]) => `<div class="docs-nav__group">${g}</div>${specs.filter((s) => s.group === g).map((s) => `<a href="#c-${s.id}">${esc(s.name)}</a>`).join("")}`).join("\n")}
</nav>`;

const paletteOptions = tokens.paletteOrder.map((id) => `<option value="${id}">${esc(tokens.palettes[id].name)}</option>`).join("");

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
.docs-overview { display: grid; grid-template-columns: 1fr 1.3fr; gap: 16px; align-items: start; }
.docs-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.docs-cardlink { text-decoration: none; color: var(--ds-text); gap: 4px; }
.docs-cardlink span { color: var(--ds-muted); font-size: 13px; line-height: 18px; }
.docs-cardlink:hover { border-color: var(--ds-accent); }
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
    <div class="ds-field"><label class="ds-field__label" for="palette">Palette</label>
      <div style="position:relative"><select class="ds-select" id="palette">${paletteOptions}</select><svg class="ds-icon ds-icon--18" style="position:absolute;right:14px;top:15px;pointer-events:none;color:var(--ds-muted)"><use href="#ds-icon-chevron-down"/></svg></div></div>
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
  const palette = document.getElementById("palette");
  function setPalette(id) { if (id && id !== "${tokens.defaultPalette}") root.dataset.palette = id; else delete root.dataset.palette; palette.value = id || "${tokens.defaultPalette}"; requestAnimationFrame(readValues); }
  palette.addEventListener("change", () => setPalette(palette.value));
  const scheme = document.getElementById("scheme");
  function setScheme(s) {
    if (s) root.dataset.scheme = s; else delete root.dataset.scheme;
    scheme.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.scheme === (s || ""))));
    requestAnimationFrame(readValues);
  }
  scheme.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setScheme(b.dataset.scheme); });
  setPalette(params.get("palette") || "${tokens.defaultPalette}");
  setScheme(params.has("scheme") ? params.get("scheme") : "light");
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
