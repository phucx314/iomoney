// Bills in the database: saved with their reminder settings, marked paid (from a notice or the app),
// the bell's text, the reminders handed to the phone, and backups. Made-up bills only.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const bills = require(path.join(BUILD, "domain/bills.js"));
const reminders = require(path.join(BUILD, "application/billNotices.js"));
async function test(name, fn) {
  return nodeTest(name, async () => {
    await fn();
  });
}
const draft = (extra = {}) => ({
  name: "Tiền điện test",
  amount: 850000,
  cycleCount: 1,
  cycleUnit: "month",
  nextRenewal: "10/12/2026",
  account: "Cash",
  category: "Electricity",
  note: "",
  startDate: "",
  trial: false,
  trialEnd: "",
  kind: "bill",
  remindDays: 3,
  remindTime: "09:00",
  recordOnPaid: true,
  ...extra
});
const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);
const live = (name) => h.raw().prepare("SELECT note, amount, category, account, date FROM transactions WHERE deleted_at IS NULL AND note = ? ORDER BY id").all(name);

(async () => {
  h.freshDb();
  await db.initDb();

  await test("a bill is saved with its reminder settings; a bill may have no amount yet", async () => {
    await sr.createSubscription(draft({ remindDays: 40, remindTime: "7:30" }));
    const bill = await byName("Tiền điện test");
    assert.deepEqual([bill.kind, bill.remindDays, bill.remindTime, bill.recordOnPaid], ["bill", 14, "07:30", true]);
    await sr.createSubscription(draft({ name: "Nước test", amount: 0 }));
    assert.equal((await byName("Nước test")).amount, 0);
    // a subscription still needs its price
    await assert.rejects(() => sr.createSubscription(draft({ name: "Netflix test", kind: "subscription", amount: 0 })), /amount above 0/i);
    // existing subscriptions stay subscriptions
    await sr.createSubscription(draft({ name: "Spotify test", kind: undefined, remindDays: undefined, remindTime: undefined, recordOnPaid: undefined }));
    assert.deepEqual(
      (({ kind, remindDays, remindTime, recordOnPaid }) => ({ kind, remindDays, remindTime, recordOnPaid }))(await byName("Spotify test")),
      { kind: "subscription", remindDays: 3, remindTime: "09:00", recordOnPaid: true }
    );
    await sr.updateSubscription(bill.id, draft({ remindDays: 2, remindTime: "20:00", recordOnPaid: false }));
    assert.deepEqual((({ remindDays, remindTime, recordOnPaid }) => ({ remindDays, remindTime, recordOnPaid }))(await byName("Tiền điện test")), { remindDays: 2, remindTime: "20:00", recordOnPaid: false });
    await sr.updateSubscription(bill.id, draft());
  });

  await test("paid from a notice: the expense is recorded with the usual amount, once; a stale action changes nothing", async () => {
    const bill = await byName("Tiền điện test");
    const settled = await sr.applyBillPaidActions(
      [
        { billId: bill.id, dueDate: "10/12/2026" },
        // pressed twice (two notices of the same due date)
        { billId: bill.id, dueDate: "10/12/2026" },
        // an old notice, already paid
        { billId: bill.id, dueDate: "10/11/2026" },
        // a bill that is gone
        { billId: 9999, dueDate: "10/12/2026" }
      ],
      "11/12/2026"
    );
    assert.equal(settled, 1);
    assert.deepEqual(live("Tiền điện test"), [{ note: "Tiền điện test", amount: -850000, category: "Electricity", account: "Cash", date: "10/12/2026" }]);
    assert.equal((await byName("Tiền điện test")).nextRenewal, "10/01/2027");
  });

  await test("paid with no amount (or recording off): only marked paid, nothing in the ledger", async () => {
    const water = await byName("Nước test");
    assert.equal((await sr.markBillPaid(water.id, "10/12/2026", {}, "10/12/2026")).kind, "marked");
    assert.deepEqual(live("Nước test"), []);
    assert.equal((await byName("Nước test")).nextRenewal, "10/01/2027");
    // typed in the app: recorded with that amount
    const result = await sr.markBillPaid(water.id, "10/01/2027", { amount: 123000, account: "Bank" }, "12/01/2027");
    assert.equal(result.kind, "recorded");
    assert.deepEqual(live("Nước test"), [{ note: "Nước test", amount: -123000, category: "Electricity", account: "Bank", date: "10/01/2027" }]);
    await sr.undoRenewal(result.record);
    assert.equal((await byName("Nước test")).nextRenewal, "10/01/2027");
  });

  await test("the bell: a bill's own words, and no phone notice from the subscription reminders", async () => {
    const notices = await sr.notifySubscriptions("15/01/2027");
    // only the subscription asks on the phone; the bills' reminders are their own alarms
    assert.deepEqual(notices.map((notice) => notice.message), ["Spotify test renewed on 10/12/2026 for 850,000 VND. Was it charged?"]);
    const bell = h.raw().prepare("SELECT message FROM app_notifications ORDER BY id").all().map((row) => row.message);
    assert.ok(bell.includes("Tiền điện test was due on 10/01/2027 (850,000 VND). Mark it paid once you pay."), bell.join("\n"));
    assert.ok(bell.includes("Nước test was due on 10/01/2027. Mark it paid once you pay."), bell.join("\n"));
  });

  await test("what the phone gets: name, amount and date only, one notice id per bill", async () => {
    const subs = await sr.listSubscriptions();
    const items = reminders.billAlarmItems(subs, "05/01/2027", bills.reminderAt("05/01/2027", "08:00"));
    const first = items.filter((item) => item.title === "Tiền điện test").slice(0, 3);
    assert.deepEqual(
      first.map((item) => [item.dueDate, new Date(item.at).getDate(), item.id]),
      [
        ["10/01/2027", 7, bills.billNoticeId(subs.find((s) => s.name === "Tiền điện test").id)],
        ["10/01/2027", 10, bills.billNoticeId(subs.find((s) => s.name === "Tiền điện test").id)],
        ["10/01/2027", 11, bills.billNoticeId(subs.find((s) => s.name === "Tiền điện test").id)]
      ]
    );
    assert.deepEqual(
      first.map((item) => item.body),
      ["Due in 3 days (10/01): 850,000 VND.", "Due today: 850,000 VND.", "1 day overdue (due 10/01): 850,000 VND."]
    );
    assert.equal(reminders.billNoticeText({ name: "X", amount: 0, currency: "VND" }, { kind: "before", days: 1, dueDate: "10/01/2027" }), "Due tomorrow (10/01).");
    assert.equal(items.find((item) => item.title === "Nước test").body, "Due in 3 days (10/01).");
    // subscriptions are not bills
    assert.ok(items.every((item) => item.title !== "Spotify test"));
  });

  await test("backups carry the bill settings; an older backup's subscriptions stay subscriptions", async () => {
    const records = await sr.allSubscriptionsForExport();
    const bill = records.find((item) => item.name === "Tiền điện test");
    assert.deepEqual([bill.kind, bill.remindDays, bill.remindTime, bill.recordOnPaid], ["bill", 3, "09:00", true]);
    h.freshDb();
    await db.initDb();
    const old = records.map(({ kind, remindDays, remindTime, recordOnPaid, ...rest }) => rest);
    await sr.importSubscriptions([...old.filter((item) => item.name !== "Tiền điện test"), { ...bill, remindTime: "18:45" }], []);
    const back = await sr.listSubscriptions();
    assert.deepEqual(
      back.map((item) => [item.name, item.kind, item.remindTime]).sort(),
      [
        ["Nước test", "subscription", "09:00"],
        ["Spotify test", "subscription", "09:00"],
        ["Tiền điện test", "bill", "18:45"]
      ]
    );
  });
})();
