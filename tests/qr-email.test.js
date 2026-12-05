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
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const contact = (id, name, emails = [], phones = []) => ({ id, name, phones: phones.map((number) => ({ label: "mobile", number })), emails, avatarUri: null });
const draft = (payload, label = "") => ({ payload, bankId: null, accountNumber: "", accountName: "", label });
const person = async (id) => (await db.listCounterparties()).find((p) => p.id === id);

(async () => {
  h.freshDb();
  await db.initDb();

  await test("emails from contacts: main one and the others are stored", async () => {
    const id = await c.createPersonFromContact(contact("k1", "Lan", ["lan@work.vn", "lan.home@gmail.com", "lan@old.vn"], ["0912345678"]));
    const p = await person(id);
    assert.equal(p.email, "lan@work.vn");
    assert.deepEqual(p.otherEmails, ["lan.home@gmail.com", "lan@old.vn"]);
  });

  await test("refresh / link: an email typed by hand stays when the contact has none", async () => {
    const id = await c.createPersonFromContact(contact("k2", "Minh", [], ["0987654321"]));
    await c.setPersonEmail(id, "minh@typed.vn");
    await c.refreshFromContact(id, contact("k2", "Minh", [], ["0987654321"]));
    assert.equal((await person(id)).email, "minh@typed.vn");
    await c.refreshFromContact(id, contact("k2", "Minh", ["minh@contact.vn"], ["0987654321"]));
    assert.equal((await person(id)).email, "minh@contact.vn", "the contact's email wins when it has one");
    // importing the same contact again brings the emails up to date too
    await c.createPersonFromContact(contact("k2", "Minh", ["new@contact.vn", "second@contact.vn"]));
    const p = await person(id);
    assert.equal(p.email, "new@contact.vn");
    assert.deepEqual(p.otherEmails, ["second@contact.vn"]);
  });

  await test("QR codes: add in order, label, move, delete; files in use", async () => {
    const lan = (await db.listCounterparties()).find((p) => p.name === "Lan");
    const a = await qr.addPaymentQrCode(lan.uid, draft("qr-a", " Vietcombank "));
    const b = await qr.addPaymentQrCode(lan.uid, draft("qr-b"));
    const cId = await qr.addPaymentQrCode(lan.uid, draft("qr-c", "MoMo"));
    let list = (await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === lan.uid);
    assert.deepEqual(list.map((code) => code.id), [a, b, cId]);
    assert.equal(list[0].label, "Vietcombank");
    await qr.updatePaymentQrCode(b, { ...draft("", "ACB") });
    await qr.movePaymentQrCode(cId, -1);
    await qr.movePaymentQrCode(a, -1); // already first: no change
    list = (await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === lan.uid);
    assert.deepEqual(list.map((code) => code.label), ["Vietcombank", "MoMo", "ACB"]);
    await qr.deletePaymentQrCode(b);
    list = (await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === lan.uid);
    assert.deepEqual(list.map((code) => code.label), ["Vietcombank", "MoMo"]);
    assert.ok(one("SELECT deleted_at FROM payment_qr_codes WHERE id = ?", b).deleted_at, "soft delete");
  });

  await test("merging people moves their QR codes; Undo moves them back", async () => {
    const people = await db.listCounterparties();
    const lan = people.find((p) => p.name === "Lan");
    const minh = people.find((p) => p.name === "Minh");
    await qr.addPaymentQrCode(minh.uid, draft("qr-minh", "MB"));
    await c.mergePeople(lan.id, minh.id);
    const codes = (await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === minh.uid);
    assert.deepEqual(codes.map((code) => code.label), ["MB", "Vietcombank", "MoMo"]);
    assert.deepEqual((await person(minh.id)).otherEmails, ["second@contact.vn"], "the target keeps its own other emails");
    await db.undoItem((await db.listUndoItems())[0].id);
    assert.deepEqual((await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === lan.uid).map((code) => code.label), ["Vietcombank", "MoMo"]);
  });

  await test("CSV v7 carries other emails; QR codes stay attached after a restore (by person uid)", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "10");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.equal(parsed.invalidRows.length, 0, JSON.stringify(parsed.invalidRows[0]));
    assert.deepEqual(parsed.counterparties.find((p) => p.name === "Lan").otherEmails, ["lan.home@gmail.com", "lan@old.vn"]);
    // a restore empties people and imports them again with the same uids
    h.raw().exec("DELETE FROM counterparties");
    await db.importNativeCounterparties(parsed.counterparties);
    const lan = (await db.listCounterparties()).find((p) => p.name === "Lan");
    assert.deepEqual((await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === lan.uid).map((code) => code.label), ["Vietcombank", "MoMo"]);
    assert.deepEqual(lan.otherEmails, ["lan.home@gmail.com", "lan@old.vn"]);
    // a v6 file (no other emails column) still imports
    const lines = text.replace(/^﻿/, "").trim().split("\r\n");
    const v6 = lines
      .filter((line) => !line.startsWith("10,payment_qr"))
      .map((line, index) => {
        const cells = csv.parseCsv(line)[0].slice(0, -13);
        if (index > 0) cells[0] = "6";
        return cells.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",");
      })
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v6), "6");
    const old = csv.parseIOMoneyCsv(v6);
    assert.equal(old.invalidRows.length, 0);
    assert.deepEqual(old.counterparties.find((p) => p.name === "Lan").otherEmails, []);
  });
})();
