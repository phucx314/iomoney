// Splitting one debt between several people: who owes what, one debt each saved together (or none),
// the ledger rows when money moved, the "By debt" grouping, the group_id column and backups.
// Made-up people and amounts only.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const split = require(path.join(BUILD, "domain/debtSplit.js"));
const subs = require(path.join(BUILD, "domain/subscriptions.js"));
const grouping = require(path.join(BUILD, "features/ledger/components/debtGrouping.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => {
    await fn();
  });
}

const day = "01/12/2026";
const person = (name, share = null) => ({ counterpartyId: null, name, share });
const known = (id, share = null) => ({ counterpartyId: id, name: "", share });
const splitDraft = (people, extra = {}, splitExtra = {}) => ({
  counterpartyId: null,
  newCounterpartyName: "",
  newCounterpartyType: "person",
  direction: "they_owe_me",
  kind: "cash",
  amount: 1000000,
  category: "",
  account: "Cash",
  date: day,
  dueDate: "",
  note: "Tiền điện t12",
  ...extra,
  split: { ...split.EMPTY_SPLIT, myCategory: "Bills", people, ...splitExtra }
});

(async () => {
  // ---------------------------------------------------------------------------
  // Who owes what
  // ---------------------------------------------------------------------------

  await test("even, me included: 1.000.000 between 4 and me is 200.000 each", () => {
    const r = split.splitDebt(1000000, [person("A"), person("B"), person("C"), person("D")], true, "even");
    assert.deepEqual(r, { shares: [200000, 200000, 200000, 200000], mine: 200000, problem: "" });
  });

  await test("even, me not in: the 4 people share it all, the odd dong to the first", () => {
    const r = split.splitDebt(1000000, [person("A"), person("B"), person("C")], false, "even");
    assert.deepEqual(r, { shares: [333334, 333333, 333333], mine: 0, problem: "" });
  });

  await test("an odd total with me in: the odd dong are mine", () => {
    const r = split.splitDebt(1000003, [person("A"), person("B"), person("C"), person("D")], true, "even");
    assert.deepEqual(r.shares, [200000, 200000, 200000, 200000]);
    assert.equal(r.mine, 200003);
  });

  await test("amount for each: set amounts as typed, empty boxes share the rest evenly", () => {
    const r = split.splitDebt(1000000, [person("A", 300000), person("B"), person("C")], true, "custom");
    assert.deepEqual(r.shares, [300000, 233333, 233333]);
    assert.equal(r.mine, 233334);
    // every box set, me not in: they must add up to the total
    assert.equal(split.splitDebt(1000000, [person("A", 600000), person("B", 400000)], false, "custom").problem, "");
    assert.equal(split.splitDebt(1000000, [person("A", 600000), person("B", 300000)], false, "custom").problem, "short");
    assert.equal(split.splitDebt(1000000, [person("A", 900000), person("B", 300000)], true, "custom").problem, "over");
    // the boxes count only in "amount for each"
    assert.deepEqual(split.splitDebt(1000000, [person("A", 900000), person("B")], true, "even").shares, [333333, 333333]);
  });

  await test("what cannot be saved: fewer than two people, no total, a part of zero", () => {
    assert.equal(split.splitDebt(1000000, [person("A")], true, "even").problem, "empty");
    assert.equal(split.splitDebt(0, [person("A"), person("B")], true, "even").problem, "empty");
    assert.equal(split.splitDebt(2, [person("A"), person("B"), person("C")], true, "even").problem, "zero");
  });

  await test("shared subscriptions split as before (me in, odd dong to me)", () => {
    const members = [{ uid: "m1", counterpartyUid: "p1", share: null }, { uid: "m2", counterpartyUid: "p2", share: 50000 }];
    assert.deepEqual(subs.splitShares(260001, members), {
      shares: [{ memberUid: "m1", counterpartyUid: "p1", amount: 105000 }, { memberUid: "m2", counterpartyUid: "p2", amount: 50000 }],
      mine: 105001,
      valid: true
    });
  });

  await test("me only when they owe me; saved groups read back tidy", () => {
    assert.equal(split.splitIncludesMe({ includeMe: true }, "they_owe_me"), true);
    assert.equal(split.splitIncludesMe({ includeMe: true }, "i_owe_them"), false);
    assert.deepEqual(split.parseSavedGroups('[{"name":" Phòng 4B ","counterpartyIds":[1,2,"x"]},{"name":"","counterpartyIds":[1,2]},{"name":"Solo","counterpartyIds":[3]}]'), [
      { name: "Phòng 4B", counterpartyIds: [1, 2] }
    ]);
    assert.deepEqual(split.parseSavedGroups("not json"), []);
    const groups = split.withSavedGroup([{ name: "Phòng 4B", counterpartyIds: [1, 2] }], { name: "phòng 4b", counterpartyIds: [1, 2, 3, 3] });
    assert.deepEqual(groups, [{ name: "phòng 4b", counterpartyIds: [1, 2, 3] }]);
  });

  // ---------------------------------------------------------------------------
  // Saving
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();
  const lanId = await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 10000, newCounterpartyName: "Lan Test", note: "" });
  const lan = one("SELECT counterparty_id AS id FROM debts WHERE id = ?", lanId).id;
  const minh = one("SELECT counterparty_id AS id FROM debts WHERE id = ?", await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 10000, newCounterpartyName: "Minh Test", note: "" })).id;

  await test("money moved, me in: one debt each under one group, and the account loses the total once", async () => {
    const before = q("SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE deleted_at IS NULL AND account = 'Cash'")[0].s;
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh), person("Tú Test"), person("Vy Test")], {}, { saveAs: "Phòng 4B" }));
    assert.equal(saved.debtIds.length, 4);
    const rows = q(`SELECT principal, group_id, note, direction, kind FROM debts WHERE id IN (${saved.debtIds.join(",")})`);
    assert.ok(rows.every((row) => row.principal === 200000 && row.group_id === saved.groupId && row.note === "Tiền điện t12"));
    assert.ok(saved.groupId.startsWith("group"));
    // Their parts as money lent (one opening row each), my part as one expense.
    const opening = q(`SELECT amount, report_group FROM transactions WHERE debt_id IN (${saved.debtIds.join(",")}) AND deleted_at IS NULL`);
    assert.deepEqual(opening.map((row) => row.amount), [-200000, -200000, -200000, -200000]);
    assert.ok(opening.every((row) => row.report_group === "debt"));
    const mine = q("SELECT amount, category, report_group FROM transactions WHERE debt_id IS NULL AND debt_payment_id IS NULL AND deleted_at IS NULL AND note = 'Tiền điện t12'");
    assert.deepEqual(mine, [{ amount: -200000, category: "Bills", report_group: "expense" }]);
    const after = q("SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE deleted_at IS NULL AND account = 'Cash'")[0].s;
    assert.equal(after - before, -1000000);
    // Kept as a group for next time, with the new people's ids.
    const groups = await db.listSplitGroups();
    assert.deepEqual(groups, [{ name: "Phòng 4B", counterpartyIds: saved.counterpartyIds }]);
    assert.ok(saved.counterpartyIds.includes(lan) && saved.counterpartyIds.includes(minh));
  });

  await test("each debt of a split is paid and deleted on its own", async () => {
    const debts = (await db.listDebtSummaries()).filter((debt) => debt.groupId);
    await db.recordDebtPayment({ debtId: debts[0].id, amount: 200000, date: day, note: "", account: "Cash" });
    const paid = await db.getDebtSummary(debts[0].id);
    assert.equal(paid.status, "settled");
    assert.ok((await db.listDebtSummaries()).filter((debt) => debt.groupId && debt.id !== debts[0].id).every((debt) => debt.status === "open"));
    await db.deleteDebt(debts[1].id);
    assert.equal((await db.listDebtSummaries()).filter((debt) => debt.groupId).length, 3);
  });

  await test("one undo takes back the whole split, my part included", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh)], { amount: 300000, note: "Pizza test" }));
    const undo = (await db.listUndoItems())[0];
    await db.undoItem(undo.id);
    assert.deepEqual(q(`SELECT id FROM debts WHERE id IN (${saved.debtIds.join(",")}) AND deleted_at IS NULL`), []);
    assert.deepEqual(q("SELECT id FROM transactions WHERE note = 'Pizza test' AND deleted_at IS NULL"), []);
  });

  await test("I owe several people: nothing is mine, each lent me their part", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh)], { direction: "i_owe_them", kind: "deferred", category: "Bills", amount: 500000, note: "Vay test" }, { includeMe: true }));
    assert.deepEqual(q(`SELECT principal FROM debts WHERE id IN (${saved.debtIds.join(",")})`).map((row) => row.principal), [250000, 250000]);
    assert.deepEqual(q("SELECT id FROM transactions WHERE note = 'Vay test'"), [], "nothing moves now");
  });

  await test("any error saves nothing: no debt, no new person, no ledger row", async () => {
    // Two people called the same: the typed name cannot say which, so the split fails on its last person.
    await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 1000, newCounterpartyName: "Hùng Test", note: "" });
    h.raw().prepare("INSERT INTO counterparties (uid, name, type, phone, note, created_at, updated_at) VALUES ('party-dup', 'Hùng Test', 'person', '', '', 'x', 'x')").run();
    const count = (table) => one(`SELECT COUNT(*) AS n FROM ${table}`).n;
    const before = [count("debts"), count("counterparties"), count("transactions")];
    await assert.rejects(() => db.createDebtGroup(splitDraft([person("Mới Test"), known(lan), person("Hùng Test")])), /Several people/);
    assert.deepEqual([count("debts"), count("counterparties"), count("transactions")], before);
    // The same person twice, or a split that does not add up, is refused before anything is written.
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(lan)])), /twice/);
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(minh)], {}, { mode: "custom", people: [known(lan, 900000), known(minh, 300000)] })), /more than the total/);
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(minh)], {}, { myCategory: "" })), /your part/);
    assert.deepEqual([count("debts"), count("counterparties"), count("transactions")], before);
  });

  // ---------------------------------------------------------------------------
  // "By debt": a split is one row
  // ---------------------------------------------------------------------------

  await test("By debt: a split's debts are one row where its first debt is; a lone one is a plain row", async () => {
    const all = await db.listDebtSummaries();
    const items = grouping.debtListItems(all);
    const splits = items.filter((item) => item.type === "split");
    const room = splits.find((item) => item.debts[0].note === "Tiền điện t12");
    assert.equal(room.debts.length, 3);
    assert.equal(room.settledCount, 1);
    assert.equal(room.principal, 600000);
    assert.equal(room.remaining, 400000);
    assert.equal(items.filter((item) => item.type === "debt" && item.debt.groupId === room.groupId).length, 0);
    // Filtered down to one of its debts, it is listed as that debt.
    const lone = grouping.debtListItems(all.filter((debt) => debt.groupId !== room.groupId || debt.id === room.debts[0].id));
    assert.ok(lone.some((item) => item.type === "debt" && item.debt.id === room.debts[0].id));
    assert.ok(!lone.some((item) => item.type === "split" && item.groupId === room.groupId));
  });

  // ---------------------------------------------------------------------------
  // The column and backups
  // ---------------------------------------------------------------------------

  await test("CSV v11 carries the group; restoring it keeps the split; a v10 file still reads", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "11");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    // Deleted rows travel too (Trash); the live ones are the room split and the loan split.
    assert.equal(new Set(parsed.debts.map((debt) => debt.groupId).filter(Boolean)).size, 3);
    assert.equal(new Set(parsed.debts.filter((debt) => !debt.deletedAt).map((debt) => debt.groupId).filter(Boolean)).size, 2);
    // A v10 file: no group column.
    const rows = csv.parseCsv(text);
    const v10 = rows
      .map((cells, index) => (index === 0 ? cells.slice(0, -1) : [cells[0] === "11" ? "10" : cells[0], ...cells.slice(1, -1)]))
      .map((cells) => cells.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v10), "10");
    const p10 = csv.parseIOMoneyCsv(v10);
    assert.deepEqual(p10.invalidRows, []);
    assert.equal(p10.debts.length, parsed.debts.length);
    assert.ok(p10.debts.every((debt) => debt.groupId === ""));
    // Into an empty phone: the group comes back with the debts.
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    await db.importNativeDebts(parsed.debts);
    const restored = q("SELECT group_id FROM debts WHERE group_id <> ''");
    assert.equal(restored.length, parsed.debts.filter((debt) => debt.groupId).length);
  });

  await test("migration: a database from before splits gets the column, its debts on their own", async () => {
    h.freshDb();
    await db.initDb();
    h.raw().exec("ALTER TABLE debts DROP COLUMN group_id");
    h.raw().prepare("INSERT INTO counterparties (uid, name, type, phone, note, created_at, updated_at) VALUES ('party-old', 'Cũ Test', 'person', '', '', 'x', 'x')").run();
    h.raw()
      .prepare("INSERT INTO debts (uid, counterparty_id, direction, kind, principal, category, account, date, due_date, note, created_at, updated_at) VALUES ('debt-old', 1, 'they_owe_me', 'deferred', 5000, 'Bills', NULL, ?, '', 'old', 'x', 'x')")
      .run(day);
    await db.initDb();
    assert.ok(q("PRAGMA table_info(debts)").some((column) => column.name === "group_id"));
    assert.equal(one("SELECT group_id FROM debts WHERE uid = 'debt-old'").group_id, "");
    const [old] = await db.listDebtSummaries();
    assert.equal(old.groupId, "");
    assert.equal(grouping.debtListItems([old])[0].type, "debt");
  });
  // ---------------------------------------------------------------------------
  // Saved groups: rename and delete
  // ---------------------------------------------------------------------------

  await test("a saved group is renamed in its place; a name taken by another group is refused", () => {
    const groups = [
      { name: "Phòng 4B", counterpartyIds: [1, 2] },
      { name: "Nhóm bóng", counterpartyIds: [3, 4] }
    ];
    assert.deepEqual(split.renameSavedGroup(groups, "phòng 4b", " Phòng 5A "), {
      groups: [
        { name: "Phòng 5A", counterpartyIds: [1, 2] },
        { name: "Nhóm bóng", counterpartyIds: [3, 4] }
      ],
      problem: ""
    });
    // only the letters' case: allowed
    assert.equal(split.renameSavedGroup(groups, "Phòng 4B", "PHÒNG 4B").problem, "");
    assert.equal(split.renameSavedGroup(groups, "Phòng 4B", "nhóm BÓNG").problem, "taken");
    assert.equal(split.renameSavedGroup(groups, "Phòng 4B", "  ").problem, "empty");
    assert.equal(split.renameSavedGroup(groups, "Không có", "X").problem, "missing");
    assert.deepEqual(split.withoutSavedGroup(groups, " PHÒNG 4b"), [{ name: "Nhóm bóng", counterpartyIds: [3, 4] }]);
  });

  // ---------------------------------------------------------------------------
  // Editing a whole split
  // ---------------------------------------------------------------------------

  const member = (debtId, counterpartyId, principal, paid = 0) => ({ debtId, counterpartyId, name: `P${counterpartyId}`, principal, paid });

  await test("edit plan: who stays keeps their debt, someone new gets one, someone taken out loses theirs", () => {
    const members = [member(10, 1, 200000), member(11, 2, 200000, 50000), member(12, 3, 200000)];
    const plan = split.planSplitEdit(members, [known(2), known(1), person("Mới Test")], [300000, 250000, 250000]);
    assert.deepEqual(plan.keep, [
      { debtId: 11, principal: 300000 },
      { debtId: 10, principal: 250000 }
    ]);
    assert.deepEqual(plan.add, [{ person: person("Mới Test"), principal: 250000 }]);
    assert.deepEqual(plan.remove, [12]);
    assert.equal(plan.block, null);
  });

  await test("edit plan: someone who paid stays in, and their part never drops below what they paid", () => {
    const members = [member(10, 1, 200000), member(11, 2, 200000, 50000)];
    assert.deepEqual(split.planSplitEdit(members, [known(1), person("Mới Test")], [100000, 100000]).block, { reason: "paid_removed", name: "P2", paid: 50000 });
    assert.deepEqual(split.planSplitEdit(members, [known(1), known(2)], [160000, 40000]).block, { reason: "below_paid", name: "P2", paid: 50000 });
    assert.equal(split.planSplitEdit(members, [known(1), known(2)], [150000, 50000]).block, null);
  });

  await test("edit form: even parts open as an even split, the total with my part; others as amounts", () => {
    const even = split.splitDraftForEdit({ groupId: "g", members: [member(10, 1, 200000), member(11, 2, 200000)], myPart: 200002 }, "they_owe_me", "Bills");
    assert.equal(even.total, 600002);
    assert.deepEqual({ mode: even.split.mode, includeMe: even.split.includeMe, shares: even.split.people.map((p) => p.share), myCategory: even.split.myCategory }, { mode: "even", includeMe: true, shares: [null, null], myCategory: "Bills" });
    const custom = split.splitDraftForEdit({ groupId: "g", members: [member(10, 1, 300000), member(11, 2, 100000)], myPart: 0 }, "they_owe_me", "");
    assert.equal(custom.total, 400000);
    assert.deepEqual({ mode: custom.split.mode, includeMe: custom.split.includeMe, shares: custom.split.people.map((p) => p.share) }, { mode: "custom", includeMe: false, shares: [300000, 100000] });
    assert.equal(custom.split.edit.groupId, "g");
  });

  h.freshDb();
  await db.initDb();
  const mk = async (name) => one("SELECT counterparty_id AS id FROM debts WHERE id = ?", await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 10000, newCounterpartyName: name, note: "" })).id;
  const an = await mk("An Test");
  const binh = await mk("Bình Test");
  const chi = await mk("Chi Test");
  const cash = () => q("SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE deleted_at IS NULL AND account = 'Cash'")[0].s;
  const editDraft = async (groupId, extra = {}, splitExtra = {}) => {
    const loaded = await db.loadSplitEdit(groupId);
    const first = one("SELECT * FROM debts WHERE group_id = ? AND deleted_at IS NULL ORDER BY id LIMIT 1", groupId);
    const { split: s, total } = split.splitDraftForEdit(loaded.edit, first.direction, loaded.myCategory);
    return { ...splitDraft([]), direction: first.direction, kind: first.kind, account: first.account ?? "Cash", category: first.category ?? "", note: first.note, amount: total, ...extra, split: { ...s, ...splitExtra } };
  };
  const live = (groupId) => q("SELECT d.id, d.counterparty_id, d.principal, d.note FROM debts d WHERE group_id = ? AND deleted_at IS NULL ORDER BY id", groupId);

  await test("edit split: new parts, someone out, someone new, my part's row follows, in one go", async () => {
    const before = cash();
    const saved = await db.createDebtGroup(splitDraft([known(an), known(binh), known(chi)], { amount: 800000, note: "Điện test" }));
    await db.recordDebtPayment({ debtId: saved.debtIds[0], amount: 50000, date: day, note: "", account: "Cash" });
    const afterCreate = cash();
    const draft = await editDraft(saved.groupId, { amount: 1200000, note: "Điện nước test" });
    // Chi out (paid nothing), Dũng in.
    draft.split.people = [...draft.split.people.filter((p) => p.counterpartyId !== chi), person("Dũng Test")];
    const undoBefore = (await db.listUndoItems()).length;
    await db.updateDebtGroup(draft);
    const rows = live(saved.groupId);
    assert.equal(rows.length, 3);
    assert.ok(rows.every((row) => row.principal === 300000 && row.note === "Điện nước test"));
    assert.ok(!rows.some((row) => row.counterparty_id === chi));
    assert.equal(one("SELECT deleted_at FROM debts WHERE id = ?", saved.debtIds[2]).deleted_at !== null, true);
    const myRow = q("SELECT amount, note, external_id FROM transactions WHERE external_id = ? AND deleted_at IS NULL", `split:${saved.groupId}`);
    assert.deepEqual(myRow, [{ amount: -300000, note: "Điện nước test", external_id: `split:${saved.groupId}` }]);
    // The account: -1.200.000 for the split, +50.000 An paid back.
    assert.equal(cash() - before, -1200000 + 50000);
    // One undo for the whole edit, and it puts everything back.
    const items = await db.listUndoItems();
    assert.equal(items.length, undoBefore + 1);
    await db.undoItem(items[0].id);
    assert.deepEqual(live(saved.groupId).map((row) => [row.counterparty_id, row.principal, row.note]), [
      [an, 200000, "Điện test"],
      [binh, 200000, "Điện test"],
      [chi, 200000, "Điện test"]
    ]);
    assert.equal(q("SELECT amount FROM transactions WHERE external_id = ? AND deleted_at IS NULL", `split:${saved.groupId}`)[0].amount, -200000);
    assert.equal(cash(), afterCreate);
  });

  await test("edit split: someone who paid cannot be taken out or owe less than paid; nothing changes", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(an), known(binh)], { amount: 300000, note: "Pizza edit test" }));
    await db.recordDebtPayment({ debtId: saved.debtIds[0], amount: 80000, date: day, note: "", account: "Cash" });
    const out = await editDraft(saved.groupId);
    out.split.people = [...out.split.people.filter((p) => p.counterpartyId !== an), person("Em Test")];
    await assert.rejects(() => db.updateDebtGroup(out), /An Test has already paid 80.000.*stay in the split/);
    const less = await editDraft(saved.groupId, {}, { mode: "custom", includeMe: false });
    less.amount = 200000;
    less.split.people = less.split.people.map((p) => ({ ...p, share: p.counterpartyId === an ? 50000 : 150000 }));
    await assert.rejects(() => db.updateDebtGroup(less), /cannot be less/);
    // kind cannot change once someone paid
    const kind = await editDraft(saved.groupId, { kind: "deferred", category: "Bills" });
    await assert.rejects(() => db.updateDebtGroup(kind), /kind cannot change/);
    assert.deepEqual(live(saved.groupId).map((row) => row.principal), [100000, 100000]);
    assert.equal(one("SELECT COUNT(*) AS n FROM counterparties WHERE name = 'Em Test'").n, 0);
  });

  await test("edit split: my part off drops its row; a split from before the row was marked is still found", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(binh), known(chi)], { amount: 600000, note: "Old mark test" }));
    // as 2.37 saved it: no mark on my part's row
    h.raw().prepare("UPDATE transactions SET external_id = NULL WHERE external_id = ?").run(`split:${saved.groupId}`);
    const loaded = await db.loadSplitEdit(saved.groupId);
    assert.equal(loaded.edit.myPart, 200000);
    assert.equal(loaded.myCategory, "Bills");
    const draft = await editDraft(saved.groupId, {}, { includeMe: false });
    await db.updateDebtGroup(draft);
    assert.deepEqual(live(saved.groupId).map((row) => row.principal), [300000, 300000]);
    assert.equal(q("SELECT id FROM transactions WHERE deleted_at IS NULL AND note = 'Old mark test' AND debt_id IS NULL").length, 0);
    // and back on: a new marked row
    await db.updateDebtGroup(await editDraft(saved.groupId, {}, { includeMe: true, mode: "even", myCategory: "Bills" }).then((d) => ({ ...d, amount: 900000 })));
    assert.deepEqual(q("SELECT amount FROM transactions WHERE deleted_at IS NULL AND external_id = ?", `split:${saved.groupId}`), [{ amount: -300000 }]);
  });

  await test("saved groups: rename and delete in the settings", async () => {
    await db.createDebtGroup(splitDraft([known(an), known(binh)], { amount: 200000 }, { saveAs: "Phòng 4B" }));
    await db.createDebtGroup(splitDraft([known(binh), known(chi)], { amount: 200000 }, { saveAs: "Nhóm bóng" }));
    await db.renameSplitGroup("phòng 4b", "Phòng 5A");
    assert.deepEqual((await db.listSplitGroups()).map((g) => g.name), ["Nhóm bóng", "Phòng 5A"]);
    await assert.rejects(() => db.renameSplitGroup("Phòng 5A", "nhóm bóng"), /already a group/);
    await db.deleteSplitGroup("Nhóm bóng");
    assert.deepEqual(await db.listSplitGroups(), [{ name: "Phòng 5A", counterpartyIds: [an, binh] }]);
  });
})();
