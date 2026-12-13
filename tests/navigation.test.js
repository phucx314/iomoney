// Back goes where the page was opened from: a history that the tab bar resets. No device needed.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const n = require(path.join(BUILD, "domain/navigation.js"));

const go = (state, ...tabs) => tabs.reduce((current, tab) => n.navTo(current, tab), state);

test("the reported bug: Subscriptions -> card banner -> Accounts goes back to Subscriptions, not Settings", () => {
  const atAccounts = go(n.START, "subscriptions", "accounts");
  assert.deepEqual(atAccounts, { tab: "accounts", stack: ["dashboard", "subscriptions"] });
  const back = n.navBack(atAccounts);
  assert.equal(back.tab, "subscriptions");
  assert.equal(n.navBack(back).tab, "dashboard");
  // From Settings it still goes back to Settings.
  assert.equal(n.navBack(go(n.START, "settings", "accounts")).tab, "settings");
  // From Planning (Settings -> Planning -> Accounts): Planning, then Settings.
  const viaPlanning = go(n.START, "settings", "planning", "accounts");
  assert.deepEqual([n.navBack(viaPlanning).tab, n.navBack(n.navBack(viaPlanning)).tab], ["planning", "settings"]);
});

test("the same page twice changes nothing; a page already in the history is returned to (no loops)", () => {
  const state = go(n.START, "subscriptions");
  assert.equal(n.navTo(state, "subscriptions"), state);
  const loop = go(n.START, "subscriptions", "accounts", "subscriptions");
  assert.deepEqual(loop, { tab: "subscriptions", stack: ["dashboard"] });
  // A person page opened from another person's page: one page, back to where the first was opened.
  const people = go(n.navReset("debts"), "contact", "contact");
  assert.deepEqual(n.navBack(people), { tab: "debts", stack: [] });
});

test("the tab bar starts over; the history is capped", () => {
  assert.deepEqual(n.navReset("transactions"), { tab: "transactions", stack: [] });
  let state = n.START;
  const pages = ["settings", "planning", "reports", "cashflow", "categories", "subscriptions", "accounts", "backup", "undo", "cleanup", "sync", "notifications", "review", "myAccounts"];
  for (let round = 0; round < 3; round += 1) for (const page of pages) state = n.navTo(state, page);
  assert.ok(state.stack.length <= n.NAV_STACK_LIMIT);
  assert.ok(!state.stack.includes(state.tab));
});

test("no history: the page's usual parent, then Home; nothing on Home", () => {
  assert.deepEqual(n.navBack(n.navReset("accounts")), { tab: "settings", stack: [] });
  assert.deepEqual(n.navBack(n.navReset("contact")), { tab: "debts", stack: [] });
  assert.deepEqual(n.navBack(n.navReset("cashflow")), { tab: "dashboard", stack: [] });
  assert.deepEqual(n.navBack(n.navReset("settings")), { tab: "dashboard", stack: [] });
  assert.deepEqual(n.navBack(n.navReset("debts")), { tab: "dashboard", stack: [] });
  assert.equal(n.navBack(n.START), null);
});

test("pages reached from more than one place go back to the right one", () => {
  // Cashflow from Reports goes back to Reports (it used to go to Home), from Home to Home.
  assert.equal(n.navBack(go(n.START, "settings", "reports", "cashflow")).tab, "reports");
  assert.equal(n.navBack(go(n.START, "cashflow")).tab, "dashboard");
  // Backup from Home's backup card goes back to Home (it used to go to Settings).
  assert.equal(n.navBack(go(n.START, "backup")).tab, "dashboard");
  // Categories from Cashflow goes back to Cashflow.
  assert.equal(n.navBack(go(n.START, "cashflow", "categories")).tab, "cashflow");
});
