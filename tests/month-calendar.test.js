// The Dashboard's month calendar: the grid (Monday first, empty cells around the month, leap
// years), the spending tint, and each day's totals counted like the Dashboard's. Data is made up.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const c = require(path.join(BUILD, "domain/monthCalendar.js"));
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const days = (week) => week.map((cell) => (cell ? cell.day : 0));

test("the grid: Monday first, empty cells before the 1st and after the last day", () => {
  // December 2026 starts on a Tuesday and ends on a Thursday.
  const weeks = c.monthGrid("2026-12");
  assert.equal(weeks.length, 5);
  assert.ok(weeks.every((week) => week.length === 7));
  assert.deepEqual(days(weeks[0]), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(days(weeks[4]), [28, 29, 30, 31, 0, 0, 0]);
  assert.deepEqual(weeks[0][1], { date: "01/12/2026", day: 1 });
  assert.equal(weeks[4][3].date, "31/12/2026");
});

test("the grid: a month starting on Sunday needs six weeks; one starting on Monday has no empty cells first", () => {
  // March 2026 starts on a Sunday: six empty cells, then the 1st.
  const march = c.monthGrid("2026-03");
  assert.deepEqual(days(march[0]), [0, 0, 0, 0, 0, 0, 1]);
  assert.equal(march.length, 6);
  // June 2026 starts on a Monday.
  assert.deepEqual(days(c.monthGrid("2026-06")[0]), [1, 2, 3, 4, 5, 6, 7]);
});

test("February: 28 days, 29 in a leap year; four full weeks when it fits", () => {
  assert.equal(c.daysInMonth(2026, 2), 28);
  assert.equal(c.daysInMonth(2028, 2), 29);
  assert.equal(c.daysInMonth(2100, 2), 28);
  assert.equal(c.daysInMonth(2000, 2), 29);
  const leap = c.monthGrid("2028-02").flat().filter(Boolean);
  assert.equal(leap.length, 29);
  assert.equal(leap[28].date, "29/02/2028");
  // February 2027 starts on a Monday and has 28 days: exactly four weeks.
  const weeks = c.monthGrid("2027-02");
  assert.equal(weeks.length, 4);
  assert.ok(weeks.flat().every(Boolean));
});

test("the tint: none without spending, the biggest day the darkest, small days the lightest", () => {
  assert.equal(c.heatLevel(0, 1000000), 0);
  assert.equal(c.heatLevel(50000, 0), 0);
  assert.equal(c.heatLevel(1000000, 1000000), c.HEAT_LEVELS);
  assert.equal(c.heatLevel(1, 1000000), 1);
  assert.equal(c.heatLevel(250000, 1000000), 1);
  assert.equal(c.heatLevel(250001, 1000000), 2);
  assert.equal(c.heatLevel(500000, 1000000), 2);
  assert.equal(c.heatLevel(750000, 1000000), 3);
  assert.equal(c.heatLevel(900000, 1000000), 4);
  assert.equal(c.heatLevel(2000000, 1000000), c.HEAT_LEVELS);
});

test("months: moved across years; today on the phone's clock", () => {
  assert.equal(c.shiftMonth("2026-12", 1), "2027-01");
  assert.equal(c.shiftMonth("2026-01", -1), "2025-12");
  assert.equal(c.shiftMonth("2026-05", -13), "2025-04");
  assert.deepEqual(c.calendarToday(new Date(2026, 1, 3, 23, 30)), { month: "2026-02", date: "03/02/2026" });
});

test("the month's days: net and tint per day, totals for the footer, empty days left out", () => {
  const month = c.monthCalendar([
    { date: "01/12/2026", income: 0, expense: 1200000 },
    { date: "05/12/2026", income: 9000000, expense: 0 },
    { date: "06/12/2026", income: 0, expense: 300000 },
    { date: "07/12/2026", income: 0, expense: 0 }
  ]);
  assert.deepEqual(Object.keys(month.days), ["01/12/2026", "05/12/2026", "06/12/2026"]);
  assert.equal(month.days["01/12/2026"].heat, 4);
  assert.equal(month.days["01/12/2026"].net, -1200000);
  assert.equal(month.days["05/12/2026"].heat, 0);
  assert.equal(month.days["05/12/2026"].net, 9000000);
  assert.equal(month.days["06/12/2026"].heat, 1);
  assert.equal(month.income, 9000000);
  assert.equal(month.expense, 1500000);
});

test("the calendar's flow filter: Income or Expense keeps only its days, its amounts and its own tint scale", () => {
  const totals = [
    { date: "01/12/2026", income: 0, expense: 1200000, count: 2 },
    { date: "02/12/2026", income: 400000, expense: 100000, count: 3, uncertain: 1 },
    { date: "05/12/2026", income: 9000000, expense: 0, count: 1 },
    { date: "07/12/2026", income: 0, expense: 0, count: 1 }
  ];
  const all = c.monthCalendar(totals);
  assert.deepEqual(c.monthCalendar(totals, "all"), all);
  assert.deepEqual(Object.keys(all.days), ["01/12/2026", "02/12/2026", "05/12/2026"]);
  assert.equal(all.days["02/12/2026"].value, 300000);
  assert.equal(all.days["02/12/2026"].heat, 1);

  const income = c.monthCalendar(totals, "income");
  // Days without income are empty, like days without records.
  assert.deepEqual(Object.keys(income.days), ["02/12/2026", "05/12/2026"]);
  assert.equal(income.days["02/12/2026"].value, 400000);
  assert.equal(income.days["05/12/2026"].value, 9000000);
  // Scaled to the month's biggest income day, not to spending.
  assert.equal(income.days["05/12/2026"].heat, c.HEAT_LEVELS);
  assert.equal(income.days["02/12/2026"].heat, 1);

  const expense = c.monthCalendar(totals, "expense");
  assert.deepEqual(Object.keys(expense.days), ["01/12/2026", "02/12/2026"]);
  // Shown as money out, like the Expense chip.
  assert.equal(expense.days["01/12/2026"].value, -1200000);
  assert.equal(expense.days["02/12/2026"].value, -100000);
  assert.equal(expense.days["01/12/2026"].heat, c.HEAT_LEVELS);
  assert.equal(expense.days["02/12/2026"].heat, 1);

  // The chips' totals and the records line do not change with the flow.
  for (const month of [income, expense]) {
    assert.equal(month.income, all.income);
    assert.equal(month.expense, all.expense);
    assert.equal(month.count, 7);
    assert.equal(month.uncertain, 1);
  }
  assert.equal(all.income, 9400000);
  assert.equal(all.expense, 1300000);
});

test("the calendar's flow filter: a month without that money has no days", () => {
  const spendOnly = [{ date: "03/12/2026", income: 0, expense: 50000, count: 1 }];
  assert.deepEqual(c.monthCalendar(spendOnly, "income").days, {});
  assert.equal(c.monthCalendar(spendOnly, "expense").days["03/12/2026"].heat, c.HEAT_LEVELS);
  assert.deepEqual(c.monthCalendar([], "expense").days, {});
});

const tx = (note, amount, date, extra = {}) => ({
  externalId: null, note, amount, category: amount < 0 ? "Groceries" : "Salary", reportGroup: amount < 0 ? "expense" : "income", debtId: null,
  account: "Cash", currency: "VND", date, event: "", excludeReport: false, important: false, ...extra
});

(async () => {
  h.freshDb();
  await db.initDb();

  await test("from the database: grouped by day, counted like the Dashboard (no deleted rows, transfers, debt money or excluded rows)", async () => {
    const rows = [
      tx("made-up lunch", -50000, "03/12/2026", { amountUncertain: true }),
      tx("made-up market", -150000, "03/12/2026"),
      tx("made-up salary", 9000000, "05/12/2026"),
      tx("made-up refund", 20000, "05/12/2026", { category: "Refund", reportGroup: "refund" }),
      tx("made-up deleted", -400000, "05/12/2026"),
      tx("made-up transfer", -500000, "06/12/2026"),
      tx("made-up debt money", -700000, "06/12/2026"),
      tx("made-up excluded", -80000, "07/12/2026", { excludeReport: true }),
      tx("made-up other month", -60000, "30/11/2026")
    ];
    for (const row of rows) await db.upsertTransaction(row);
    const raw = h.raw();
    raw.prepare("UPDATE transactions SET deleted_at = 'x' WHERE note = 'made-up deleted'").run();
    raw.prepare("UPDATE transactions SET transfer_id = 'made-up' WHERE note = 'made-up transfer'").run();
    raw.prepare("UPDATE transactions SET report_group = 'debt' WHERE note = 'made-up debt money'").run();

    const totals = await db.getDailyTotals("2026-12");
    assert.deepEqual(
      totals
        .filter((day) => day.income > 0 || day.expense > 0)
        .map(({ date, income, expense }) => ({ date, income, expense }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      [
        { date: "03/12/2026", income: 0, expense: 200000 },
        { date: "05/12/2026", income: 9020000, expense: 0 }
      ]
    );
    // The days add up to the Dashboard's totals for the month.
    const summary = await db.getPeriodSummary({ mode: "month", month: "2026-12" });
    const month = c.monthCalendar(totals);
    assert.equal(month.income, summary.totalInflow);
    assert.equal(month.expense, summary.expense);
    // And its records as the Dashboard's "N records" (a day with only a transfer or debt money too).
    assert.equal(month.count, summary.count);
    assert.equal(month.uncertain, summary.uncertainCount);
    assert.ok(month.count > 3);
    assert.equal(month.uncertain, 1);
    assert.deepEqual(await db.getDailyTotals("2027-01"), []);
  });
})();

