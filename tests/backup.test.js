// Auto-backup engine against real SQLite and a fake SAF folder.
const { test: nodeTest } = require("node:test");
const { BUILD, OUT } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Module = require("module");
const h = require("./support/harness");

// Richer fake of expo-file-system for SAF-style folders.
const ROOT = path.join(OUT, "saf");
fs.mkdirSync(ROOT, { recursive: true });
class FFile {
  constructor(a, b) {
    this.path = b ? path.join(a.path, b) : String(a).replace(/^file:\/\//, "");
    this.uri = "file://" + this.path;
  }
  get name() { return path.basename(this.path); }
  get exists() { return fs.existsSync(this.path); }
  get size() { return fs.existsSync(this.path) ? fs.statSync(this.path).size : null; }
  write(t) { if (FFile.failNext) { FFile.failNext = false; fs.writeFileSync(this.path, t.slice(0, 10)); return; } fs.writeFileSync(this.path, t); }
  async text() { return fs.readFileSync(this.path, "utf8"); }
  delete() { fs.unlinkSync(this.path); }
  copy(target) { fs.copyFileSync(this.path, target.path); }
}
class FDir {
  constructor(...parts) {
    const first = parts[0];
    const base = typeof first === "string" ? first.replace(/^file:\/\//, "") : first.path ?? "";
    this.path = path.join(base, ...parts.slice(1).map(String));
    this.uri = "file://" + this.path;
  }
  get exists() { return fs.existsSync(this.path); }
  create() { fs.mkdirSync(this.path, { recursive: true }); }
  createFile(name) {
    let candidate = name;
    let n = 1;
    while (fs.existsSync(path.join(this.path, candidate))) candidate = name.replace(/\.csv$/, ` (${n++}).csv`);
    fs.writeFileSync(path.join(this.path, candidate), "");
    return new FFile(this, candidate);
  }
  list() { return fs.readdirSync(this.path).map((n) => new FFile(this, n)); }
}
const fakeFs = { File: FFile, Directory: FDir, Paths: { document: { path: path.join(OUT, "docs") } } };
fs.mkdirSync(fakeFs.Paths.document.path, { recursive: true });
const orig = Module._load;
Module._load = function (req) {
  if (req === "expo-file-system") return fakeFs;
  return orig.apply(this, arguments);
};

const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const ab = require(path.join(B, "data/autoBackup.js"));
const q = (sql, ...p) => h.raw().prepare(sql).all(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const today = new Date();
const csvDate = `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`;
const blank = (note, amount) => ({ externalId: null, note, amount, category: "Food", reportGroup: amount < 0 ? "expense" : "income", debtId: null, account: "Cash", currency: "VND", date: csvDate, event: "", excludeReport: false, important: false });

(async () => {
  h.freshDb();
  await db.initDb();
  const folder = new FDir(ROOT, "IOMoney Backup");
  folder.create();
  // A file the user put there themselves, named like ours: must never be touched.
  fs.writeFileSync(path.join(folder.path, "IOMoney-backup-2001-01-01_0000.csv"), "mine");
  fs.writeFileSync(path.join(folder.path, "notes.txt"), "mine");

  await test("disabled or without changes: nothing written", async () => {
    assert.equal(await ab.runAutoBackupIfDue(), null, "off by default");
    await ab.setAutoBackupDir(folder.uri);
    await ab.setAutoBackupEnabled(true);
    await db.upsertTransaction(blank("Lunch", -50000));
    const first = await ab.runAutoBackupIfDue();
    assert.equal(first.status, "ok");
    assert.ok(ab.BACKUP_NAME_RE.test(first.message), first.message);
    assert.equal(await ab.runAutoBackupIfDue(), null, "once per day");
    // next day, no change -> no_changes
    h.raw().prepare("UPDATE settings SET value = '2000-01-01' WHERE key = 'autoBackupLastSuccessDate'").run();
    const second = await ab.runAutoBackupIfDue();
    assert.equal(second.status, "no_changes");
    assert.equal(fs.readdirSync(folder.path).filter((n) => /^IOMoney-backup-2\d{3}/.test(n) && !n.startsWith("IOMoney-backup-2001")).length, 1);
  });

  await test("manual always writes; name clash gets the real SAF name", async () => {
    const r1 = await ab.runBackup("manual");
    const r2 = await ab.runBackup("manual");
    assert.equal(r1.status, "ok");
    assert.equal(r2.status, "ok");
    const names = q("SELECT filename FROM backup_snapshots WHERE status = 'ok' ORDER BY id").map((r) => r.filename);
    console.log("    names:", names.slice(-2));
    assert.ok(names.every((n) => fs.existsSync(path.join(folder.path, n))), "recorded names exist on disk");
  });

  await test("a short write is detected: file removed, error recorded, nothing pruned", async () => {
    const before = fs.readdirSync(folder.path).length;
    FFile.failNext = true;
    const r = await ab.runBackup("manual");
    assert.equal(r.status, "error");
    assert.equal(fs.readdirSync(folder.path).length, before, "partial file deleted");
    assert.ok(q("SELECT * FROM app_notifications WHERE message LIKE 'Backup failed%'").length >= 1);
  });

  await test("keeps the 30 newest; never touches files it did not create", async () => {
    for (let i = 0; i < 33; i += 1) {
      // distinct created_at so ordering is stable
      await ab.runBackup("manual");
    }
    const ok = q("SELECT id FROM backup_snapshots WHERE status = 'ok' AND deleted_at IS NULL");
    assert.equal(ok.length, 30);
    const onDisk = fs.readdirSync(folder.path).filter((n) => ab.BACKUP_NAME_RE.test(n));
    assert.equal(onDisk.length, 31, "30 kept + the user's own look-alike");
    assert.ok(fs.existsSync(path.join(folder.path, "IOMoney-backup-2001-01-01_0000.csv")));
    assert.ok(fs.existsSync(path.join(folder.path, "notes.txt")));
  });

  await test("three failures in a row make the state unhealthy", async () => {
    await ab.setAutoBackupDir(new FDir(ROOT, "gone").uri);
    for (let i = 0; i < 3; i += 1) await ab.runBackup("manual");
    assert.equal((await ab.getAutoBackupState()).unhealthy, true);
    await ab.setAutoBackupDir(folder.uri);
    await ab.runBackup("manual");
    assert.equal((await ab.getAutoBackupState()).unhealthy, false);
  });

  await test("restore replaces data in one go, after a pre-restore backup", async () => {
    const files = await ab.listBackupFilesInFolder();
    const target = files.find((f) => f.recorded);
    const text = await ab.readBackupFile(target.uri);
    await db.upsertTransaction(blank("Added after backup", -1));
    const preview = await ab.previewBackupText(text);
    assert.equal(preview.transactions, 1);
    await ab.restoreFromBackupText(text);
    const notes = q("SELECT note FROM transactions WHERE deleted_at IS NULL").map((r) => r.note);
    assert.deepEqual(notes, ["Lunch"]);
    assert.ok(q("SELECT * FROM backup_snapshots WHERE kind = 'pre_restore' AND status = 'ok'").length === 1);
    await assert.rejects(() => ab.restoreFromBackupText("not,a,backup\n1,2,3"));
    assert.deepEqual(q("SELECT note FROM transactions WHERE deleted_at IS NULL").map((r) => r.note), ["Lunch"], "bad file changes nothing");
  });

  await test("old in-app snapshots move to the folder", async () => {
    const old = path.join(fakeFs.Paths.document.path, "iomoney-backup-old.csv");
    fs.writeFileSync(old, "old snapshot");
    h.raw().prepare("INSERT INTO backup_snapshots (filename, uri, record_count, created_at) VALUES ('iomoney-backup-old.csv', ?, 3, '2020-05-01T10:00:00.000Z')").run("file://" + old);
    assert.equal((await ab.getAutoBackupState()).legacySandboxCount, 1);
    assert.equal(await ab.moveLegacySnapshotsToFolder(), 1);
    assert.ok(!fs.existsSync(old));
    assert.equal((await ab.getAutoBackupState()).legacySandboxCount, 0);
  });
})();
