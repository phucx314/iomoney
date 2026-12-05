const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const qr = require(path.join(B, "data/paymentQrRepository.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const person = async (id) => (await db.listCounterparties()).find((p) => p.id === id);
const lastUndo = async () => (await db.listUndoItems())[0];

(async () => {
  h.freshDb();
  await db.initDb();

  await test("add by hand: name required; same name allowed (told apart by phone)", async () => {
    await assert.rejects(() => c.createPerson({ name: " ", phone: "", email: "", note: "" }), /Enter a name/);
    const a = await c.createPerson({ name: "Minh", phone: "0912 345 286", email: "minh@a.vn", note: "bạn cấp 3" });
    const b = await c.createPerson({ name: "Minh", phone: "0987 654 517", email: "", note: "" });
    assert.notEqual(a, b);
    const p = await person(a);
    assert.deepEqual([p.name, p.phone, p.email, p.note], ["Minh", "0912 345 286", "minh@a.vn", "bạn cấp 3"]);
  });

  await test("edit: details change; Undo puts the old ones back", async () => {
    const id = (await db.listCounterparties()).find((p) => p.phone === "0912 345 286").id;
    await c.updatePerson(id, { name: "Minh Trần", phone: "0900000001", email: "", note: "" });
    assert.equal((await person(id)).name, "Minh Trần");
    const undo = await lastUndo();
    assert.equal(undo.targetType, "counterparty");
    await db.undoItem(undo.id);
    const p = await person(id);
    assert.deepEqual([p.name, p.phone, p.email], ["Minh", "0912 345 286", "minh@a.vn"]);
  });

  await test("delete: blocked while the person has debts; otherwise to Trash and back with Undo (QR stays)", async () => {
    const withDebt = await c.createPerson({ name: "Lan", phone: "", email: "", note: "" });
    await db.createDebt({
      counterpartyId: withDebt, newCounterpartyName: "", newCounterpartyType: "person", direction: "they_owe_me", kind: "deferred",
      amount: 50000, category: "Debt - repayment", account: "Cash", date: "02/12/2026", dueDate: "", note: ""
    });
    assert.equal(await c.countPersonDebts(withDebt), 1);
    await assert.rejects(() => c.deletePerson(withDebt), /still has debts/);
    const lonely = await c.createPerson({ name: "Tú", phone: "", email: "", note: "" });
    const tu = await person(lonely);
    await qr.addPaymentQrCode(tu.uid, ((payload, label = "") => ({ payload, bankId: null, accountNumber: "", accountName: "", label }))("qr-tu", "MoMo"));
    await c.deletePerson(lonely);
    assert.equal(await person(lonely), undefined, "gone from the book");
    await db.undoItem((await lastUndo()).id);
    assert.equal((await person(lonely)).name, "Tú");
    assert.deepEqual((await qr.listPaymentQrCodes()).filter((code) => code.counterpartyUid === tu.uid).map((code) => code.label), ["MoMo"]);
  });
})();
