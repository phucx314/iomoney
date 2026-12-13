// 2.36: receiving money lives on the accounts in Accounts & cards (bank accounts and e-wallets), and
// the old separate list (my_payment_accounts) moves there once, backed up first. Request QRs read the
// accounts with receiving on. Every number and name here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD, OUT } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Module = require("module");
const h = require("./support/harness");

// A fake of expo-file-system with folders that can be listed and written (backups, restore).
const ROOT = path.join(OUT, "receiving");
fs.rmSync(ROOT, { recursive: true, force: true });
fs.mkdirSync(ROOT, { recursive: true });
class FFile {
  constructor(a, b) {
    this.path = b ? path.join(a.path, b) : String(a).replace(/^file:\/\//, "");
    this.uri = "file://" + this.path;
  }
  get name() { return path.basename(this.path); }
  get exists() { return fs.existsSync(this.path); }
  get size() { return fs.existsSync(this.path) ? fs.statSync(this.path).size : null; }
  write(text) { fs.writeFileSync(this.path, text); }
  async text() { return fs.readFileSync(this.path, "utf8"); }
  delete() { fs.unlinkSync(this.path); }
  copy(target) { fs.copyFileSync(this.path, target.path); }
}
class FDir {
  constructor(...parts) {
    const first = parts[0];
    const base = typeof first === "string" ? first.replace(/^file:\/\//, "") : first.path ?? "";
    this.path = path.join(base, ...parts.slice(1).map(String));
    this.uri = "file://" + this.path;
  }
  get exists() { return fs.existsSync(this.path); }
  create() { fs.mkdirSync(this.path, { recursive: true }); }
  createFile(name) {
    fs.writeFileSync(path.join(this.path, name), "");
    return new FFile(this, name);
  }
  list() { return fs.readdirSync(this.path).map((n) => new FFile(this, n)); }
}
const DOCS = path.join(ROOT, "docs");
fs.mkdirSync(DOCS, { recursive: true });
const fakeFs = { File: FFile, Directory: FDir, Paths: { document: { path: DOCS } } };
const orig = Module._load;
Module._load = function (req) {
  if (req === "expo-file-system") return fakeFs;
  return orig.apply(this, arguments);
};

const db = require(path.join(BUILD, "data/db.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const ab = require(path.join(BUILD, "data/autoBackup.js"));
const me = require(path.join(BUILD, "data/myAccountsRepository.js"));
const merge = require(path.join(BUILD, "data/receivingMerge.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const rc = require(path.join(BUILD, "domain/receiving.js"));
const r = require(path.join(BUILD, "domain/requestQr.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const VCB = "1234567890";
const BIDV = "2233445566";
const ACB = "3344556677";
const MB = "4455667788";
const HOLDER = "TEST HOLDER";
const tlv = (id, value) => id + String(value.length).padStart(2, "0") + value;
/** A VietQR with the holder's name in it (field 59), as bank apps make them. */
function withName(payload, name) {
  const body = payload.slice(0, -8) + tlv("59", name) + "6304";
  return body + v.crc16(body);
}
const bank = (name, bankId, extra = {}) => ({ name, kind: "bank", issuer: "", bankId, accountNumber: "", last4: "", expiry: "", status: "active", ...extra });
const on = (extra = {}) => ({ on: true, scanned: "", holderName: "", isDefault: false, ...extra });
const row = (name) => h.raw().prepare("SELECT * FROM accounts WHERE name = ? AND deleted_at IS NULL").get(name);
const idOf = (name) => row(name).id;
const today = new Date();
const csvDate = `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`;
const blank = (note, amount, account) => ({ externalId: null, note, amount, category: "Food", reportGroup: amount < 0 ? "expense" : "income", debtId: null, account, currency: "VND", date: csvDate, event: "", excludeReport: false, important: false });
let oldSeq = 0;
/** A row of the old list, as 2.28–2.35 wrote it. */
function oldAccount(extra) {
  oldSeq += 1;
  const now = new Date(Date.UTC(2026, 10, oldSeq)).toISOString();
  const item = { uid: `me-test-${oldSeq}`, label: "", payload: "", source: "typed", bank_id: null, account_number: "", account_name: "", is_default: 0, sort_order: oldSeq, ...extra };
  h.raw()
    .prepare(
      `INSERT INTO my_payment_accounts (uid, label, payload, source, bank_id, account_number, account_name, is_default, sort_order, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .run(item.uid, item.label, item.payload, item.source, item.bank_id, item.account_number, item.account_name, item.is_default, item.sort_order, now, now);
}
/** As a phone that ran 2.35: the move has not happened yet. */
const notMovedYet = () => h.raw().prepare("DELETE FROM settings WHERE key = ?").run(me.RECEIVING_MERGED_SETTING);
const summarySetting = () => h.raw().prepare("SELECT value FROM settings WHERE key = ?").get(merge.RECEIVING_MERGE_SUMMARY_SETTING)?.value ?? "";

(async () => {
  // ---------------------------------------------------------------------------
  // Domain
  // ---------------------------------------------------------------------------

  await test("the QR people pay with: the scanned one while it pays the number, else one made from it; none for a card", () => {
    const scanned = v.buildVietQr("970436", VCB);
    assert.deepEqual(rc.receivingQr(bank("V", "vietcombank", { accountNumber: VCB }), scanned), { payload: scanned, source: "scan" });
    // The number was changed after the scan: the QR follows the number.
    assert.deepEqual(rc.receivingQr(bank("V", "vietcombank", { accountNumber: "9988776655" }), scanned), { payload: v.buildVietQr("970436", "9988776655"), source: "typed" });
    assert.deepEqual(rc.receivingQr(bank("V", "vietcombank", { accountNumber: VCB }), ""), { payload: scanned, source: "typed" });
    // A code made for one payment is never kept as the account's QR.
    assert.equal(rc.receivingQr(bank("V", "vietcombank", { accountNumber: VCB }), v.buildVietQrWithAmount("970436", VCB, 50000, "")).source, "typed");
    // A wallet without a bank's code can only be copied; nothing to pay into without a number.
    assert.deepEqual(rc.receivingQr({ kind: "ewallet", bankId: "momo", accountNumber: "0900000001" }, ""), { payload: "", source: "typed" });
    assert.equal(rc.receivingQr(bank("V", "vietcombank"), ""), null);
    for (const kind of ["card", "cash", "other"]) {
      assert.equal(rc.canReceive(kind), false);
      assert.equal(rc.receivingQr({ kind, bankId: "vietcombank", accountNumber: VCB }, scanned), null);
      assert.deepEqual(rc.readReceiving({ receiving: 1, receive_payload: scanned, receive_source: "scan", receive_default: 1 }, kind), rc.NO_RECEIVING);
    }
  });

  await test("matching an old receiving account: exact number, the only last 4 of that bank, ambiguous, none", () => {
    const candidate = (bankId, accountNumber) => rc.receivingCandidate({ payload: "", source: "typed", bankId, accountNumber, accountName: "", label: "", isDefault: false }, "Bank account");
    const accounts = [
      { id: 1, ...bank("Vietcombank", "vietcombank", { accountNumber: VCB, last4: "7890" }) },
      { id: 2, ...bank("BIDV", "bidv", { last4: "5566" }) },
      { id: 3, ...bank("ACB", "acb", { last4: "6677" }) },
      { id: 4, ...bank("ACB savings", "acb", { last4: "6677" }) },
      // A card with the same bank and last 4 is never a match.
      { id: 5, name: "VCB card", kind: "card", issuer: "", bankId: "vietcombank", accountNumber: "", last4: "7890", expiry: "", status: "active" }
    ];
    assert.deepEqual(rc.matchReceiving(candidate("vietcombank", VCB), accounts), { type: "exact", id: 1 });
    assert.deepEqual(rc.matchReceiving(candidate("bidv", BIDV), accounts), { type: "last4", id: 2 });
    assert.deepEqual(rc.matchReceiving(candidate("acb", ACB), accounts), { type: "ambiguous" });
    assert.deepEqual(rc.matchReceiving(candidate("mb", MB), accounts), { type: "none" });
    // Another number at the same bank is another account.
    assert.deepEqual(rc.matchReceiving(candidate("vietcombank", "1111117890"), accounts), { type: "none" });
    // A new account's name: the user's label, else the bank's (a label that is the bank's name counts as none).
    const named = (label, bankId) => rc.receivingCandidate({ payload: "", source: "typed", bankId, accountNumber: VCB, accountName: "", label, isDefault: false }, "Bank account").suggestedName;
    assert.deepEqual([named("Lương", "vietcombank"), named("  ", "vietcombank"), named("VIETCOMBANK", "vietcombank"), named("", null)], ["Lương", "Vietcombank", "Vietcombank", "Bank account"]);
    assert.equal(rc.receivingCandidate({ payload: "", source: "typed", bankId: null, accountNumber: "778899", accountName: "", label: "Test Credit Union", isDefault: false }, "Bank account").knownBank, false);
    const wallet = rc.receivingCandidate({ payload: v.buildVietQr("970454", "99MM24000000123"), source: "scan", bankId: "vietcapital", accountNumber: "99MM24000000123", accountName: "", label: "MoMo", isDefault: false }, "Bank account");
    assert.deepEqual([wallet.kind, wallet.bankId, wallet.accountNumber], ["ewallet", "momo", ""]);
  });

  // ---------------------------------------------------------------------------
  // The account form
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();
  const scanned = withName(v.buildVietQr("970436", VCB), HOLDER);

  await test("receiving on from a scan: the QR and holder name are on the account; the first one is the default", async () => {
    await ar.saveAccountDetails(null, bank("Vietcombank", "vietcombank", { accountNumber: VCB }), undefined, on({ scanned, holderName: ` ${HOLDER} ` }));
    const saved = row("Vietcombank");
    assert.deepEqual([saved.receiving, saved.receive_payload, saved.receive_source, saved.holder_name, saved.receive_default], [1, scanned, "scan", HOLDER, 1]);
    // Typed: its QR is made from the number. Not the default while another is.
    await ar.saveAccountDetails(null, bank("BIDV", "bidv", { accountNumber: BIDV }), undefined, on());
    assert.deepEqual([row("BIDV").receive_payload, row("BIDV").receive_source, row("BIDV").receive_default], [v.buildVietQr("970418", BIDV), "typed", 0]);
    // Off: nothing offered, the default stays where it is.
    await ar.saveAccountDetails(null, bank("ACB", "acb", { accountNumber: ACB }), undefined, { ...on(), on: false });
    assert.equal(row("ACB").receiving, 0);
    // Without a number there is nothing to pay into.
    await assert.rejects(ar.saveAccountDetails(null, bank("MB", "mb"), undefined, on()), /account number/);
    assert.equal(row("MB"), undefined);
  });

  await test("the default moves when asked; turning receiving off drops the mark", async () => {
    await ar.saveAccountDetails(idOf("BIDV"), bank("BIDV", "bidv", { accountNumber: BIDV }), undefined, on({ isDefault: true }));
    assert.deepEqual([row("Vietcombank").receive_default, row("BIDV").receive_default], [0, 1]);
    await ar.saveAccountDetails(idOf("BIDV"), bank("BIDV", "bidv", { accountNumber: BIDV }), undefined, { ...on(), on: false });
    assert.deepEqual([row("BIDV").receiving, row("BIDV").receive_default], [0, 0]);
    // The QR and holder stay for when it is turned on again.
    assert.equal(row("BIDV").receive_payload, v.buildVietQr("970418", BIDV));
  });

  await test("a changed number makes the QR again; a scanned code that no longer pays it is dropped", async () => {
    await ar.saveAccountDetails(idOf("Vietcombank"), bank("Vietcombank", "vietcombank", { accountNumber: "5566778899" }));
    assert.deepEqual([row("Vietcombank").receive_payload, row("Vietcombank").receive_source], [v.buildVietQr("970436", "5566778899"), "typed"]);
    await ar.saveAccountDetails(idOf("Vietcombank"), bank("Vietcombank", "vietcombank", { accountNumber: VCB }), undefined, on({ scanned, holderName: HOLDER }));
    assert.equal(row("Vietcombank").receive_source, "scan");
  });

  await test("cards never receive: not from the form, not after a change of kind, not from a file", async () => {
    await ar.saveAccountDetails(null, { name: "Visa", kind: "card", issuer: "", bankId: "vietcombank", accountNumber: "", last4: "4321", expiry: "2030-01", status: "active" }, undefined, on({ scanned }));
    assert.equal(row("Visa").receiving, 0);
    await ar.saveAccountDetails(null, bank("Spare", "techcombank", { accountNumber: "6677889900" }), undefined, on());
    await ar.saveAccountDetails(idOf("Spare"), { ...bank("Spare", "techcombank"), kind: "card", last4: "9900" }, undefined, undefined);
    assert.deepEqual([row("Spare").receiving, row("Spare").receive_default], [0, 0]);
    const sqlite = await require(path.join(BUILD, "data/database.js")).database();
    await ar.importAccountDetailsInside(sqlite, [
      { uid: "Visa", name: "Visa", kind: "card", issuer: "", bankId: "vietcombank", accountNumber: "", last4: "4321", expiry: "2030-01", status: "active", updatedAt: new Date().toISOString(), receiving: { on: true, payload: scanned, source: "scan", holderName: HOLDER, isDefault: true } }
    ]);
    assert.equal(row("Visa").receiving, 0);
    // Even a row written by hand reads as off.
    h.raw().prepare("UPDATE accounts SET receiving = 1 WHERE name = 'Visa'").run();
    assert.ok(!(await db.listMyAccounts()).some((item) => item.label === "Visa"));
  });

  await test("request QRs read the receiving accounts: default first, active only, the QR asks for the amount", async () => {
    let list = await db.listMyAccounts();
    assert.deepEqual(list.map((item) => item.label), ["Vietcombank"]);
    // No default is marked now (it was turned off with BIDV): the first that can make a QR is used.
    assert.equal(r.defaultMyAccount(list).label, "Vietcombank");
    assert.deepEqual([list[0].accountName, list[0].accountNumber, list[0].bankId, r.canRequestInto(list[0])], [HOLDER, VCB, "vietcombank", true]);
    const read = v.parsePaymentQr(r.requestQrPayload(list[0], 1500000, r.requestNote("Minh")));
    assert.deepEqual([read.bin, read.accountNumber, read.amount, read.note], ["970436", VCB, 1500000, "Tra no Minh"]);
    // A locked account is not offered.
    await ar.saveAccountDetails(null, bank("MB", "mb", { accountNumber: MB }), undefined, on());
    await ar.setAccountStatus(idOf("MB"), "locked");
    list = await db.listMyAccounts();
    assert.deepEqual(list.map((item) => item.label), ["Vietcombank"]);
  });

  // ---------------------------------------------------------------------------
  // The one-time move of the old list
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();
  // Accounts as a 2.35 phone has them: one with the full number and records, one with only last 4,
  // two of the same bank with the same last 4.
  await ar.saveAccountDetails(null, bank("Salary", "vietcombank", { accountNumber: VCB }), 200000);
  await db.upsertTransaction(blank("Lunch", -50000, "Salary"));
  await ar.saveAccountDetails(null, bank("BIDV", "bidv", { last4: BIDV.slice(-4) }));
  await ar.saveAccountDetails(null, bank("ACB", "acb", { last4: ACB.slice(-4) }));
  // The form refuses a second account like that now; older versions did not.
  h.raw().prepare("INSERT INTO accounts (name, opening_balance, kind, issuer, bank_id, account_number, last4, expiry, status, created_at, updated_at) VALUES ('ACB savings', 0, 'bank', 'ACB', 'acb', '', ?, '', 'active', ?, ?)").run(ACB.slice(-4), new Date().toISOString(), new Date().toISOString());
  // The old list: a scanned Vietcombank QR, a typed BIDV (the default), a typed ACB, a scanned MB.
  oldAccount({ source: "scan", payload: scanned, bank_id: "vietcombank", account_number: VCB, account_name: HOLDER });
  oldAccount({ bank_id: "bidv", account_number: BIDV, account_name: "TEST OWNER", payload: v.buildVietQr("970418", BIDV), is_default: 1 });
  oldAccount({ bank_id: "acb", account_number: ACB, payload: v.buildVietQr("970416", ACB) });
  oldAccount({ source: "scan", payload: withName(v.buildVietQr("970422", MB), HOLDER), bank_id: "mb", account_number: MB });
  const oldRows = () => h.raw().prepare("SELECT * FROM my_payment_accounts ORDER BY id").all();
  const before = oldRows();
  const balanceBefore = (await db.listAccountBalances()).find((item) => item.name === "Salary").currentBalance;
  notMovedYet();
  await db.initDb();

  await test("a backup is written first, with the old list in it", async () => {
    const dir = path.join(DOCS, "migration-backups");
    const files = fs.readdirSync(dir).filter((name) => name.startsWith("iomoney-before-receiving-merge-") && name.endsWith(".csv"));
    assert.equal(files.length, 1);
    const parsed = csv.parseIOMoneyCsv(fs.readFileSync(path.join(dir, files[0]), "utf8"));
    assert.equal(parsed.myAccounts.length, 4);
  });

  await test("exact: receiving turns on with the QR and holder; name, balance and records untouched", async () => {
    const salary = row("Salary");
    assert.deepEqual([salary.receiving, salary.receive_payload, salary.receive_source, salary.holder_name, salary.needs_review], [1, scanned, "scan", HOLDER, 0]);
    assert.equal((await db.listAccountBalances()).find((item) => item.name === "Salary").currentBalance, balanceBefore);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM transactions WHERE account = 'Salary' AND deleted_at IS NULL").get().n, 1);
    assert.equal(row("Vietcombank"), undefined, "not added twice");
  });

  await test("last 4 only, one account of that bank: merged, its full number filled in", async () => {
    const bidv = row("BIDV");
    assert.deepEqual([bidv.account_number, bidv.last4, bidv.receiving, bidv.holder_name, bidv.needs_review], [BIDV, "5566", 1, "TEST OWNER", 0]);
  });

  await test("last 4 shared by two accounts: a separate entry, marked to check; the two stay as they were", async () => {
    const added = row("ACB 2");
    assert.deepEqual([added.account_number, added.receiving, added.needs_review, added.opening_balance], [ACB, 1, 1, 0]);
    assert.deepEqual([row("ACB").receiving, row("ACB").account_number, row("ACB savings").receiving], [0, "", 0]);
  });

  await test("no account yet: a new one named after the bank, balance 0, receiving on", async () => {
    const added = row("MB Bank");
    assert.deepEqual([added.kind, added.bank_id, added.account_number, added.opening_balance, added.receiving, added.holder_name, added.needs_review], ["bank", "mb", MB, 0, 1, HOLDER, 0]);
  });

  await test("the default carries over; the summary is kept to show once; the old table is left as it was", async () => {
    assert.deepEqual(h.raw().prepare("SELECT name FROM accounts WHERE receive_default = 1").all().map((item) => item.name), ["BIDV"]);
    assert.equal((await db.listMyAccounts())[0].label, "BIDV");
    assert.deepEqual(JSON.parse(summarySetting()), { merged: 2, added: 1, review: 1, skipped: 0 });
    assert.deepEqual(await db.takeMergeSummary(), { merged: 2, added: 1, review: 1, skipped: 0 });
    assert.equal(await db.takeMergeSummary(), null, "once only");
    assert.deepEqual(oldRows(), before);
  });

  await test("idempotent: another start changes nothing; the same old accounts again only match what they became", async () => {
    const accountsBefore = h.raw().prepare("SELECT * FROM accounts ORDER BY id").all();
    await db.initDb();
    assert.deepEqual(h.raw().prepare("SELECT * FROM accounts ORDER BY id").all(), accountsBefore);
    assert.equal(summarySetting(), "");
    // Run by hand once more (as an old backup with the same accounts would): every one matches, nothing is added.
    const sqlite = await require(path.join(BUILD, "data/database.js")).database();
    const summary = await merge.mergeReceivingInside(sqlite, await me.oldMyAccountRecordsInside(sqlite), new Date().toISOString());
    assert.deepEqual(summary, { merged: 4, added: 0, review: 0, skipped: 0 });
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM accounts WHERE deleted_at IS NULL").get().n, accountsBefore.length);
  });

  await test("new accounts keep the user's label; nothing is dropped quietly (unknown bank, card-like label, no number)", async () => {
    h.freshDb();
    await db.initDb();
    // The label the user typed names the new account; a second one with it is "Luong 2".
    oldAccount({ label: "Lương", bank_id: "vietcombank", account_number: VCB, payload: v.buildVietQr("970436", VCB), is_default: 1 });
    oldAccount({ label: "Lương", bank_id: "bidv", account_number: BIDV, payload: v.buildVietQr("970418", BIDV) });
    // A label that only names the bank (as a scanned wallet code says "MoMo") gives the bank's name.
    oldAccount({ label: "acb", bank_id: "acb", account_number: ACB, payload: v.buildVietQr("970416", ACB) });
    // A bank the app does not know: kept, with the label as its bank, to be checked.
    oldAccount({ label: "Test Credit Union", bank_id: null, account_number: "778899" });
    // A label that looks like a card number cannot be a name: the bank's name, to be checked.
    oldAccount({ label: "4111 1111 1111 1111", bank_id: "mb", account_number: MB, payload: v.buildVietQr("970422", MB) });
    // No number at all, and a typed number a QR cannot hold: they cannot become accounts.
    oldAccount({ source: "scan", payload: "hello there", label: "Note" });
    oldAccount({ label: "Broken", bank_id: "techcombank", account_number: "not a number!" });
    notMovedYet();
    await db.initDb();
    assert.deepEqual([row("Lương").bank_id, row("Lương").receiving, row("Lương").receive_default, row("Lương").needs_review], ["vietcombank", 1, 1, 0]);
    assert.deepEqual([row("Lương 2").bank_id, row("Lương 2").needs_review], ["bidv", 0]);
    assert.equal(row("ACB").account_number, ACB);
    const unknown = row("Test Credit Union");
    assert.deepEqual([unknown.kind, unknown.issuer, unknown.bank_id, unknown.account_number, unknown.receiving, unknown.needs_review], ["bank", "Test Credit Union", "", "778899", 1, 1]);
    const mb = row("MB Bank");
    assert.deepEqual([mb.account_number, mb.receiving, mb.needs_review], [MB, 1, 1]);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM accounts WHERE name LIKE '%4111%' OR issuer LIKE '%4111%'").get().n, 0);
    assert.deepEqual(await db.takeMergeSummary(), { merged: 0, added: 3, review: 2, skipped: 2 });
  });

  await test("a fresh install moves nothing and has nothing to show", async () => {
    h.freshDb();
    await db.initDb();
    assert.equal(h.raw().prepare("SELECT value FROM settings WHERE key = ?").get(me.RECEIVING_MERGED_SETTING).value, "1");
    assert.equal(await db.takeMergeSummary(), null);
    assert.deepEqual(await db.listMyAccounts(), []);
  });

  // ---------------------------------------------------------------------------
  // Backups
  // ---------------------------------------------------------------------------

  await test("an old backup's receiving accounts restore into the accounts, default included", async () => {
    // A 2.35 phone: the old list, not moved yet, written to a backup.
    h.freshDb();
    await db.initDb();
    await db.upsertTransaction(blank("Lunch", -50000, "Cash"));
    await ar.saveAccountDetails(null, bank("Salary", "vietcombank", { accountNumber: VCB }));
    oldAccount({ source: "scan", payload: scanned, bank_id: "vietcombank", account_number: VCB, account_name: HOLDER });
    oldAccount({ bank_id: "bidv", account_number: BIDV, payload: v.buildVietQr("970418", BIDV), is_default: 1 });
    notMovedYet();
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.parseIOMoneyCsv(text).myAccounts.length, 2);

    // Restored on a phone with this version: the accounts, then the old list moved onto them.
    h.freshDb();
    await db.initDb();
    const folder = new FDir(ROOT, "backups");
    folder.create();
    await ab.setAutoBackupDir(folder.uri);
    await ab.restoreFromBackupText(text);
    assert.deepEqual([row("Salary").receiving, row("Salary").receive_payload, row("Salary").holder_name], [1, scanned, HOLDER]);
    assert.deepEqual([row("BIDV").account_number, row("BIDV").receiving, row("BIDV").receive_default], [BIDV, 1, 1]);
    assert.deepEqual(await db.takeMergeSummary(), { merged: 1, added: 1, review: 0, skipped: 0 });
    // The old table is not written again.
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM my_payment_accounts").get().n, 0);
  });

  await test("new backups carry receiving on the accounts (no old rows); a CSV import of an old file moves them too", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.myAccounts, []);
    const salary = parsed.accountDetails.find((item) => item.name === "Salary");
    assert.deepEqual(salary.receiving, { on: true, payload: scanned, source: "scan", holderName: HOLDER, isDefault: false });
    assert.equal(parsed.accountDetails.find((item) => item.name === "BIDV").receiving.isDefault, true);
    h.freshDb();
    await db.initDb();
    await ar.importAccountDetails(parsed.accountDetails);
    assert.deepEqual([row("Salary").receiving, row("BIDV").receive_default], [1, 1]);
    // An older file imported by hand: its "my_payment_qr" rows go onto the accounts.
    const summary = await db.importOldReceivingAccounts([
      { uid: "me-old", label: "", payload: "", source: "typed", bankId: "acb", accountNumber: ACB, accountName: "", isDefault: false, sortOrder: 0, createdAt: "", updatedAt: "" }
    ]);
    assert.deepEqual(summary, { merged: 0, added: 1, review: 0, skipped: 0 });
    assert.equal(row("ACB").receiving, 1);
  });
})();
