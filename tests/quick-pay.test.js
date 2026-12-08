// Paying back by QR: the transfer note template, which debt a transfer pays, and when to ask
// "Did you transfer?". Names here are made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const p = require(path.join(BUILD, "domain/quickPay.js"));

test("the template is filled in and cleaned for banks", () => {
  assert.equal(p.fillTransferNote(p.DEFAULT_TRANSFER_NOTE, { name: "Linh", to: "Minh" }), "Linh tra no");
  assert.equal(p.fillTransferNote("{name} trả nợ {to}", { name: "Lan", to: "Đặng Minh" }), "Lan tra no Dang Minh");
  // No profile name: the rest stays, without a space in front.
  assert.equal(p.fillTransferNote("{name} tra no", { name: " ", to: "Minh" }), "tra no");
  assert.equal(p.fillTransferNote("{TO}: tien dien", { name: "", to: "Minh" }), "Minh tien dien");
  assert.equal(p.fillTransferNote("", { name: "Linh", to: "Minh" }), "");
  assert.equal(p.fillTransferNote("{name} tra no tien an trua {to}", { name: "Nguyen Van An", to: "Minh" }).length, 25);
});

const debt = (id, extra) => ({ id, counterpartyId: 1, direction: "i_owe_them", deletedAt: null, remainingAmount: 100000, date: "05/12/2026", ...extra });

test("a transfer pays the oldest open debt I owe this person", () => {
  const debts = [
    debt(1, { date: "01/12/2026", direction: "they_owe_me" }),
    debt(2, { date: "03/12/2026" }),
    debt(3, { date: "20/11/2026", remainingAmount: 0 }),
    debt(4, { date: "02/12/2026", deletedAt: "x" }),
    debt(5, { date: "03/12/2026" }),
    debt(6, { date: "28/11/2026", counterpartyId: 2 }),
    debt(7, { date: "15/01/2027" })
  ];
  assert.equal(p.debtToPay(debts, 1).id, 2);
  assert.equal(p.debtToPay(debts, 2).id, 6);
  assert.equal(p.debtToPay(debts, 3), null);
});

test("ask once, only after share / save / copy and a real trip away, with an amount and a debt", () => {
  const base = { acted: true, awayMs: 10000, asked: false, amount: 500000, debtId: 4 };
  assert.equal(p.shouldAskTransferred(base), true);
  assert.equal(p.shouldAskTransferred({ ...base, acted: false }), false);
  assert.equal(p.shouldAskTransferred({ ...base, asked: true }), false);
  assert.equal(p.shouldAskTransferred({ ...base, awayMs: p.MIN_AWAY_MS - 1 }), false);
  assert.equal(p.shouldAskTransferred({ ...base, amount: 0 }), false);
  assert.equal(p.shouldAskTransferred({ ...base, debtId: null }), false);
});

test("a quick pay starts with the part payment being typed, otherwise what is left", () => {
  assert.equal(p.quickPayStartAmount({ debt: { remainingAmount: 250000 } }), 250000);
  assert.equal(p.quickPayStartAmount({ amount: 100000, debt: { remainingAmount: 250000 } }), 100000);
  // Nothing typed yet (0) is not a part payment.
  assert.equal(p.quickPayStartAmount({ amount: 0, debt: { remainingAmount: 250000 } }), 250000);
  assert.equal(p.quickPayStartAmount({ amount: 50000, debt: null }), 50000);
  assert.equal(p.quickPayStartAmount({ debt: null }), 0);
});

const open = (direction, remainingAmount) => ({ direction, remainingAmount });

test("a settle pays what I owe minus what they owe me", () => {
  // Mixed directions: the net.
  assert.equal(p.settlePayAmount([open("i_owe_them", 200000), open("i_owe_them", 80000), open("they_owe_me", 30000), open("they_owe_me", 1500)]), 248500);
  // "Pay all" on one debt: what is left of it.
  assert.equal(p.settlePayAmount([open("i_owe_them", 120000)]), 120000);
  // Paid debts do not count.
  assert.equal(p.settlePayAmount([open("i_owe_them", 0), open("they_owe_me", 0), open("i_owe_them", 5000)]), 5000);
  // It evens out, or they owe me: nothing to transfer.
  assert.equal(p.settlePayAmount([open("i_owe_them", 50000), open("they_owe_me", 50000)]), 0);
  assert.equal(p.settlePayAmount([open("i_owe_them", 10000), open("they_owe_me", 90000)]), 0);
  assert.equal(p.settlePayAmount([]), 0);
});

test("a transfer from the settle sheet is recorded once, as the settle", () => {
  const settle = { amount: 248500 };
  assert.equal(p.quickPayRecording({ settle }, 248500), "settle");
  // Another amount: nothing, the settle sheet's Pay button is still there.
  assert.equal(p.quickPayRecording({ settle }, 100000), "none");
  assert.equal(p.quickPayRecording({ settle }, 0), "none");
  // Elsewhere: a payment on the debt, as before.
  assert.equal(p.quickPayRecording({}, 100000), "payment");
  assert.equal(p.quickPayRecording({ settle: null }, 100000), "payment");
  // No pay code for a settle, so a bank notification cannot record a payment on top of it.
  assert.equal(p.quickPayWantsPayCode({ debt: { id: 1 }, settle }), false);
  assert.equal(p.quickPayWantsPayCode({ debt: { id: 1 } }), true);
  assert.equal(p.quickPayWantsPayCode({ debt: null }), false);
});
