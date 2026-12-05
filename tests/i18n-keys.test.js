// Every English text the app translates has its Vietnamese version, with the same {{placeholders}}.
// Reads src/ as text: keys are t("...") / tk("...") calls, theme and avatar names.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "..", "src");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [path.join(dir, d.name)] : []));

const keys = new Map();
const add = (key, file) => keys.has(key) || keys.set(key, path.relative(SRC, file));
for (const file of walk(SRC)) {
  if (file.includes(path.join("src", "i18n"))) continue;
  const s = fs.readFileSync(file, "utf8");
  for (const m of s.matchAll(/\btk?\(\s*"((?:[^"\\]|\\.)*)"/g)) add(JSON.parse(`"${m[1]}"`), file);
  for (const m of s.matchAll(/\btk?\(\s*'((?:[^'\\]|\\.)*)'/g)) add(m[1].replace(/\\'/g, "'"), file);
  for (const m of s.matchAll(/\bt\([^()?]*\?\s*"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
    add(JSON.parse(`"${m[1]}"`), file);
    add(JSON.parse(`"${m[2]}"`), file);
  }
  if (/theme[\\/]themes[\\/]/.test(file)) for (const m of s.matchAll(/^\s*(name|description): "((?:[^"\\]|\\.)*)"/gm)) add(m[2], file);
  if (/theme[\\/]avatars\.tsx$/.test(file)) for (const m of s.matchAll(/^\s*name: "((?:[^"\\]|\\.)*)"/gm)) add(m[1], file);
}
const viSource = fs.readFileSync(path.join(SRC, "i18n", "vi.ts"), "utf8");
const vi = new Function(viSource.replace(/^[\s\S]*?export const vi[^=]*=/, "return "))();

test("the source has translated texts to check", () => {
  assert.ok(keys.size > 500, `only ${keys.size} keys found: the patterns no longer match the source`);
});

test("every translated text has a Vietnamese version", () => {
  const missing = [...keys].filter(([key]) => !(key in vi)).map(([key, file]) => `${JSON.stringify(key)} <- ${file}`);
  assert.deepEqual(missing, []);
});

test("placeholders are the same in English and Vietnamese", () => {
  const names = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(",");
  const different = Object.entries(vi)
    .filter(([key, text]) => names(key) !== names(text))
    .map(([key]) => key);
  assert.deepEqual(different, []);
});
