// The changelog: one source (src/domain/changelog.ts), CHANGELOG.md generated from it, an entry for
// every released version, and when the "What's new" sheet shows after opening the app.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { BUILD } = require("./support/paths");
const c = require(path.join(BUILD, "domain/changelog.js"));

const ROOT = path.join(__dirname, "..");
const appVersion = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8")).expo.version;

test("app.json's version has a changelog entry (bumping without one fails here)", () => {
  assert.ok(
    c.CHANGELOG.some((entry) => entry.version === appVersion),
    `no entry for ${appVersion} in src/domain/changelog.ts`
  );
});

test("CHANGELOG.md matches src/domain/changelog.ts (run: node scripts/changelog-md.js)", () => {
  const written = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8").replace(/\r\n/g, "\n");
  assert.equal(written, c.changelogMarkdown());
});

test("entries: newest first, each version once, a real date, text in both languages", () => {
  const versions = c.CHANGELOG.map((entry) => entry.version);
  assert.equal(new Set(versions).size, versions.length, "a version is listed twice");
  for (let i = 1; i < c.CHANGELOG.length; i++) {
    assert.ok(c.compareVersions(c.CHANGELOG[i - 1].version, c.CHANGELOG[i].version) > 0, `${versions[i - 1]} must come before ${versions[i]}`);
    assert.ok(c.CHANGELOG[i - 1].date >= c.CHANGELOG[i].date, `${versions[i - 1]} is dated before ${versions[i]}`);
  }
  for (const entry of c.CHANGELOG) {
    assert.match(entry.version, /^\d+\.\d+\.\d+$/);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!Number.isNaN(Date.parse(entry.date)), `${entry.version}: ${entry.date}`);
    assert.ok(entry.items.length > 0, `${entry.version} has no items`);
    for (const item of entry.items) {
      assert.ok(item.en.trim() && item.vi.trim(), `${entry.version}: an item lacks a language`);
      assert.notEqual(item.en, item.vi, `${entry.version}: not translated`);
    }
  }
});

test("versions compare by number, not as text", () => {
  assert.ok(c.compareVersions("2.10.0", "2.9.1") > 0);
  assert.ok(c.compareVersions("2.14.3", "2.15.0") < 0);
  assert.equal(c.compareVersions("2.15.0", "2.15"), 0);
});

// A made-up log, newest first.
const entry = (version) => ({ version, date: "2030-01-01", items: [{ en: `English ${version}`, vi: `Tiếng Việt ${version}` }] });
const LOG = ["3.4.0", "3.3.1", "3.3.0", "3.2.0", "3.1.0"].map(entry);
const shown = (plan) => plan.show.map((item) => item.version);

test("new install: nothing shown, the current version remembered", () => {
  const plan = c.planWhatsNew("3.3.1", null, false, LOG);
  assert.deepEqual(shown(plan), []);
  assert.equal(plan.saveNow, "3.3.1");
});

test("updated: the versions after the one seen, up to the installed one, at most 3", () => {
  assert.deepEqual(shown(c.planWhatsNew("3.3.1", "3.3.0", true, LOG)), ["3.3.1"]);
  assert.deepEqual(shown(c.planWhatsNew("3.3.1", "3.1.0", true, LOG)), ["3.3.1", "3.3.0", "3.2.0"]);
  // 3.4.0 is in the log but not installed yet: hidden.
  assert.deepEqual(shown(c.planWhatsNew("3.3.1", "3.2.0", true, LOG)), ["3.3.1", "3.3.0"]);
  // Skipped several versions: the newest 3.
  const plan = c.planWhatsNew("3.4.0", "3.0.0", true, LOG);
  assert.deepEqual(shown(plan), ["3.4.0", "3.3.1", "3.3.0"]);
  assert.equal(plan.saveNow, null, "saved only when the user closes the sheet");
});

test("already seen (or an older app on newer data): nothing, nothing saved", () => {
  for (const [current, seen] of [["3.3.1", "3.3.1"], ["3.3.0", "3.4.0"]]) {
    const plan = c.planWhatsNew(current, seen, true, LOG);
    assert.deepEqual(shown(plan), []);
    assert.equal(plan.saveNow, null);
  }
});

test("updated from before this sheet existed (data, no saved version): only the installed version", () => {
  assert.deepEqual(shown(c.planWhatsNew("3.3.1", null, true, LOG)), ["3.3.1"]);
  assert.deepEqual(shown(c.planWhatsNew("3.3.1", "  ", true, LOG)), ["3.3.1"]);
});

test("no entry for the installed version: nothing shown, but it is remembered", () => {
  assert.deepEqual(c.planWhatsNew("3.5.0", null, true, LOG), { show: [], saveNow: "3.5.0" });
  // A version between entries with nothing new after the one seen.
  assert.deepEqual(c.planWhatsNew("3.3.2", "3.3.1", true, LOG), { show: [], saveNow: "3.3.2" });
});

test("the Settings history lists every version up to the installed one", () => {
  assert.deepEqual(c.changelogUpTo("3.3.0", LOG).map((item) => item.version), ["3.3.0", "3.2.0", "3.1.0"]);
});

test("dates read naturally in each language", () => {
  assert.equal(c.changelogDate("2030-03-07", "en"), "7 Mar 2030");
  assert.equal(c.changelogDate("2030-03-07", "vi"), "7/3/2030");
});
