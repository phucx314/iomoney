// "Request with QR": my own receiving accounts and the QR asking to be paid back. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const me = require(path.join(BUILD, "data/myAccountsRepository.js"));
const qr = require(path.join(BUILD, "data/paymentQrRepository.js"));
const c = require(path.join(BUILD, "data/contactsRepository.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));
const r = require(path.join(BUILD, "domain/requestQr.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const typed = (bankId, accountNumber, accountName = "", label = "") => ({ source: "typed", payload: "", bankId, accountNumber, accountName, label });
const account = (extra) => ({ id: 1, uid: "me-1", label: "", payload: "", source: "typed", bankId: "mb", accountNumber: "0123456789", accountName: "", isDefault: false, sortOrder: 0, createdAt: "", updatedAt: "", ...extra });
const debt = (extra) => ({ direction: "they_owe_me", remainingAmount: 0, deletedAt: null, counterpartyId: 1, ...extra });
const tables = () => h.raw().prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((row) => row.name);
const userVersion = () => h.raw().prepare("PRAGMA user_version").get().user_version;

(async () => {
  // ---------------------------------------------------------------------------
  // Domain
  // ---------------------------------------------------------------------------

  await test("the request QR asks for the amount with the note, and its check code is right", () => {
    const payload = r.requestQrPayload(account({ bankId: "mb", accountNumber: "0123456789" }), 1500000, r.requestNote("Minh"));
    const read = v.parsePaymentQr(payload);
    // parsePaymentQr only reads a code whose CRC matches.
    assert.equal(read.kind, "vietqr");
    assert.deepEqual([read.bin, read.accountNumber, read.amount, read.note], ["970422", "0123456789", 1500000, "Tra no Minh"]);
    assert.equal(payload.slice(-4), v.crc16(payload.slice(0, -4)));
    // Part of a dong is rounded; nothing to ask for makes no QR.
    assert.equal(v.parsePaymentQr(r.requestQrPayload(account(), 99999.6, "")).amount, 100000);
    assert.equal(r.requestQrPayload(account(), 0, "Tra no Minh"), "");
    assert.equal(r.requestQrPayload(account(), -5, "Tra no Minh"), "");
  });

  await test("a scanned own QR keeps its bank and account; a wallet or unknown bank makes no QR", () => {
    const own = v.buildVietQr("970436", "1122334455");
    const read = v.parsePaymentQr(r.requestQrPayload(account({ source: "scan", payload: own, bankId: "vietcombank", accountNumber: "1122334455" }), 250000, "Tra no Lan"));
    assert.deepEqual([read.bin, read.accountNumber, read.amount], ["970436", "1122334455", 250000]);
    assert.equal(r.requestQrPayload(account({ bankId: "momo", accountNumber: "0900000000" }), 250000, ""), "");
    assert.equal(r.requestQrPayload(account({ bankId: null, accountNumber: "0900000000" }), 250000, ""), "");
    assert.equal(r.canRequestInto(account({ bankId: "momo" })), false);
    assert.equal(r.canRequestInto(account()), true);
  });

  await test("the note starts as 'Tra no <name>', without marks, 25 characters at most", () => {
    assert.equal(r.requestNote("Minh"), "Tra no Minh");
    assert.equal(r.requestNote(" Đặng Thị Ánh "), "Tra no Dang Thi Anh");
    const long = r.requestNote("Nguyễn Hoàng Phương Thảo Vy");
    assert.equal(long, "Tra no Nguyen Hoang Phuon");
    assert.ok(long.length <= v.TRANSFER_NOTE_MAX);
    // The QR carries the cleaned note even when given a raw one.
    assert.equal(v.parsePaymentQr(r.requestQrPayload(account(), 1000, "Trả nợ: Bảo!")).note, "Tra no Bao");
  });

  await test("the amount is what is left of the debt, after part payments; the person's total is net of what I owe them", () => {
    assert.equal(r.debtRequestAmount(debt({ remainingAmount: 1500000 })), 1500000);
    // 2.000.000 lent, 500.000 paid back: 1.500.000 left.
    assert.equal(r.debtRequestAmount(debt({ principal: 2000000, paidAmount: 500000, remainingAmount: 1500000 })), 1500000);
    assert.equal(r.debtRequestAmount(debt({ direction: "i_owe_them", remainingAmount: 300000 })), 0);
    assert.equal(r.debtRequestAmount(debt({ remainingAmount: 300000, deletedAt: "2026-12-01" })), 0);
    assert.equal(r.debtRequestAmount(debt({ remainingAmount: 0 })), 0);
    const debts = [
      debt({ remainingAmount: 1000000 }),
      debt({ remainingAmount: 700000 }),
      debt({ direction: "i_owe_them", remainingAmount: 200000 }),
      debt({ remainingAmount: 900000, deletedAt: "2026-12-01" })
    ];
    assert.equal(r.personRequestAmount(debts), 1500000);
    assert.equal(r.personRequestAmount([debt({ remainingAmount: 100000 }), debt({ direction: "i_owe_them", remainingAmount: 400000 })]), 0);
    assert.equal(r.wholeAmount(12.5), 13);
    assert.equal(r.wholeAmount(Number.NaN), 0);
  });

  await test("the default account: the one marked, else the first a QR can be made for, else the first", () => {
    const wallet = account({ uid: "w", bankId: "momo" });
    const bank = account({ uid: "b" });
    const marked = account({ uid: "m", bankId: "acb", isDefault: true });
    assert.equal(r.defaultMyAccount([wallet, bank, marked]).uid, "m");
    assert.equal(r.defaultMyAccount([wallet, bank]).uid, "b");
    assert.equal(r.defaultMyAccount([wallet]).uid, "w");
    assert.equal(r.defaultMyAccount([]), null);
    assert.equal(r.requestPayee("  Phuc ", account({ accountName: "NGUYEN VAN A" })), "Phuc");
    assert.equal(r.requestPayee(" ", account({ accountName: "NGUYEN VAN A" })), "NGUYEN VAN A");
  });

  // ---------------------------------------------------------------------------
  // Repository
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();

  await test("a database from before 2.28 gets the table on start; nothing else changes and the data version stays", async () => {
    h.raw().exec("DROP TABLE my_payment_accounts");
    const version = userVersion();
    await db.createDebt({
      counterpartyId: null, newCounterpartyName: "Minh", newCounterpartyType: "person", direction: "they_owe_me", kind: "deferred",
      amount: 800000, category: "Debt - loan", account: "Cash", date: "01/12/2026", dueDate: "", note: ""
    });
    const debtsBefore = h.raw().prepare("SELECT * FROM debts").all();
    await db.initDb();
    assert.ok(tables().includes("my_payment_accounts"));
    assert.equal(userVersion(), version);
    assert.deepEqual(h.raw().prepare("SELECT * FROM debts").all(), debtsBefore);
    assert.deepEqual(await me.listMyAccounts(), []);
    // Starting again does nothing.
    await db.initDb();
    assert.deepEqual(await me.listMyAccounts(), []);
  });

  await test("my receiving accounts never show up among people's codes, and a person's code is not one of mine", async () => {
    await ar.saveAccountDetails(null, { name: "MB", kind: "bank", issuer: "", bankId: "mb", accountNumber: "0123456789", last4: "", expiry: "", status: "active" }, undefined, {
      on: true,
      scanned: "",
      holderName: "Phuc",
      isDefault: false
    });
    const id = await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    const lan = (await db.listCounterparties()).find((p) => p.id === id);
    // The same number may be saved for a person: the two lists are apart.
    await qr.addPaymentQrCode(lan.uid, typed("mb", "0123456789"));
    assert.deepEqual((await qr.listPaymentQrCodes()).map((code) => code.counterpartyUid), [lan.uid]);
    const mine = await me.listMyAccounts();
    assert.deepEqual(mine.map((a) => [a.label, a.accountNumber, a.accountName, a.payload, a.isDefault]), [["MB", "0123456789", "Phuc", v.buildVietQr("970422", "0123456789"), true]]);
  });
})();
