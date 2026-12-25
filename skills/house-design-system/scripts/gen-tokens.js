// Rebuilds the house design system's tokens from its reference implementation (the IOMoney app).
// Usage (from the IOMoney repo root):
//   node skills/house-design-system/scripts/gen-tokens.js . skills/house-design-system
// Rewrites tokens.json, tokens.css and references/palettes.md. Needs no packages.
//
// The app names some color roles after its own domain; ROLE_MAP renames them to generic roles
// and drops the ones that only repeat another role. Art colors are app-specific and left out,
// except the two art opacities.
const fs = require("fs");
const path = require("path");

const [repo, out] = process.argv.slice(2);
const themeDir = path.join(repo, "src/theme/themes");

/** app role -> house role (null = dropped). Roles not listed keep their name. */
const ROLE_MAP = {
  shell: null, // always equal to background
  income: "positive",
  incomeSoft: "positiveSoft",
  expense: "negative",
  expenseSoft: "negativeSoft",
  debtReceivable: null, // always equal to warning
  debtReceivableSoft: null,
  debtPayable: "tertiary",
  debtPayableSoft: "tertiarySoft",
  sync: "info",
  syncSoft: "infoSoft",
  bottomCueStart: "fadeStart",
  bottomCueEnd: "fadeEnd",
  categoryStroke: "badgeRing"
};

