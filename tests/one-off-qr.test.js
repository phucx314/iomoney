// A payment QR made for one payment (a fixed amount, or a transfer note) is not added as an account,
// in any add or replace flow: the contact's QR sheet (accountQrs) and the Accounts & cards scan
// (accountFromQr), where receiving accounts are added since 2.36. Saved codes keep working. Every
// number and name is made up.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const qr = require(path.join(BUILD, "data/paymentQrRepository.js"));
const c = require(path.join(BUILD, "data/contactsRepository.js"));
const rc = require(path.join(BUILD, "domain/receiving.js"));
const fq = require(path.join(BUILD, "domain/accountFromQr.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));

const ACCOUNT = "1234567890";
const plain = v.buildVietQr("970436", ACCOUNT);
const withAmount = v.buildVietQrWithAmount("970436", ACCOUNT, 50000, "lunch");
const amountOnly = v.buildVietQrWithAmount("970436", ACCOUNT, 120000, "");
const noteOnly = v.buildVietQrWithAmount("970436", ACCOUNT, 0, "lunch");
const momo = "2|99|0900000001|TEST HOLDER||0|0|0";
const momoThroughBank = v.buildVietQr("970454", "99MM24000000123");
const parse = (payload) => v.parsePaymentQr(payload);

test("a fixed amount or a transfer note makes a QR for one payment; plain and wallet codes are accounts", () => {
  assert.equal(fq.oneOffQr(parse(withAmount)), "amount");
  assert.equal(fq.oneOffQr(parse(amountOnly)), "amount");
  assert.equal(fq.oneOffQr(parse(noteOnly)), "note");
  assert.equal(fq.oneOffQr(parse(plain)), null);
  assert.equal(fq.oneOffQr(parse(momo)), null);
  assert.equal(fq.oneOffQr(parse(momoThroughBank)), null);
  assert.equal(fq.oneOffQr(parse("hello there")), null);
});

test("QR sheet (a contact's new code): one-payment codes are refused, saying why", () => {
  assert.deepEqual(fq.accountQrs([parse(withAmount)]), { usable: [], blocked: "amount" });
  assert.deepEqual(fq.accountQrs([parse(noteOnly)]), { usable: [], blocked: "note" });
  // An amount is the reason given first when both kinds are in one picture.
  assert.equal(fq.accountQrs([parse(noteOnly), parse(amountOnly)]).blocked, "amount");
  // Plain and wallet codes still go through; one next to a payment QR is the one offered.
  const accepted = fq.accountQrs([parse(plain), parse(momo), parse(momoThroughBank)]);
  assert.deepEqual([accepted.usable.map((code) => code.payload), accepted.blocked], [[plain, momo, momoThroughBank], null]);
  const mixed = fq.accountQrs([parse(withAmount), parse(plain)]);
  assert.deepEqual(mixed.usable.map((code) => code.payload), [plain]);
});

test("Accounts & cards scan: one-payment codes fill nothing; plain and wallet codes still fill the form", () => {
  assert.equal(fq.accountFromQr(parse(withAmount)), null);
  assert.equal(fq.accountFromQr(parse(amountOnly)), null);
  assert.equal(fq.accountFromQr(parse(noteOnly)), null);
  const bank = fq.accountFromQr(parse(plain));
  assert.deepEqual([bank.kind, bank.bankId, bank.accountNumber, bank.receiving.payload], ["bank", "vietcombank", ACCOUNT, plain]);
  assert.deepEqual([fq.accountFromQr(parse(momo)).bankId, fq.accountFromQr(parse(momoThroughBank)).bankId], ["momo", "momo"]);
  // The editor reads a picture the same way: the plain code beside a payment QR fills the form.
  const { usable, blocked } = fq.accountQrs([parse(withAmount), parse(plain)]);
  assert.equal(usable.map(fq.accountFromQr).find(Boolean).accountNumber, ACCOUNT);
  assert.equal(blocked, "amount");
});

test("a saved code with a fixed amount keeps its amount and can still be edited", async () => {
  h.freshDb();
  await db.initDb();
  const id = await c.createPerson({ name: "Test Person", phone: "", email: "", note: "" });
  const person = (await db.listCounterparties()).find((p) => p.id === id);
  const codeId = await qr.addPaymentQrCode(person.uid, { ...v.paymentQrDraft(parse(withAmount)), accountName: "TEST HOLDER" });
  await qr.updatePaymentQrCode(codeId, { bankId: "vietcombank", accountNumber: ACCOUNT, accountName: "TEST HOLDER", label: "Old bill" });
  const [saved] = await qr.listPaymentQrCodes();
  assert.deepEqual([saved.payload, saved.label, v.paymentQrAmount(saved.payload)], [withAmount, "Old bill", 50000]);
});

test("receiving: a one-payment code is never kept as an account's own QR (one is made from the number)", () => {
  const account = { kind: "bank", bankId: "vietcombank", accountNumber: ACCOUNT };
  assert.deepEqual(rc.receivingQr(account, withAmount), { payload: plain, source: "typed" });
  assert.deepEqual(rc.receivingQr(account, noteOnly), { payload: plain, source: "typed" });
  assert.deepEqual(rc.receivingQr(account, plain), { payload: plain, source: "scan" });
});
