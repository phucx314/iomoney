// A payment QR scanned in the Accounts & cards editor: the bank or wallet, kind and account number
// fill the form; the QR itself goes to My receiving accounts only when the user keeps the box ticked.
// The holder name stays in the QR. Every number and name here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const mine = require(path.join(BUILD, "data/myAccountsRepository.js"));
const fq = require(path.join(BUILD, "domain/accountFromQr.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const VCB = "1234567890";
const HOLDER = "TEST HOLDER";
const tlv = (id, value) => id + String(value.length).padStart(2, "0") + value;
/** A VietQR with the holder's name in it (field 59), as bank apps make them. */
function withName(payload, name) {
  const body = payload.slice(0, -8) + tlv("59", name) + "6304";
  return body + v.crc16(body);
}
const read = (payload) => fq.accountFromQr(v.parsePaymentQr(payload));
const accountRow = (name) => h.raw().prepare("SELECT * FROM accounts WHERE name = ? AND deleted_at IS NULL").get(name);
const receivingRows = () => h.raw().prepare("SELECT * FROM my_payment_accounts WHERE deleted_at IS NULL ORDER BY id").all();
const details = (extra = {}) => ({ name: "Vietcombank", kind: "bank", issuer: "", bankId: "vietcombank", accountNumber: VCB, last4: "", expiry: "", status: "active", ...extra });

test("a bank's VietQR fills bank, kind, last 4 and a name; the QR is offered for receiving", () => {
  const payload = withName(v.buildVietQr("970436", VCB), HOLDER);
  const fill = read(payload);
  assert.deepEqual(
    { kind: fill.kind, bankId: fill.bankId, issuer: fill.issuer, accountNumber: fill.accountNumber, last4: fill.last4, suggestedName: fill.suggestedName },
    { kind: "bank", bankId: "vietcombank", issuer: "Vietcombank", accountNumber: VCB, last4: "7890", suggestedName: "Vietcombank" }
  );
  assert.deepEqual([fill.receiving.payload, fill.receiving.accountNumber, fill.receiving.accountName, fill.receiving.source], [payload, VCB, HOLDER, "scan"]);
});

test("wallet QRs are e-wallets: a MoMo code, and a wallet paid through a bank's VietQR", () => {
  const momo = read("2|99|0900000001|TEST HOLDER||0|0|0");
  assert.deepEqual([momo.kind, momo.bankId, momo.issuer, momo.accountNumber, momo.last4], ["ewallet", "momo", "MoMo", "0900000001", "0001"]);
  // "99MM..." is the bank's code for the wallet, not the wallet's own number: only its last 4.
  const throughBank = read(v.buildVietQr("970454", "99MM24000000123"));
  assert.deepEqual([throughBank.kind, throughBank.bankId, throughBank.accountNumber, throughBank.last4], ["ewallet", "momo", "", "0123"]);
  // A wallet link without a number fills the wallet only, and is not offered for receiving.
  const link = read("https://me.momo.vn/someone");
  assert.deepEqual([link.kind, link.bankId, link.last4, link.receiving], ["ewallet", "momo", "", null]);
});

test("nothing is filled from a damaged code, a code that is not for payments, or an unknown bank", () => {
  const good = v.buildVietQr("970436", VCB);
  assert.equal(read(good.slice(0, -1) + (good.endsWith("0") ? "1" : "0")), null);
  assert.equal(read("hello there"), null);
  assert.equal(read(v.buildVietQr("970999", VCB)), null);
  // A QR for one fixed amount fills the form but is not a receiving account.
  const once = read(v.buildVietQrWithAmount("970436", VCB, 50000, "lunch"));
  assert.deepEqual([once.last4, once.receiving], ["7890", null]);
  assert.equal(fq.accountLast4("12 34 56"), "3456");
  assert.equal(fq.accountLast4("AB1"), "");
  assert.equal(fq.freeAccountName("Vietcombank", ["vietcombank", "Vietcombank 2"]), "Vietcombank 3");
  assert.equal(fq.freeAccountName("MoMo", ["Cash"]), "MoMo");
});

(async () => {
  h.freshDb();
  await db.initDb();
  const payload = withName(v.buildVietQr("970436", VCB), HOLDER);
  const receiving = read(payload).receiving;

  await test("saved with the box ticked: the number in Accounts & cards, the QR and holder name in receiving accounts", async () => {
    assert.equal(await ar.saveAccountDetails(null, details(), undefined, receiving), "added");
    const row = accountRow("Vietcombank");
    assert.deepEqual([row.kind, row.bank_id, row.account_number, row.last4], ["bank", "vietcombank", VCB, "7890"]);
    assert.ok(!JSON.stringify(row).includes(HOLDER), "no holder name in Accounts & cards");
    const rows = receivingRows();
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].payload, rows[0].bank_id, rows[0].account_number, rows[0].account_name, rows[0].source], [payload, "vietcombank", VCB, HOLDER, "scan"]);
  });

  await test("the same account again is skipped quietly in receiving accounts (typed or scanned)", async () => {
    // Scanned again as a new account: refused (it is already saved), and nothing more in receiving accounts.
    await assert.rejects(ar.saveAccountDetails(null, details({ name: "Vietcombank 2" }), undefined, receiving), /already saved as Vietcombank/);
    assert.equal(receivingRows().length, 1);
    // Scanned onto the account that is already there: the QR is already one of mine.
    const id = h.raw().prepare("SELECT id FROM accounts WHERE name = 'Vietcombank'").get().id;
    assert.equal(await ar.saveAccountDetails(id, details(), undefined, receiving), "exists");
    assert.equal(receivingRows().length, 1);
    // Already one of mine as a typed account: the same bank and number count as the same.
    h.freshDb();
    await db.initDb();
    await mine.addMyAccount({ source: "typed", payload: "", bankId: "vietcombank", accountNumber: VCB, accountName: "", label: "" });
    assert.equal(await ar.saveAccountDetails(null, details(), undefined, receiving), "exists");
    assert.equal(receivingRows().length, 1);
    assert.ok(accountRow("Vietcombank"));
  });

  await test("box unticked: nothing goes to receiving accounts", async () => {
    h.freshDb();
    await db.initDb();
    assert.equal(await ar.saveAccountDetails(null, details(), undefined, undefined), "none");
    assert.equal(receivingRows().length, 0);
    assert.deepEqual([accountRow("Vietcombank").account_number, accountRow("Vietcombank").last4], [VCB, "7890"]);
  });

  await test("a refused save (name taken) adds nothing to receiving accounts either", async () => {
    await assert.rejects(ar.saveAccountDetails(null, details(), undefined, receiving));
    assert.equal(receivingRows().length, 0);
  });
})();
