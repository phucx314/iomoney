// Subscriptions: renewals, life cycle, ledger matching and history (domain only). Data here is made up.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const s = require(path.join(BUILD, "domain/subscriptions.js"));

const sub = (extra = {}) => ({
  id: 1, uid: "sub-1", name: "Netflix", amount: 260000, cycleCount: 1, cycleUnit: "month", anchorDate: "15/01/2026", nextRenewal: "15/01/2026",
  account: "Card", category: "Subscriptions", note: "", startDate: "15/01/2026", status: "active", trialEnd: "", endDate: "", createdAt: "", updatedAt: "", ...extra
});
const month = { cycleCount: 1, cycleUnit: "month" };

test("month ends: the 31st comes back after short months, never drifting", () => {
  assert.equal(s.renewalAt("31/01/2026", month, 1), "28/02/2026");
  assert.equal(s.renewalAt("31/01/2026", month, 2), "31/03/2026");
  assert.equal(s.renewalAt("31/01/2026", month, 3), "30/04/2026");
  assert.equal(s.renewalAt("31/01/2028", month, 1), "29/02/2028");
  assert.equal(s.renewalAt("30/01/2026", month, 1), "28/02/2026");
  // Rolling one renewal at a time stays on the anchor's day.
  let next = "31/01/2026";
  const seen = [];
  for (let i = 0; i < 4; i += 1) {
    next = s.rolledRenewal({ anchorDate: "31/01/2026", nextRenewal: next, ...month });
    seen.push(next);
  }
  assert.deepEqual(seen, ["28/02/2026", "31/03/2026", "30/04/2026", "31/05/2026"]);
});

test("years, leap days, N months and weeks", () => {
  const year = { cycleCount: 1, cycleUnit: "year" };
  assert.equal(s.renewalAt("29/02/2028", year, 1), "28/02/2029");
  assert.equal(s.renewalAt("29/02/2028", year, 4), "29/02/2032");
  assert.equal(s.renewalAt("10/12/2026", { cycleCount: 3, cycleUnit: "month" }, 1), "10/03/2027");
  assert.equal(s.renewalAt("31/08/2026", { cycleCount: 6, cycleUnit: "month" }, 1), "28/02/2027");
  assert.equal(s.renewalAt("28/12/2026", { cycleCount: 2, cycleUnit: "week" }, 1), "11/01/2027");
  assert.equal(s.renewalAfter("31/01/2026", month, "15/06/2026"), "30/06/2026");
  assert.equal(s.renewalAfter("31/01/2026", month, "30/06/2026"), "31/07/2026");
  assert.equal(s.renewalAfter("31/01/2026", month, "01/01/2026"), "31/01/2026");
  assert.equal(s.renewalAfter("01/01/2020", year, "31/12/2026"), "01/01/2027");
  assert.equal(s.isDate("29/02/2027"), false);
  assert.equal(s.isDate("29/02/2028"), true);
});

test("monthly and yearly cost: a year is shared by 12 months; only active and trial count", () => {
  assert.equal(s.monthlyAmount(sub({ amount: 1200000, cycleUnit: "year" })), 100000);
  assert.equal(s.monthlyAmount(sub({ amount: 300000, cycleCount: 3 })), 100000);
  assert.equal(Math.round(s.monthlyAmount(sub({ amount: 60000, cycleUnit: "week" }))), 260000);
  const costs = s.fixedCosts([
    sub({ amount: 260000 }),
    sub({ amount: 1200000, cycleUnit: "year" }),
    sub({ amount: 59000, status: "trial", trialEnd: "20/12/2026" }),
    sub({ amount: 99000, status: "paused" }),
    sub({ amount: 79000, status: "cancelled", endDate: "30/12/2026" }),
    sub({ amount: 50000, status: "ended" })
  ]);
  assert.deepEqual(costs, { monthly: 419000, yearly: 5028000, count: 3, unpriced: 0 });
});

