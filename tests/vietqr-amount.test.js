// A VietQR for one payment: amount and transfer note inside, read back the same, right CRC.
// Account numbers here are made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const q = require(path.join(BUILD, "domain/vietqr.js"));

const BIN = "970403";
const ACCOUNT = "0011012345678";

test("amount, account and note read back from the code; CRC is right", () => {
  const payload = q.buildVietQrWithAmount(BIN, ACCOUNT, 500000, "Linh tra no Minh");
  const read = q.parsePaymentQr(payload);
  assert.equal(read.kind, "vietqr");
  assert.deepEqual([read.bin, read.accountNumber, read.amount, read.note], [BIN, ACCOUNT, 500000, "Linh tra no Minh"]);
  assert.equal(payload.slice(-4), q.crc16(payload.slice(0, -4)));
  assert.ok(payload.startsWith("000201010212"), "a code for one payment (01 = 12)");
  assert.ok(payload.includes("5406500000"));
  assert.ok(payload.includes("62200816Linh tra no Minh"));
});

test("the amount is whole VND; 0 or no amount leaves field 54 out", () => {
  assert.equal(q.parsePaymentQr(q.buildVietQrWithAmount(BIN, ACCOUNT, 123456.6, "")).amount, 123457);
  for (const amount of [0, NaN, -5]) {
    const payload = q.buildVietQrWithAmount(BIN, ACCOUNT, amount, "tra no");
    assert.ok(payload.includes("53037045802VN"), `no field 54 for ${amount}`);
    const read = q.parsePaymentQr(payload);
    assert.deepEqual([read.kind, read.amount, read.note], ["vietqr", null, "tra no"]);
  }
});

test("an empty note leaves field 62 out", () => {
  const payload = q.buildVietQrWithAmount(BIN, ACCOUNT, 1000, "  !!  ");
  assert.ok(payload.includes("5802VN6304"), "no field 62");
  assert.equal(q.parsePaymentQr(payload).note, "");
});

test("note cleaning: no marks, đ -> d, letters digits and single spaces, 25 at most", () => {
  assert.equal(q.cleanTransferNote("Trả nợ Đặng"), "Tra no Dang");
  assert.equal(q.cleanTransferNote("  tiền   điện, T12/2026!  "), "tien dien T12 2026");
  assert.equal(q.TRANSFER_NOTE_MAX, 25);
  const long = q.cleanTransferNote("Nguyen Van A tra no tien an trua thang 12");
  assert.equal(long, "Nguyen Van A tra no tien");
  assert.ok(long.length <= 25);
  // Cut right after a space: no space left at the end.
  assert.equal(q.cleanTransferNote("abcdefghijklmnopqrstuvwx yz"), "abcdefghijklmnopqrstuvwx");
});

test("which accounts can get a payment QR", () => {
  // Typed, known bank: yes.
  assert.deepEqual(q.quickPayAccount({ payload: "", bankId: "sacombank", accountNumber: "0011 0123 45678" }), { bin: BIN, account: ACCOUNT });
  // Scanned VietQR: its own BIN and account, even when the bank is unknown here.
  const scanned = q.buildVietQr("971999", "9988776655");
  assert.deepEqual(q.quickPayAccount({ payload: scanned, bankId: null, accountNumber: "9988776655" }), { bin: "971999", account: "9988776655" });
  // Wallet, unknown bank, old picture, nothing: copy only.
  assert.equal(q.quickPayAccount({ payload: "", bankId: "momo", accountNumber: "0900000000" }), null);
  assert.equal(q.quickPayAccount({ payload: "", bankId: null, accountNumber: "123456789" }), null);
  assert.equal(q.quickPayAccount({ payload: "2|99|0900000000|X", bankId: "momo", accountNumber: "0900000000" }), null);
  assert.equal(q.quickPayAccount({ payload: "", bankId: "sacombank", accountNumber: "" }), null);
});
