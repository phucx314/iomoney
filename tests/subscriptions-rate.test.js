// Foreign-currency plans: the VND really charged is forecast from the plan's last charge (tax and fees
// included), or at the bare rate before any (marked provisional). Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const s = require(path.join(BUILD, "domain/subscriptions.js"));
const db = require(path.join(BUILD, "data/db.js"));
const c = require(path.join(BUILD, "data/contactsRepository.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const sub = (extra = {}) => ({
  id: 1, uid: "sub-a", name: "Cloud Notes Pro", amount: 10, currency: "USD", merchantKeywords: ["CLOUDNOTES"], cycleCount: 1, cycleUnit: "month",
  anchorDate: "05/01/2026", nextRenewal: "05/01/2026", account: "Card", category: "Subscriptions", note: "", startDate: "05/01/2026", status: "active",
  trialEnd: "", endDate: "", autoDebts: true, createdAt: "", updatedAt: "", ...extra
});
const pay = (extra = {}) => ({ id: 1, uid: "p-1", subscriptionUid: "sub-a", dueDate: "05/01/2026", transactionUid: "t-1", amount: 280000, currency: "USD", originalAmount: 10, linked: "manual", createdAt: "", ...extra });
const rates = { USD: 25000 };

test("the learned rate is the latest real charge over the list price then, in the plan's currency only", () => {
  const payments = [
    pay({ id: 1, uid: "p-1", dueDate: "05/01/2026", amount: 280000 }),
    pay({ id: 2, uid: "p-2", dueDate: "05/03/2026", amount: 290000 }),
    pay({ id: 3, uid: "p-3", dueDate: "05/02/2026", amount: 300000 }),
    // Another plan, a VND payment and one without the price then: never used.
    pay({ id: 4, uid: "p-4", subscriptionUid: "sub-b", dueDate: "05/04/2026", amount: 999000 }),
    pay({ id: 5, uid: "p-5", dueDate: "05/05/2026", currency: "VND", originalAmount: null, amount: 1 }),
    pay({ id: 6, uid: "p-6", dueDate: "05/06/2026", originalAmount: null, amount: 1 })
  ];
  assert.equal(s.learnedRate(sub(), payments), 29000);
  // The plan moved to EUR: its USD payments say nothing about it.
  assert.equal(s.learnedRate(sub({ currency: "EUR" }), payments), null);
  assert.equal(s.learnedRate(sub({ currency: "VND", amount: 260000 }), payments), null);
  assert.equal(s.learnedRate(sub(), []), null);
  const [withRate] = s.withLearnedRates([sub()], payments);
  assert.equal(withRate.learnedRate, 29000);
});

test("forecast: learned rate first, scaled by a new price; before that the bare rate, marked provisional", () => {
  // Nothing paid yet: 10 USD x 25.000. An old tax + fees value (2.30.0) is not used any more.
  assert.equal(s.forecastVnd(sub(), rates), 250000);
  assert.equal(s.forecastVnd(sub({ feePercent: 10 }), rates), 250000);
  assert.equal(s.isProvisional(sub()), true);
  // Paid once at 28.000 per USD: the learned rate wins, and it is no longer provisional.
  assert.equal(s.forecastVnd(sub({ learnedRate: 28000 }), rates), 280000);
  assert.equal(s.isProvisional(sub({ learnedRate: 28000 })), false);
  assert.equal(s.isProvisional(sub({ currency: "VND", amount: 59000 })), false);
  // The list price went up to 12 USD: the forecast follows it.
  assert.equal(s.forecastVnd(sub({ amount: 12, learnedRate: 28000 }), rates), 336000);
  // A learned rate works even without a rate set.
  assert.equal(s.forecastVnd(sub({ learnedRate: 28000 }), {}), 280000);
});

test("VND plans are untouched; no rate and nothing paid stays null", () => {
  assert.equal(s.forecastVnd(sub({ currency: "VND", amount: 260000, learnedRate: 3 }), rates), 260000);
  assert.equal(s.forecastVnd(sub(), {}), null);
  assert.equal(s.forecastVnd(sub(), { USD: 0 }), null);
  const costs = s.fixedCosts([sub()], {});
  assert.deepEqual([costs.monthly, costs.unpriced], [0, 1]);
  assert.equal(s.myMonthlyAmount(sub(), [], {}), null);
  assert.equal(s.findRenewalRow(sub(), "05/01/2026", [{ uid: "r", note: "CLOUDNOTES", amount: -280000, date: "05/01/2026" }], new Set(), {}), null);
});

test("fixed costs, my part and member splits use the forecast", () => {
  const plan = sub({ uid: "sub-a", learnedRate: 28000 });
  const vnd = sub({ id: 2, uid: "sub-v", name: "Music", currency: "VND", amount: 59000 });
  assert.deepEqual(s.fixedCosts([plan, vnd], rates), { monthly: 339000, yearly: 4068000, count: 2, unpriced: 0 });
  const members = [{ id: 1, uid: "m-1", subscriptionUid: "sub-a", counterpartyUid: "p-1", share: null, createdAt: "" }];
  // 280.000 shared by two: 140.000 each.
  assert.equal(s.myMonthlyAmount(plan, members, rates), 140000);
  assert.deepEqual(s.myFixedCosts([plan, vnd], members, rates), { monthly: 199000, yearly: 2388000 });
});