/** app theme id -> house palette id, name and description. Order = order in the list. */
const PALETTES = {
  classic: { id: "slate", name: "Slate", description: "Neutral slate and teal, calm and minimal. The default.", keepShape: false },
  jungle: { id: "jungle", name: "Jungle", description: "Deep greens and moss with warm orange highlights." },
  desert: { id: "desert", name: "Desert", description: "Warm sand and terracotta; a cool night in dark mode." },
  christmas: { id: "christmas", name: "Christmas", description: "Pine green, cranberry and gold (seasonal)." },
  tet2027: { id: "lunar-new-year", name: "Lunar New Year", description: "Lucky red and gold; gold is the action color so it never competes with red negatives (seasonal)." },
  nationalday: { id: "national-day", name: "National Day", description: "Flag red and gold stars by day, gold fireworks at night (seasonal)." },
  beach: { id: "beach", name: "Beach", description: "Sand, turquoise and coral (seasonal)." },
  luxury: { id: "noir-gold", name: "Noir & Gold", description: "Black, gold and ivory with crisp corners and a serif display face.", keepShape: true },
  cosmos: { id: "cosmos", name: "Cosmos", description: "Violet and magenta on a pale sky; deep space in dark mode." },
  cottoncandy: { id: "cotton-candy", name: "Cotton Candy", description: "Pastel pink with a raspberry action color; a plum night." },
  vault: { id: "vault", name: "Treasure Vault", description: "Patina green and brass; teal by day, gold by night." },
  zen: { id: "zen", name: "Zen Garden", description: "Sand, moss and ink indigo; quiet and low contrast in the art." },
  autumn: { id: "autumn", name: "Autumn Sky", description: "Burnt orange and plum on warm cream; crimson negatives stay apart from the oranges." },
  lanterns: { id: "lanterns", name: "Lantern Path", description: "Dusk indigo by day, lantern amber by night." }
};
const DEFAULT_PALETTE = "slate";

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function balanced(src, key) {
  const start = src.indexOf(key);
  if (start < 0) return null;
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    if (src[i] === "{") depth += 1;
    else if (src[i] === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  throw new Error("unbalanced " + key);
}

const scope = {};
const evalObj = (text) => new Function(...Object.keys(scope), "return (" + text + ")")(...Object.values(scope));

// Base scales from src/theme/base.ts
const baseSrc = stripComments(fs.readFileSync(path.join(repo, "src/theme/base.ts"), "utf8"));
const baseTypography = evalObj(balanced(baseSrc, "baseTypography: TypographyTokens ="));
const baseSpace = evalObj(balanced(baseSrc, "baseSpace: SpaceTokens ="));
const baseRadius = evalObj(balanced(baseSrc, "baseRadius: RadiusTokens ="));
const baseSizing = evalObj(balanced(baseSrc, "baseSizing: SizingTokens ="));
Object.assign(scope, { baseTypography, baseSpace, baseRadius, baseSizing });
// Two in-between steps the app writes as xs + 2 and md + 2, named so components never use calc():
// label = field label to its control (also small 6 gaps), inset = input / chip / tile side padding.
const space = {};
for (const [k, v] of Object.entries(baseSpace)) {
  space[k] = v;
  if (k === "xs") space.label = baseSpace.xs + 2;
  if (k === "md") space.inset = baseSpace.md + 2;
}
const sizing = { ...baseSizing };
// House opacities, fills and durations: named constants in src/shared/ui/common.ts.
const commonSrc = fs.readFileSync(path.join(repo, "src/shared/ui/common.ts"), "utf8");
const constant = (name) => {
  const m = commonSrc.match(new RegExp("export const " + name + " = ([\\d.]+);"));
  if (!m) throw new Error("No " + name + " in src/shared/ui/common.ts");
  return +m[1];
};
const opacity = { pressed: constant("PRESSED_OPACITY"), dimmed: constant("DIMMED_OPACITY") };
const fill = { selected: constant("SELECTED_FILL"), quiet: constant("QUIET_FILL") };
// The label fold of the hero's view switch is a component constant (HeroModeSwitch.tsx, LABEL_MS).
const switchSrc = fs.readFileSync(path.join(repo, "src/features/ledger/components/HeroModeSwitch.tsx"), "utf8");
const foldMatch = switchSrc.match(/const LABEL_MS = (\d+);/);
if (!foldMatch) throw new Error("No LABEL_MS in HeroModeSwitch.tsx");
const motion = { switchMs: constant("SWITCH_DURATION_MS"), foldMs: +foldMatch[1] };
const shadowSpecs = {};
for (const m of baseSrc.matchAll(/(card|raised|floating): make\((\d+), (\d+), ([\d.]+), (\d+)\)/g)) {
  shadowSpecs[m[1]] = { y: +m[2], blur: +m[3], opacity: +m[4], androidElevation: +m[5] };
}

function mapColors(colors) {
  const mapped = {};
  for (const [k, v] of Object.entries(colors)) {
    const to = k in ROLE_MAP ? ROLE_MAP[k] : k;
    if (to) mapped[to] = v;
  }
  return mapped;
}
function mapScheme(p) {
  return {
    colors: mapColors(p.colors),
    labelPalette: p.categoryPalette,
    decor: { backdropOpacity: p.art.backdropOpacity, heroOpacity: p.art.heroOpacity }
  };
}

const palettes = [];
for (const file of fs.readdirSync(themeDir).filter((f) => f.endsWith(".theme.tsx")).sort()) {
  const src = stripComments(fs.readFileSync(path.join(themeDir, file), "utf8"));
  const appId = (src.match(/\n\s+id: "([^"]*)"/) || [])[1];
  const meta = PALETTES[appId];
  if (!meta) throw new Error("No PALETTES entry for app theme " + appId);
  const icon = evalObj(balanced(src, "\n  icon:"));
  const palette = {
    id: meta.id,
    name: meta.name,
    description: meta.description,
    order: Object.keys(PALETTES).indexOf(appId),
    reference: "IOMoney src/theme/themes/" + file,
    iconStroke: icon.strokeWidth
  };
  if (meta.keepShape) {
    palette.radius = evalObj(balanced(src, "\n  radius:"));
    const t = balanced(src, "\n  typography:");
    if (t) {
      palette.displayFont = "Playfair Display 700 (titles, headings, key figures; force lining figures)";
      palette.letterSpacing = evalObj(balanced(t, "letterSpacing:"));
    }
  }
  const all = evalObj(balanced(src, "\n  palettes:"));
  palette.light = mapScheme(all.light);
  palette.dark = mapScheme(all.dark);
  palettes.push(palette);
}
palettes.sort((a, b) => a.order - b.order);
const byId = Object.fromEntries(palettes.map((p) => [p.id, p]));
const def = byId[DEFAULT_PALETTE];

const json = {
  _about: "House design system tokens. Units are dp; 1dp = 1 CSS px. Reference implementation: the IOMoney app (src/theme/base.ts, src/theme/themes/*.theme.tsx), regenerated by scripts/gen-tokens.js.",
  defaultPalette: DEFAULT_PALETTE,
  paletteOrder: palettes.map((p) => p.id),
  typography: {
    fontFamily: {
      sans: "Bricolage Grotesque",
      weights: { regular: 400, medium: 500, semiBold: 600, bold: 700, extraBold: 800 },
      display: "Bricolage Grotesque 800",
      figures: "Bricolage Grotesque 800 with tabular-nums + lining-nums"
    },
    size: baseTypography.size,
    letterSpacing: baseTypography.letterSpacing
  },
  space,
  radius: baseRadius,
  sizing,
  opacity: {
    _note: "Whole-control opacity. pressed: any pressed control. dimmed: the unchosen options beside a chosen one (filter chips); a pressed dimmed option multiplies both.",
    ...opacity
  },
  fill: {
    _note: "How much of the text color (onHero on the feature card) tints the surface under it. selected: a chosen segment or chip on a colored surface. quiet: a cell without data (Month calendar days). CSS: percentages for color-mix().",
    ...fill
  },
  motion: {
    _note: "Durations in ms. switchMs: a view switch inside a card (the height eases to the new content, ease-out cubic, and the new content fades in). foldMs: a labelled switch folding to icons. Not played with reduced motion or on the first render.",
    ...motion
  },
  shadow: {
    _note: "Color is colors.shadow at `opacity`; dark scheme multiplies opacity by 1.6 (max 1). CSS: 0 {y}px {blur}px.",
    ...shadowSpecs
  },
  border: { hairline: "1 physical pixel (CSS 1px, or 0.5px on 2x screens)", regular: 1, focusRing: 3 },
  palettes: byId
};
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "tokens.json"), JSON.stringify(json, null, 2) + "\n");

