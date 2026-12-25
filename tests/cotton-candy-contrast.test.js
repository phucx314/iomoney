// Cotton Candy (the pink theme): its text, money, chip and tab colors read at 4.5:1 or more on
// its pink surfaces, in light and dark. Read from the theme file's source.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "theme", "themes", "cottoncandy.theme.tsx"), "utf8");
const [lightPart, darkPart] = source.split(/\n\s*dark: \{/);

function colorsOf(part) {
  const colors = {};
  for (const m of part.matchAll(/^\s*(\w+): "(#[0-9A-Fa-f]{6})"/gm)) if (!(m[1] in colors)) colors[m[1]] = m[2];
  return colors;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXTS = ["text", "muted", "subtle", "income", "expense", "accent", "highlight", "warning", "debtReceivable", "debtPayable", "dangerText"];
const SURFACES = ["background", "surface", "surfaceSoft", "surfaceSunken", "control"];
const ON_SOFT = [
  ["accent", "accentSoft"],
  ["highlight", "highlightSoft"],
  ["income", "incomeSoft"],
  ["expense", "expenseSoft"],
  ["warning", "warningSoft"],
  ["debtReceivable", "debtReceivableSoft"],
  ["debtPayable", "debtPayableSoft"],
  ["tabActive", "tabActiveBackground"],
  ["tabInactive", "surface"],
  ["onAccent", "accent"],
  ["onSegmentActive", "segmentActive"],
  ["onHero", "heroStart"],
  ["onHero", "heroEnd"],
  ["onHeroPositive", "heroEnd"],
  ["onHeroNegative", "heroEnd"]
];

for (const [scheme, part] of [
  ["light", lightPart],
  ["dark", darkPart]
]) {
  test(`cotton candy ${scheme}: text reads on every pink surface`, () => {
    const c = colorsOf(part);
    for (const fg of TEXTS) for (const bg of SURFACES) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
  });
  test(`cotton candy ${scheme}: chips, the tab highlight and the hero read`, () => {
    const c = colorsOf(part);
    for (const [fg, bg] of ON_SOFT) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
  });
}
