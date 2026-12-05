// The People tab: Debts and Contacts share one tab, and a person's page goes back where it came from.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const p = require(path.join(BUILD, "domain/peopleTab.js"));

test("Debts and Contacts both open the People tab, on their own view", () => {
  assert.deepStrictEqual(p.peopleRoute("contacts"), { tab: "debts", view: "contacts" });
  assert.deepStrictEqual(p.peopleRoute("debts"), { tab: "debts", view: "debts" });
  assert.deepStrictEqual(p.PEOPLE_VIEWS, ["debts", "contacts"]);
});

test("a person's page goes back to the page it was opened from", () => {
  // From the People tab (either view: the view itself is kept), from the Ledger, from Home.
  assert.strictEqual(p.contactPageBackTab("debts"), "debts");
  assert.strictEqual(p.contactPageBackTab("transactions"), "transactions");
  assert.strictEqual(p.contactPageBackTab("dashboard"), "dashboard");
  // Never back to itself.
  assert.strictEqual(p.contactPageBackTab("contact"), "debts");
});
