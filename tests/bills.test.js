// Bill reminders: due dates (month-end clamp), which reminders go off and when, where a bill stands,
// and what changes once it is paid. Made-up bills only.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const bills = require(path.join(BUILD, "domain/bills.js"));
const subs = require(path.join(BUILD, "domain/subscriptions.js"));

const bill = (extra = {}) => ({
  id: 7,
  name: "Tiền điện test",
  amount: 850000,
  currency: "VND",
  status: "active",
  anchorDate: "10/12/2026",
  nextRenewal: "10/12/2026",
  cycleCount: 1,
  cycleUnit: "month",
  kind: "bill",
  remindDays: 3,
  remindTime: "09:00",
  ...extra
});
const at = (date, time = "09:00") => bills.reminderAt(date, time);
const brief = (items) => items.map((item) => `${item.kind}:${item.date}`);

test("due day: clamped to the month's last day", () => {
  assert.equal(bills.dueDateIn(2026, 4, 31), "30/04/2026");
  assert.equal(bills.dueDateIn(2026, 2, 30), "28/02/2026");
  assert.equal(bills.dueDateIn(2028, 2, 31), "29/02/2028");
  assert.equal(bills.dueDateIn(2026, 12, 10), "10/12/2026");
  assert.equal(bills.dueDateIn(2026, 5, 0), "01/05/2026");
});

test("next due date: this month if not past, else next month (and next year)", () => {
  assert.equal(bills.nextDueDate(10, "05/12/2026"), "10/12/2026");
  assert.equal(bills.nextDueDate(10, "10/12/2026"), "10/12/2026");
  assert.equal(bills.nextDueDate(10, "11/12/2026"), "10/01/2027");
  assert.equal(bills.nextDueDate(31, "01/02/2026"), "28/02/2026");
  assert.equal(bills.nextDueDate(31, "01/03/2026"), "31/03/2026");
});

test("a bill anchored on the 31st comes back to the 31st after a short month", () => {
  const b = bill({ anchorDate: "31/01/2026", nextRenewal: "31/01/2026" });
  assert.deepEqual([1, 2, 3].map((i) => subs.renewalAt(b.anchorDate, b, i)), ["28/02/2026", "31/03/2026", "30/04/2026"]);
});

test("reminder settings are cleaned: days 0..14, time HH:mm", () => {
  assert.equal(bills.cleanRemindDays(undefined), 3);
  assert.equal(bills.cleanRemindDays(-2), 0);
  assert.equal(bills.cleanRemindDays(40), 14);
  assert.equal(bills.cleanRemindTime("7:5"), "07:05");
  assert.equal(bills.cleanRemindTime("25:00"), "09:00");
  assert.equal(bills.cleanRemindTime(""), "09:00");
});

test("reminders: N days before, on the day, then daily while overdue, after now only", () => {
  const now = at("01/12/2026", "08:00");
  const items = bills.billReminders(bill(), "01/12/2026", now, 15);
  assert.deepEqual(brief(items), ["before:07/12/2026", "due:10/12/2026", "overdue:11/12/2026", "overdue:12/12/2026", "overdue:13/12/2026", "overdue:14/12/2026", "overdue:15/12/2026", "overdue:16/12/2026"]);
  assert.equal(items[0].at, at("07/12/2026"));
  assert.equal(items[0].days, 3);
  assert.equal(items[2].days, 1);
  // the time of day is the bill's
  assert.equal(bills.billReminders(bill({ remindTime: "18:30" }), "01/12/2026", now, 15)[0].at, at("07/12/2026", "18:30"));
  // on the due day after 9:00, today's reminder is gone; the overdue ones remain
  assert.deepEqual(brief(bills.billReminders(bill(), "10/12/2026", at("10/12/2026", "10:00"), 2)), ["overdue:11/12/2026", "overdue:12/12/2026"]);
});

test("overdue reminders stop after 30 days; the next cycles remind too", () => {
  const items = bills.billReminders(bill({ remindDays: 0 }), "10/12/2026", at("10/12/2026", "00:00"), 62);
  const overdue = items.filter((item) => item.kind === "overdue");
  assert.equal(overdue.length, 30);
  assert.equal(overdue[overdue.length - 1].date, "09/01/2027");
  const later = items.filter((item) => item.dueDate !== "10/12/2026");
  assert.deepEqual(brief(later), ["due:10/01/2027", "due:10/02/2027"]);
  // later cycles have no overdue run of their own (it starts once they are the unpaid one)
  assert.ok(later.every((item) => item.kind !== "overdue"));
});

