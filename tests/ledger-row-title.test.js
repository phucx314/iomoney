// A debt payment's Ledger row: its badge already says "Debt payment · name", so the title is
// the payment's own note, else what the debt was for, else the category; never the made-up
// "Debt payment · name" / "Repaid by name" note the row was saved with. Made-up names only.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const { ledgerRowTitle, ledgerRowHeading, debtRowLabel, isDerivedPaymentNote } = require(path.join(BUILD, "domain/ledgerRowTitle.js"));
const { setLanguage } = require(path.join(BUILD, "i18n/index.js"));

const pay = (extra) => ({ note: "", category: "Repair", debtPaymentId: 7, debtNote: "", ...extra });

nodeTest("title: user note > debt note > category, derived notes ignored", () => {
  assert.equal(ledgerRowTitle(pay({ note: "Tiền thay lốp", debtNote: "Sửa xe" })), "Tiền thay lốp");
  assert.equal(ledgerRowTitle(pay({ note: "Trả nợ · Minh Anh", debtNote: "Sửa xe" })), "Sửa xe");
  assert.equal(ledgerRowTitle(pay({ note: "Debt payment · Minh Anh", debtNote: "Ăn trưa" })), "Ăn trưa");
  assert.equal(ledgerRowTitle(pay({ note: "", debtNote: "  Ăn trưa " })), "Ăn trưa");
  assert.equal(ledgerRowTitle(pay({ note: "Trả nợ · Minh Anh", debtNote: "" })), "Repair");
  assert.equal(ledgerRowTitle(pay({ note: "Trả nợ · Minh Anh", debtNote: null, category: "My own category" })), "My own category");
});

nodeTest("derived notes in both languages, any name (the contact may be renamed)", () => {
  for (const note of ["Debt payment · Quốc Bảo", "Repaid by Quốc Bảo", "Repaid to Quốc Bảo", "Trả nợ · Quốc Bảo", "Quốc Bảo trả nợ", "Trả nợ cho Quốc Bảo"]) {
    assert.ok(isDerivedPaymentNote(note), note);
  }
  for (const note of ["Trả nợ", "Sửa xe", "Trả nợ tiền ăn trưa", "Quốc Bảo"]) assert.ok(!isDerivedPaymentNote(note), note);
});

nodeTest("the meta line leaves the category out only when it is the title", () => {
  assert.deepEqual(ledgerRowHeading(pay({ note: "Trả nợ · Minh Anh" })), { title: "Repair", isCategory: true });
  assert.equal(ledgerRowHeading(pay({ note: "Trả nợ · Minh Anh", debtNote: "Sửa xe" })).isCategory, false);
  assert.equal(ledgerRowHeading(pay({ note: "Tiền thay lốp" })).isCategory, false);
  assert.equal(ledgerRowHeading({ note: "", category: "Food", debtPaymentId: null }).isCategory, false);
});

nodeTest("person tag: collected when they owe me, payment when I owe them", async () => {
  const row = { debtId: null, debtPaymentId: 7, debtCounterpartyName: "Quốc Bảo" };
  assert.equal(debtRowLabel({ ...row, debtDirection: "they_owe_me" }), "Debt collected · Quốc Bảo");
  assert.equal(debtRowLabel({ ...row, debtDirection: "i_owe_them" }), "Debt payment · Quốc Bảo");
  assert.equal(debtRowLabel({ ...row, debtPaymentId: null, debtId: 3, debtDirection: "they_owe_me" }), "Debt · Quốc Bảo");
  assert.equal(debtRowLabel({ ...row, debtPaymentId: null, debtDirection: "they_owe_me" }), null);
  h.freshDb();
  await db.initDb();
  await setLanguage("vi");
  try {
    assert.equal(debtRowLabel({ ...row, debtDirection: "they_owe_me" }), "Thu nợ · Quốc Bảo");
    assert.equal(debtRowLabel({ ...row, debtDirection: "i_owe_them" }), "Trả nợ · Quốc Bảo");
  } finally {
    await setLanguage("en");
  }
});

nodeTest("other rows keep their note", () => {
  assert.equal(ledgerRowTitle({ note: "Cà phê", category: "Food", debtPaymentId: null }), "Cà phê");
  assert.equal(ledgerRowTitle({ note: "Cho Minh Anh vay", category: "Debt", debtPaymentId: null, debtNote: "" }), "Cho Minh Anh vay");
});

nodeTest("payment rows carry the debt note, and search finds them by person and by debt note", async () => {
  h.freshDb();
  await db.initDb();
  await setLanguage("vi");
  try {
    const debtId = await db.createDebt({
      counterpartyId: null, newCounterpartyName: "Minh Anh", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred",
      amount: 200000, category: "Repair", account: "", date: "10/12/2026", dueDate: "", note: "Sửa xe"
    });
    await db.recordDebtPayment({ debtId, amount: 56000, date: "19/12/2026", note: "", account: "Cash" });
    await db.recordDebtPayment({ debtId, amount: 10000, date: "19/12/2026", note: "Tiền thay lốp", account: "Cash" });
    const all = { query: "", period: { mode: "month", month: "all" }, categories: [], flow: "all", scope: "all", sort: "dateDesc" };
    const rows = await db.listTransactions(all);
    const titles = rows.filter((row) => row.debtPaymentId).map(ledgerRowTitle).sort();
    assert.deepEqual(titles, ["Sửa xe", "Tiền thay lốp"]);
    for (const query of ["Minh Anh", "Sửa xe"]) {
      const found = await db.listTransactions({ ...all, query });
      assert.equal(found.filter((row) => row.debtPaymentId).length, 2, query);
    }
    assert.equal((await db.listTransactions({ ...all, query: "Quốc Bảo" })).length, 0);
  } finally {
    await setLanguage("en");
  }
});