test("matching keeps 15% for a foreign plan, centred on the forecast", () => {
  const row = (amount) => [{ uid: `r${amount}`, note: "CLOUDNOTES*SUB", amount: -amount, date: "06/01/2026" }];
  const learned = sub({ learnedRate: 28000 });
  // 280.000 forecast: 315.000 is in (12.5%), 330.000 is out (17.9%).
  assert.ok(s.findRenewalRow(learned, "05/01/2026", row(315000), new Set(), rates));
  assert.equal(s.findRenewalRow(learned, "05/01/2026", row(330000), new Set(), rates), null);
  // Before any payment, around the bare rate (250.000): 280.000 is in (12%), 315.000 is out (26%).
  assert.ok(s.findRenewalRow(sub(), "05/01/2026", row(280000), new Set(), rates));
  assert.equal(s.findRenewalRow(sub(), "05/01/2026", row(315000), new Set(), rates), null);
});

test("difference to the list price: whole percent, none for VND, without the price or a rate", () => {
  assert.equal(s.listPriceGap(pay({ amount: 282500 }), rates), 13);
  assert.equal(s.listPriceGap(pay({ amount: 240000 }), rates), -4);
  assert.equal(s.listPriceGap(pay({ amount: 250000 }), rates), 0);
  assert.equal(s.listPriceGap(pay({ currency: "VND", originalAmount: null }), rates), null);
  assert.equal(s.listPriceGap(pay({ originalAmount: null }), rates), null);
  assert.equal(s.listPriceGap(pay(), {}), null);
});

const draft = (extra = {}) => ({
  name: "Cloud Notes Pro", amount: 10, currency: "USD", merchantKeywords: ["CLOUDNOTES"], cycleCount: 1, cycleUnit: "month",
  nextRenewal: "05/01/2026", account: "Card", category: "Subscriptions", note: "", startDate: "05/01/2026", trial: false, trialEnd: "", ...extra
});
const tx = (note, amount, date) => ({ externalId: null, note, amount, category: "Subscriptions", reportGroup: "expense", debtId: null, account: "Card", currency: "VND", date, event: "", excludeReport: false, important: false });
const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);

(async () => {
  h.freshDb();
  await db.initDb();

  await test("before a payment the forecast is the price at the rate; the first payment teaches the real rate", async () => {
    await sr.saveSubscriptionRate("USD", 25000);
    await sr.createSubscription(draft());
    let plan = await byName("Cloud Notes Pro");
    assert.equal(plan.learnedRate, null);
    assert.ok(!("feePercent" in plan));
    assert.equal(s.forecastVnd(plan, await sr.getSubscriptionRates()), 250000);
    // A 2.30.0 phone may have a tax + fees value in the column: it is not read, and an edit clears it.
    h.raw().prepare("UPDATE subscriptions SET fee_percent = 10 WHERE id = ?").run(plan.id);
    assert.equal(s.forecastVnd(await byName("Cloud Notes Pro"), await sr.getSubscriptionRates()), 250000);
    await sr.updateSubscription(plan.id, draft());
    assert.equal(h.raw().prepare("SELECT fee_percent FROM subscriptions WHERE id = ?").get(plan.id).fee_percent, 0);

    const record = await sr.recordRenewal(plan.id, { amount: 283000, account: "Card" }, "05/01/2026");
    plan = await byName("Cloud Notes Pro");
    assert.equal(plan.learnedRate, 28300);
    assert.equal(s.forecastVnd(plan, await sr.getSubscriptionRates()), 283000);
    // Undo takes the lesson back too: the payment's ledger row is gone.
    await sr.undoRenewal(record);
    assert.equal((await byName("Cloud Notes Pro")).learnedRate, null);
    await sr.recordRenewal(plan.id, { amount: 283000, account: "Card" }, "05/01/2026");
  });

  await test("upkeep finds next month's charge around the learned forecast, not the bare rate", async () => {
    // 283.000 forecast: 300.000 is 6% off (at the bare 250.000 it would be 20% off, out).
    await db.createTransactions([tx("CLOUDNOTES*SUB 10.00 USD", -300000, "06/02/2026")]);
    const result = await sr.runSubscriptionUpkeep("07/02/2026");
    assert.deepEqual(result.linked.map((item) => [item.name, item.dueDate, item.amount]), [["Cloud Notes Pro", "05/02/2026", 300000]]);
    assert.equal((await byName("Cloud Notes Pro")).learnedRate, 30000);
  });

  await test("a set member amount above a foreign plan's VND price is refused; below it is fine", async () => {
    const id = await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    const { uid } = h.raw().prepare("SELECT uid FROM counterparties WHERE id = ?").get(id);
    const plan = await byName("Cloud Notes Pro");
    // 10 USD at 30.000: 300.000. A set 100.000 was refused before (it was checked against "10").
    await sr.saveSubscriptionMembers(plan.id, [{ counterpartyUid: uid, share: 100000 }], false);
    await assert.rejects(() => sr.saveSubscriptionMembers(plan.id, [{ counterpartyUid: uid, share: 400000 }], false), /more than the price/);
  });

  await test("backups: no tax + fees or learned rate written; a 2.30.0 backup with tax + fees still restores", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.ok(parsed.subscriptions.every((item) => !("learnedRate" in item) && !("feePercent" in item)));
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    const from230 = parsed.subscriptions.map((item) => ({ ...item, feePercent: 10 }));
    await sr.importSubscriptionsInside(sqlite, from230, [], true);
    const restored = await byName("Cloud Notes Pro");
    assert.deepEqual([restored.amount, restored.currency], [10, "USD"]);
    assert.equal(h.raw().prepare("SELECT fee_percent FROM subscriptions WHERE id = ?").get(restored.id).fee_percent, 0);
  });
})();
