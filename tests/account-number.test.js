// Bank accounts and e-wallets keep their full number (it is shared to get paid); cards keep the last
// 4 digits only, whatever is passed in. Every number here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const a = require(path.join(BUILD, "domain/accounts.js"));
const db = require(path.join(BUILD, "data/db.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const BANK_NO = "0071000123456";
const WALLET_NO = "0900000001";
const CARD_NO = "4000000000009876";
const base = (extra = {}) => ({ name: "Test Bank", kind: "bank", issuer: "", bankId: "vietcombank", accountNumber: "", last4: "", expiry: "", status: "active", ...extra });
const row = (name) => h.raw().prepare("SELECT * FROM accounts WHERE name = ? AND deleted_at IS NULL").get(name);

test("a bank account or wallet keeps its full number, and its last 4 come from it", () => {
  assert.equal(a.sanitizeAccountNumber("0071 000.123-456"), BANK_NO);
  assert.equal(a.sanitizeAccountNumber("STK: 12ab34"), "1234");
  assert.equal(a.sanitizeAccountNumber("1".repeat(40)).length, a.ACCOUNT_NUMBER_MAX);
  const bank = a.cleanDetails(base({ accountNumber: "0071 000 123 456", last4: "1111" }));
  assert.deepEqual([bank.accountNumber, bank.last4], [BANK_NO, "3456"]);
  const wallet = a.cleanDetails(base({ kind: "ewallet", bankId: "momo", accountNumber: WALLET_NO }));
  assert.deepEqual([wallet.accountNumber, wallet.last4], [WALLET_NO, "0001"]);
  // An older row with only its last 4 keeps them.
  assert.deepEqual([a.cleanDetails(base({ last4: "1297" })).accountNumber, a.cleanDetails(base({ last4: "1297" })).last4], ["", "1297"]);
  // Cash and other kinds keep no number.
  assert.equal(a.cleanDetails(base({ kind: "cash", accountNumber: BANK_NO })).accountNumber, "");
  assert.equal(a.cleanDetails(base({ kind: "other", accountNumber: BANK_NO })).accountNumber, "");
});

test("a card never keeps more than its last 4, even when a full number is passed in", () => {
  const passedAsNumber = a.cleanDetails(base({ kind: "card", accountNumber: CARD_NO }));
  assert.deepEqual([passedAsNumber.accountNumber, passedAsNumber.last4], ["", "9876"]);
  // A full number typed as the last 4 is refused, so it is never saved either.
  assert.equal(a.detailsProblem(a.cleanDetails(base({ kind: "card", last4: CARD_NO }))), "last4");
});

test("switching kind: a card's 4 digits start a bank number; a bank account becoming a card keeps only its last 4", () => {
  const card = base({ kind: "card", last4: "4321", expiry: "2027-08" });
  assert.deepEqual([a.switchKind(card, "bank").accountNumber, a.switchKind(card, "bank").last4], ["4321", "4321"]);
  assert.equal(a.switchKind(card, "ewallet").accountNumber, "4321");
  const bank = base({ accountNumber: BANK_NO });
  const asCard = a.switchKind(bank, "card");
  assert.deepEqual([asCard.kind, asCard.accountNumber, asCard.last4], ["card", "", "3456"]);
  assert.equal(a.switchKind(bank, "ewallet").accountNumber, BANK_NO);
  assert.equal(a.switchKind(bank, "bank"), bank);
});

test("the same account: kind and bank, then the full number when both have one, else the last 4", () => {
  const full = a.cleanDetails(base({ accountNumber: BANK_NO }));
  assert.equal(a.sameAccount(full, a.cleanDetails(base({ name: "Other name", accountNumber: BANK_NO }))), true);
  assert.equal(a.sameAccount(full, a.cleanDetails(base({ accountNumber: "0071000999456" }))), false, "same last 4, different full numbers");
  assert.equal(a.sameAccount(full, a.cleanDetails(base({ last4: "3456" }))), true, "falls back to the last 4");
  assert.equal(a.sameAccount(full, a.cleanDetails(base({ bankId: "acb", accountNumber: BANK_NO }))), false);
  assert.equal(a.sameAccount(full, a.cleanDetails(base({ kind: "ewallet", accountNumber: BANK_NO }))), false);
  assert.equal(a.sameAccount(a.cleanDetails(base({ kind: "card", last4: "3456" })), a.cleanDetails(base({ kind: "card", last4: "3456" }))), false, "cards are not matched");
});

(async () => {
  await test("migration: account_number is added, existing accounts keep their last 4 and get ''", async () => {
    h.freshDb();
    const now = new Date().toISOString();
    h.raw().exec(`CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, opening_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, kind TEXT NOT NULL DEFAULT '', issuer TEXT NOT NULL DEFAULT '',
      last4 TEXT NOT NULL DEFAULT '', expiry TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', bank_id TEXT NOT NULL DEFAULT '')`);
    h.raw().prepare("INSERT INTO accounts (name, created_at, updated_at, kind, issuer, bank_id, last4) VALUES ('Old VCB', ?, ?, 'bank', 'Vietcombank', 'vietcombank', '1297')").run(now, now);
    await db.initDb();
    const column = h.raw().prepare("PRAGMA table_info(accounts)").all().find((c) => c.name === "account_number");
    assert.ok(column && column.notnull === 1);
    assert.deepEqual([row("Old VCB").account_number, row("Old VCB").last4], ["", "1297"]);
    const old = (await db.listAccountBalances()).find((x) => x.name === "Old VCB");
    assert.deepEqual([old.accountNumber, old.last4], ["", "1297"]);
    await db.initDb();
    assert.equal(h.raw().prepare("PRAGMA table_info(accounts)").all().filter((c) => c.name === "account_number").length, 1);
  });

  await test("saved: a bank keeps its full number; an old row is edited up to one; a card stores nothing past 4 digits", async () => {
    const oldId = row("Old VCB").id;
    await ar.saveAccountDetails(oldId, base({ name: "Old VCB", accountNumber: "1234 5678 1297", last4: "1297" }));
    assert.deepEqual([row("Old VCB").account_number, row("Old VCB").last4], ["123456781297", "1297"]);
    await ar.saveAccountDetails(null, base({ name: "Wallet", kind: "ewallet", bankId: "momo", accountNumber: WALLET_NO }));
    assert.deepEqual([row("Wallet").account_number, row("Wallet").last4], [WALLET_NO, "0001"]);
    await ar.saveAccountDetails(null, base({ name: "Card", kind: "card", bankId: "techcombank", accountNumber: CARD_NO, last4: "", expiry: "2027-08" }));
    assert.deepEqual([row("Card").account_number, row("Card").last4], ["", "9876"]);
    // Turning the bank account into a card drops its number.
    await ar.saveAccountDetails(row("Wallet").id, base({ name: "Wallet", kind: "card", bankId: "momo", accountNumber: WALLET_NO, last4: "" }));
    assert.deepEqual([row("Wallet").account_number, row("Wallet").last4], ["", "0001"]);
    // Even a number written straight into a card row is never read back.
    h.raw().prepare("UPDATE accounts SET account_number = ? WHERE name = 'Card'").run(CARD_NO);
    assert.equal((await db.listAccountBalances()).find((x) => x.name === "Card").accountNumber, "");
    h.raw().prepare("UPDATE accounts SET account_number = '' WHERE name = 'Card'").run();
  });

  await test("a new account that is already saved (same bank and number) is refused with its name", async () => {
    await assert.rejects(ar.saveAccountDetails(null, base({ name: "VCB again", accountNumber: "123456781297" })), /already saved as Old VCB/);
    // Different number, same bank: a second account is fine.
    await ar.saveAccountDetails(null, base({ name: "VCB second", accountNumber: "5550001111" }));
    assert.equal(row("VCB second").last4, "1111");
  });

  await test("backup: the number comes back for bank accounts and wallets, never for cards; old files keep the number here", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    const byName = Object.fromEntries(parsed.accountDetails.map((item) => [item.name, item]));
    assert.equal(byName["Old VCB"].accountNumber, "123456781297");
    assert.equal(byName.Card.accountNumber, "");
    assert.ok(!text.includes(CARD_NO), "no card number in the file");
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    // A file that claims a card number: only its last 4 are kept.
    await ar.importAccountDetailsInside(sqlite, [...parsed.accountDetails, { uid: "Card 2", name: "Card 2", kind: "card", issuer: "", bankId: "", accountNumber: CARD_NO, last4: "", expiry: "", status: "active", updatedAt: "" }]);
    assert.deepEqual([row("Old VCB").account_number, row("Old VCB").last4], ["123456781297", "1297"]);
    assert.deepEqual([row("Card").account_number, row("Card").last4], ["", "9876"]);
    assert.deepEqual([row("Card 2").account_number, row("Card 2").last4], ["", "9876"]);
    // A file from before 2.35 (no accountNumber) imports fine and keeps the number already here.
    const old = { uid: "Old VCB", name: "Old VCB", kind: "bank", issuer: "Vietcombank", bankId: "vietcombank", last4: "1297", expiry: "", status: "closed", updatedAt: new Date().toISOString() };
    await ar.importAccountDetailsInside(sqlite, [old, { uid: "From old file", name: "From old file", kind: "bank", issuer: "ACB", bankId: "acb", last4: "2222", expiry: "", status: "active", updatedAt: "" }]);
    assert.deepEqual([row("Old VCB").account_number, row("Old VCB").status], ["123456781297", "closed"]);
    assert.deepEqual([row("From old file").account_number, row("From old file").last4], ["", "2222"]);
  });
})();
