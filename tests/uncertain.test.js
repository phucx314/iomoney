const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const csv = require(path.join(B, "data/csv.js"));
const nativeBackup = require(path.join(B, "data/nativeBackup.js"));
const fmt = require(path.join(B, "shared/format.js"));
const i18n = require(path.join(B, "i18n/index.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const day = "01/12/2026";
const tx = (note, amount, extra = {}) => ({
  externalId: null, note, amount, category: "Eating out", reportGroup: amount < 0 ? "expense" : "income", debtId: null,
  account: "Cash", currency: "VND", date: day, event: "", excludeReport: false, important: false, ...extra
});
const filter = (extra = {}) => ({ query: "", period: { mode: "month", month: "all" }, categories: [], flow: "all", scope: "all", sort: "dateDesc", ...extra });
const debtDraft = (extra = {}) => ({
  counterpartyId: null, newCounterpartyName: "Lan", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred",
  amount: 0, category: "Debt - payment", account: "Cash", date: day, dueDate: "", note: "", ...extra
});

(async () => {
  h.freshDb();
  await db.initDb();

  await test("transaction: unknown (0) and estimated amounts are kept with the flag; the filter finds them", async () => {
    const unknown = await db.upsertTransaction(tx("taxi chưa rõ", 0, { amountUncertain: true }));
    const estimate = await db.upsertTransaction(tx("điện tạm tính", -500000, { amountUncertain: true }));
    await db.upsertTransaction(tx("phở", -50000));
    const found = await db.listTransactions(filter({ uncertainOnly: true }));
    assert.deepEqual(found.map((t) => t.note).sort(), ["taxi chưa rõ", "điện tạm tính"]);
    assert.ok(found.every((t) => t.amountUncertain));
    const all = await db.listTransactions(filter());
    assert.equal(all.find((t) => t.note === "phở").amountUncertain, false);
    // totals count the estimate and say it is approximate
    const s = await db.getPeriodSummary({ mode: "month", month: "all" });
    assert.equal(s.expense, 550000);
    assert.equal(s.uncertainCount, 2);
    // the real amount is known: saving without the flag takes it out of the filter
    const row = all.find((t) => t.id === estimate);
    await db.upsertTransaction({ ...row, amount: -480000, amountUncertain: false }, estimate);
    assert.deepEqual((await db.listTransactions(filter({ uncertainOnly: true }))).map((t) => t.id), [unknown]);
  });

  await test("debt: amount may be 0 only when not sure; an unknown debt stays open", async () => {
    await assert.rejects(() => db.createDebt(debtDraft()), /more than zero/);
    const id = await db.createDebt(debtDraft({ amountUncertain: true }));
    const debt = await db.getDebtSummary(id);
    assert.equal(debt.amountUncertain, true);
    assert.equal(debt.principal, 0);
    assert.equal(debt.status, "open", "not 'settled' just because the amount is unknown");
  });

  await test("debt: a payment above the estimate raises the debt instead of asking about overpayment", async () => {
    const id = await db.createDebt(debtDraft({ newCounterpartyName: "Minh", kind: "cash", amount: 100000, amountUncertain: true }));
    assert.equal(one("SELECT amount_uncertain FROM transactions WHERE debt_id = ?", id).amount_uncertain, 1, "the opening row carries the flag");
    await db.recordDebtPayment({ debtId: id, amount: 120000, date: day, note: "", account: "Cash" });
    const debt = await db.getDebtSummary(id);
    assert.equal(debt.principal, 120000);
    assert.equal(debt.status, "settled");
    assert.equal(one("SELECT amount FROM transactions WHERE debt_id = ? AND deleted_at IS NULL", id).amount, 120000, "opening row follows");
    // a sure debt still asks
    const sure = await db.createDebt(debtDraft({ newCounterpartyName: "Tú", amount: 50000, category: "Debt - payment" }));
    await assert.rejects(() => db.recordDebtPayment({ debtId: sure, amount: 60000, date: day, note: "", account: "Cash" }), (e) => e.name === "OverpaymentError");
  });

  await test("CSV v6 carries the flag; v5 files still import (flag off)", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "11");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.equal(parsed.invalidRows.length, 0, JSON.stringify(parsed.invalidRows[0]));
    assert.equal(parsed.rows.filter((r) => r.amountUncertain).length, q("SELECT id FROM transactions WHERE amount_uncertain = 1").length);
    const lanDebt = parsed.debts.find((d) => d.principal === 0);
    assert.ok(lanDebt && lanDebt.amountUncertain, "unknown-amount debt exported with its flag");
    // the same file as v5: header and rows without the two new columns
    const lines = text.replace(/^﻿/, "").trim().split("\r\n");
    const v5 = lines
      .map((line, index) => {
        const cells = csv.parseCsv(line)[0].slice(0, -16); // v11 -> v5: drop the columns added since v5
        if (index > 0) cells[0] = "5";
        return cells.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",");
      })
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v5), "5");
    const old = csv.parseIOMoneyCsv(v5);
    assert.equal(old.rows.length, parsed.rows.length);
    assert.ok(old.rows.every((r) => !r.amountUncertain));
    // importing a v6 file into an empty ledger keeps the flags
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    await db.importNativeDebts(parsed.debts);
    await db.importNativeTransactions(parsed.rows);
    assert.deepEqual(q("SELECT note FROM transactions WHERE amount_uncertain = 1 AND debt_id IS NULL").map((r) => r.note), ["taxi chưa rõ"]);
    assert.equal(q("SELECT id FROM debts WHERE amount_uncertain = 1").length, 2);
  });

  await test("display: '≈ 500.000đ?' for an estimate, '?đ' when unknown", async () => {
    await i18n.setLanguage("vi");
    assert.equal(fmt.formatVndMaybe(-500000, true), "≈ -500.000đ?");
    assert.equal(fmt.formatVndMaybe(0, true), "?đ");
    assert.equal(fmt.formatVndMaybe(-500000, false), "-500.000đ");
    await i18n.setLanguage("en");
    assert.equal(fmt.formatVndMaybe(0, true), "? VND");
    assert.equal(fmt.formatVndMaybe(500000, true), "≈ 500,000 VND?");
    assert.equal(fmt.approx("1,000 VND", true), "≈ 1,000 VND");
  });
})();
