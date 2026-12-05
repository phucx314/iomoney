const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const qr = require(path.join(B, "data/paymentQrRepository.js"));
const cb = require(path.join(B, "data/contactsBackupRepository.js"));
const csv = require(path.join(B, "data/csv.js"));
const nativeBackup = require(path.join(B, "data/nativeBackup.js"));
const v = require(path.join(B, "domain/vietqr.js"));
const banks = require(path.join(B, "domain/banks.js"));
const database = require(path.join(B, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
// The static sample of the NAPAS VietQR specification.
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";
const typed = (bankId, accountNumber, label = "", accountName = "") => ({ source: "typed", payload: "", bankId, accountNumber, accountName, label });
const scan = (payload, extra = {}) => ({ ...v.paymentQrDraft(v.parsePaymentQr(payload)), ...extra });
const live = async (uid) => (await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === uid);
const person = async (name) => {
  const id = await c.createPerson({ name, phone: "", email: "", note: "" });
  return (await db.listCounterparties()).find((p) => p.id === id);
};
const exists = (e) => e instanceof qr.PaymentQrExistsError;
const typedBefore = (e) => e instanceof qr.PaymentQrTypedExistsError;
const strictTlv = (text) => {
  const out = [];
  let at = 0;
  while (at < text.length) {
    const id = text.slice(at, at + 2);
    const len = Number(text.slice(at + 2, at + 4));
    const value = text.slice(at + 4, at + 4 + len);
    assert.equal(value.length, len, "length of " + id);
    out.push([id, value]);
    at += 4 + len;
  }
  assert.equal(at, text.length);
  return out;
};

(async () => {
  h.freshDb();
  await db.initDb();
  await db.initDb();

  await test("generated payload is byte for byte the published sample", () => assert.equal(v.buildVietQr("970403", "0011012345678"), SAMPLE));
  await test("every length 1-40, every bank: lengths right, CRC right, reads back the same", () => {
    for (let n = 1; n <= 40; n += 1) {
      const account = "0A9z".repeat(10).slice(0, n);
      for (const bank of banks.BANKS.filter((b) => b.kind === "bank")) {
        const p = v.buildVietQr(bank.bin, account);
        const fields = strictTlv(p);
        assert.deepEqual(fields.map((f) => f[0]), ["00", "01", "38", "53", "58", "63"]);
        const napas = strictTlv(fields[2][1]);
        assert.deepEqual(napas.map((f) => f[0]), ["00", "01", "02"]);
        assert.deepEqual([napas[0][1], napas[2][1]], ["A000000727", "QRIBFTTA"]);
        assert.deepEqual(strictTlv(napas[1][1]), [["00", bank.bin], ["01", account]]);
        assert.equal(v.crc16(p.slice(0, -4)), p.slice(-4));
        const read = v.parsePaymentQr(p);
        assert.deepEqual([read.kind, read.bin, read.bankId, read.accountNumber, read.amount, read.accountName], ["vietqr", bank.bin, bank.id, account, null, ""]);
      }
    }
  });
  await test("refuses bad BINs and accounts; wallets and Other make no QR", () => {
    for (const [bin, account] of [["97040", "1"], ["970403", ""], ["970403", "1".repeat(41)], ["970403", "1 2"], ["970403", "số"], ["abcdef", "1"]]) assert.throws(() => v.buildVietQr(bin, account));
    for (const id of ["momo", "zalopay", "shopeepay", null, "nope"]) assert.equal(v.typedQrPayload(id, "0912345678"), "");
    assert.equal(v.typedQrPayload("sacombank", "0011012345678"), SAMPLE);
    assert.equal(v.typedQrPayload("sacombank", "a b"), "");
  });
  await test("typed over 19 characters: copy only; 19 still gets a QR; a long scanned code is unaffected", async () => {
    const n19 = "1234567890123456789";
    const n20 = "01234567890123456789";
    assert.equal(v.parsePaymentQr(v.typedQrPayload("acb", n19)).accountNumber, n19);
    assert.equal(v.typedQrPayload("acb", n20), "");
    const p = await person("Long");
    await qr.addPaymentQrCode(p.uid, typed("acb", n20));
    let [row] = await live(p.uid);
    assert.deepEqual([row.payload, row.accountNumber, v.hasPaymentQr(row)], ["", n20, false]);
    await qr.updatePaymentQrCode(row.id, typed("acb", n19));
    [row] = await live(p.uid);
    assert.equal(row.payload, v.buildVietQr("970416", n19));
    const long = v.buildVietQr("970436", n20);
    const s = await qr.addPaymentQrCode(p.uid, scan(long));
    const saved = (await live(p.uid)).find((x) => x.id === s);
    assert.deepEqual([saved.payload, saved.accountNumber, saved.source], [long, n20, "scan"]);
  });
  await test("cleaning keeps zeros and letters; grouping is for the eye only", () => {
    assert.equal(v.cleanAccountNumber(" 0011-0123.456 78 "), "0011012345678");
    assert.equal(v.cleanAccountNumber("0011 0123–4567​８９"), "00110123456789");
    assert.equal(v.cleanAccountNumber("00000000000000000000123"), "00000000000000000000123");
    assert.equal(v.isAccountNumber(v.cleanAccountNumber("NAM.nguyen")), true);
    assert.equal(v.isAccountNumber("Đạt"), false);
    assert.equal(v.groupAccountNumber("0011012345678"), "0011 0123 4567 8");
    assert.equal(v.groupAccountNumber("99MM24011M"), "99MM 2401 1M");
    assert.equal(v.groupAccountNumber("nguyenvana"), "nguyenvana");
  });

  await test("typed bank account: stored cleaned, QR made, marked typed; wallet: copy only", async () => {
    const p = await person("A");
    await qr.addPaymentQrCode(p.uid, typed("sacombank", "0011 0123.456-78", "Lương", " Lan "));
    await qr.addPaymentQrCode(p.uid, typed("momo", "0912 345 678"));
    await qr.addPaymentQrCode(p.uid, typed(null, "12345", "NCB"));
    const list = await live(p.uid);
    assert.deepEqual(list.map((x) => [x.source, x.payload, x.bankId, x.accountNumber, x.accountName, x.label, x.imageUri, x.unreadable]), [
      ["typed", SAMPLE, "sacombank", "0011012345678", "Lan", "Lương", "", false],
      ["typed", "", "momo", "0912345678", "", "", "", false],
      ["typed", "", null, "12345", "", "NCB", "", false]
    ]);
    assert.deepEqual(list.map(v.hasPaymentQr), [true, false, false]);
    assert.deepEqual(await qr.listUnreadPaymentQrImages(), []);
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, typed("acb", "12 số")));
    await qr.convertPaymentQrImage(list[1].id, { payload: "x", bankId: null, accountNumber: "", accountName: "" });
    assert.equal((await live(p.uid))[1].payload, "", "a copy-only row is not an old picture");
  });

  await test("duplicates: typed or scanned, same person only; other label of Other is another bank; fixed amount is separate", async () => {
    const p = await person("B");
    await qr.addPaymentQrCode(p.uid, typed("acb", "0001abc"));
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, typed("acb", "0001 ABC")), exists);
    await qr.addPaymentQrCode(p.uid, typed("acb", "01abc"));
    await qr.addPaymentQrCode(p.uid, typed("mb", "0001abc"));
    await qr.addPaymentQrCode(p.uid, typed(null, "77", "NCB"));
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, typed(null, "77", "ncb ")), exists);
    await qr.addPaymentQrCode(p.uid, typed(null, "77", "PGBank"));
    await qr.addPaymentQrCode((await person("B2")).uid, typed("acb", "0001abc"));
    // scanned first, then typed
    await qr.addPaymentQrCode(p.uid, scan(SAMPLE));
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, typed("sacombank", "0011012345678")), exists);
    // the same account with a fixed amount
    const body = SAMPLE.slice(0, -8).replace("010211", "010212").replace("5802VN", "5405500005802VN") + "6304";
    const fixed = body + v.crc16(body);
    assert.equal(v.parsePaymentQr(fixed).amount, 50000);
    await qr.addPaymentQrCode(p.uid, scan(fixed));
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, scan(fixed)), exists);
  });

  await test("a scan of a typed account: asked, replaces in place, undo", async () => {
    const p = await person("C");
    await qr.addPaymentQrCode(p.uid, typed("acb", "1"));
    const t = await qr.addPaymentQrCode(p.uid, typed("sacombank", "0011012345678", "Lương", "Lan Trần"));
    await qr.addPaymentQrCode(p.uid, typed("acb", "2"));
    await assert.rejects(() => qr.addPaymentQrCode(p.uid, scan(SAMPLE)), typedBefore);
    assert.equal((await live(p.uid)).length, 3, "nothing changed yet");
    const r = await qr.replaceTypedPaymentQr(p.uid, scan(SAMPLE));
    assert.deepEqual(r.replacedIds, [t]);
    let list = await live(p.uid);
    assert.deepEqual(list.map((x) => [x.accountNumber, x.source, x.label, x.accountName]), [["1", "typed", "", ""], ["0011012345678", "scan", "Lương", "Lan Trần"], ["2", "typed", "", ""]]);
    await assert.rejects(() => qr.replaceTypedPaymentQr(p.uid, scan(SAMPLE)), exists);
    await qr.undoReplaceTypedPaymentQr(r);
    list = await live(p.uid);
    assert.deepEqual(list.map((x) => [x.accountNumber, x.source]), [["1", "typed"], ["0011012345678", "typed"], ["2", "typed"]]);
  });

  await test("edit: typed regenerates, stays unique; scanned keeps payload, bank and number", async () => {
    const p = await person("D");
    const a = await qr.addPaymentQrCode(p.uid, typed("acb", "111"));
    await qr.addPaymentQrCode(p.uid, typed("mb", "222"));
    await qr.updatePaymentQrCode(a, typed("sacombank", "0011-0123-45678", "x"));
    let row = (await live(p.uid))[0];
    assert.deepEqual([row.payload, row.source, row.label], [SAMPLE, "typed", "x"]);
    await qr.updatePaymentQrCode(a, typed("momo", "0912345678"));
    row = (await live(p.uid))[0];
    assert.deepEqual([row.payload, row.bankId], ["", "momo"]);
    await assert.rejects(() => qr.updatePaymentQrCode(a, typed("mb", "2 2 2")), exists);
    assert.equal((await live(p.uid))[0].bankId, "momo");
    await qr.updatePaymentQrCode(a, typed("momo", "0912345678", "same account, new label"));
    const s = await qr.addPaymentQrCode(p.uid, scan(SAMPLE));
    await qr.updatePaymentQrCode(s, { bankId: "acb", accountNumber: "999", accountName: "", label: "L" });
    row = (await live(p.uid)).find((x) => x.id === s);
    assert.deepEqual([row.payload, row.bankId, row.accountNumber, row.accountName, row.label, row.source], [SAMPLE, "sacombank", "0011012345678", "", "L", "scan"]);
  });

  await test("merge keeps copy-only rows, undo moves them back; delete and undo", async () => {
    const a = await person("E1");
    const b = await person("E2");
    await qr.addPaymentQrCode(a.uid, typed("momo", "0911111111"));
    await c.mergePeople(a.id, b.id);
    assert.equal((await live(b.uid)).length, 1);
    await db.undoItem((await db.listUndoItems())[0].id);
    const [row] = await live(a.uid);
    assert.equal(row.accountNumber, "0911111111");
    await qr.deletePaymentQrCode(row.id);
    assert.equal((await live(a.uid)).length, 0);
    await qr.restorePaymentQrCode(row.id);
    assert.equal((await live(a.uid)).length, 1);
  });

  await test("CSV v10 carries typed accounts; a file cannot give a typed account another QR; v8 still imports as scans", async () => {
    const before = await qr.listPaymentQrCodes();
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "10");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    assert.equal(parsed.paymentQr.length, before.length);
    // newer-wins import into the same data changes nothing
    const snap = () => h.raw().prepare("SELECT uid, payload, source, bank_id, account_number, deleted_at FROM payment_qr_codes ORDER BY uid").all();
    const s1 = JSON.stringify(snap());
    await qr.importPaymentQr(parsed.paymentQr);
    assert.equal(JSON.stringify(snap()), s1);
    // a tampered typed row
    const evil = parsed.paymentQr.map((x) => (x.source === "typed" ? { ...x, payload: SAMPLE.replace("0011012345678", "0011012345679"), updatedAt: "2099" } : x));
    await qr.importPaymentQr(evil);
    for (const x of await qr.listPaymentQrCodes()) if (x.source === "typed") assert.equal(x.payload, v.typedQrPayload(x.bankId, x.accountNumber));
    // v8: no source column
    const v8 = csv
      .parseCsv(text)
      .map((cells, i) => (i === 0 ? cells.slice(0, -2) : ["8", ...cells.slice(1, -2)]))
      .filter((cells) => cells[1] !== "payment_qr" || cells[cells.length - 7])
      .map((cells) => cells.map((x) => `"${x.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v8), "8");
    const p8 = csv.parseIOMoneyCsv(v8);
    assert.deepEqual(p8.invalidRows, []);
    assert.ok(p8.paymentQr.length > 0 && p8.paymentQr.every((x) => x.source === "scan" && x.payload));
    // another phone with the same people and one of the accounts under another uid
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    const uid = parsed.counterparties.find((x) => x.name === "A").uid;
    await qr.addPaymentQrCode(uid, typed("momo", "0912345678", "mine"));
    await qr.importPaymentQr(parsed.paymentQr);
    const mine = (await live(uid)).filter((x) => x.bankId === "momo");
    assert.deepEqual(mine.map((x) => x.label), ["mine"], "not added a second time");
    assert.deepEqual((await live(uid)).filter((x) => x.source === "typed").length, 3);
    await qr.importPaymentQrInside(await database(), parsed.paymentQr, true);
    assert.equal((await live(uid)).filter((x) => x.bankId === "momo").length, 1);
  });

  await test("contacts backup v2: typed accounts round trip; v1 reads; a newer version is refused", async () => {
    const people = await db.listCounterparties();
    const a = people.find((x) => x.name === "A");
    const file = JSON.stringify(cb.toContactsBackup(people, await qr.listPaymentQrCodes(), { avatars: new Map(), qr: new Map() }));
    const n = (await live(a.uid)).length;
    const none = (e) => e.map((x) => ({ ...x, files: { avatarUri: null, qrImages: new Map() } }));
    let r = await cb.applyContactsImport(none(await cb.previewContactsImport(file)));
    assert.equal(r.codes, 0, "own file changes nothing");
    h.freshDb();
    await db.initDb();
    r = await cb.applyContactsImport(none(await cb.previewContactsImport(file)));
    assert.equal((await live(a.uid)).length, n);
    assert.deepEqual((await live(a.uid)).filter((x) => x.source === "typed").map((x) => x.payload).sort(), ["", "", SAMPLE].sort());
    await db.undoItem(r.undoId);
    assert.equal((await qr.listPaymentQrCodes()).length, 0, "undo removes the typed ones too");
    const one = (over, version = 2) =>
      JSON.stringify({ format: "iomoney-contacts", version, people: [{ uid: "z", name: "Z", paymentQr: [{ uid: "q", label: "", bankId: "sacombank", accountNumber: "0011012345678", ...over }] }] });
    const read = (s) => cb.parseContactsBackup(s).people[0].paymentQr;
    assert.equal(read(one({ source: "typed", payload: "evil" }))[0].payload, SAMPLE);
    assert.equal(read(one({ source: "typed", accountNumber: "", payload: SAMPLE })).length, 0);
    assert.equal(read(one({}, 1)).length, 0, "no payload and not typed: nothing");
    assert.equal(read(one({ payload: SAMPLE }, 1))[0].source, "scan");
    assert.throws(() => read(one({}, 4)));
  });
})();
