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
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";
const draft = (payload, label = "") => ({ payload, bankId: null, accountNumber: "", accountName: "", label });
const people = () => db.listCounterparties();
const byName = async (name) => (await people()).filter((p) => p.name === name);
const codesOf = async (uid) => (await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === uid);
const IMG = { mime: "image/jpeg", base64: "/9j/AAAA" };
const none = () => ({ avatarUri: null, qrImages: new Map() });
const withFiles = (entries) => entries.map((e) => ({ ...e, files: { avatarUri: e.person.avatar && !e.existing?.avatarUri ? `file:///avatars/cp-${e.person.uid}.jpg` : null, qrImages: new Map(e.person.paymentQr.filter((x) => x.image).map((x) => [x.uid, `file:///payment-qr/${x.uid}.jpg`])) } }));
const debt = (counterpartyId) => db.createDebt({ counterpartyId, newCounterpartyName: "", newCounterpartyType: "person", direction: "they_owe_me", kind: "deferred", amount: 5, category: "Debt - repayment", account: "Cash", date: "02/12/2026", dueDate: "", note: "" });
// The phone contact's id: "~" and "!" cannot appear in base64, uids or dates, so finding it means it leaked.
const CONTACT_ID = "~contact!k1~";
const count = (t) => one(`SELECT COUNT(*) AS n FROM ${t}`).n;

