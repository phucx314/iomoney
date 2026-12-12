// Sharing a subscription: members' parts become debts they owe me, once per renewal. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const c = require(path.join(BUILD, "data/contactsRepository.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const draft = (extra = {}) => ({
  name: "Netflix", amount: 260000, cycleCount: 1, cycleUnit: "month", nextRenewal: "15/12/2026", account: "Card", category: "Subscriptions",
  note: "", startDate: "", trial: false, trialEnd: "", ...extra
});
const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);
const debts = () => h.raw().prepare("SELECT d.principal, d.direction, d.kind, d.category, d.note, d.date, p.name FROM debts d JOIN counterparties p ON p.id = d.counterparty_id WHERE d.deleted_at IS NULL ORDER BY d.id").all();
const ledgerRows = () => h.raw().prepare("SELECT COUNT(*) AS n FROM transactions WHERE deleted_at IS NULL").get().n;

(async () => {
  h.freshDb();
  await db.initDb();
  const person = async (name) => {
    const id = await c.createPerson({ name, phone: "", email: "", note: "" });
    return (await db.listCounterparties()).find((p) => p.id === id);
  };
  const lan = await person("Lan");
  const minh = await person("Minh");
  await sr.createSubscription(draft());
  let netflix = await byName("Netflix");

  await test("members: set amounts above the price are refused; people are kept once", async () => {
    await assert.rejects(() => sr.saveSubscriptionMembers(netflix.id, [{ counterpartyUid: lan.uid, share: 200000 }, { counterpartyUid: minh.uid, share: 100000 }], true), /more than the price/);
    await sr.saveSubscriptionMembers(netflix.id, [{ counterpartyUid: lan.uid, share: null }, { counterpartyUid: minh.uid, share: null }, { counterpartyUid: lan.uid, share: null }], true);
    assert.equal((await sr.listSubscriptionMembers()).length, 2);
  });

  let record;
  await test("recording a renewal makes each member's part a debt they owe me, with no extra ledger row", async () => {
    const before = ledgerRows();
    record = await sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "15/12/2026");
    assert.equal(ledgerRows(), before + 1);
    assert.deepEqual(debts(), [
      { principal: 86666, direction: "they_owe_me", kind: "deferred", category: "Subscriptions", note: "Netflix, month 12/2026", date: "15/12/2026", name: "Lan" },
      { principal: 86666, direction: "they_owe_me", kind: "deferred", category: "Subscriptions", note: "Netflix, month 12/2026", date: "15/12/2026", name: "Minh" }
    ]);
    assert.equal(record.debtIds.length, 2);
    assert.equal((await sr.listShareDebts()).length, 2);
  });

  await test("Undo takes the members' debts back; recording again makes them once more, never twice", async () => {
    await sr.undoRenewal(record);
    assert.deepEqual(debts(), []);
    record = await sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "15/12/2026");
    assert.equal(debts().length, 2);
    // Upkeep for the same renewal adds nothing.
    await sr.runSubscriptionUpkeep("16/12/2026");
    assert.equal(debts().length, 2);
  });

  await test("a renewal found in the ledger makes the debts too; a member added later only counts from then on", async () => {
    await sr.saveSubscriptionMembers(netflix.id, [{ counterpartyUid: lan.uid, share: 100000 }, { counterpartyUid: minh.uid, share: null }], true);
    await db.createTransactions([{ externalId: null, note: "NETFLIX.COM", amount: -260000, category: "Subscriptions", reportGroup: "expense", debtId: null, account: "Card", currency: "VND", date: "15/01/2027", event: "", excludeReport: false, important: false }]);
    const result = await sr.runSubscriptionUpkeep("16/01/2027");
    assert.deepEqual([result.linked.length, result.debts], [1, 2]);
    assert.deepEqual(debts().slice(2).map((d) => [d.name, d.principal, d.note]), [["Lan", 100000, "Netflix, month 01/2027"], ["Minh", 80000, "Netflix, month 01/2027"]]);
  });

  await test("with auto debts off, a paid renewal makes no debt", async () => {
    await sr.saveSubscriptionMembers(netflix.id, [{ counterpartyUid: lan.uid, share: null }], false);
    netflix = await byName("Netflix");
    assert.equal(netflix.autoDebts, false);
    const count = debts().length;
    await sr.recordRenewal(netflix.id, { amount: 260000, account: "Card" }, "15/02/2027");
    assert.equal(debts().length, count);
  });

  await test("a USD plan: the price stays in USD, the VND charged is recorded, history keeps both; rates are saved", async () => {
    assert.deepEqual(await sr.getSubscriptionRates(), {});
    assert.deepEqual(await sr.saveSubscriptionRate("USD", 25500), { USD: 25500 });
    await sr.createSubscription(draft({ name: "ChatGPT Plus", amount: 19.999, currency: "USD", merchantKeywords: ["openai", "OPENAI"], nextRenewal: "20/12/2026" }));
    const gpt = await byName("ChatGPT Plus");
    assert.deepEqual([gpt.amount, gpt.currency, gpt.merchantKeywords], [20, "USD", ["OPENAI"]]);
    await sr.recordRenewal(gpt.id, { amount: 523000, account: "Card" }, "20/12/2026");
    const paid = (await sr.listSubscriptionPayments()).find((p) => p.subscriptionUid === gpt.uid);
    assert.deepEqual([paid.amount, paid.currency, paid.originalAmount], [523000, "USD", 20]);
    // Next month the card charge is found by its merchant word, at the rate, within 15%.
    await db.createTransactions([{ externalId: null, note: "OPENAI *CHATGPT", amount: -541000, category: "Subscriptions", reportGroup: "expense", debtId: null, account: "Card", currency: "VND", date: "21/01/2027", event: "", excludeReport: false, important: false }]);
    const result = await sr.runSubscriptionUpkeep("22/01/2027");
    assert.ok(result.linked.some((item) => item.name === "ChatGPT Plus" && item.amount === 541000));
    await sr.saveSubscriptionRate("USD", 0);
    assert.deepEqual(await sr.getSubscriptionRates(), {});
  });

  await test("backup: members, auto debts and share links come back", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    assert.equal(parsed.subscriptionShares.length, 4);
    assert.ok(parsed.subscriptionMembers.length >= 2);
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    await sr.importSubscriptionsInside(sqlite, parsed.subscriptions, parsed.subscriptionPayments, true);
    await sr.importSubscriptionSharingInside(sqlite, parsed.subscriptionMembers, parsed.subscriptionShares, true);
    assert.equal((await byName("Netflix")).autoDebts, false);
    assert.deepEqual((await sr.listSubscriptionMembers()).map((m) => m.counterpartyUid), [lan.uid]);
    assert.equal((await sr.listShareDebts()).length, 4);
  });
})();