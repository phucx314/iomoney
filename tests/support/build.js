// Turns src/ into plain CommonJS for the tests: each file on its own (types are checked by
// `npm run typecheck`, not here). The output sits under node_modules/.cache so it finds the app's
// packages and is never committed or bundled.
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.join(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const BUILD = path.join(ROOT, "node_modules", ".cache", "iomoney-tests", "build");
const OPTIONS = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true };

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}

/** Builds everything again; JSON files are copied as they are. */
function build() {
  fs.rmSync(BUILD, { recursive: true, force: true });
  for (const file of files(SRC)) {
    const target = path.join(BUILD, path.relative(SRC, file));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (/\.tsx?$/.test(file) && !file.endsWith(".d.ts")) {
      const output = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: OPTIONS, fileName: file }).outputText;
      fs.writeFileSync(target.replace(/\.tsx?$/, ".js"), output);
    } else if (file.endsWith(".json")) {
      fs.copyFileSync(file, target);
    }
  }
}

module.exports = { BUILD, build };

if (require.main === module) build();
