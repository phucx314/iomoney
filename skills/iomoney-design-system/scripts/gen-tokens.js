// Builds tokens.json and tokens.css for the iomoney-design-system skill straight from the app code.
// Usage (from the IOMoney repo root): node skills/iomoney-design-system/scripts/gen-tokens.js . skills/iomoney-design-system
// Rewrites tokens.json, tokens.css and references/theme-colors.md. Needs no packages.
const fs = require("fs");
const path = require("path");

const [repo, out] = process.argv.slice(2);
const themeDir = path.join(repo, "src/theme/themes");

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

// Base tokens from base.ts
const baseSrc = stripComments(fs.readFileSync(path.join(repo, "src/theme/base.ts"), "utf8"));
const baseTypography = evalObj(balanced(baseSrc, "baseTypography: TypographyTokens ="));
const baseSpace = evalObj(balanced(baseSrc, "baseSpace: SpaceTokens ="));
const baseRadius = evalObj(balanced(baseSrc, "baseRadius: RadiusTokens ="));
const baseSizing = evalObj(balanced(baseSrc, "baseSizing: SizingTokens ="));
Object.assign(scope, { baseTypography, baseSpace, baseRadius, baseSizing });
const shadowSpecs = {};
for (const m of baseSrc.matchAll(/(card|raised|floating): make\((\d+), (\d+), ([\d.]+), (\d+)\)/g)) {
  shadowSpecs[m[1]] = { y: +m[2], blur: +m[3], opacity: +m[4], androidElevation: +m[5] };
}

const themes = {};
for (const file of fs.readdirSync(themeDir).filter((f) => f.endsWith(".theme.tsx")).sort()) {
  const src = stripComments(fs.readFileSync(path.join(themeDir, file), "utf8"));
  const str = (k) => (src.match(new RegExp(`\\n\\s+${k}: "([^"]*)"`)) || [])[1];
  const id = str("id");
  const theme = {
    id,
    name: str("name"),
    description: str("description"),
    order: +(src.match(/\n\s+order: (\d+)/) || [])[1],
    source: "src/theme/themes/" + file,
    icon: evalObj(balanced(src, "\n  icon:")),
    mascotOutfit: str("mascotOutfit") || "classic",
    radius: /\n  radius: baseRadius/.test(src) ? "base" : evalObj(balanced(src, "\n  radius:"))
  };
  if (!/\n  typography: baseTypography/.test(src)) {
    const t = balanced(src, "\n  typography:");
    theme.typographyOverride = {
      fontFamily: evalObj(balanced(t, "fontFamily:").replace(/\.\.\.baseTypography\.fontFamily,?/, "")),
      letterSpacing: evalObj(balanced(t, "letterSpacing:"))
    };
  }
  const palettes = evalObj(balanced(src, "\n  palettes:"));
  theme.light = palettes.light;
  theme.dark = palettes.dark;
  themes[id] = theme;
}

const ordered = Object.values(themes).sort((a, b) => a.order - b.order);