// ---- CSS ----
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
function rgba(color, alpha) {
  let hex = color.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${+alpha.toFixed(3)})`;
}
function schemeBlock(palette, scheme) {
  const p = palette[scheme];
  const dark = scheme === "dark";
  const lines = [];
  for (const [k, v] of Object.entries(p.colors)) lines.push(`  --ds-${kebab(k)}: ${v};`);
  p.labelPalette.forEach((v, i) => lines.push(`  --ds-label-${i + 1}: ${v};`));
  lines.push(`  --ds-decor-backdrop-opacity: ${p.decor.backdropOpacity};`);
  lines.push(`  --ds-decor-hero-opacity: ${p.decor.heroOpacity};`);
  for (const [k, s] of Object.entries(shadowSpecs)) {
    const o = dark ? Math.min(1, s.opacity * 1.6) : s.opacity;
    lines.push(`  --ds-shadow-${k}: 0 ${s.y}px ${s.blur}px ${rgba(p.colors.shadow, o)};`);
  }
  lines.push(`  --ds-hero-gradient: linear-gradient(to bottom right, ${p.colors.heroStart}, ${p.colors.heroEnd});`);
  // Solid tint 12% (20% dark), focus ring alpha 24% (42% dark), focused-field tint 6% (12% dark).
  lines.push(`  --ds-tint: ${dark ? 20 : 12}%;`);
  lines.push(`  --ds-focus-ring-alpha: ${dark ? 42 : 24}%;`);
  lines.push(`  --ds-focus-fill: ${dark ? 12 : 6}%;`);
  lines.push(`  color-scheme: ${scheme};`);
  return lines.join("\n");
}
function paletteShape(palette) {
  const lines = [`  --ds-icon-stroke: ${palette.iconStroke};`];
  if (palette.radius) for (const [k, v] of Object.entries(palette.radius)) lines.push(`  --ds-radius-${kebab(k)}: ${v}px;`);
  if (palette.displayFont) {
    lines.push(`  --ds-font-display: "Playfair Display", Georgia, serif;`);
    lines.push(`  --ds-font-display-weight: 700;`);
  }
  if (palette.letterSpacing) for (const [k, v] of Object.entries(palette.letterSpacing)) lines.push(`  --ds-tracking-${kebab(k)}: ${v}px;`);
  return lines.join("\n");
}
const indent = (s) => s.replace(/^/gm, "  ");

let css = `/*
 * House design system tokens as CSS custom properties.
 * Generated by scripts/gen-tokens.js from the reference implementation (IOMoney's theme files).
 *
 * Use: <html> alone gives the default palette (${def.name}) following the OS light/dark setting.
 * A new app adds its own palette from its brand color: node scripts/make-palette.js <#hex> --name app,
 * then <html data-palette="app">. data-scheme="light|dark" forces a scheme. The other data-palette
 * blocks below are examples from the reference app, not choices for a new app.
 * Fonts: Bricolage Grotesque 400-800 (Google Fonts); noir-gold adds Playfair Display 700.
 */

