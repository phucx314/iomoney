// Noticing a request's money coming in from the bank's notification. Every notification here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const rc = require(path.join(BUILD, "data/requestCodeRepository.js"));
const pc = require(path.join(BUILD, "data/payCodeRepository.js"));
const p = require(path.join(BUILD, "domain/payCode.js"));
const r = require(path.join(BUILD, "domain/requestQr.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
/** A random source that gives these values, then repeats the last. */
const sequence = (...values) => {
  let at = 0;
  return () => values[Math.min(at++, values.length - 1)];
};
const debt = (extra) => ({ counterpartyId: 7, direction: "they_owe_me", remainingAmount: 0, deletedAt: null, date: "01/12/2026", id: 1, ...extra });
const DAY = 24 * 60 * 60 * 1000;

(async () => {
  // ---------------------------------------------------------------------------
  // Domain
  // ---------------------------------------------------------------------------

  await test("a new code is none of the codes kept now", () => {
    const first = p.newPayCode(sequence(0, 0, 0, 0));
    assert.equal(first, "IOMAAAA");
    // The first try repeats a code in use; the next one is free.
    const code = p.newUniquePayCode(["iomaaaa"], sequence(0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5));
    assert.notEqual(code, "IOMAAAA");
    assert.match(code, /^IOM[A-Z2-9]{4}$/);
    assert.throws(() => p.newUniquePayCode(["IOMAAAA"], () => 0), /no free pay code/);
    const many = new Set();
    for (let i = 0; i < 200; i += 1) many.add(p.newUniquePayCode(many));
    assert.equal(many.size, 200);
  });

  await test("the note keeps the code whole and cuts the name to fit", () => {
    assert.equal(p.withPayCode(r.requestNote("Lan"), "IOMK7Q2"), "Tra no Lan IOMK7Q2");
    const long = p.withPayCode(r.requestNote("Nguyễn Hoàng Phương Thảo"), "IOMK7Q2");
    assert.equal(long, "Tra no Nguyen Hoa IOMK7Q2");
    assert.ok(long.length <= v.TRANSFER_NOTE_MAX);
    assert.ok(long.endsWith("IOMK7Q2"));
    // The QR carries it as it is: already clean.
    const payload = r.requestQrPayload({ payload: "", bankId: "mb", accountNumber: "0123456789" }, 1500000, long);
    assert.equal(v.parsePaymentQr(payload).note, long);
  });

  await test("money coming in and money going out are told apart; an expired code is not found", () => {
    const now = new Date("2026-12-09T10:00:00Z");
    const later = (ms) => new Date(now.getTime() + ms).toISOString();
    const pending = [
      { code: "IOMOUT2", expiresAt: later(DAY) },
      { code: "IOMRQ34", expiresAt: later(7 * DAY), direction: "in" },
      { code: "IOMOLD5", expiresAt: later(-1000), direction: "in" }
    ];
    assert.deepEqual(p.findWaitingCode("ND: Linh tra no iomout2", pending, now), { code: "IOMOUT2", direction: "out" });
    assert.deepEqual(p.findWaitingCode("+1,500,000VND Tra no Lan IOMRQ34", pending, now), { code: "IOMRQ34", direction: "in" });
    assert.equal(p.findWaitingCode("+200,000VND IOMOLD5", pending, now), null);
    assert.equal(p.findWaitingCode("+200,000VND IOMZZZZ", pending, now), null);
    assert.equal(p.REQUEST_CODE_TTL_MS, 7 * DAY);
  });

  await test("the amount coming in, from made-up notifications like TCB's, MB's and Vietcombank's", () => {
    const tcb = "Techcombank\nTài khoản: 19031234xxx\nPS: +1,500,000 VND\nSố dư: 6,250,000 VND\nND: Tra no Lan IOMK7Q2";
    const mb = "Thông báo biến động số dư\nTK 01xxx789|GD: +1,500,000VND 09/12/26 10:15 |SD: 5,000,000VND|ND: TRA NO LAN IOMK7Q2";
    const vcb = "So du TK VCB 0011xxx456 +1,500,000 VND luc 09-12-2026 10:15:30. So du 7,300,000 VND. Ref MBVCB.123.Tra no Lan IOMK7Q2";
    const noSign = "VCB: Nhận 750.000 VND vào TK 0011xxx456. ND: Tra no Lan IOMK7Q2";
    for (const text of [tcb, mb, vcb]) assert.equal(p.parseNotificationAmount(text), 1500000, text);
    assert.equal(p.parseNotificationAmount(noSign), 750000);
    assert.deepEqual(p.findPayCodes(mb), ["IOMK7Q2"]);
  });

  await test("money in pays the requested debt, or the person's debts oldest first; more than owed is left to the user", () => {
    const debts = [
      debt({ id: 3, date: "05/12/2026", remainingAmount: 500000 }),
      debt({ id: 2, date: "01/12/2026", remainingAmount: 1000000 }),
      debt({ id: 4, direction: "i_owe_them", remainingAmount: 300000 }),
      debt({ id: 5, counterpartyId: 8, remainingAmount: 900000 }),
      debt({ id: 6, remainingAmount: 400000, deletedAt: "2026-12-02" })
    ];
    assert.deepEqual(r.repaymentParts(debts, 7, null, 1200000), { parts: [{ debtId: 2, amount: 1000000 }, { debtId: 3, amount: 200000 }], owed: 1500000, left: 0 });
    assert.deepEqual(r.repaymentParts(debts, 7, 3, 500000), { parts: [{ debtId: 3, amount: 500000 }], owed: 500000, left: 0 });
    assert.equal(r.repaymentParts(debts, 7, 3, 600000).left, 100000);
    assert.equal(r.repaymentParts(debts, 7, null, 2000000).left, 500000);
    assert.equal(r.repaymentParts(debts, 7, 99, 1000).owed, 0);
  });

  await test("what is left after this payment: the rest, paid off, or how much it passes what is owed", () => {
    // Lan owes 1.500.000 and pays 1.000.000: 500.000 left, not 1.500.000.
    assert.deepEqual(r.owedAfter(1500000, 1000000), { kind: "left", amount: 500000 });
    assert.deepEqual(r.owedAfter(1500000, 1500000), { kind: "left", amount: 0 });
    assert.deepEqual(r.owedAfter(1500000, 1600000), { kind: "over", amount: 100000 });
    assert.deepEqual(r.owedAfter(1500000, 0), { kind: "left", amount: 1500000 });
    // Whole dong, as the amount is recorded.
    assert.deepEqual(r.owedAfter(1500000.4, 999999.6), { kind: "left", amount: 500000 });
    // A request over everything the person owes: their debts to me together.
    const debts = [debt({ id: 2, remainingAmount: 1000000 }), debt({ id: 3, remainingAmount: 500000 }), debt({ id: 4, direction: "i_owe_them", remainingAmount: 300000 })];
    assert.deepEqual(r.owedAfter(r.repaymentParts(debts, 7, null, 0).owed, 1000000), { kind: "left", amount: 500000 });
  });

  // ---------------------------------------------------------------------------
  // Repository
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();
  const debtId = await db.createDebt({
    counterpartyId: null, newCounterpartyName: "Lan", newCounterpartyType: "person", direction: "they_owe_me", kind: "cash",
    amount: 1500000, category: "", account: "Cash", date: "01/12/2026", dueDate: "", note: ""
  });
  const lan = await db.getDebtSummary(debtId);
  const payments = () => h.raw().prepare("SELECT amount FROM debt_payments WHERE deleted_at IS NULL").all();

  await test("a request's code waits a week, is found once, and keeps the amount and time, never the text", async () => {
    const now = new Date("2026-12-09T10:00:00Z");
    await rc.saveRequestCode({ code: "IOMK7Q2", debtId, counterpartyId: lan.counterpartyId, amount: 1500000, note: "Tra no Lan" }, now);
    // The amount typed in the sheet follows.
    await rc.saveRequestCode({ code: "IOMK7Q2", debtId, counterpartyId: lan.counterpartyId, amount: 1400000, note: "Tra no Lan" }, now);
    const waiting = await rc.listWaitingRequestCodes(now);
    assert.deepEqual(waiting, [{ code: "IOMK7Q2", expiresAt: new Date(now.getTime() + 7 * DAY).toISOString(), direction: "in" }]);
    assert.deepEqual(await rc.listWaitingRequestCodes(new Date(now.getTime() + 8 * DAY)), []);
    // Deleted on the way once expired; saved again for the rest of this test.
    await rc.saveRequestCode({ code: "IOMK7Q2", debtId, counterpartyId: lan.counterpartyId, amount: 1400000, note: "Tra no Lan" }, now);

    const text = "TK 01xxx789|GD: +1,500,000VND 09/12/26 10:15 |SD: 5,000,000VND|ND: TRA NO LAN IOMK7Q2";
    const match = await rc.takeRequestMatch(text, new Date(now.getTime() + DAY));
    assert.deepEqual([match.code, match.debtId, match.amount, match.expected, match.note], ["IOMK7Q2", debtId, 1500000, 1400000, "Tra no Lan"]);
    assert.equal(await rc.takeRequestMatch(text, new Date(now.getTime() + DAY)), null);
    assert.deepEqual(await rc.listWaitingRequestCodes(now), []);
    const stored = JSON.stringify(h.raw().prepare("SELECT * FROM request_codes").all());
    assert.ok(!stored.includes("SD:") && !stored.includes("01xxx789"));
    // Never recorded by itself.
    assert.deepEqual(payments(), []);
    assert.equal((await rc.listRequestMatches()).length, 1);
  });

  await test("a quick pay's matcher leaves request codes alone; codes in use cover both kinds", async () => {
    const now = new Date("2026-12-09T10:00:00Z");
    await rc.saveRequestCode({ code: "IOMRQ34", debtId: null, counterpartyId: lan.counterpartyId, amount: 300000, note: "" }, now);
    assert.equal(await pc.applyPayCodeMatch("+300,000VND IOMRQ34", now), null);
    assert.deepEqual(payments(), []);
    await pc.savePayCode({ code: "IOMOUT2", debtId, counterpartyId: lan.counterpartyId, amount: 1000, note: "", account: "Cash" }, now);
    assert.deepEqual((await rc.listPayCodesInUse()).sort(), ["IOMK7Q2", "IOMOUT2", "IOMRQ34"]);
  });

  await test("an amount with no number in the notification is the one asked for; skipped or recorded, the code is gone", async () => {
    const now = new Date("2026-12-09T10:00:00Z");
    const match = await rc.takeRequestMatch("Ban vua nhan tien. ND: IOMRQ34", now);
    assert.equal(match.amount, 300000);
    await rc.dropRequestCode("iomrq34");
    await rc.dropRequestCode("IOMK7Q2");
    assert.deepEqual(await rc.listRequestMatches(), []);
    assert.equal(await rc.takeRequestMatch("+300,000VND IOMRQ34", now), null);
  });
})();