const json = {
  _about: "IOMoney design tokens, generated from the app code. Units are dp; 1dp = 1 CSS px.",
  _sources: ["src/theme/base.ts", "src/theme/types.ts", "src/theme/registry.ts", "src/theme/themes/*.theme.tsx"],
  defaultTheme: "jungle",
  themeOrder: ordered.map((t) => t.id),
  typography: {
    fontFamily: {
      sans: "Bricolage Grotesque",
      weights: { regular: 400, medium: 500, semiBold: 600, bold: 700, extraBold: 800 },
      display: "Bricolage Grotesque 800",
      numeric: "Bricolage Grotesque 800 with tabular-nums + lining-nums"
    },
    size: baseTypography.size,
    letterSpacing: baseTypography.letterSpacing
  },
  space: baseSpace,
  radius: baseRadius,
  sizing: baseSizing,
  shadow: {
    _note: "Color is colors.shadow at `opacity`; dark scheme multiplies opacity by 1.6 (max 1). CSS: 0 {y}px {blur}px.",
    ...shadowSpecs
  },
  border: { hairline: "StyleSheet.hairlineWidth (1 physical pixel)", regular: 1, focusRing: 3 },
  themes: Object.fromEntries(ordered.map((t) => [t.id, t]))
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
function schemeBlock(theme, scheme) {
  const p = theme[scheme];
  const lines = [];
  for (const [k, v] of Object.entries(p.colors)) lines.push(`  --io-${kebab(k)}: ${v};`);
  p.categoryPalette.forEach((v, i) => lines.push(`  --io-category-${i + 1}: ${v};`));
  for (const [k, v] of Object.entries(p.art)) {
    if (typeof v === "number") lines.push(`  --io-art-${kebab(k)}: ${v};`);
    else lines.push(`  --io-art-${kebab(k)}: ${v};`);
  }
  const dark = scheme === "dark";
  for (const [k, s] of Object.entries(shadowSpecs)) {
    const o = dark ? Math.min(1, s.opacity * 1.6) : s.opacity;
    lines.push(`  --io-shadow-${k}: 0 ${s.y}px ${s.blur}px ${rgba(p.colors.shadow, o)};`);
  }
  lines.push(`  --io-hero-gradient: linear-gradient(to bottom right, ${p.colors.heroStart}, ${p.colors.heroEnd});`);
  // softTint 12% (20% dark), focus ring alpha 24% (42% dark), focused-field tint 6% (12% dark).
  lines.push(`  --io-tint: ${dark ? 20 : 12}%;`);
  lines.push(`  --io-focus-ring-alpha: ${dark ? 42 : 24}%;`);
  lines.push(`  --io-focus-fill: ${dark ? 12 : 6}%;`);
  lines.push(`  color-scheme: ${scheme};`);
  return lines.join("\n");
}
function themeShape(theme) {
  const lines = [];
  if (theme.radius !== "base") for (const [k, v] of Object.entries(theme.radius)) lines.push(`  --io-radius-${kebab(k)}: ${v}px;`);
  if (theme.typographyOverride) {
    lines.push(`  --io-font-display: "Playfair Display", Georgia, serif;`);
    lines.push(`  --io-font-display-weight: 700;`);
    for (const [k, v] of Object.entries(theme.typographyOverride.letterSpacing)) lines.push(`  --io-tracking-${kebab(k)}: ${v}px;`);
  }
  lines.push(`  --io-icon-stroke: ${theme.icon.strokeWidth};`);
  return lines.join("\n");
}

let css = `/*
 * IOMoney design tokens as CSS custom properties. Generated from the app code:
 * src/theme/base.ts (type, space, radius, sizing, shadows) and
 * src/theme/themes/*.theme.tsx (colors per theme and scheme).
 * 1dp in the app = 1 CSS px.
 *
 * Use: <html data-theme="jungle" data-scheme="light">. Without attributes you get
 * Tropical Jungle (the default theme), following the OS light/dark setting.
 * Fonts: Bricolage Grotesque 400-800 (Google Fonts); the luxury theme adds Playfair Display 700.
 */

:root {
  --io-font-sans: "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --io-font-display: var(--io-font-sans);
  --io-font-display-weight: 800;
  --io-font-numeric-features: "tnum" 1, "lnum" 1;
`;
for (const [k, v] of Object.entries(baseTypography.size)) css += `  --io-text-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseTypography.letterSpacing)) css += `  --io-tracking-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseSpace)) css += `  --io-space-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseRadius)) css += `  --io-radius-${kebab(k)}: ${v}px;\n`;
for (const [k, v] of Object.entries(baseSizing)) css += `  --io-size-${kebab(k)}: ${v}px;\n`;
css += `  --io-border-hairline: 1px; /* RN hairlineWidth = 1 physical pixel; 0.5px matches it on 2x screens */\n`;
css += `  --io-focus-ring: 3px;\n`;
css += `  --io-icon-stroke: 1.8;\n`;
css += `}\n\n`;

const def = themes.jungle;
css += `/* Default: Tropical Jungle, light */\n:root {\n${schemeBlock(def, "light")}\n}\n\n`;
css += `@media (prefers-color-scheme: dark) {\n  :root:not([data-scheme="light"]) {\n${schemeBlock(def, "dark").replace(/^/gm, "  ")}\n  }\n}\n\n`;

for (const t of ordered) {
  css += `/* ${t.name} (${t.id}): ${t.description} */\n`;
  css += `[data-theme="${t.id}"] {\n${themeShape(t)}\n}\n`;
  css += `[data-theme="${t.id}"], [data-theme="${t.id}"][data-scheme="light"] {\n${schemeBlock(t, "light")}\n}\n`;
  css += `@media (prefers-color-scheme: dark) {\n  [data-theme="${t.id}"]:not([data-scheme="light"]) {\n${schemeBlock(t, "dark").replace(/^/gm, "  ")}\n  }\n}\n`;
  css += `[data-theme="${t.id}"][data-scheme="dark"] {\n${schemeBlock(t, "dark")}\n}\n\n`;
}
fs.writeFileSync(path.join(out, "tokens.css"), css);
console.log("themes:", ordered.map((t) => `${t.id}(${t.order})`).join(", "));
console.log("colors per scheme:", Object.keys(def.light.colors).length, "categories:", def.light.categoryPalette.length);

// ---- references/theme-colors.md ----
let md = `# Theme colors (all themes, light and dark)

