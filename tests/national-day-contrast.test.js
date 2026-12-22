// The National Day theme (2 September): red and gold, so its money colors must stay apart from the
// red action color, and its text, money, chip and tab colors read at 4.5:1 or more on its surfaces,
// in light and dark. Read from the theme file's source.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "theme", "themes", "nationalday.theme.tsx"), "utf8");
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

function hue(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const hueGap = (a, b) => Math.min(Math.abs(hue(a) - hue(b)), 360 - Math.abs(hue(a) - hue(b)));

test("national day: its id (event windows are keyed by it), no lock of its own, next to the other event themes", () => {
  assert.ok(source.includes('id: "nationalday"'));
  assert.ok(!source.includes("unlockedBy"));
  assert.ok(source.includes("order: 45,"));
});

for (const [scheme, part] of [
  ["light", lightPart],
  ["dark", darkPart]
]) {
  test(`national day ${scheme}: text reads on every surface`, () => {
    const c = colorsOf(part);
    for (const fg of TEXTS) for (const bg of SURFACES) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
  });
  test(`national day ${scheme}: chips, the tab highlight and the hero read`, () => {
    const c = colorsOf(part);
    for (const [fg, bg] of ON_SOFT) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
  });
  test(`national day ${scheme}: spending and income stay apart from the reds`, () => {
    const c = colorsOf(part);
    const reds = [c.accent, c.highlight, c.heroEnd].filter((color) => hue(color) < 20 || hue(color) > 340);
    assert.ok(reds.length > 0);
    for (const red of reds) {
      assert.ok(hueGap(c.expense, red) >= 30, `expense ${c.expense} vs ${red}: ${hueGap(c.expense, red).toFixed(0)} degrees`);
      assert.ok(hueGap(c.income, red) >= 90, `income ${c.income} vs ${red}`);
    }
  });
}
