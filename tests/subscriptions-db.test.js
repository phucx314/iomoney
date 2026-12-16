// Subscriptions in the database: editing, settling renewals, upkeep and backups. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const draft = (extra = {}) => ({
  name: "Netflix", amount: 260000, cycleCount: 1, cycleUnit: "month", nextRenewal: "31/01/2026", account: "Card", category: "Subscriptions",
  note: "", startDate: "31/12/2025", trial: false, trialEnd: "", ...extra
});
const tx = (note, amount, date) => ({ externalId: null, note, amount, category: "Subscriptions", reportGroup: "expense", debtId: null, account: "Card", currency: "VND", date, event: "", excludeReport: false, important: false });
const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);
const liveTx = () => h.raw().prepare("SELECT note, amount, date FROM transactions WHERE deleted_at IS NULL AND note IN ('Netflix', 'Spotify', 'YouTube Premium') ORDER BY id").all();

(async () => {
  h.freshDb();
  await db.initDb();

  await test("a new database has the tables; a form without a name or price is refused", async () => {
    const tables = h.raw().prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name);
    assert.ok(tables.includes("subscriptions") && tables.includes("subscription_payments"));
    await assert.rejects(() => sr.createSubscription(draft({ name: " " })), /name/i);
    await assert.rejects(() => sr.createSubscription(draft({ amount: 0 })), /amount above 0/i);
    await assert.rejects(() => sr.createSubscription(draft({ nextRenewal: "31/02/2026" })), /renewal/i);
    await assert.rejects(() => sr.createSubscription(draft({ trial: true, trialEnd: "" })), /trial/i);
  });

  let netflix;
  await test("create and edit: a new renewal date restarts the count from it", async () => {
    await sr.createSubscription(draft());
    netflix = await byName("Netflix");
    assert.deepEqual([netflix.status, netflix.anchorDate, netflix.nextRenewal, netflix.amount], ["active", "31/01/2026", "31/01/2026", 260000]);
    await sr.updateSubscription(netflix.id, draft({ amount: 280000, note: " family " }));
    netflix = await byName("Netflix");
    assert.deepEqual([netflix.amount, netflix.note, netflix.anchorDate], [280000, "family", "31/01/2026"]);
    await sr.updateSubscription(netflix.id, draft({ amount: 280000, nextRenewal: "15/02/2026" }));
    assert.equal((await byName("Netflix")).anchorDate, "15/02/2026");
    await sr.updateSubscription(netflix.id, draft({ amount: 260000 }));
    netflix = await byName("Netflix");
  });

  await test("recording a renewal adds one expense, moves the renewal on, and is refused twice; Undo takes it all back", async () => {
    const record = await sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "02/02/2026");
    assert.deepEqual(liveTx(), [{ note: "Netflix", amount: -260000, date: "31/01/2026" }]);
    assert.equal((await byName("Netflix")).nextRenewal, "28/02/2026");
    const payments = await sr.listSubscriptionPayments();
    assert.deepEqual(payments.map((p) => [p.dueDate, p.amount, p.linked]), [["31/01/2026", 260000, "manual"]]);
    await sr.undoRenewal(record);
    assert.deepEqual(liveTx(), []);
    assert.equal((await byName("Netflix")).nextRenewal, "31/01/2026");
    assert.deepEqual(await sr.listSubscriptionPayments(), []);
    // Recorded again after the Undo: fine, once.
    await sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "02/02/2026");
    // The same renewal cannot be paid twice, even if its date is set back by hand.
    await sr.restoreSubscriptionState({ ...(await byName("Netflix")), nextRenewal: "31/01/2026" });
    await assert.rejects(() => sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "02/02/2026"), /already/);
    await sr.restoreSubscriptionState({ ...(await byName("Netflix")), nextRenewal: "28/02/2026" });
  });

  await test("skip moves on without recording; 'cancelled before it renewed' ends it the day before; both undo", async () => {
    const before = await sr.skipRenewal(netflix.id);
    assert.equal((await byName("Netflix")).nextRenewal, "31/03/2026");
    await sr.restoreSubscriptionState(before);
    const ended = await sr.endAtRenewal(netflix.id);
    assert.deepEqual([(await byName("Netflix")).status, (await byName("Netflix")).endDate], ["ended", "27/02/2026"]);
    await sr.restoreSubscriptionState(ended);
    assert.equal((await byName("Netflix")).status, "active");
    assert.equal(liveTx().length, 1);
  });

  await test("cancel, pause, resume and delete with Undo", async () => {
    const before = await sr.cancelSubscription(netflix.id, "27/02/2026");
    assert.deepEqual([(await byName("Netflix")).status, (await byName("Netflix")).endDate], ["cancelled", "27/02/2026"]);
    await sr.restoreSubscriptionState(before);
    await sr.pauseSubscription(netflix.id);
    assert.equal((await byName("Netflix")).status, "paused");
    // Resumed months later: the next renewal is the first one from today on, on the anchor's day.
    await sr.resumeSubscription(netflix.id, "10/06/2026");
    assert.deepEqual([(await byName("Netflix")).status, (await byName("Netflix")).nextRenewal], ["active", "30/06/2026"]);
    await sr.restoreSubscriptionState({ ...(await byName("Netflix")), nextRenewal: "28/02/2026" });
    await sr.deleteSubscription(netflix.id);
    assert.equal(await byName("Netflix"), undefined);
    await sr.restoreSubscription(netflix.id);
    assert.ok(await byName("Netflix"));
  });

  await test("upkeep: trials and cancelled plans move on; a matching ledger expense is linked without asking, once", async () => {
    await sr.createSubscription(draft({ name: "Spotify", amount: 59000, nextRenewal: "10/03/2026", trial: true, trialEnd: "10/03/2026" }));
    await sr.createSubscription(draft({ name: "Old app", amount: 30000, nextRenewal: "01/03/2026" }));
    await sr.cancelSubscription((await byName("Old app")).id, "05/03/2026");
    // The bank card already paid Netflix on 27/02 (a day early, a little more) and Spotify on 11/03.
    await db.createTransactions([tx("Netflix", -265000, "27/02/2026"), tx("Thanh toan SPOTIFY", -59000, "11/03/2026"), tx("Netflix", -260000, "01/02/2026")]);
    const result = await sr.runSubscriptionUpkeep("12/03/2026");
    assert.equal(result.changed, 2);
    assert.equal((await byName("Spotify")).status, "active");
    assert.equal((await byName("Old app")).status, "ended");
    assert.deepEqual(result.linked.map((item) => [item.name, item.dueDate, item.amount]), [["Netflix", "28/02/2026", 265000], ["Spotify", "10/03/2026", 59000]]);
    assert.equal((await byName("Netflix")).nextRenewal, "31/03/2026");
    assert.equal((await byName("Spotify")).nextRenewal, "10/04/2026");
    // No ledger row was added by the app.
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM transactions WHERE deleted_at IS NULL").get().n, 4);
    // Running again links nothing more.
    assert.deepEqual((await sr.runSubscriptionUpkeep("12/03/2026")).linked, []);
    // The row from 01/02 was not used: it is not near a due renewal.
    assert.equal((await sr.listSubscriptionPayments()).length, 3);
  });

  await test("bell notifications: one per due renewal and per trial about to end, never twice", async () => {
    await sr.createSubscription(draft({ name: "YouTube Premium", amount: 79000, nextRenewal: "20/03/2026", trial: true, trialEnd: "20/03/2026" }));
    const count = () => h.raw().prepare("SELECT COUNT(*) AS n FROM app_notifications WHERE target_type = 'subscription'").get().n;
    await sr.notifySubscriptions("30/03/2026");
    // Netflix due 31/03 is not due yet; YouTube's trial ended (not warned: already past).
    assert.equal(count(), 0);
    const notices = await sr.notifySubscriptions("18/03/2026");
    assert.equal(count(), 1);
    // The same reminders are handed back for a phone notice (made once, like the bell's).
    assert.deepEqual(notices.map((n) => [n.kind, /YouTube Premium/.test(n.message)]), [["trial", true]]);
    assert.deepEqual(await sr.notifySubscriptions("18/03/2026"), []);
    await sr.notifySubscriptions("19/03/2026");
    assert.equal(count(), 1);
    await sr.notifySubscriptions("31/03/2026");
    await sr.notifySubscriptions("31/03/2026");
    // Netflix and Spotify? Spotify renews 10/04: only Netflix.
    assert.equal(count(), 2);
  });

  await test("backup: subscriptions and settled renewals go into the CSV and come back on a fresh phone", async () => {
    const before = await sr.allSubscriptionsForExport();
    const paidBefore = await sr.allSubscriptionPaymentsForExport();
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "11");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    assert.deepEqual(parsed.subscriptions.map((item) => item.uid).sort(), before.map((item) => item.uid).sort());
    assert.equal(parsed.subscriptionPayments.length, paidBefore.length);

    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    await db.importNativeTransactionsInside?.(sqlite, parsed.rows);
    await sr.importSubscriptionsInside(sqlite, parsed.subscriptions, parsed.subscriptionPayments, true);
    const after = await sr.allSubscriptionsForExport();
    const keep = (item) => [item.uid, item.name, item.amount, item.cycleUnit, item.anchorDate, item.nextRenewal, item.status, item.trialEnd, item.endDate, item.deletedAt];
    assert.deepEqual(after.map(keep).sort(), before.map(keep).sort());
    assert.deepEqual((await sr.allSubscriptionPaymentsForExport()).map((p) => [p.dueDate, p.amount, p.linked]), paidBefore.map((p) => [p.dueDate, p.amount, p.linked]));
    // Importing the same file again adds nothing.
    await sr.importSubscriptions(parsed.subscriptions, parsed.subscriptionPayments);
    assert.equal((await sr.allSubscriptionPaymentsForExport()).length, paidBefore.length);
    // A file from before 2.29 has no such rows.
    const old = csv.parseIOMoneyCsv(text.split("\r\n").filter((line) => !/^11,subscription/.test(line)).join("\r\n"));
    assert.deepEqual([old.subscriptions, old.subscriptionPayments], [[], []]);
  });
})();