Generated from \`src/theme/themes/*.theme.tsx\` (same data as \`tokens.json\`). Every theme fills the
same ${Object.keys(def.light.colors).length} semantic roles; see \`tokens.md\` for what each role is for.
CSS variable = \`--io-\` + role in kebab-case (\`surfaceSoft\` -> \`--io-surface-soft\`).

`;
md += `| Theme | id | order | Icon stroke | Flourish | Radius | Display font |\n|---|---|---|---|---|---|---|\n`;
for (const t of ordered) {
  md += `| ${t.name} | \`${t.id}\` | ${t.order} | ${t.icon.strokeWidth} | ${t.icon.leafAccent ? t.icon.flourish || "leaf" : "none"} | ${t.radius === "base" ? "base" : "card " + t.radius.card + ", sheet " + t.radius.sheet + ", lg " + t.radius.lg} | ${t.typographyOverride ? "Playfair Display 700" : "Bricolage Grotesque 800"} |\n`;
}
md += `\n`;
for (const t of ordered) {
  md += `## ${t.name} (\`${t.id}\`)\n\n${t.description} Source: \`${t.source}\`.\n\n| Role | Light | Dark |\n|---|---|---|\n`;
  for (const k of Object.keys(t.light.colors)) md += `| ${k} | \`${t.light.colors[k]}\` | \`${t.dark.colors[k]}\` |\n`;
  md += `| categoryPalette | ${t.light.categoryPalette.map((c) => "`" + c + "`").join(" ")} | ${t.dark.categoryPalette.map((c) => "`" + c + "`").join(" ")} |\n`;
  md += `| art (leafDeep / leaf / leafLight / flower / flowerAlt) | ${["leafDeep", "leaf", "leafLight", "flower", "flowerAlt"].map((k) => "`" + t.light.art[k] + "`").join(" ")} | ${["leafDeep", "leaf", "leafLight", "flower", "flowerAlt"].map((k) => "`" + t.dark.art[k] + "`").join(" ")} |\n`;
  md += `| art backdropOpacity / heroOpacity | ${t.light.art.backdropOpacity} / ${t.light.art.heroOpacity} | ${t.dark.art.backdropOpacity} / ${t.dark.art.heroOpacity} |\n\n`;
}
fs.mkdirSync(path.join(out, "references"), { recursive: true });
fs.writeFileSync(path.join(out, "references/theme-colors.md"), md);