test("life cycle: a cancelled plan ends after its last day; a trial is active from the day it ends", () => {
  const cancelled = sub({ status: "cancelled", endDate: "20/12/2026" });
  assert.equal(s.statusOn(cancelled, "20/12/2026"), null);
  assert.equal(s.statusOn(cancelled, "21/12/2026"), "ended");
  const trial = sub({ status: "trial", trialEnd: "20/12/2026" });
  assert.equal(s.statusOn(trial, "19/12/2026"), null);
  assert.equal(s.statusOn(trial, "20/12/2026"), "active");
  assert.equal(s.statusOn(sub(), "01/01/2030"), null);
  assert.equal(s.statusOn(sub({ status: "paused" }), "01/01/2030"), null);
});

test("due: active plans on or after their renewal; trials warn 2 days before by default", () => {
  assert.equal(s.isDue(sub({ nextRenewal: "12/12/2026" }), "12/12/2026"), true);
  assert.equal(s.isDue(sub({ nextRenewal: "10/12/2026" }), "12/12/2026"), true);
  assert.equal(s.isDue(sub({ nextRenewal: "13/12/2026" }), "12/12/2026"), false);
  for (const status of ["trial", "cancelled", "paused", "ended"]) assert.equal(s.isDue(sub({ status, nextRenewal: "01/12/2026" }), "12/12/2026"), false);
  const trial = sub({ status: "trial", trialEnd: "14/12/2026" });
  assert.equal(s.trialEndingSoon(trial, "11/12/2026"), false);
  assert.equal(s.trialEndingSoon(trial, "12/12/2026"), true);
  assert.equal(s.trialEndingSoon(trial, "14/12/2026"), true);
  assert.equal(s.trialEndingSoon(trial, "15/12/2026"), false);
  assert.equal(s.trialEndingSoon(trial, "11/12/2026", 3), true);
});

test("what a row says, and the order: soonest first, paused then ended last", () => {
  const today = "12/12/2026";
  assert.deepEqual(s.renewalInfo(sub({ nextRenewal: "15/12/2026" }), today), { kind: "renews", days: 3, date: "15/12/2026" });
  assert.deepEqual(s.renewalInfo(sub({ status: "trial", trialEnd: "14/12/2026" }), today), { kind: "trialEnds", days: 2, date: "14/12/2026" });
  assert.deepEqual(s.renewalInfo(sub({ status: "cancelled", endDate: "31/12/2026" }), today), { kind: "usableUntil", date: "31/12/2026" });
  const list = [
    sub({ uid: "a", name: "Ended", status: "ended" }),
    sub({ uid: "b", name: "Spotify", nextRenewal: "20/12/2026" }),
    sub({ uid: "c", name: "Paused", status: "paused" }),
    sub({ uid: "d", name: "YouTube", status: "trial", trialEnd: "14/12/2026" }),
    sub({ uid: "e", name: "iCloud", nextRenewal: "13/12/2026" })
  ];
  assert.deepEqual(s.sortSubscriptions(list).map((item) => item.uid), ["e", "d", "b", "c", "a"]);
  assert.equal(s.nextUp(list, today).uid, "e");
});

test("a ledger row is the renewal: name in the note, amount within 10%, date within 3 days; never twice", () => {
  const netflix = sub({ amount: 260000 });
  const rows = [
    { uid: "far", note: "Netflix", amount: -260000, date: "20/12/2026" },
    { uid: "income", note: "Netflix refund", amount: 260000, date: "12/12/2026" },
    { uid: "pricey", note: "netflix", amount: -300000, date: "12/12/2026" },
    { uid: "other", note: "Spotify", amount: -260000, date: "12/12/2026" },
    { uid: "near", note: "Thanh toan NETFLIX.COM", amount: -275000, date: "14/12/2026" },
    { uid: "best", note: "Gói Netflix tháng 12", amount: -255000, date: "13/12/2026" },
    { uid: "gone", note: "Netflix", amount: -260000, date: "12/12/2026", deletedAt: "2026-12-12" }
  ];
  assert.equal(s.findRenewalRow(netflix, "12/12/2026", rows, new Set()).uid, "best");
  assert.equal(s.findRenewalRow(netflix, "12/12/2026", rows, new Set(["best"])).uid, "near");
  assert.equal(s.findRenewalRow(netflix, "12/12/2026", rows, new Set(["best", "near"])), null);
  // Vietnamese marks and case do not matter.
  assert.equal(s.findRenewalRow(sub({ name: "Gói Học tiếng Anh", amount: 99000 }), "12/12/2026", [{ uid: "x", note: "goi hoc TIENG anh", amount: -99000, date: "09/12/2026" }], new Set()).uid, "x");
});