(async () => {
  h.freshDb();
  await db.initDb();
  let file;

  await test("export holds every field, photo and QR (unread picture too); no contact link", async () => {
    const id = await c.createPersonFromContact({ id: CONTACT_ID, name: "Lan", phones: [{ label: "", number: "0912 345 678" }], emails: ["a@a.vn", "b@b.vn"], avatarUri: "file:///x.jpg" });
    const lan = (await people()).find((p) => p.id === id);
    await c.updatePerson(id, { name: "Lan", phone: lan.phone, email: lan.email, note: "bạn" });
    await qr.addPaymentQrCode(lan.uid, { ...draft(SAMPLE, "Chính"), bankId: "sacombank", accountNumber: "0011012345678" });
    h.raw().prepare("INSERT INTO payment_qr_codes (uid, counterparty_uid, label, image_uri, sort_order, created_at, updated_at) VALUES ('old-img', ?, 'Ảnh', 'file:///o.jpg', 5, 'x', 'x')").run(lan.uid);
    await c.createPerson({ name: "Minh", phone: "0987654321", email: "", note: "" });
    const all = await people();
    const codes = await qr.listPaymentQrCodes();
    const backup = cb.toContactsBackup(all, codes, { avatars: new Map([[id, IMG]]), qr: new Map([[codes.find((x) => !x.payload).id, IMG]]) });
    file = JSON.stringify(backup);
    const read = cb.parseContactsBackup("﻿" + file);
    const p = read.people.find((x) => x.name === "Lan");
    assert.deepEqual([p.phone, p.email, p.otherEmails, p.note, p.avatar, p.paymentQr.length], ["0912 345 678", "a@a.vn", ["b@b.vn"], "bạn", IMG, 2]);
    assert.deepEqual([p.paymentQr[0].payload, p.paymentQr[0].bankId, p.paymentQr[1].image], [SAMPLE, "sacombank", IMG]);
    assert.ok(!file.includes('"contactId"') && !file.includes(CONTACT_ID));
  });

  await test("importing your own file changes nothing", async () => {
    const before = [count("counterparties"), count("payment_qr_codes"), count("undo_items")];
    const r = await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    assert.deepEqual([r.created, r.updated, r.codes, r.undoId], [0, 0, 0, null]);
    assert.deepEqual([count("counterparties"), count("payment_qr_codes"), count("undo_items")], before);
  });

  await test("new phone: everything comes back; importing twice does not duplicate; Undo removes it", async () => {
    h.freshDb();
    await db.initDb();
    const entries = await cb.previewContactsImport(file);
    assert.deepEqual(entries.map((e) => e.match), ["new", "new"]);
    const r = await cb.applyContactsImport(withFiles(entries));
    assert.deepEqual([r.created, r.updated, r.codes], [2, 0, 2]);
    const [lan] = await byName("Lan");
    assert.deepEqual([lan.phone, lan.email, lan.otherEmails, lan.note], ["0912 345 678", "a@a.vn", ["b@b.vn"], "bạn"]);
    assert.ok(lan.avatarUri.startsWith("file:///avatars/cp-"));
    const codes = await codesOf(lan.uid);
    assert.deepEqual(codes.map((x) => [x.payload, x.label, Boolean(x.imageUri)]), [[SAMPLE, "Chính", false], ["", "Ảnh", true]]);
    assert.equal((await qr.listUnreadPaymentQrImages()).length, 1, "the picture will be read like any old one");
    const again = await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    assert.equal(again.undoId, null);
    assert.equal((await people()).length, 2);
    await db.undoItem(r.undoId);
    assert.equal((await people()).length, 0);
    assert.equal((await qr.listPaymentQrCodes()).length, 0);
    // and again: back from Trash, not duplicated
    const back = await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    assert.deepEqual([back.created, back.codes], [2, 2]);
    assert.equal((await people()).length, 2);
    // Undo keeps people who got a debt since
    await debt((await byName("Minh"))[0].id);
    await db.undoItem(back.undoId);
    assert.deepEqual((await people()).map((p) => p.name), ["Minh"]);
  });

  await test("match by phone, then exact name; only fills what is empty", async () => {
    h.freshDb();
    await db.initDb();
    const a = await c.createPerson({ name: "Lan bên nhà", phone: "+84 912345678", email: "mine@x.vn", note: "" });
    await c.createPerson({ name: "minh", phone: "", email: "", note: "ghi chú" });
    const entries = await cb.previewContactsImport(file);
    assert.deepEqual(entries.map((e) => [e.person.name, e.match]).sort(), [["Lan", "phone"], ["Minh", "name"]]);
    const r = await cb.applyContactsImport(withFiles(entries));
    assert.deepEqual([r.created, r.updated], [0, 2]);
    const lan = (await people()).find((p) => p.id === a);
    assert.deepEqual([lan.name, lan.phone, lan.email, lan.otherEmails, lan.note], ["Lan bên nhà", "+84 912345678", "mine@x.vn", ["a@a.vn", "b@b.vn"], "bạn"]);
    assert.equal((await codesOf(lan.uid)).length, 2, "codes attach to the person here");
    const [minh] = await byName("minh");
    assert.deepEqual([minh.phone, minh.note], ["0987654321", "ghi chú"]);
    await db.undoItem(r.undoId);
    const old = (await people()).find((p) => p.id === a);
    assert.deepEqual([old.email, old.otherEmails, old.note, old.avatarUri ?? null], ["mine@x.vn", [], "", null]);
    assert.equal((await codesOf(old.uid)).length, 0);
  });

  await test("two people called Minh: different phones never merge; accents differ = not the same name", async () => {
    h.freshDb();
    await db.initDb();
    await c.createPerson({ name: "Minh", phone: "0900000001", email: "", note: "" });
    await c.createPerson({ name: "Lán", phone: "", email: "", note: "" });
    const entries = await cb.previewContactsImport(file);
    assert.deepEqual(entries.map((e) => e.match), ["new", "new"]);
    // two people here share the name: not guessed
    await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    assert.equal((await cb.previewContactsImport(file)).find((e) => e.person.name === "Lan").match, "new");
    // the user says "not the same": a separate person is created
    h.freshDb();
    await db.initDb();
    await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    const plan = (await cb.previewContactsImport(file)).map((e) => (e.match === "name" ? { ...e, match: "new", existing: null } : e));
    await cb.applyContactsImport(withFiles(plan));
    assert.equal((await byName("Lan")).length, 2);
  });

  await test("one person here is matched at most once; two in the file with the same name do not collapse", async () => {
    h.freshDb();
    await db.initDb();
    await c.createPerson({ name: "Minh", phone: "", email: "", note: "" });
    const f = JSON.stringify({ format: "iomoney-contacts", version: 1, people: [{ uid: "a", name: "Minh", phone: "0911111111" }, { uid: "b", name: "Minh", phone: "0922222222" }] });
    assert.deepEqual((await cb.previewContactsImport(f)).map((e) => e.match), ["name", "new"]);
  });

  await test("bad files: refused or cleaned, the account always comes from the QR", async () => {
    for (const bad of ["hello", "[]", "{}", '{"format":"iomoney-contacts"}', "null"]) assert.throws(() => cb.parseContactsBackup(bad), /not an IOMoney contacts/);
    assert.throws(() => cb.parseContactsBackup('{"format":"iomoney-contacts","version":4,"people":[]}'), /newer version/);
    const read = cb.parseContactsBackup(JSON.stringify({
      format: "iomoney-contacts", version: 1,
      people: [null, 5, { uid: "x" }, { uid: "a", name: " An ", type: "robot", phone: 5, otherEmails: "no", avatar: { mime: "text/html", base64: "AAAA" },
        paymentQr: [{ uid: "q1", payload: SAMPLE, bankId: "momo", accountNumber: "999" }, { uid: "q2", payload: SAMPLE.replace("9E6F", "9E6E") }, { uid: "q3" }, { uid: "q4", image: { mime: "image/png", base64: "<b>" } }] }, { uid: "a", name: "twice" }]
    }));
    assert.equal(read.people.length, 1);
    const [p] = read.people;
    assert.deepEqual([p.name, p.type, p.phone, p.otherEmails, p.avatar, p.paymentQr.length], ["An", "person", "", [], null, 1]);
    assert.deepEqual([p.paymentQr[0].bankId, p.paymentQr[0].accountNumber], ["sacombank", "0011012345678"]);
  });

  await test("a code already on the person (same QR) or deleted here: not doubled / comes back", async () => {
    h.freshDb();
    await db.initDb();
    await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    const [lan] = await byName("Lan");
    const [first] = await codesOf(lan.uid);
    await qr.deletePaymentQrCode(first.id);
    await qr.addPaymentQrCode(lan.uid, draft(SAMPLE, "mới"));
    let r = await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    assert.equal(r.codes, 0, "same QR is there under another id");
    await qr.deletePaymentQrCode((await codesOf(lan.uid)).find((x) => x.label === "mới").id);
    r = await cb.applyContactsImport(withFiles(await cb.previewContactsImport(file)));
    assert.equal(r.codes, 1);
    await db.undoItem(r.undoId);
    assert.equal((await codesOf(lan.uid)).some((x) => x.payload === SAMPLE), false);
  });

  await test("only needed pictures are written", async () => {
    const entries = await cb.previewContactsImport(file);
    const lan = entries.find((e) => e.person.name === "Lan");
    const n = await cb.neededImages(lan);
    assert.deepEqual([n.avatar, n.codes.length], [null, 0]);
    h.freshDb();
    await db.initDb();
    const m = await cb.neededImages((await cb.previewContactsImport(file)).find((e) => e.person.name === "Lan"));
    assert.deepEqual([m.avatar, m.codes.length], [IMG, 1]);
  });

  await test("a failure rolls everything back", async () => {
    const entries = (await cb.previewContactsImport(file)).map((e) => ({ ...e, files: none() }));
    entries[1] = { ...entries[1], person: { ...entries[1].person, name: null } };
    await assert.rejects(() => cb.applyContactsImport(entries));
    assert.equal(count("counterparties"), 0);
    assert.equal(count("payment_qr_codes"), 0);
  });
})();
