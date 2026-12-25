// The reward themes (Treasure Vault, Zen Garden, Autumn Sky, Lantern Path): each is locked behind
// one challenge kind's silver badge, and its text, money, chip and tab colors read at 4.5:1 or more
// on its surfaces, in light and dark. Read from the theme files' source.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const THEMES = [
  ["vault", "cap"],
  ["zen", "no_spend"],
  ["autumn", "cut_down"],
  ["lanterns", "streak"]
];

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

for (const [id, kind] of THEMES) {
  const source = fs.readFileSync(path.join(__dirname, "..", "src", "theme", "themes", `${id}.theme.tsx`), "utf8");
  const [lightPart, darkPart] = source.split(/\n\s*dark: \{/);

  test(`${id}: a reward for the ${kind} silver badge`, () => {
    assert.ok(source.includes(`unlockedBy: { kind: "${kind}", tier: "silver" }`));
  });

  for (const [scheme, part] of [
    ["light", lightPart],
    ["dark", darkPart]
  ]) {
    test(`${id} ${scheme}: text reads on every surface`, () => {
      const c = colorsOf(part);
      for (const fg of TEXTS) for (const bg of SURFACES) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
    });
    test(`${id} ${scheme}: chips, the tab highlight and the hero read`, () => {
      const c = colorsOf(part);
      for (const [fg, bg] of ON_SOFT) assert.ok(contrast(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`);
    });
  }
}

// The badge metals (challengeText.ts) are the same in every theme: each reads on every theme's
// surfaces and on its own soft tint (softTint at 1.6, as the medals draw it).
test("badge metals read in every theme, light and dark", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "src", "features", "ledger", "components", "challengeText.ts"), "utf8");
  const metals = [...text.matchAll(/(bronze|silver|gold): \{ light: "(#[0-9A-F]{6})", dark: "(#[0-9A-F]{6})" \}/g)];
  assert.equal(metals.length, 3);
  const mix = (top, base, t) =>
    "#" + [1, 3, 5].map((at) => Math.round(parseInt(base.slice(at, at + 2), 16) + (parseInt(top.slice(at, at + 2), 16) - parseInt(base.slice(at, at + 2), 16)) * t).toString(16).padStart(2, "0")).join("");
  const dir = path.join(__dirname, "..", "src", "theme", "themes");
  for (const name of fs.readdirSync(dir)) {
    const [light, dark] = fs.readFileSync(path.join(dir, name), "utf8").split(/\n\s*dark: \{/);
    for (const [scheme, part] of [
      ["light", light],
      ["dark", dark]
    ]) {
      const c = colorsOf(part);
      for (const [, tier, onLight, onDark] of metals) {
        const metal = scheme === "light" ? onLight : onDark;
        const tint = mix(metal, c.surface, (scheme === "light" ? 0.12 : 0.2) * 1.6);
        for (const bg of [...SURFACES.map((key) => c[key]), c.surfaceRaised, tint]) {
          assert.ok(contrast(metal, bg) >= 4.5, `${name} ${scheme} ${tier} on ${bg}: ${contrast(metal, bg).toFixed(2)}`);
        }
      }
    }
  }
});