test("history: latest first, the total, and a price rise from the payment before", () => {
  const pay = (id, dueDate, amount) => ({ id, uid: `p${id}`, subscriptionUid: "sub-1", dueDate, transactionUid: `t${id}`, amount, linked: "manual", createdAt: "" });
  const history = s.paymentHistory([pay(1, "15/10/2026", 220000), pay(2, "15/11/2026", 220000), pay(3, "15/12/2026", 260000)]);
  assert.deepEqual(history.payments.map((item) => item.id), [3, 2, 1]);
  assert.equal(history.total, 700000);
  assert.deepEqual(history.rise, { from: 220000, to: 260000 });
  assert.equal(s.paymentHistory([pay(1, "15/10/2026", 260000), pay(2, "15/11/2026", 220000)]).rise, null);
  assert.deepEqual(s.paymentHistory([]), { payments: [], total: 0, rise: null });
});

test("sharing: an even split in whole dong, the odd dong left to me; set amounts first", () => {
  const m = (uid, share = null) => ({ uid, counterpartyUid: `p-${uid}`, share });
  assert.deepEqual(s.splitShares(260000, [m("a"), m("b")]), {
    shares: [{ memberUid: "a", counterpartyUid: "p-a", amount: 86666 }, { memberUid: "b", counterpartyUid: "p-b", amount: 86666 }],
    mine: 86668,
    valid: true
  });
  const mixed = s.splitShares(260000, [m("a", 100000), m("b")]);
  assert.deepEqual(mixed.shares.map((x) => x.amount), [100000, 80000]);
  assert.equal(mixed.mine, 80000);
  assert.equal(s.splitShares(100000, [m("a", 60000), m("b", 50000)]).valid, false);
  assert.deepEqual(s.splitShares(100000, []), { shares: [], mine: 100000, valid: true });
  // Everyone's parts add up to the price.
  const odd = s.splitShares(100001, [m("a"), m("b"), m("c")]);
  assert.equal(odd.shares.reduce((sum, x) => sum + x.amount, 0) + odd.mine, 100001);
  assert.ok(odd.mine >= odd.shares[0].amount);
});

test("my fixed costs once members pay their part; period labels", () => {
  const family = sub({ uid: "fam", amount: 260000 });
  const solo = sub({ uid: "solo", amount: 1200000, cycleUnit: "year" });
  const members = [{ id: 1, uid: "a", subscriptionUid: "fam", counterpartyUid: "p-a", share: null, createdAt: "" }, { id: 2, uid: "b", subscriptionUid: "fam", counterpartyUid: "p-b", share: null, createdAt: "" }];
  assert.deepEqual(s.myFixedCosts([family, solo], members), { monthly: 186668, yearly: 2240016 });
  assert.deepEqual(s.periodOf({ cycleUnit: "month" }, "15/12/2026"), { kind: "month", text: "12/2026" });
  assert.deepEqual(s.periodOf({ cycleUnit: "year" }, "15/12/2026"), { kind: "year", text: "2026" });
  assert.deepEqual(s.periodOf({ cycleUnit: "week" }, "15/12/2026"), { kind: "date", text: "15/12/2026" });
});

