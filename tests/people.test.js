const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const people = require(path.join(B, "domain/people.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const debt = (id, counterpartyId, direction, remainingAmount, extra = {}) => ({
  id, counterpartyId, direction, remainingAmount, principal: remainingAmount, deletedAt: null, note: "", category: "", date: "28/11/2026", dueDate: "", ...extra
});
const person = (id, name, phone = "", note = "", extra = {}) => ({ id, uid: `u${id}`, name, type: "person", phone, email: "", note, createdAt: "", updatedAt: "", deletedAt: null, ...extra });
const contact = (id, name, phones = []) => ({ id, name, phones: phones.map((number) => ({ label: "mobile", number })), emails: [], avatarUri: null });

(async () => {
  h.freshDb();
  await db.initDb();

  await test("remind sign: net in the other person's favour is never remindable", async () => {
    // Phan Dương Định: they owe 17,500 ("nc"), the user owes them 250,000.
    const debts = [debt(1, 7, "they_owe_me", 17500, { note: "nc" }), debt(2, 7, "i_owe_them", 250000), debt(3, 8, "they_owe_me", 40000)];
    assert.equal(people.netOwedToMe(7, debts), -232500);
    assert.equal(people.canRemind(7, debts), false);
    assert.equal(people.canRemind(8, debts), true);
    // A filtered list ("they owe me" only) must not be what decides: the helper takes all debts.
    assert.equal(people.canRemind(7, debts.filter((d) => d.direction === "they_owe_me")), true, "this is why callers pass ALL debts");
    assert.equal(people.netOwedToMe(9, debts), 0);
    assert.equal(people.canRemind(9, debts), false, "nothing owed: no reminder");
    assert.equal(people.canRemind(7, [debt(4, 7, "they_owe_me", 100, { deletedAt: "x" })]), false, "deleted debts do not count");
  });

  await test("reminder text never shows a negative 'you owe me'", async () => {
    const text = c.renderReminder(c.DEFAULT_REMINDER_TEMPLATE_EN, "Định", [debt(1, 7, "they_owe_me", 17500, { note: "nc" }), debt(2, 7, "i_owe_them", 250000)]);
    assert.ok(!/-\s*[\d.,]+ VND you still owe/.test(text), text);
    assert.ok(text.includes("the 0 VND you still owe me"), text);
  });

  await test("matchContact: same name, both with different phones -> not sure, new person by default", async () => {
    const minh = person(1, "Minh", "0912 345 286");
    let match = c.matchContact(contact("k2", "Minh", ["0987 654 517"]), [minh]);
    assert.equal(match.status, "suggest");
    assert.equal(match.differentPhone, true);
    // same phone: still sure
    match = c.matchContact(contact("k3", "Minh", ["+84 912 345 286"]), [minh]);
    assert.equal(match.status, "sure");
    assert.equal(match.reason, "phone");
    // one side without a phone: name match is still sure
    assert.equal(c.matchContact(contact("k4", "Minh", []), [minh]).status, "sure");
    assert.equal(c.matchContact(contact("k5", "Minh", ["0987654517"]), [person(2, "Minh")]).status, "sure");
  });

  await test("disambiguator: last 3 phone digits, else note words, else #id; only for shared names", async () => {
    const list = [
      person(1, "Minh", "0912 345 286"),
      person(2, "minh ", "0987654517"),
      person(3, "Minh", "", "Bạn học cấp 3 ở quê"),
      person(4, "Minh"),
      person(5, "Lan", "0900000001"),
      person(6, "Minh", "0911111286"), // same last digits as #1
      person(7, "Minh", "0900000999", "", { deletedAt: "2026-01-01" }) // in Trash: ignored
    ];
    const extras = people.nameDisambiguators(list);
    assert.equal(people.personLabel(list[0], extras), "Minh · …286 #1");
    assert.equal(people.personLabel(list[1], extras), "minh  · …517");
    assert.equal(people.personLabel(list[2], extras), "Minh · Bạn học cấp");
    assert.equal(people.personLabel(list[3], extras), "Minh · #4");
    assert.equal(people.personLabel(list[4], extras), "Lan", "unique name: no extra text");
    assert.equal(people.personLabel(list[5], extras), "Minh · …286 #6");
    assert.ok(!extras.has(7));
  });

  await test("typing a name shared by two people asks to pick one instead of guessing", async () => {
    const draft = (name) => ({ counterpartyId: null, newCounterpartyName: name, newCounterpartyType: "person", direction: "they_owe_me", kind: "deferred", amount: 1000, category: "Food", account: "", date: "01/11/2026", dueDate: "", note: "" });
    await db.createDebt(draft("Minh"));
    await db.createDebt(draft("minh")); // one Minh: reused
    assert.equal((await db.listCounterparties()).filter((p) => p.name.toLowerCase() === "minh").length, 1);
    await c.createPersonFromContact(contact("k9", "Minh", ["0987654517"]));
    await assert.rejects(() => db.createDebt(draft("Minh")), /Several people are called Minh/);
  });
})();
