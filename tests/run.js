// `npm test`: builds src/ once, then runs every tests/*.test.js with Node's test runner.
// Exits non-zero when any test fails. Extra arguments go to `node --test` (e.g. a file name).
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { build } = require("./support/build");

const started = Date.now();
build();
const picked = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
const flags = process.argv.slice(2).filter((arg) => arg.startsWith("-"));
const files = picked.length
  ? picked
  : fs
      .readdirSync(__dirname)
      .filter((name) => name.endsWith(".test.js"))
      .sort()
      .map((name) => path.join(__dirname, name));
const result = spawnSync(process.execPath, ["--test", ...flags, ...files], {
  stdio: "inherit",
  env: { ...process.env, IOMONEY_TESTS_BUILT: "1" }
});
console.log(`\n${files.length} test files in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(result.status ?? 1);
