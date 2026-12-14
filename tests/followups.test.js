const { test: nodeTest } = require("node:test");
const { BUILD, OUT } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Module = require("module");
const h = require("./support/harness");
// SAF-like folder fake (same as test-backup)
const ROOT = path.join(OUT, "saf2");
fs.mkdirSync(ROOT, { recursive: true });
class FFile {
  constructor(a, b) { this.path = b ? path.join(a.path, b) : String(a).replace(/^file:\/\//, ""); this.uri = "file://" + this.path; }
  get name() { return path.basename(this.path); }
  get exists() { return fs.existsSync(this.path); }
  get size() { return fs.existsSync(this.path) ? fs.statSync(this.path).size : null; }
  write(t) { fs.writeFileSync(this.path, t); }
  async text() { return fs.readFileSync(this.path, "utf8"); }
  delete() { fs.unlinkSync(this.path); }
  copy(t) { fs.copyFileSync(this.path, t.path); }
}
class FDir {
  constructor(...parts) { const f = parts[0]; const base = typeof f === "string" ? f.replace(/^file:\/\//, "") : f.path ?? ""; this.path = path.join(base, ...parts.slice(1).map(String)); this.uri = "file://" + this.path; }
  get exists() { return fs.existsSync(this.path); }
  create() { fs.mkdirSync(this.path, { recursive: true }); }
  createFile(n) { fs.writeFileSync(path.join(this.path, n), ""); return new FFile(this, n); }
  list() { return fs.readdirSync(this.path).map((n) => new FFile(this, n)); }
}
const orig = Module._load;
Module._load = function (req) { if (req === "expo-file-system") return { File: FFile, Directory: FDir, Paths: { document: { path: ROOT } } }; return orig.apply(this, arguments); };

const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const ab = require(path.join(B, "data/autoBackup.js"));
const c = require(path.join(B, "data/contactsRepository.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) { return nodeTest(name, async () => { await fn(); }); }
const pad = (n) => String(n).padStart(2, "0");
const t = new Date();
const today = `${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()}`;

(async () => {
  h.freshDb();
  await db.initDb();
  const debtId = await db.createDebt({ counterpartyId: null, newCounterpartyName: "Anna", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred", amount: 300000, category: "Food", account: "", date: today, dueDate: "", note: "" });
  const now = new Date().toISOString();
  h.raw().prepare("INSERT INTO debt_payments (uid, debt_id, amount, date, account, note, legacy, created_at, updated_at) VALUES ('old-1', ?, 100000, ?, 'Cash', 'old', 1, ?, ?)").run(debtId, today, now, now);
  const legacyId = one("SELECT id FROM debt_payments WHERE uid = 'old-1'").id;

  await test("editing a legacy payment keeps it out of the ledger", async () => {
    await db.recordDebtPayment({ id: legacyId, debtId, amount: 90000, date: today, note: "old", account: "Cash" });
    assert.equal(one("SELECT legacy FROM debt_payments WHERE id = ?", legacyId).legacy, 1);
    assert.equal(q("SELECT id FROM transactions WHERE debt_payment_id = ?", legacyId).length, 0);
  });

  await test("Add to ledger makes one row by the debt's kind; undo takes it back", async () => {
    await db.addLegacyPaymentToLedger(legacyId);
    const row = one("SELECT * FROM transactions WHERE debt_payment_id = ? AND deleted_at IS NULL", legacyId);
    assert.equal(row.report_group, "expense");
    assert.equal(row.category, "Food");
    assert.equal(row.amount, -90000);
    assert.equal(one("SELECT legacy FROM debt_payments WHERE id = ?", legacyId).legacy, 0);
    await db.addLegacyPaymentToLedger(legacyId); // second tap does nothing
    assert.equal(q("SELECT id FROM transactions WHERE debt_payment_id = ?", legacyId).length, 1);
    const undo = (await db.listUndoItems()).find((i) => i.label === "Added old payment to ledger");
    await db.undoItem(undo.id);
    assert.equal(one("SELECT legacy FROM debt_payments WHERE id = ?", legacyId).legacy, 1);
    assert.equal(q("SELECT id FROM transactions WHERE debt_payment_id = ? AND deleted_at IS NULL", legacyId).length, 0);
  });

  await test("restore: unreadable rows need confirmation; old v4 file asks about debts again", async () => {
    const folder = new FDir(ROOT, "bk");
    folder.create();
    await ab.setAutoBackupDir(folder.uri);
    const { csv } = await require(path.join(B, "data/nativeBackup.js")).buildNativeCsv();
    const broken = csv.replace(/\r\n$/, "") + "\r\n5,transaction,bad-row\r\n";
    await assert.rejects(() => ab.restoreFromBackupText(broken), /cannot be read/);
    await ab.restoreFromBackupText(broken, { acceptInvalidRows: true });
    assert.equal(q("SELECT * FROM legacy_review_items WHERE kind = 'legacy_debt' AND resolved_at IS NULL").length, 0, "v5 file: no questions");
    // Same data as an old v4 file (header + rows cut to v4 width).
    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    const v4Width = lines[0].split(",").length - 22; // later versions add 22 columns to v4 (v11: debt_group_id)
    const v4 = lines
      .map((line, i) => {
        const cells = require(path.join(B, "data/csv.js")).parseCsv(line)[0];
        const cut = cells.slice(0, v4Width);
        if (i > 0) cut[0] = "4";
        if (i > 0 && cut[1] === "debt") cut[cut.indexOf("i_owe_them")] = "borrowed";
        return cut.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",");
      })
      .join("\r\n");
    const preview = await ab.previewBackupText(v4);
    assert.equal(preview.version, "4");
    await ab.restoreFromBackupText(v4, { acceptInvalidRows: true });
    assert.ok(q("SELECT * FROM legacy_review_items WHERE kind = 'legacy_debt' AND resolved_at IS NULL").length >= 1, "old file: debts asked again");
    assert.ok(q("SELECT * FROM backup_snapshots WHERE kind = 'pre_restore' AND status = 'ok'").length >= 2);
    await assert.rejects(() => ab.restoreFromBackupText("hello"), /no IOMoney data|expected IOMoney header/);
  });

  await test("merge keeps the latest reminder time; undo restores it", async () => {
    const a = await c.createPersonFromContact({ id: "k1", name: "Bao", phones: [], emails: [], avatarUri: null });
    const b = await c.createPersonFromContact({ id: "k2", name: "Bao Tran", phones: [], emails: [], avatarUri: null });
    h.raw().prepare("UPDATE counterparties SET last_reminded_at = '2026-11-20T00:00:00.000Z' WHERE id = ?").run(a);
    h.raw().prepare("UPDATE counterparties SET last_reminded_at = '2026-11-10T00:00:00.000Z' WHERE id = ?").run(b);
    await c.mergePeople(a, b);
    assert.equal(one("SELECT last_reminded_at FROM counterparties WHERE id = ?", b).last_reminded_at, "2026-11-20T00:00:00.000Z");
    await db.undoItem((await db.listUndoItems())[0].id);
    assert.equal(one("SELECT last_reminded_at FROM counterparties WHERE id = ?", b).last_reminded_at, "2026-11-10T00:00:00.000Z");
  });
})();
