#!/usr/bin/env node
// Makes a full house palette (light + dark, every color role) from one brand color and checks contrast.
// Usage: node scripts/make-palette.js <#hex> [--name brand] [--out dir]
//   Writes <out>/palette-<name>.css (paste into your CSS after tokens.css) and palette-<name>.json,
//   then prints the contrast checks. Exit code 1 if a check fails. Needs no packages.
// Use it for every new app: put data-palette="<name>" on <html>.
const fs = require("fs");
const path = require("path");
const P = require("./palette-core");

const args = process.argv.slice(2);
const opt = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const brand = args.find((a) => /^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(a));
if (!brand) {
  console.error("Usage: node scripts/make-palette.js <#hex> [--name brand] [--out dir]");
  process.exit(2);
}
const name = opt("--name", "brand").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
const out = path.resolve(opt("--out", "."));
const hex = brand.startsWith("#") ? brand : "#" + brand;

const p = P.make(hex);
fs.mkdirSync(out, { recursive: true });
const cssFile = path.join(out, `palette-${name}.css`);
const jsonFile = path.join(out, `palette-${name}.json`);
fs.writeFileSync(cssFile, P.toCss(p, name));
fs.writeFileSync(jsonFile, JSON.stringify(P.toJson(p, name), null, 2) + "\n");

console.log(`Palette "${name}" from ${p.brand}`);
for (const n of p.notes) console.log("  note: " + n);
for (const s of ["light", "dark"]) {
  const c = p[s].colors;
  console.log(`  ${s}: accent ${c.accent} on ${c.onAccent}, background ${c.background}, surface ${c.surface}, text ${c.text}, highlight ${c.highlight}`);
}
const failed = p.checks.filter((r) => !r.pass);
console.log(`Contrast: ${p.checks.length - failed.length}/${p.checks.length} checks pass`);
for (const r of p.checks) {
  if (!r.pass || args.includes("--all")) console.log(`  ${r.pass ? "ok  " : "FAIL"} ${r.scheme.padEnd(5)} ${r.name.padEnd(34)} ${String(r.ratio).padStart(5)}:1 (min ${r.min})`);
}
console.log(`Wrote ${cssFile}\n      ${jsonFile}`);
process.exit(failed.length ? 1 : 0);
