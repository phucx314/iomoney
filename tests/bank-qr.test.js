const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const qr = require(path.join(B, "data/paymentQrRepository.js"));
const csv = require(path.join(B, "data/csv.js"));
const nativeBackup = require(path.join(B, "data/nativeBackup.js"));
const v = require(path.join(B, "domain/vietqr.js"));
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";

(async () => {
  h.freshDb();
  // 2.8: the table without the new columns, with one screenshot
  h.raw().exec(`CREATE TABLE payment_qr_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE, counterparty_uid TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
    image_uri TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
    INSERT INTO payment_qr_codes (uid, counterparty_uid, label, image_uri, sort_order, created_at, updated_at) VALUES
      ('old-1', 'p1', 'Lương', 'file:///qr-1.jpg', 0, '2026-01-01', '2026-01-01'),
      ('old-2', 'p1', '', 'file:///qr-2.jpg', 1, '2026-01-01', '2026-01-01');`);
  await db.initDb();
  await db.initDb(); // a second start changes nothing

  await test("2.8 rows upgrade: images kept until read; read -> payload, image gone, label kept", async () => {
    let list = await qr.listPaymentQrCodes();
    assert.deepEqual(list.map((x) => [x.payload, x.imageUri, x.unreadable]), [["", "file:///qr-1.jpg", false], ["", "file:///qr-2.jpg", false]]);
    assert.equal((await qr.allPaymentQrForExport()).length, 0, "images are not exported");
    const [a, b] = await qr.listUnreadPaymentQrImages();
    const draft = v.paymentQrDraft(v.parsePaymentQr(SAMPLE));
    await qr.convertPaymentQrImage(a.id, draft);
    await qr.markPaymentQrImageUnreadable(b.id);
    list = await qr.listPaymentQrCodes();
    assert.deepEqual([list[0].payload, list[0].bankId, list[0].accountNumber, list[0].label, list[0].imageUri], [SAMPLE, "sacombank", "0011012345678", "Lương", ""]);
    assert.deepEqual([list[1].payload, list[1].imageUri, list[1].unreadable], ["", "file:///qr-2.jpg", true]);
    assert.deepEqual(await qr.listPaymentQrImagesInUse(), ["file:///qr-2.jpg"]);
    assert.equal((await qr.listUnreadPaymentQrImages()).length, 0, "each image is read once");
    // a later success on the unreadable one still works; a converted row is never overwritten
    await qr.convertPaymentQrImage(a.id, { payload: "x", bankId: null, accountNumber: "", accountName: "" });
    assert.equal(one("SELECT payload FROM payment_qr_codes WHERE id = ?", a.id).payload, SAMPLE);
  });

  await test("which code of a picture is used: only a single clear payment code", () => {
    assert.equal(v.singlePaymentQr(v.rankPaymentQrs([SAMPLE, "https://example.vn/app"])).payload, SAMPLE);
    assert.equal(v.singlePaymentQr(v.rankPaymentQrs([SAMPLE, "https://me.momo.vn/a"])), null);
    assert.equal(v.singlePaymentQr(v.rankPaymentQrs(["hello"])), null, "not a payment code: the picture stays");
    assert.equal(v.singlePaymentQr(v.rankPaymentQrs([SAMPLE.replace("9E6F", "9E6E")])), null);
    assert.equal(v.paymentQrDraft({ kind: "damaged", payload: "x" }), null);
  });

  await test("add: same QR twice refused; delete and restore", async () => {
    const id = await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    const uid = (await db.listCounterparties()).find((p) => p.id === id).uid;
    const d = { ...v.paymentQrDraft(v.parsePaymentQr(SAMPLE)), label: "Chính" };
    const code = await qr.addPaymentQrCode(uid, d);
    await assert.rejects(() => qr.addPaymentQrCode(uid, d), (e) => e instanceof qr.PaymentQrExistsError);
    await qr.deletePaymentQrCode(code);
    assert.equal((await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === uid).length, 0);
    await qr.restorePaymentQrCode(code);
    assert.equal((await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === uid)[0].label, "Chính");
  });

  await test("CSV v8 carries codes (awkward text too); every row as wide as the header; import newer-wins / restore replaces", async () => {
    const lan = (await db.listCounterparties()).find((p) => p.name === "Lan");
    await qr.addPaymentQrCode(lan.uid, { payload: 'a,"b"\nc', bankId: "momo", accountNumber: "0912345678", accountName: "LAN, TRAN", label: "Ví" });
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "10");
    const rows = csv.parseCsv(text);
    assert.ok(rows.every((r) => r.length === rows[0].length));
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    const mine = parsed.paymentQr.filter((x) => x.counterpartyUid === lan.uid);
    assert.deepEqual(mine.map((x) => [x.payload, x.bankId, x.accountNumber, x.accountName, x.label]), [
      [SAMPLE, "sacombank", "0011012345678", "", "Chính"],
      ['a,"b"\nc', "momo", "0912345678", "LAN, TRAN", "Ví"]
    ]);
    // import into the same phone: a code deleted since stays deleted; restore brings it back
    const wallet = (await qr.listPaymentQrCodes()).find((x) => x.label === "Ví");
    h.raw().prepare("UPDATE payment_qr_codes SET deleted_at = '2099-01-01', updated_at = '2099-01-01' WHERE id = ?").run(wallet.id);
    await qr.importPaymentQr(parsed.paymentQr);
    assert.equal((await qr.listPaymentQrCodes()).some((x) => x.label === "Ví"), false);
    const raw = await (require(path.join(B, "data/database.js")).database)();
    await qr.importPaymentQrInside(raw, parsed.paymentQr, true);
    assert.equal((await qr.listPaymentQrCodes()).some((x) => x.label === "Ví"), true);
    // empty phone
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    await qr.importPaymentQr(parsed.paymentQr);
    assert.deepEqual((await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === lan.uid).map((x) => x.label), ["Chính", "Ví"]);
  });
})();
