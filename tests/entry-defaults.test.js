// What a new transaction or debt starts with: the defaults chosen in Settings.
// App defaults: category Food & Beverage, debt "Yes, money moved". A person's + button fills in
// only the person. Also: the Debts list says "Họ nợ" next to "Tôi nợ" (no more "Được nợ").
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const d = require(path.join(BUILD, "domain/entryDefaults.js"));

const SRC = path.join(__dirname, "..", "src");
// Lines end in "\n" whatever the checkout uses (a Windows checkout may have "\r\n").
const source = (file) => fs.readFileSync(path.join(SRC, file), "utf8").replace(/\r\n/g, "\n");
/** A function of the component, from `start` to its closing "  };" line (both must be found). */
function functionText(text, start) {
  const from = text.indexOf(start);
  assert.ok(from >= 0, `not found: ${start}`);
  const end = text.slice(from).search(/\n {2}\};\n/);
  assert.ok(end > 0, `no end for: ${start}`);
  return text.slice(from, from + end);
}

let seq = 0;
/** A recent row, as useLedgerData gives them (only the fields the defaults look at). */
const tx = (category, amount, extra = {}) => {
  seq += 1;
  return {
    id: seq,
    category,
    amount,
    reportGroup: amount < 0 ? "expense" : "income",
    transferId: null,
    debtId: null,
    debtPaymentId: null,
    createdAt: `2026-11-${String(seq).padStart(2, "0")}T10:00:00.000Z`,
    ...extra
  };
};

test("app defaults: Food & Beverage, I owe them, money moved, automatic accounts", () => {
  assert.deepEqual(d.parseEntryDefaults(null), {
    transactionCategory: "Food & Beverage",
    transactionAccount: "",
    debtDirection: "i_owe_them",
    debtKind: "cash",
    debtAccount: "",
    transferNote: "{name} tra no",
    bankApps: []
  });
  assert.deepEqual(d.parseEntryDefaults(null), d.APP_ENTRY_DEFAULTS);
});

test("a stored setting is read field by field; anything broken takes the app default", () => {
  const chosen = { transactionCategory: "Groceries", transactionAccount: "Bank A", debtDirection: "they_owe_me", debtKind: "deferred", debtAccount: "Wallet", transferNote: "{to} {name}", bankApps: ["mb", "momo"] };
  assert.deepEqual(d.parseEntryDefaults(JSON.stringify(chosen)), chosen);
  assert.deepEqual(d.parseEntryDefaults("not json"), d.APP_ENTRY_DEFAULTS);
  assert.deepEqual(d.parseEntryDefaults("[1,2]"), d.APP_ENTRY_DEFAULTS);
  assert.deepEqual(d.parseEntryDefaults(JSON.stringify({ debtKind: "maybe", debtDirection: 3, transactionCategory: "  " })), d.APP_ENTRY_DEFAULTS);
  assert.deepEqual(d.parseEntryDefaults(JSON.stringify({ debtKind: "deferred" })), { ...d.APP_ENTRY_DEFAULTS, debtKind: "deferred" });
  // Before 2.23 any number of apps were kept: the first two stay (the row shows two).
  assert.deepEqual(d.parseEntryDefaults(JSON.stringify({ bankApps: ["vcb", "mb", "momo", "mb"] })).bankApps, ["vcb", "mb"]);
  // An emptied transfer note stays empty (no note in the QR).
  assert.equal(d.parseEntryDefaults(JSON.stringify({ transferNote: "" })).transferNote, "");
});

test("saved in the settings table and read back", async () => {
  h.freshDb();
  await db.initDb();
  assert.equal(await db.getSetting(d.ENTRY_DEFAULTS_SETTING), null);
  const chosen = { ...d.APP_ENTRY_DEFAULTS, transactionCategory: d.LAST_USED_CATEGORY, debtKind: "deferred" };
  await db.setSetting(d.ENTRY_DEFAULTS_SETTING, JSON.stringify(chosen));
  assert.deepEqual(d.parseEntryDefaults(await db.getSetting(d.ENTRY_DEFAULTS_SETTING)), chosen);
});

