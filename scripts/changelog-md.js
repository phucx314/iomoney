// Writes CHANGELOG.md from src/domain/changelog.ts (the only source). Run after editing the log:
//   node scripts/changelog-md.js
// tests/changelog.test.js fails when the two differ.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.join(__dirname, "..");
const SOURCE = path.join(ROOT, "src", "domain", "changelog.ts");
const TARGET = path.join(ROOT, "CHANGELOG.md");

/** The changelog module, compiled on the fly (it imports nothing). */
function loadChangelog() {
  const code = ts.transpileModule(fs.readFileSync(SOURCE, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const module = { exports: {} };
  new Function("module", "exports", "require", code)(module, module.exports, require);
  return module.exports;
}

if (require.main === module) {
  fs.writeFileSync(TARGET, loadChangelog().changelogMarkdown());
  console.log(`Wrote ${path.relative(ROOT, TARGET)}`);
}

module.exports = { loadChangelog, TARGET };
