// Where a subscription is managed or cancelled: web links only, presets for the well-known places.
// Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const m = require(path.join(BUILD, "domain/manageLinks.js"));
const db = require(path.join(BUILD, "data/db.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

test("links are trimmed, a bare domain gets https://, empty means none", () => {
  assert.deepEqual(m.normalizeManageUrl("  https://example.com/account  "), { ok: true, url: "https://example.com/account" });
  assert.deepEqual(m.normalizeManageUrl("http://example.com"), { ok: true, url: "http://example.com" });
  assert.deepEqual(m.normalizeManageUrl("example.com/plan?id=7"), { ok: true, url: "https://example.com/plan?id=7" });
  assert.deepEqual(m.normalizeManageUrl("sub.example.co.uk:8443/x"), { ok: true, url: "https://sub.example.co.uk:8443/x" });
  assert.deepEqual(m.normalizeManageUrl(""), { ok: true, url: "" });
  assert.deepEqual(m.normalizeManageUrl("   "), { ok: true, url: "" });
});

test("anything that is not an http(s) web address is refused", () => {
  for (const bad of ["javascript:alert(1)", "intent://scan#Intent;end", "market://details?id=x", "ftp://example.com", "file:///sdcard/a", "mailto:a@example.com", "not a link", "example", "https://", "https://exa mple.com", "tel:0123"]) {
    assert.deepEqual(m.normalizeManageUrl(bad), { ok: false }, bad);
  }
});

test("presets: the plan's name points to one, shown first; no match keeps the usual order", () => {
  assert.equal(m.suggestManagePreset("Netflix Premium").id, "netflix");
  assert.equal(m.suggestManagePreset("SPOTIFY Duo").id, "spotify");
  assert.equal(m.suggestManagePreset("YouTube Premium Family").id, "youtube");
  assert.equal(m.suggestManagePreset("iCloud+ 200GB").id, "app-store");
  assert.equal(m.suggestManagePreset("Học tiếng Anh online"), null);
  assert.equal(m.suggestManagePreset(""), null);
  assert.deepEqual(m.orderedPresets("Netflix").map((p) => p.id), ["netflix", "google-play", "app-store", "spotify", "youtube"]);
  assert.deepEqual(m.orderedPresets("Gym").map((p) => p.id), m.MANAGE_PRESETS.map((p) => p.id));
  // Every preset is itself a valid link.
  assert.ok(m.MANAGE_PRESETS.every((p) => m.normalizeManageUrl(p.url).ok));
});

const draft = (extra = {}) => ({
  name: "Cloud Notes Pro", amount: 59000, cycleCount: 1, cycleUnit: "month", nextRenewal: "05/01/2026", account: "Card", category: "Subscriptions",
  note: "", startDate: "05/01/2026", trial: false, trialEnd: "", ...extra
});
const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);

(async () => {
  h.freshDb();
  await db.initDb();

  await test("saved with the plan (https:// added), refused when not a web link, cleared when emptied", async () => {
    await assert.rejects(() => sr.createSubscription(draft({ manageUrl: "javascript:alert(1)" })), /link/i);
    await sr.createSubscription(draft({ manageUrl: " example.com/account " }));
    const plan = await byName("Cloud Notes Pro");
    assert.equal(plan.manageUrl, "https://example.com/account");
    await sr.createSubscription(draft({ name: "No link" }));
    assert.equal((await byName("No link")).manageUrl, "");
    await sr.updateSubscription(plan.id, draft({ manageUrl: "" }));
    assert.equal((await byName("Cloud Notes Pro")).manageUrl, "");
    await sr.updateSubscription(plan.id, draft({ manageUrl: "https://example.com/manage" }));
  });

  await test("backup keeps the link; an older backup has none; a bad link in a file is dropped", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.equal(parsed.subscriptions.find((item) => item.name === "Cloud Notes Pro").manageUrl, "https://example.com/manage");
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    const old = parsed.subscriptions.map(({ manageUrl: _url, ...item }) => item);
    await sr.importSubscriptionsInside(sqlite, old, [], true);
    assert.equal((await byName("Cloud Notes Pro")).manageUrl, "");
    await sr.importSubscriptionsInside(sqlite, parsed.subscriptions.map((item) => ({ ...item, manageUrl: item.manageUrl ? "intent://evil" : "" })), [], true);
    assert.equal((await byName("Cloud Notes Pro")).manageUrl, "");
    await sr.importSubscriptionsInside(sqlite, parsed.subscriptions, [], true);
    assert.equal((await byName("Cloud Notes Pro")).manageUrl, "https://example.com/manage");
  });
})();
