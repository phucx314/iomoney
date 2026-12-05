// Where the tests find the built app code, and a scratch folder of their own.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { BUILD, build } = require("./build");

// `npm test` builds once before running the files; a file run by itself builds for itself.
if (!process.env.IOMONEY_TESTS_BUILT) build();

/** A fresh folder for this test process (files run side by side, each in its own process). */
const OUT = path.join(os.tmpdir(), "iomoney-tests", `run-${process.pid}`);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
process.on("exit", () => fs.rmSync(OUT, { recursive: true, force: true }));

module.exports = { BUILD, OUT };
