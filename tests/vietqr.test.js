const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const B = BUILD;
const v = require(path.join(B, "domain/vietqr.js"));
const banks = require(path.join(B, "domain/banks.js"));
function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const tlv = (id, value) => id + String(value.length).padStart(2, "0") + value;
const sign = (body) => body + "6304" + v.crc16(body + "6304");
const make = (bin, account, { name = "", amount = "", service = "QRIBFTTA", guid = "A000000727" } = {}) =>
  sign(
    tlv("00", "01") +
      tlv("01", amount ? "12" : "11") +
      tlv("38", tlv("00", guid) + tlv("01", tlv("00", bin) + tlv("01", account)) + tlv("02", service)) +
      tlv("53", "704") +
      (amount ? tlv("54", amount) : "") +
      tlv("58", "VN") +
      (name ? tlv("59", name) : "")
  );

test("CRC: the standard check value of CRC-16/CCITT-FALSE", () => assert.equal(v.crc16("123456789"), "29B1"));

test("published VietQR sample reads bank and account", () => {
  // Static QR sample of the NAPAS VietQR specification.
  const sample = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";
  const p = v.parsePaymentQr(sample);
  assert.deepEqual([p.kind, p.bankId, p.accountNumber, p.amount], ["vietqr", "sacombank", "0011012345678", null]);
});

test("every registry bank is found by its BIN; BINs and ids are unique", () => {
  assert.equal(new Set(banks.BANKS.map((b) => b.bin ?? b.id)).size, banks.BANKS.length);
  assert.equal(new Set(banks.BANKS.map((b) => b.id)).size, banks.BANKS.length);
  for (const b of banks.BANKS.filter((x) => x.bin)) {
    const p = v.parsePaymentQr(make(b.bin, "0123456789"));
    assert.equal(p.bankId, b.id);
  }
});

test("name, amount, unknown bank, lower-case CRC, surrounding spaces", () => {
  let p = v.parsePaymentQr(`  ${make("970436", "1023456789", { name: "NGUYEN VAN A", amount: "50000" })}\n`);
  assert.deepEqual([p.accountName, p.amount, p.bankId], ["NGUYEN VAN A", 50000, "vietcombank"]);
  p = v.parsePaymentQr(make("970439", "55", {}));
  assert.deepEqual([p.kind, p.bankId, p.bin], ["vietqr", null, "970439"]);
  const code = make("970422", "0987654321");
  p = v.parsePaymentQr(code.slice(0, -4) + code.slice(-4).toLowerCase());
  assert.equal(p.accountNumber, "0987654321");
});

test("a wrong digit or check code is 'damaged', never read", () => {
  const code = make("970422", "0987654321");
  assert.equal(v.parsePaymentQr(code.replace("0987654321", "0987654322")).kind, "damaged");
  assert.equal(v.parsePaymentQr(code.slice(0, -8)).kind, "damaged");
  assert.equal(v.parsePaymentQr(code.slice(0, -1) + (code.endsWith("0") ? "1" : "0")).kind, "damaged");
});

test("other EMV codes are kept without guessing an account", () => {
  const p = v.parsePaymentQr(make("970422", "0987654321", { guid: "A000000775", name: "SHOP" }));
  assert.deepEqual([p.kind, p.accountName, p.accountNumber], ["other", "SHOP", undefined]);
});

test("ShopeePay: pickable, never detected", () => {
  assert.equal(banks.findBank("shopeepay").kind, "wallet");
  assert.equal(banks.bankByBin(null), null);
  assert.equal(v.parsePaymentQr("https://shopeepay.example/x").kind, "other");
});

test("wallets", () => {
  assert.deepEqual(v.parsePaymentQr("2|99|0912345678|NGUYEN VAN A||0|0|0"), { kind: "wallet", payload: "2|99|0912345678|NGUYEN VAN A||0|0|0", bankId: "momo", accountNumber: "0912345678", accountName: "NGUYEN VAN A" });
  assert.equal(v.parsePaymentQr("https://me.momo.vn/abc").bankId, "momo");
  assert.equal(v.parsePaymentQr("https://qr.zalopay.vn/x").bankId, "zalopay");
  // look-alike hosts are not MoMo
  assert.equal(v.parsePaymentQr("https://momo.vn.evil.com/x").kind, "other");
  assert.equal(v.parsePaymentQr("https://momo.vn@evil.com/x").kind, "other");
  assert.equal(v.parsePaymentQr("https://evilmomo.vn/x").kind, "other");
  const mm = v.parsePaymentQr(make("970454", "99MM24011M34875080"));
  assert.deepEqual([mm.bankId, mm.walletLabel], ["bvbank", "MoMo"]);
});

test("several codes in one picture: VietQR first, duplicates removed", () => {
  const code = make("970436", "1");
  assert.deepEqual(v.rankPaymentQrs(["hello", code, code, "https://me.momo.vn/a"]).map((p) => p.kind), ["vietqr", "wallet", "other"]);
});
