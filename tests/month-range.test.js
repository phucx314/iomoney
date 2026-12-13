// "From month A to month B": a plain date range made from whole months, how the filter sheets
// recognise it again, how its chip reads, and that every summary reads it like its months. Data is made up.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const r = require(path.join(BUILD, "domain/periodRange.js"));
const fmt = require(path.join(BUILD, "shared/format.js"));
const i18n = require(path.join(BUILD, "i18n/index.js"));
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

test("months to a date range: the 1st of From to the last day of To; February and leap years; From = To; swapped", () => {
  assert.deepEqual(r.monthsRangePeriod("2026-11", "2026-12"), { mode: "range", startDate: "01/11/2026", endDate: "31/12/2026" });
  assert.deepEqual(r.monthsRangePeriod("2025-11", "2026-02"), { mode: "range", startDate: "01/11/2025", endDate: "28/02/2026" });
  assert.deepEqual(r.monthsRangePeriod("2028-01", "2028-02"), { mode: "range", startDate: "01/01/2028", endDate: "29/02/2028" });
  assert.deepEqual(r.monthsRangePeriod("2100-02", "2100-02"), { mode: "range", startDate: "01/02/2100", endDate: "28/02/2100" });
  assert.deepEqual(r.monthsRangePeriod("2026-04", "2026-04"), { mode: "range", startDate: "01/04/2026", endDate: "30/04/2026" });
  assert.deepEqual(r.monthsRangePeriod("2026-12", "2026-10"), { mode: "range", startDate: "01/10/2026", endDate: "31/12/2026" });
});

test("a range of whole months opens in the months picker; any other range in the dates", () => {
  assert.deepEqual(r.wholeMonthsOf({ mode: "range", startDate: "01/11/2025", endDate: "28/02/2026" }), { from: "2025-11", to: "2026-02" });
  assert.deepEqual(r.wholeMonthsOf({ mode: "range", startDate: "01/02/2028", endDate: "29/02/2028" }), { from: "2028-02", to: "2028-02" });
  // 28 Feb in a leap year is not the last day; 31 Nov does not exist; not starting on the 1st; backwards.
  assert.equal(r.wholeMonthsOf({ mode: "range", startDate: "01/02/2028", endDate: "28/02/2028" }), null);
  assert.equal(r.wholeMonthsOf({ mode: "range", startDate: "01/11/2026", endDate: "31/11/2026" }), null);
  assert.equal(r.wholeMonthsOf({ mode: "range", startDate: "02/11/2026", endDate: "30/11/2026" }), null);
  assert.equal(r.wholeMonthsOf({ mode: "range", startDate: "01/12/2026", endDate: "30/11/2026" }), null);
  assert.equal(r.wholeMonthsOf({ mode: "month", month: "2026-11" }), null);
  for (const [from, to] of [["2026-11", "2026-12"], ["2025-11", "2026-02"], ["2028-02", "2028-02"]]) {
    assert.deepEqual(r.wholeMonthsOf(r.monthsRangePeriod(from, to)), { from, to }, "made, then recognised");
  }
  assert.equal(r.periodPickMode({ mode: "month", month: "all" }), "month");
  assert.equal(r.periodPickMode({ mode: "range", startDate: "01/11/2026", endDate: "31/12/2026" }), "months");
  assert.equal(r.periodPickMode({ mode: "range", startDate: "01/11/2026", endDate: "15/12/2026" }), "range");
});

test("From never after To: the other end follows; the picker's start from another period", () => {
  assert.deepEqual(r.clampMonths({ from: "2026-12", to: "2026-10" }, "from"), { from: "2026-12", to: "2026-12" });
  assert.deepEqual(r.clampMonths({ from: "2026-12", to: "2026-10" }, "to"), { from: "2026-10", to: "2026-10" });
  assert.deepEqual(r.clampMonths({ from: "2026-10", to: "2026-12" }, "to"), { from: "2026-10", to: "2026-12" });
  assert.deepEqual(r.monthsFromPeriod({ mode: "month", month: "all" }, "2026-12"), { from: "2026-12", to: "2026-12" });
  assert.deepEqual(r.monthsFromPeriod({ mode: "month", month: "2026-03" }, "2026-12"), { from: "2026-03", to: "2026-03" });
  assert.deepEqual(r.monthsFromPeriod({ mode: "range", startDate: "15/09/2026", endDate: "03/11/2026" }, "2026-12"), { from: "2026-09", to: "2026-11" });
});