:root {
  --ds-font-sans: "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --ds-font-display: var(--ds-font-sans);
  --ds-font-display-weight: 800;
`;
for (const [k, v] of Object.entries(baseTypography.size)) css += `  --ds-text-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseTypography.letterSpacing)) css += `  --ds-tracking-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(space)) css += `  --ds-space-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseRadius)) css += `  --ds-radius-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(sizing)) css += `  --ds-size-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(opacity)) css += `  --ds-opacity-${k}: ${v};\n`;
for (const [k, v] of Object.entries(fill)) css += `  --ds-fill-${k}: ${+(v * 100).toFixed(2)}%;\n`;
css += `  --ds-motion-switch: ${motion.switchMs}ms;\n`;
css += `  --ds-motion-fold: ${motion.foldMs}ms;\n`;
css += `  --ds-border-hairline: 1px; /* 1 physical pixel on native; 0.5px matches it on 2x screens */\n`;
css += `  --ds-focus-ring: 3px;\n`;
css += `  --ds-icon-stroke: ${def.iconStroke};\n`;
css += `}\n\n`;

css += `/* Default palette: ${def.name} */\n:root {\n${schemeBlock(def, "light")}\n}\n`;
css += `@media (prefers-color-scheme: dark) {\n  :root:not([data-scheme="light"]) {\n${indent(schemeBlock(def, "dark"))}\n  }\n}\n`;
css += `:root[data-scheme="dark"] {\n${schemeBlock(def, "dark")}\n}\n\n`;

for (const p of palettes) {
  if (p.id === DEFAULT_PALETTE) continue;
  css += `/* ${p.name} (${p.id}): ${p.description} */\n`;
  css += `[data-palette="${p.id}"] {\n${paletteShape(p)}\n}\n`;
  css += `[data-palette="${p.id}"], [data-palette="${p.id}"][data-scheme="light"] {\n${schemeBlock(p, "light")}\n}\n`;
  css += `@media (prefers-color-scheme: dark) {\n  [data-palette="${p.id}"]:not([data-scheme="light"]) {\n${indent(schemeBlock(p, "dark"))}\n  }\n}\n`;
  css += `[data-palette="${p.id}"][data-scheme="dark"] {\n${schemeBlock(p, "dark")}\n}\n\n`;
}
fs.writeFileSync(path.join(out, "tokens.css"), css);

// ---- references/palettes.md ----
let md = `# Palettes (light and dark)

Generated by \`scripts/gen-tokens.js\` (same data as \`tokens.json\`). Every palette fills the same
${Object.keys(def.light.colors).length} color roles; \`tokens.md\` says what each role is for. CSS variable = \`--ds-\` + role
in kebab-case (\`surfaceSoft\` -> \`--ds-surface-soft\`). **${def.name}** is the default. **A new app makes its own
palette from its brand color** with \`scripts/make-palette.js\` (recipe in \`theme-and-art.md\`).
The other tables below are *examples from the reference app*: hand-made moods and seasonal themes
that show how far a palette can go. They are not defaults and not choices for a new app.

| Palette | id | Icon stroke | Shape / type | Mood |
|---|---|---|---|---|
`;
for (const p of palettes) {
  md += `| ${p.name} | \`${p.id}\` | ${p.iconStroke} | ${p.radius ? "card " + p.radius.card + ", sheet " + p.radius.sheet + ", lg " + p.radius.lg + "; serif display" : "base"} | ${p.description} |\n`;
}
md += `\n`;
for (const p of palettes) {
  md += `## ${p.name} (\`${p.id}\`)\n\n| Role | Light | Dark |\n|---|---|---|\n`;
  for (const k of Object.keys(p.light.colors)) md += `| ${k} | \`${p.light.colors[k]}\` | \`${p.dark.colors[k]}\` |\n`;
  md += `| labelPalette | ${p.light.labelPalette.map((c) => "`" + c + "`").join(" ")} | ${p.dark.labelPalette.map((c) => "`" + c + "`").join(" ")} |\n`;
  md += `| decor backdrop / hero opacity | ${p.light.decor.backdropOpacity} / ${p.light.decor.heroOpacity} | ${p.dark.decor.backdropOpacity} / ${p.dark.decor.heroOpacity} |\n\n`;
}
md += `Reference: IOMoney \`src/theme/themes/*.theme.tsx\` (the app's own role names differ; see ROLE_MAP in the script).\n`;
fs.mkdirSync(path.join(out, "references"), { recursive: true });
fs.writeFileSync(path.join(out, "references/palettes.md"), md);
console.log("palettes:", palettes.map((p) => p.id).join(", "), "| roles:", Object.keys(def.light.colors).length);