test("paid: the next renewal moves on and the old due date reminds no more", () => {
  const unpaid = bill({ nextRenewal: "10/12/2026" });
  const paid = { ...unpaid, nextRenewal: subs.rolledRenewal(unpaid) };
  assert.equal(paid.nextRenewal, "10/01/2027");
  const items = bills.billReminders(paid, "11/12/2026", at("11/12/2026", "12:00"), 40);
  assert.deepEqual(brief(items), ["before:07/01/2027", "due:10/01/2027", "overdue:11/01/2027", "overdue:12/01/2027", "overdue:13/01/2027", "overdue:14/01/2027", "overdue:15/01/2027", "overdue:16/01/2027", "overdue:17/01/2027", "overdue:18/01/2027", "overdue:19/01/2027", "overdue:20/01/2027"]);
  assert.ok(items.every((item) => item.dueDate !== "10/12/2026"));
  assert.deepEqual(bills.billState(paid, "11/12/2026"), { kind: "later", days: 30 });
});

test("not a bill, paused or ended: no reminders, not due", () => {
  const now = at("01/12/2026", "08:00");
  assert.deepEqual(bills.billReminders(bill({ kind: "subscription" }), "01/12/2026", now), []);
  assert.deepEqual(bills.billReminders(bill({ status: "paused" }), "01/12/2026", now), []);
  assert.deepEqual(bills.billState(bill({ status: "ended" }), "01/12/2026"), { kind: "off" });
});

test("where a bill stands, and the due-soon list: overdue first, then today, then soon", () => {
  assert.deepEqual(bills.billState(bill(), "12/12/2026"), { kind: "overdue", days: 2 });
  assert.deepEqual(bills.billState(bill(), "10/12/2026"), { kind: "today" });
  assert.deepEqual(bills.billState(bill(), "07/12/2026"), { kind: "soon", days: 3 });
  assert.deepEqual(bills.billState(bill(), "06/12/2026"), { kind: "later", days: 4 });
  const list = bills.billsDueSoon(
    [
      bill({ id: 1, name: "Nước test", nextRenewal: "09/12/2026" }),
      bill({ id: 2, name: "Internet test", nextRenewal: "05/12/2026" }),
      bill({ id: 3, name: "Điện test", nextRenewal: "08/12/2026" }),
      bill({ id: 4, name: "Nhà test", nextRenewal: "25/12/2026" }),
      bill({ id: 5, name: "Netflix test", nextRenewal: "07/12/2026", kind: "subscription" })
    ],
    "08/12/2026"
  );
  assert.deepEqual(list.map((item) => [item.bill.id, item.state.kind]), [
    [2, "overdue"],
    [3, "today"],
    [1, "soon"]
  ]);
});

test("all bills' reminders in time order; one notice id per bill", () => {
  const now = at("01/12/2026", "08:00");
  const items = bills.allBillReminders([bill({ id: 1, remindTime: "20:00" }), bill({ id: 2, nextRenewal: "07/12/2026", anchorDate: "07/12/2026", remindDays: 0 })], "01/12/2026", now, 7);
  assert.deepEqual(items.map((item) => [item.billId, item.kind, item.date]), [
    [2, "due", "07/12/2026"],
    [1, "before", "07/12/2026"],
    [2, "overdue", "08/12/2026"]
  ]);
  assert.equal(bills.billNoticeId(1), 100001);
});

test("a bill due on the 31st keeps the 31st: its anchor is the last month that has it", () => {
  const monthly = { cycleCount: 1, cycleUnit: "month" };
  assert.equal(bills.billAnchor(31, "30/04/2026", monthly), "31/03/2026");
  assert.equal(bills.billAnchor(31, "31/05/2026", monthly), "31/05/2026");
  assert.equal(bills.billAnchor(30, "28/02/2026", monthly), "30/01/2026");
  assert.equal(bills.billAnchor(10, "10/01/2027", monthly), "10/01/2027");
  // counted from it: 30/04, then 31/05
  const anchor = bills.billAnchor(31, "30/04/2026", monthly);
  assert.deepEqual([1, 2].map((i) => subs.renewalAt(anchor, monthly, i)), ["30/04/2026", "31/05/2026"]);
  assert.equal(bills.billDueDay({ anchorDate: anchor, nextRenewal: "30/04/2026" }), 31);
  // not monthly: the date itself
  assert.equal(bills.billAnchor(31, "30/04/2026", { cycleCount: 2, cycleUnit: "month" }), "30/04/2026");
});
