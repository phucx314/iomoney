// Accounts, e-wallets and cards: details, never a full card number, renames that move every record,
// and the card warnings for plans still charged to a card. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const a = require(path.join(BUILD, "domain/accounts.js"));
const db = require(path.join(BUILD, "data/db.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const card = (extra = {}) => ({ name: "Test Bank", kind: "card", issuer: "Test Bank", bankId: "", last4: "1234", expiry: "2027-08", status: "active", ...extra });
const plan = (extra = {}) => ({ id: 1, uid: "s-1", name: "Video Plus", account: "Test Bank", status: "active", ...extra });

test("last 4: digits only, at most 4; a pasted card number keeps its last 4 and says it was trimmed", () => {
  assert.deepEqual(a.sanitizeLast4("12a3"), { last4: "123", trimmed: false });
  assert.deepEqual(a.sanitizeLast4("1234"), { last4: "1234", trimmed: false });
  assert.deepEqual(a.sanitizeLast4("4000 0000 0000 9876"), { last4: "9876", trimmed: true });
  assert.deepEqual(a.sanitizeLast4(""), { last4: "", trimmed: false });
  assert.equal(a.looksLikeCardNumber("4000 0000 0000 9876"), true);
  assert.equal(a.looksLikeCardNumber("4000-0000-0000-9876"), true);
  assert.equal(a.looksLikeCardNumber("Test Bank 2024"), false);
});

test("expiry: typed as MM/YY in several ways, kept as YYYY-MM, shown as MM/YY", () => {
  assert.equal(a.parseExpiryInput("08/27"), "2027-08");
  assert.equal(a.parseExpiryInput("8/2027"), "2027-08");
  assert.equal(a.parseExpiryInput("0827"), "2027-08");
  assert.equal(a.parseExpiryInput(""), "");
  assert.equal(a.parseExpiryInput("13/27"), null);
  assert.equal(a.parseExpiryInput("soon"), null);
  assert.equal(a.expiryText("2027-08"), "08/27");
  assert.equal(a.expiryText(""), "");
});

test("a card works to the end of its month: soon within 30 days, then expired", () => {
  assert.equal(a.expiryState("2027-08", "01/07/2027"), "ok");
  assert.equal(a.expiryState("2027-08", "02/08/2027"), "soon");
  assert.equal(a.expiryState("2027-08", "31/08/2027"), "soon");
  assert.equal(a.expiryState("2027-08", "01/09/2027"), "expired");
  assert.equal(a.expiryState("", "01/09/2027"), null);
});

test("kind and status as stored: Cash reads as cash until changed; checks and cleaning", () => {
  assert.equal(a.readKind("", "Cash"), "cash");
  assert.equal(a.readKind("", "Wallet A"), "other");
  assert.equal(a.readKind("card", "Cash"), "card");
  assert.equal(a.readStatus("weird"), "active");
  assert.equal(a.detailsProblem(card({ name: " " })), "name");
  assert.equal(a.detailsProblem(card({ issuer: "4000000000009876" })), "cardNumber");
  assert.equal(a.detailsProblem(card({ last4: "12345" })), "last4");
  assert.equal(a.detailsProblem(card({ expiry: "2027-13" })), "expiry");
  assert.equal(a.detailsProblem(card()), null);
  // Expiry only for cards; no issuer for cash.
  assert.deepEqual(a.cleanDetails(card({ kind: "bank" })).expiry, "");
  assert.deepEqual(a.cleanDetails({ ...card(), kind: "cash" }), { name: "Test Bank", kind: "cash", issuer: "", bankId: "", accountNumber: "", last4: "", expiry: "", status: "active" });
  // A known bank names itself; "Other" keeps the typed name.
  assert.deepEqual([a.cleanDetails(card({ bankId: "techcombank", issuer: "typed" })).issuer, a.cleanDetails(card({ bankId: "techcombank" })).bankId], ["Techcombank", "techcombank"]);
  assert.deepEqual([a.cleanDetails(card({ bankId: "nope", issuer: "My Bank" })).issuer, a.cleanDetails(card({ bankId: "nope" })).bankId], ["My Bank", ""]);
  assert.deepEqual(a.labelParts(card()), { name: "Test Bank ••1234", expiry: "08/27" });
  assert.deepEqual(a.pickableAccounts(["Cash", "Old"], new Map([["Old", card({ name: "Old", status: "closed" })]])), ["Cash"]);
});

test("a free-text issuer is matched to a known bank only when it is unambiguous", () => {
  assert.equal(a.matchBankByName("techcombank").id, "techcombank");
  assert.equal(a.matchBankByName(" Vietcombank ").id, "vietcombank");
  assert.equal(a.matchBankByName("MB Bank").id, "mb");
  assert.equal(a.matchBankByName("My Local Bank"), null);
  assert.equal(a.matchBankByName(""), null);
  assert.equal(a.readBankId("acb", "Techcombank"), "acb");
  assert.equal(a.readBankId("", "Techcombank"), "techcombank");
  assert.equal(a.readBankId("gone", "Unknown"), "");
});

test("card warnings: only with plans in use; closed/locked first, then expired, then soon", () => {
  const today = "15/08/2027";
  const accounts = [
    card({ name: "Soon card", expiry: "2027-08" }),
    card({ name: "Old card", expiry: "2027-06" }),
    card({ name: "Locked card", expiry: "2030-01", status: "locked" }),
    card({ name: "Fine card", expiry: "2030-01" }),
    card({ name: "Unused expired", expiry: "2020-01" })
  ];
  const plans = [
    plan({ uid: "a", account: "Soon card" }),
    plan({ uid: "b", account: "Old card" }),
    plan({ uid: "c", account: "Old card", status: "trial" }),
    plan({ uid: "d", account: "Locked card" }),
    plan({ uid: "e", account: "Fine card" }),
    plan({ uid: "f", account: "Unused expired", status: "cancelled" })
  ];
  const warnings = a.cardWarnings(accounts, plans, today);
  assert.deepEqual(warnings.map((w) => [w.account.name, w.reason, w.plans.length]), [["Locked card", "locked", 1], ["Old card", "expired", 2], ["Soon card", "soon", 1]]);
  assert.deepEqual(a.plansPaidFrom("Old card", plans).map((p) => p.uid), ["b", "c"]);
});

const tx = (note, amount, date, account) => ({ externalId: null, note, amount, category: "Food", reportGroup: "expense", debtId: null, account, currency: "VND", date, event: "", excludeReport: false, important: false });
const subDraft = (extra = {}) => ({
  name: "Video Plus", amount: 99000, cycleCount: 1, cycleUnit: "month", nextRenewal: "05/01/2026", account: "Test Bank", category: "Subscriptions", note: "", startDate: "05/01/2026", trial: false, trialEnd: "", ...extra
});
const accountRow = (name) => h.raw().prepare("SELECT * FROM accounts WHERE name = ? AND deleted_at IS NULL").get(name);

(async () => {
  h.freshDb();
  await db.initDb();

  await test("old accounts need nothing: Cash reads as cash, others as other, all active", async () => {
    await db.createTransactions([tx("Lunch", -50000, "02/01/2026", "Cash"), tx("Book", -90000, "03/01/2026", "Wallet A")]);
    const accounts = await db.listAccountBalances();
    const byName = Object.fromEntries(accounts.map((x) => [x.name, x]));
    assert.deepEqual([byName.Cash.kind, byName["Wallet A"].kind, byName.Cash.status], ["cash", "other", "active"]);
  });

  await test("a card is added with its last 4 and expiry; a full card number or a long last-4 is refused", async () => {
    await assert.rejects(() => ar.saveAccountDetails(null, card({ name: "4000 0000 0000 9876" })), /full card number/);
    await assert.rejects(() => ar.saveAccountDetails(null, card({ last4: "40000000" })), /exactly 4 digits/);
    await ar.saveAccountDetails(null, card());
    const row = accountRow("Test Bank");
    assert.deepEqual([row.kind, row.last4, row.expiry, row.status, row.opening_balance], ["card", "1234", "2027-08", "active", 0]);
    await assert.rejects(() => ar.saveAccountDetails(null, card({ issuer: "" })), /already exists/);
  });

  await test("a rename moves the ledger rows, plans and entry defaults with it, in one go", async () => {
    await db.createTransactions([tx("Coffee", -30000, "04/01/2026", "Test Bank")]);
    await sr.createSubscription(subDraft());
    h.raw().prepare("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('entryDefaults', ?, '')").run(JSON.stringify({ transactionAccount: "Test Bank", debtAccount: "Cash" }));
    const id = accountRow("Test Bank").id;
    await ar.saveAccountDetails(id, card({ name: "Test Card" }));
    assert.equal(accountRow("Test Bank"), undefined);
    assert.equal(accountRow("Test Card").id, id);
    assert.deepEqual(h.raw().prepare("SELECT account FROM transactions WHERE note = 'Coffee'").get(), { account: "Test Card" });
    assert.equal((await sr.listSubscriptions()).find((s) => s.name === "Video Plus").account, "Test Card");
    assert.equal(JSON.parse(h.raw().prepare("SELECT value FROM settings WHERE key = 'entryDefaults'").get().value).transactionAccount, "Test Card");
    // Renaming onto another live account's name is refused (no silent merge).
    await assert.rejects(() => ar.saveAccountDetails(id, card({ name: "Cash" })), /already exists/);
    assert.deepEqual(h.raw().prepare("SELECT account FROM transactions WHERE note = 'Coffee'").get(), { account: "Test Card" });
  });

  await test("bank and opening balance: the bank is kept; the balance only changes when given", async () => {
    await ar.saveAccountDetails(null, { name: "Salary", kind: "bank", issuer: "", bankId: "vietcombank", last4: "", expiry: "", status: "active" }, 1500000);
    let row = accountRow("Salary");
    assert.deepEqual([row.bank_id, row.issuer, row.opening_balance], ["vietcombank", "Vietcombank", 1500000]);
    await ar.saveAccountDetails(row.id, { name: "Salary", kind: "bank", issuer: "", bankId: "vietcombank", last4: "5678", expiry: "", status: "active" });
    row = accountRow("Salary");
    assert.deepEqual([row.last4, row.opening_balance], ["5678", 1500000]);
    await ar.saveAccountDetails(row.id, { name: "Salary", kind: "bank", issuer: "", bankId: "vietcombank", last4: "5678", expiry: "", status: "active" }, 0);
    assert.equal(accountRow("Salary").opening_balance, 0);
    // An older row with only a typed issuer reads with its bank.
    h.raw().prepare("UPDATE accounts SET bank_id = '', issuer = 'Techcombank' WHERE name = 'Salary'").run();
    assert.equal((await db.listAccountBalances()).find((x) => x.name === "Salary").bankId, "techcombank");
  });

  await test("delete: refused while records use the account (mark it closed instead), allowed when unused", async () => {
    const used = accountRow("Test Card");
    assert.ok((await ar.accountUsage("Test Card")) >= 2);
    await assert.rejects(() => ar.deleteUnusedAccount(used.id), /Mark it closed/);
    await ar.setAccountStatus(used.id, "closed");
    assert.equal(accountRow("Test Card").status, "closed");
    await ar.saveAccountDetails(null, card({ name: "Spare", last4: "", expiry: "" }));
    await ar.deleteUnusedAccount(accountRow("Spare").id);
    assert.equal(accountRow("Spare"), undefined);
    // Old records keep their account.
    assert.deepEqual(h.raw().prepare("SELECT account FROM transactions WHERE note = 'Coffee'").get(), { account: "Test Card" });
  });

  await test("bell: each card warning once, and again only when it comes back", async () => {
    const warnings = a.cardWarnings([card({ name: "Test Card", status: "closed" })], [plan({ account: "Test Card" })], "01/01/2026");
    const count = () => h.raw().prepare("SELECT COUNT(*) AS n FROM app_notifications").get().n;
    const before = count();
    assert.equal(await ar.notifyCardWarnings(warnings, () => "made-up warning"), 1);
    assert.equal(await ar.notifyCardWarnings(warnings, () => "made-up warning"), 0);
    assert.equal(count(), before + 1);
    await ar.notifyCardWarnings([], () => "");
    assert.equal(await ar.notifyCardWarnings(warnings, () => "made-up warning"), 1);
  });

  await test("backup: details come back by name, balances untouched; bad values in a file are dropped", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    const saved = parsed.accountDetails.find((item) => item.name === "Test Card");
    assert.deepEqual([saved.kind, saved.last4, saved.expiry, saved.status], ["card", "1234", "2027-08", "closed"]);
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    await ar.importAccountDetailsInside(sqlite, [...parsed.accountDetails, { uid: "Bad", name: "Bad", kind: "card", issuer: "", last4: "4000000000009876", expiry: "2027-99", status: "active", updatedAt: "" }]);
    const row = accountRow("Test Card");
    assert.deepEqual([row.kind, row.last4, row.expiry, row.status, row.opening_balance], ["card", "1234", "2027-08", "closed", 0]);
    const bad = accountRow("Bad");
    assert.deepEqual([bad.last4, bad.expiry], ["", ""]);
  });
})();
