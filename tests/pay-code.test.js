// Pay codes in transfer notes, found again in bank notifications. Texts here are made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const p = require(path.join(BUILD, "domain/payCode.js"));

test("codes: IOM + 4 characters with no look-alikes", () => {
  assert.equal(p.PAY_CODE_ALPHABET.length, 32);
  for (const bad of "0O1I") assert.ok(!p.PAY_CODE_ALPHABET.includes(bad), bad);
  for (let i = 0; i < 200; i += 1) assert.match(p.newPayCode(), /^IOM[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(p.newPayCode(() => 0), "IOMAAAA");
  assert.equal(p.newPayCode(() => 0.999999), "IOM9999");
  const seen = new Set(Array.from({ length: 300 }, () => p.newPayCode()));
  assert.ok(seen.size > 290, "codes differ");
});

test("the code fits in the 25-character note; the note is shortened first", () => {
  assert.equal(p.withPayCode("Linh tra no", "IOM7K2Q"), "Linh tra no IOM7K2Q");
  const long = p.withPayCode("Nguyen Van An tra no tien", "IOM7K2Q");
  assert.equal(long, "Nguyen Van An tra IOM7K2Q");
  assert.ok(long.length <= 25);
  assert.equal(p.withPayCode("", "IOM7K2Q"), "IOM7K2Q");
  // Cut right before a space: no double space.
  assert.equal(p.withPayCode("abcdefghijklmnopq rstu", "IOM7K2Q"), "abcdefghijklmnopq IOM7K2Q");
});

test("a notification matches a waiting code: any case, not when expired", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  const pending = [
    { code: "IOM7K2Q", expiresAt: "2026-12-08T10:00:00Z" },
    { code: "IOMZZ22", expiresAt: "2026-12-07T09:59:59Z" }
  ];
  assert.equal(p.matchPendingCode("TK 1234: -500,000VND. ND: LINH TRA NO IOM7K2Q", pending, now), "IOM7K2Q");
  assert.equal(p.matchPendingCode("noi dung: linh tra no iom7k2q", pending, now), "IOM7K2Q");
  assert.equal(p.matchPendingCode("Linh tra no IOMZZ22", pending, now), null, "expired");
  assert.equal(p.matchPendingCode("Linh tra no IOMABCD", pending, now), null, "not waiting");
  assert.equal(p.matchPendingCode("Your code is 123456", pending, now), null);
  assert.deepEqual(p.findPayCodes("iom7k2q IOM7K2Q IOMABCD"), ["IOM7K2Q", "IOMABCD"]);
});

test("the amount in common Vietnamese bank notifications", () => {
  assert.equal(p.parseNotificationAmount("TK 0011xxx678 -500,000VND luc 07/12 10:15. SD: 9,500,000VND. ND: Linh tra no IOM7K2Q"), 500000);
  assert.equal(p.parseNotificationAmount("Tai khoan thay doi -500.000 VND"), 500000);
  assert.equal(p.parseNotificationAmount("GD: -1,200,000 VND 07/12/26 10:15 SD: 3,000,000 VND"), 1200000);
  assert.equal(p.parseNotificationAmount("So tien: 500.000d. Noi dung: IOM7K2Q"), 500000);
  assert.equal(p.parseNotificationAmount("Số tiền: 250.000 đ"), 250000);
  assert.equal(p.parseNotificationAmount("-500,000.00 VND"), 500000);
  assert.equal(p.parseNotificationAmount("Chuyen tien thanh cong IOM7K2Q"), null);
  assert.equal(p.parseNotificationAmount("TK 0011012345678 luc 10:15 07/12/2026"), null);
});