test("other currencies: VND at the user's rate, kept apart when there is no rate", () => {
  const usd = sub({ uid: "u", name: "ChatGPT Plus", amount: 20, currency: "USD" });
  assert.equal(s.toVnd(20, "USD", { USD: 25500 }), 510000);
  assert.equal(s.toVnd(20, "USD", {}), null);
  assert.equal(s.toVnd(260000, "VND", {}), 260000);
  assert.equal(s.roundPrice(12.999, "USD"), 13);
  assert.equal(s.roundPrice(12.994, "USD"), 12.99);
  assert.equal(s.roundPrice(1234.5, "VND"), 1235);
  assert.deepEqual(s.fixedCosts([sub({ currency: "VND" }), usd], { USD: 25500 }), { monthly: 770000, yearly: 9240000, count: 2, unpriced: 0 });
  assert.deepEqual(s.fixedCosts([sub({ currency: "VND" }), usd], {}), { monthly: 260000, yearly: 3120000, count: 2, unpriced: 1 });
  // A foreign charge may be off by the rate and card fees: 15%.
  const rows = [{ uid: "fx", note: "OPENAI *CHATGPT SUBSCR", amount: -540000, date: "12/12/2026" }];
  assert.equal(s.findRenewalRow({ ...usd, merchantKeywords: ["OPENAI"] }, "12/12/2026", rows, new Set(), { USD: 25500 }).uid, "fx");
  assert.equal(s.findRenewalRow({ ...usd, merchantKeywords: ["OPENAI"] }, "12/12/2026", rows, new Set(), {}), null);
  // Merchant words count like the name.
  assert.equal(s.findRenewalRow(sub({ merchantKeywords: ["NETFLIX.COM"], name: "Phim" }), "12/12/2026", [{ uid: "n", note: "NETFLIX.COM AMSTERDAM", amount: -260000, date: "12/12/2026" }], new Set()).uid, "n");
});

test("merchant words: suggested for known services, parsed, looked for only near a renewal", () => {
  assert.deepEqual(s.suggestKeywords("Netflix gia đình"), ["NETFLIX.COM", "NETFLIX"]);
  assert.deepEqual(s.suggestKeywords("iCloud+ 200GB"), ["APPLE.COM/BILL", "APPLE.COM"]);
  assert.deepEqual(s.suggestKeywords("Phòng gym"), []);
  assert.deepEqual(s.parseKeywords(" netflix.com, NETFLIX ,, ab, netflix "), ["NETFLIX.COM", "NETFLIX"]);
  const netflix = sub({ uid: "n", nextRenewal: "15/12/2026", merchantKeywords: ["NETFLIX.COM"] });
  const spotify = sub({ uid: "s", name: "Spotify", nextRenewal: "30/12/2026", merchantKeywords: ["SPOTIFY"] });
  const paused = sub({ uid: "p", name: "Paused", status: "paused", nextRenewal: "13/12/2026", merchantKeywords: ["PAUSED"] });
  assert.deepEqual(s.waitingKeywords([netflix, spotify, paused], "12/12/2026"), [{ keyword: "NETFLIX.COM", subscriptionUid: "n", until: "18/12/2026" }]);
  assert.deepEqual(s.waitingKeywords([netflix], "11/12/2026"), []);
  // Made-up card notifications.
  const tcb = "Techcombank: TK 1903xxxx -260,000 VND tai NETFLIX.COM luc 15/12/2026. SD 5,000,000 VND";
  const vcb = "VCB: -59,000 VND SPOTIFY P2D3 STOCKHOLM 30/12";
  assert.equal(s.matchMerchantText(tcb, [netflix, spotify], "15/12/2026").uid, "n");
  assert.equal(s.matchMerchantText(vcb, [netflix, spotify], "15/12/2026"), null);
  assert.equal(s.matchMerchantText(vcb, [netflix, spotify], "29/12/2026").uid, "s");
  // Two plans with the same word: no guess.
  assert.equal(s.matchMerchantText(tcb, [netflix, { ...netflix, uid: "n2" }], "15/12/2026"), null);
});

test("a notification holds a word the way the listener checks it: no case, no marks, spaces made single", () => {
  assert.equal(s.textHasWord("Thanh toán   NETFLIX.COM  thành công", "netflix.com"), true);
  assert.equal(s.textHasWord("GD: -59,000VND tai Spotify AB", "SPOTIFY"), true);
  assert.equal(s.textHasWord("Học Tiếng Anh online -199.000đ", "hoc tieng anh"), true);
  assert.equal(s.textHasWord("Chuyen tien cho Lan", "NETFLIX"), false);
  // Two letters would match almost anything: never looked for.
  assert.equal(s.textHasWord("AB 100.000d", "ab"), false);
});
