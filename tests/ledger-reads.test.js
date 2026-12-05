// The Ledger shows the rows of its current filter, whatever order reads finish in.
// Bug: a Home card (Expense / Income / Net) opens the Ledger filtered; when a full refresh was
// still running (start-up on a slow phone, a save), it ended by putting back the rows it had
// read before the filter changed: the Ledger looked filtered for a moment, then unfiltered.
// Runs the real useLedgerData hook (React Native's renderer, in-memory SQLite).
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const { React, render, waitFor } = require("./support/render");

// Reads the test can hold back, to finish them in a chosen order.
const gates = { overview: null, list: new Map() };
const gate = () => {
  let open;
  const promise = new Promise((resolve) => (open = resolve));
  return { promise, open };
};
const realDb = require(path.join(BUILD, "data/db.js"));
const slowDb = {
  ...realDb,
  // One of the twenty reads of a full refresh: held, the refresh cannot finish.
  getReportOverview: async () => {
    if (gates.overview) await gates.overview.promise;
    return realDb.getReportOverview();
  },
  listTransactions: async (filter, limit) => {
    const held = gates.list.get(filter.flow);
    if (held) await held.promise;
    return realDb.listTransactions(filter, limit);
  }
};
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (parent && /useLedgerData\.js$/.test(parent.filename)) {
    if (request === "../../data/db") return slowDb;
    if (request === "../../widgets") return { refreshWidgets() {} };
  }
  return load.call(this, request, parent, ...rest);
};
const { useLedgerData } = require(path.join(BUILD, "application/hooks/useLedgerData.js"));

const EXPENSES = 20;
const INCOMES = 10;
const ALL = { query: "", period: { mode: "month", month: "all" }, categories: [], flow: "all", scope: "all", sort: "dateDesc" };
// What a Home card sets (IOMoneyApp openLedgerWithFlow).
const card = (flow) => ({ ...ALL, flow, scope: "operating" });

let ledger = null;
// Stable, as in the app: a new one on every render would re-run the hook's reads.
const notify = () => {};
function Probe() {
  ledger = useLedgerData(notify);
  return null;
}

async function start() {
  h.freshDb();
  await realDb.initDb();
  const now = new Date().toISOString();
  const add = h.raw().prepare(
    `INSERT INTO transactions (uid, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'Cash', 'VND', '05/11/2026', '', 0, 0, ?, ?)`
  );
  for (let i = 1; i <= EXPENSES; i++) add.run(`e-${i}`, `lunch ${i}`, -10000 * i, "food", "expense", now, now);
  for (let i = 1; i <= INCOMES; i++) add.run(`i-${i}`, `pay ${i}`, 500000 + i, "salary", "income", now, now);
  ledger = null;
  return render(React.createElement(Probe));
}
/** Opens every held read: the next test starts with none. */
function done(stop) {
  stop();
  gates.overview?.open();
  for (const held of gates.list.values()) held.open();
  gates.overview = null;
  gates.list.clear();
}

const shown = () => ({
  count: ledger.ledgerSummary.count,
  rows: ledger.transactions.length,
  expenses: ledger.transactions.filter((tx) => tx.amount < 0).length,
  incomes: ledger.transactions.filter((tx) => tx.amount > 0).length
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

test("a card tapped while a full refresh runs: the refresh does not bring the old rows back", async () => {
  const overview = gate();
  gates.overview = overview;
  const stop = await start();
  // Start-up refresh: its Ledger rows (unfiltered) are in, it still waits for the overview.
  await waitFor(() => ledger && ledger.ready, "the database");
  await settle();
  assert.equal(ledger.summary, null, "the start-up refresh should still be running");

  ledger.setFilter(card("expense"));
  await waitFor(() => ledger.ledgerSummary.count === EXPENSES, "the filtered rows");

  overview.open();
  await waitFor(() => ledger.summary !== null, "the start-up refresh to end");
  await settle();
  assert.deepEqual(shown(), { count: EXPENSES, rows: EXPENSES, expenses: EXPENSES, incomes: 0 });
  assert.equal(ledger.filter.flow, "expense");
  done(stop);
});

test("Income and Net cards too", async () => {
  for (const [flow, want] of [
    ["income", { count: INCOMES, rows: INCOMES, expenses: 0, incomes: INCOMES }],
    ["all", { count: EXPENSES + INCOMES, rows: EXPENSES + INCOMES, expenses: EXPENSES, incomes: INCOMES }]
  ]) {
    const overview = gate();
    gates.overview = overview;
    const stop = await start();
    await waitFor(() => ledger && ledger.ready, "the database");
    await settle();
    // Net: first narrow the Ledger, so going back to every row is a change it must keep.
    if (flow === "all") {
      ledger.setFilter(card("income"));
      await waitFor(() => ledger.ledgerSummary.count === INCOMES, "income rows");
    }
    ledger.setFilter(card(flow));
    await waitFor(() => ledger.ledgerSummary.count === want.count, `${flow} rows`);
    overview.open();
    await waitFor(() => ledger.summary !== null, "the start-up refresh to end");
    await settle();
    assert.deepEqual(shown(), want, flow);
    done(stop);
  }
});

test("a refresh that starts after the filter change reads the new filter", async () => {
  const stop = await start();
  await waitFor(() => ledger && ledger.summary !== null, "start-up");
  ledger.setFilter(card("expense"));
  await waitFor(() => ledger.ledgerSummary.count === EXPENSES, "the filtered rows");
  // A save refreshes everything.
  await ledger.refresh();
  await settle();
  assert.deepEqual(shown(), { count: EXPENSES, rows: EXPENSES, expenses: EXPENSES, incomes: 0 });
  done(stop);
});

test("two filter changes: an older read that ends last is not shown", async () => {
  const stop = await start();
  await waitFor(() => ledger && ledger.summary !== null, "start-up");
  const incomeRead = gate();
  gates.list.set("income", incomeRead);
  ledger.setFilter(card("income"));
  await settle();
  ledger.setFilter(card("expense"));
  await waitFor(() => ledger.ledgerSummary.count === EXPENSES, "the expense rows");
  incomeRead.open();
  await settle();
  assert.deepEqual(shown(), { count: EXPENSES, rows: EXPENSES, expenses: EXPENSES, incomes: 0 });
  done(stop);
});