test("the chip: months read as months (vi and en), one month like the month itself, other ranges as dates", async () => {
  const dash = "\u2009–\u2009";
  await i18n.setLanguage("vi");
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-11", "2026-12")), `Th11${dash}Th12/2026`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2025-11", "2026-02")), `Th11/2025${dash}Th2/2026`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-12", "2026-12")), fmt.monthLabel("2026-12"));
  assert.equal(fmt.periodChipLabel({ mode: "month", month: "2026-12" }), "Th12 2026");
  assert.equal(fmt.periodChipLabel({ mode: "range", startDate: "01/11/2026", endDate: "15/12/2026" }), "01/11/2026 - 15/12/2026");
  assert.equal(fmt.periodChipLabel({ mode: "range", startDate: "01/11/2025", endDate: "15/12/2025" }, true, 2026), `01/11${dash}15/12/2025`);
  // The hero's short chip: no year when the months are in the current year.
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-11", "2026-12"), true, 2026), `Th11${dash}Th12`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2025-11", "2025-12"), true, 2026), `Th11${dash}Th12/2025`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2025-11", "2026-02"), true, 2026), `Th11/2025${dash}Th2/2026`);
  await i18n.setLanguage("en");
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-11", "2026-12")), `Nov${dash}Dec 2026`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2025-11", "2026-02")), `Nov 2025${dash}Feb 2026`);
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-12", "2026-12"), true, 2026), "Dec 2026");
  assert.equal(fmt.periodChipLabel(r.monthsRangePeriod("2026-11", "2026-12"), true, 2026), `Nov${dash}Dec`);
});

const tx = (note, amount, date, extra = {}) => ({
  externalId: null, note, amount, category: amount < 0 ? "Groceries" : "Salary", reportGroup: amount < 0 ? "expense" : "income", debtId: null,
  account: "Cash", currency: "VND", date, event: "", excludeReport: false, important: false, ...extra
});

(async () => {
  h.freshDb();
  await db.initDb();

  await test("a months range sums like its single months (also up to a month not over yet)", async () => {
    const rows = [
      tx("made-up rent", -3000000, "05/11/2026"),
      tx("made-up pay", 12000000, "30/11/2026"),
      tx("made-up lunch", -70000, "01/12/2026", { amountUncertain: true }),
      tx("made-up gift", 500000, "31/12/2026", { category: "Gifts", reportGroup: "gift" }),
      tx("made-up before", -90000, "31/10/2026"),
      tx("made-up after", -40000, "01/01/2027"),
      tx("made-up leap", -10000, "29/02/2028")
    ];
    for (const row of rows) await db.upsertTransaction(row);
    const keys = ["count", "uncertainCount", "income", "gift", "totalInflow", "expense", "net"];
    const pick = (summary) => Object.fromEntries(keys.map((key) => [key, summary[key]]));
    const months = ["2026-11", "2026-12"];
    const single = await Promise.all(months.map((month) => db.getPeriodSummary({ mode: "month", month })));
    const sum = Object.fromEntries(keys.map((key) => [key, single.reduce((total, summary) => total + summary[key], 0)]));
    const range = pick(await db.getPeriodSummary(r.monthsRangePeriod("2026-11", "2026-12")));
    assert.deepEqual(range, sum);
    assert.equal(range.count, 4);
    // Today's month as To: its end date is still ahead; nothing breaks.
    const thisMonth = new Date().toISOString().slice(0, 7);
    const ahead = await db.getPeriodSummary(r.monthsRangePeriod(thisMonth, thisMonth));
    assert.deepEqual(pick(ahead), pick(await db.getPeriodSummary({ mode: "month", month: thisMonth })));
    await db.listTransactionsForPeriod(r.monthsRangePeriod("2026-11", thisMonth), 8);
    await db.getFullCategorySummaryForPeriod(r.monthsRangePeriod("2026-11", thisMonth));
    // A leap February as a range.
    assert.equal((await db.getPeriodSummary(r.monthsRangePeriod("2028-02", "2028-02"))).count, 1);
  });
})();
