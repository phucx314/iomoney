const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const q = (sql, ...p) => h.raw().prepare(sql).all(...p);
const one = (sql, ...p) => h.raw().prepare(sql).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const pad = (n) => String(n).padStart(2, "0");
const today = new Date();
const d = (off) => { const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + off); return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()}`; };
const contact = (id, name, phones = [], extra = {}) => ({ id, name, phones: phones.map((p) => (typeof p === "string" ? { label: "mobile", number: p } : p)), emails: [], avatarUri: null, ...extra });

(async () => {
  h.freshDb();
  await db.initDb();
  const mk = (name, direction, amount, extra = {}) =>
    db.createDebt({ counterpartyId: extra.counterpartyId ?? null, newCounterpartyName: name, newCounterpartyType: "person", direction, kind: "deferred", amount, category: "Food", account: "", date: d(-3), dueDate: extra.due ?? "", note: extra.note ?? "" });

  await test("normalizing names and numbers", async () => {
    assert.equal(c.normalizeName("  Đặng  Thị   Lân "), "dang thi lan");
    assert.equal(c.normalizePhone("+84 912-345-678"), "0912345678");
    assert.equal(c.normalizePhone("84912345678"), "0912345678");
    assert.equal(c.pickPrimaryPhone([{ label: "home", number: "02838123456" }, { label: "other", number: "0912 345 678" }]), "0912 345 678");
    assert.equal(c.pickPrimaryPhone([{ label: "home", number: "028" }, { label: "Mobile", number: "0281" }]), "0281");
  });

  await test("matching follows phone > exact name > suggestion > choose", async () => {
    await mk("Lân", "they_owe_me", 150000, { note: "Ăn trưa", due: d(5) });
    await mk("Lan Anh", "they_owe_me", 50000);
    await mk("Minh", "i_owe_them", 30000);
    await mk("Minh ", "i_owe_them", 30000); // same person (case-insensitive name reuse)
    const people = await db.listCounterparties();
    const lan = people.find((p) => p.name === "Lân");
    await c.setPersonPhone(lan.id, "0912345678");
    const fresh = await db.listCounterparties();
    assert.equal(c.matchContact(contact("x1", "Someone", ["+84912345678"]), fresh).status, "sure");
    const byName = c.matchContact(contact("x2", "lan"), fresh);
    assert.equal(byName.status, "sure");
    assert.equal(byName.counterparty.name, "Lân");
    assert.equal(c.matchContact(contact("x3", "Anh"), fresh).status, "suggest");
    assert.equal(c.matchContact(contact("x4", "Nobody Here"), fresh).status, "new");
  });

  await test("link: phone/email/photo follow the contact, name never changes; one contact per person", async () => {
    const people = await db.listCounterparties();
    const lan = people.find((p) => p.name === "Lân");
    const anh = people.find((p) => p.name === "Lan Anh");
    await c.linkContact(lan.id, contact("c-lan", "Lân Nguyễn", [{ label: "work", number: "0281234567" }, { label: "mobile", number: "0987654321" }], { emails: ["lan@x.vn"], avatarUri: "file:///a.jpg" }));
    let row = (await db.listCounterparties()).find((p) => p.id === lan.id);
    assert.equal(row.name, "Lân");
    assert.equal(row.phone, "0987654321");
    assert.equal(row.email, "lan@x.vn");
    assert.equal(row.avatarUri, "file:///a.jpg");
    await assert.rejects(() => c.linkContact(anh.id, contact("c-lan", "Lân")), (e) => e.name === "ContactLinkedElsewhereError" && e.other.id === lan.id);
    // the chosen number is kept on refresh while the contact still has it
    await c.setPersonPhone(lan.id, "0281234567");
    await c.refreshFromContact(lan.id, contact("c-lan", "Renamed", [{ label: "work", number: "0281234567" }, { label: "mobile", number: "0987654321" }]), "0281234567");
    row = (await db.listCounterparties()).find((p) => p.id === lan.id);
    assert.equal(row.phone, "0281234567");
    assert.equal(row.name, "Lân");
    // contact deleted from the phone: details stay, link drops
    assert.equal(await c.refreshFromContact(lan.id, null), false);
    row = (await db.listCounterparties()).find((p) => p.id === lan.id);
    assert.equal(row.contactId, null);
    assert.equal(row.phone, "0281234567");
  });

  await test("reminder text: net total, one line per debt, offset, nearest due date", async () => {
    const lan = (await db.listCounterparties()).find((p) => p.name === "Lân");
    await mk("", "they_owe_me", 200000, { counterpartyId: lan.id, note: "Vé phim" });
    await mk("", "i_owe_them", 50000, { counterpartyId: lan.id });
    const debts = (await db.listDebtSummaries()).filter((x) => x.counterpartyId === lan.id);
    const text = c.renderReminder(c.DEFAULT_REMINDER_TEMPLATE_VI, "Lân", debts);
    console.log("    ---\n" + text.split("\n").map((l) => "    " + l).join("\n") + "\n    ---");
    assert.ok(text.startsWith("Chào Lân, mình nhắn nhẹ về khoản 300.000đ"), text);
    assert.ok(text.includes("- Ăn trưa ("));
    assert.ok(text.includes("- Vé phim ("));
    assert.ok(text.includes("- Trừ khoản mình nợ bạn: -50.000đ"));
    const en = c.renderReminder(c.DEFAULT_REMINDER_TEMPLATE_EN, "Lan", debts);
    assert.ok(en.startsWith("Hi Lan, just a gentle reminder about the 300,000 VND"), en);
    assert.ok(en.includes("- Minus what I owe you: -50,000 VND"));
    assert.ok(en.includes(`Nearest due date: ${d(5).slice(0, 5)}.`));
    assert.ok(text.includes(`Hạn gần nhất: ${d(5).slice(0, 5)}.`));
    const noDue = c.renderReminder("{han_tra}X", "A", debts.filter((x) => !x.dueDate && x.direction === "they_owe_me"));
    assert.equal(noDue, "X");
  });

  await test("template setting: custom kept, default stored as empty", async () => {
    await c.setReminderTemplate("Hi {ten}, {tong}. STK 123");
    assert.equal(await c.getReminderTemplate(), "Hi {ten}, {tong}. STK 123");
    await c.setReminderTemplate(c.DEFAULT_REMINDER_TEMPLATE_VI);
    assert.equal(q("SELECT value FROM settings WHERE key = 'debtReminderTemplate'")[0].value, "");
    // an unchanged default follows the app language
    assert.equal(await c.getReminderTemplate("en"), c.DEFAULT_REMINDER_TEMPLATE_EN);
    assert.equal(await c.getReminderTemplate("vi"), c.DEFAULT_REMINDER_TEMPLATE_VI);
    await c.setReminderTemplate(c.DEFAULT_REMINDER_TEMPLATE_EN);
    assert.equal(q("SELECT value FROM settings WHERE key = 'debtReminderTemplate'")[0].value, "");
    // a template the user changed is kept in both languages
    await c.setReminderTemplate("Hi {ten}, {tong}. STK 123");
    assert.equal(await c.getReminderTemplate("vi"), "Hi {ten}, {tong}. STK 123");
    assert.equal(await c.getReminderTemplate("en"), "Hi {ten}, {tong}. STK 123");
    await c.setReminderTemplate("");
  });

  await test("merge moves debts and trashes the person; undo restores", async () => {
    const people = await db.listCounterparties();
    const anh = people.find((p) => p.name === "Lan Anh");
    const lan = people.find((p) => p.name === "Lân");
    const before = (await db.listDebtSummaries()).filter((x) => x.counterpartyId === anh.id).length;
    await c.mergePeople(anh.id, lan.id);
    assert.equal((await db.listDebtSummaries()).filter((x) => x.counterpartyId === anh.id).length, 0);
    assert.ok(!(await db.listCounterparties()).some((p) => p.id === anh.id));
    const undo = (await db.listUndoItems())[0];
    assert.ok(undo.label.startsWith("Merged"));
    await db.undoItem(undo.id);
    assert.equal((await db.listDebtSummaries()).filter((x) => x.counterpartyId === anh.id).length, before);
    assert.ok((await db.listCounterparties()).some((p) => p.id === anh.id));
  });

  await test("create from contact, then clear contact data keeps people and debts", async () => {
    const id = await c.createPersonFromContact(contact("c-new", "Quân", ["0901111222"], { avatarUri: "file:///q.jpg" }));
    assert.equal(await c.createPersonFromContact(contact("c-new", "Quân")), id, "same contact is not added twice");
    const debtsBefore = (await db.listDebtSummaries()).length;
    const photos = await c.clearContactData();
    assert.ok(photos.includes("file:///q.jpg"));
    const people = await db.listCounterparties();
    assert.ok(people.every((p) => !p.phone && !p.email && !p.contactId && !p.avatarUri));
    assert.equal((await db.listDebtSummaries()).length, debtsBefore);
  });

  await test("CSV keeps email, never the contact id", async () => {
    const lan = (await db.listCounterparties()).find((p) => p.name === "Lân");
    await c.linkContact(lan.id, contact("c-lan2", "Lân", ["0912345678"], { emails: ["l@x.vn"] }));
    const { csv } = await require(path.join(B, "data/nativeBackup.js")).buildNativeCsv();
    assert.ok(csv.includes("l@x.vn"));
    assert.ok(!csv.includes("c-lan2"));
    const parsed = require(path.join(B, "data/csv.js")).parseIOMoneyCsv(csv);
    assert.equal(parsed.invalidRows.length, 0, JSON.stringify(parsed.invalidRows[0]));
    assert.equal(parsed.counterparties.find((p) => p.name === "Lân").email, "l@x.vn");
  });

  await test("re-import fills the photo of an already linked person; photos in use include Trash", async () => {
    const id = await c.createPersonFromContact(contact("c-photo", "Tiến"));
    assert.equal(await c.createPersonFromContact(contact("c-photo", "Tiến", [], { avatarUri: "file:///cp-new.jpg" })), id);
    assert.equal(one("SELECT avatar_uri FROM counterparties WHERE id = ?", id).avatar_uri, "file:///cp-new.jpg");
    await c.createPersonFromContact(contact("c-photo", "Tiến"));
    assert.equal(one("SELECT avatar_uri FROM counterparties WHERE id = ?", id).avatar_uri, "file:///cp-new.jpg", "no photo now: keep the old one");
    h.raw().prepare("UPDATE counterparties SET deleted_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    assert.ok((await c.listAvatarUrisInUse()).includes("file:///cp-new.jpg"));
  });
})();