test("new transaction category: the chosen one, Food & Beverage when it is gone", () => {
  const defaults = d.APP_ENTRY_DEFAULTS;
  // Built-in: there even before any row uses it.
  assert.equal(d.newTransactionCategory(defaults, [], []), "Food & Beverage");
  const mine = { ...defaults, transactionCategory: "Pet food" };
  assert.equal(d.newTransactionCategory(mine, ["Pet food", "Groceries"], []), "Pet food");
  // No row or category entry uses it any more.
  assert.equal(d.newTransactionCategory(mine, ["Groceries"], []), "Food & Beverage");
  assert.equal(d.newTransactionCategory({ ...defaults, transactionCategory: "Groceries" }, [], []), "Groceries", "a built-in category always exists");
});

test("new transaction category: \"Use the last one\" takes the latest plain expense", () => {
  const last = { ...d.APP_ENTRY_DEFAULTS, transactionCategory: d.LAST_USED_CATEGORY };
  const recent = [
    tx("Eating out", -50000),
    tx("Shopping", -90000),
    // Not plain expenses: income, a transfer, debt rows.
    tx("Salary & Allowance", 9000000),
    tx("Transfer", -100000, { transferId: "t-1" }),
    tx("Debt", -200000, { debtId: 4 }),
    tx("Debt - payment", -30000, { debtPaymentId: 2 })
  ];
  assert.equal(d.newTransactionCategory(last, ["Eating out", "Shopping"], recent), "Shopping");
  assert.equal(d.newTransactionCategory(last, [], [tx("Salary & Allowance", 100)]), "Food & Beverage", "no expense yet");
});

test("account: the chosen one while it exists, otherwise the app's own choice", () => {
  assert.equal(d.newEntryAccount("", ["Bank A", "Cash"], "Cash"), "Cash");
  assert.equal(d.newEntryAccount("Bank A", ["Bank A", "Cash"], "Cash"), "Bank A");
  assert.equal(d.newEntryAccount("Closed bank", ["Bank A", "Cash"], "Bank A"), "Bank A");
});

test("the app uses the Settings defaults; a person's + button fills in only the person", () => {
  const app = source("application/IOMoneyApp.tsx");
  const body = (name) => functionText(app, `const ${name} = `);
  assert.match(body("openTransactionCreate"), /newTransactionCategory\(entryDefaults/);
  const create = body("openDebtCreate");
  assert.match(create, /direction: entryDefaults\.debtDirection/);
  assert.match(create, /kind: entryDefaults\.debtKind/);
  const forPerson = body("openDebtCreateForPerson");
  assert.doesNotMatch(forPerson, /debts|latest|direction|kind|category|account/, "nothing copied from an earlier debt");
  // Picking a person in the form does not copy an earlier debt either.
  const modal = source("features/ledger/screens/DebtEditorModal.tsx");
  const choose = functionText(modal, "const choosePerson = ");
  assert.doesNotMatch(choose, /latest|direction|kind|category|account/);
  // Duplicate stays a full copy.
  assert.match(body("duplicateDebt"), /direction: debt\.direction/);
});

test("Debts list: \"Họ nợ\" next to \"Tôi nợ\", no \"Được nợ\"", () => {
  const vi = source("i18n/vi.ts");
  assert.doesNotMatch(vi, /Được nợ/);
  assert.match(vi, /"They owe \{\{amount\}\}": "Họ nợ \{\{amount\}\}"/);
  assert.match(vi, /"I owe \{\{amount\}\}": "Tôi nợ \{\{amount\}\}"/);
  assert.match(vi, /"Owes me": "Họ nợ tôi"/);
  const debts = source("features/ledger/screens/DebtsScreen.tsx");
  assert.doesNotMatch(debts, /"Owed \{\{amount\}\}"/);
  assert.match(debts, /t\("They owe \{\{amount\}\}", \{ amount: compactVnd\(group\.receivable\) \}\)/);
});
