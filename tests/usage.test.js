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
const csv = require(path.join(B, "data/csv.js"));
const nativeBackup = require(path.join(B, "data/nativeBackup.js"));
const v = require(path.join(B, "domain/vietqr.js"));
const u = require(path.join(B, "domain/paymentQrUsage.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";
const typed = (bankId, accountNumber, label = "") => ({ source: "typed", payload: "", bankId, accountNumber, accountName: "", label });
const scan = (payload) => v.paymentQrDraft(v.parsePaymentQr(payload));
const live = async (uid) => (await qr.listPaymentQrCodes()).filter((x) => x.counterpartyUid === uid);
const labels = async (uid) => (await live(uid)).map((x) => x.label);
const usages = async (uid) => (await live(uid)).map((x) => `${x.label}:${x.usage}`);
const byLabel = async (uid, label) => (await live(uid)).find((x) => x.label === label);
const person = async (name) => {
  const id = await c.createPerson({ name, phone: "", email: "", note: "" });
  return (await db.listCounterparties()).find((p) => p.id === id);
};
// Plain objects for the pure helpers.
const codes = (spec) => spec.map(([id, usage, sortOrder], i) => ({ id, usage, sortOrder: sortOrder ?? i, accountNumber: String(id) }));
const ids = (list) => list.map((x) => x.id);

(async () => {
  await test("helpers: reading, ranking and sorting", () => {
    assert.deepEqual(["favourite", "unused", "normal", "", null, undefined, "FAVOURITE", 3].map(u.readPaymentQrUsage), [
      "favourite",
      "unused",
      "normal",
      "normal",
      "normal",
      "normal",
      "normal",
      "normal"
    ]);
    const list = codes([[1, "unused", 0], [2, "normal", 0], [3, "favourite", 5], [4, "favourite", 1], [5, "normal", 0]]);
    assert.deepEqual(ids(u.sortByUsage(list)), [4, 3, 2, 5, 1]);
  });

  await test("helpers: a new favourite goes to the top, unused to the end, back to normal at the right end", () => {
    const list = codes([[1, "favourite"], [2, "favourite"], [3, "normal"], [4, "normal"], [5, "unused"], [6, "unused"]]);
    assert.deepEqual(ids(u.orderAfterUsage(list, 4, "favourite")), [4, 1, 2, 3, 5, 6]);
    assert.deepEqual(ids(u.orderAfterUsage(list, 3, "unused")), [1, 2, 4, 5, 6, 3]);
    assert.deepEqual(ids(u.orderAfterUsage(list, 2, "normal")), [1, 2, 3, 4, 5, 6], "unstarred: top of the normal ones");
    assert.deepEqual(ids(u.orderAfterUsage(list, 1, "normal")), [2, 1, 3, 4, 5, 6]);
    assert.deepEqual(ids(u.orderAfterUsage(list, 5, "normal")), [1, 2, 3, 4, 5, 6], "used again: end of the normal ones");
    assert.deepEqual(ids(u.orderAfterUsage(list, 6, "favourite")), [6, 1, 2, 3, 4, 5]);
    assert.deepEqual(ids(u.orderAfterUsage(list, 1, "unused")), [2, 3, 4, 5, 6, 1]);
    assert.equal(u.orderAfterUsage(list, 4, "favourite").find((x) => x.id === 4).usage, "favourite");
    assert.deepEqual(ids(u.orderAfterUsage(list, 99, "favourite")), [1, 2, 3, 4, 5, 6], "unknown id: list unchanged");
  });

  await test("helpers: moving stays inside a group", () => {
    const list = codes([[1, "favourite"], [2, "normal"], [3, "normal"], [4, "unused"]]);
    assert.equal(u.orderAfterMove(list, 1, 1), null);
    assert.equal(u.orderAfterMove(list, 2, -1), null);
    assert.equal(u.orderAfterMove(list, 3, 1), null);
    assert.equal(u.orderAfterMove(list, 4, -1), null);
    assert.equal(u.orderAfterMove(list, 1, -1), null);
    assert.equal(u.orderAfterMove(list, 4, 1), null);
    assert.deepEqual(ids(u.orderAfterMove(list, 2, 1)), [1, 3, 2, 4]);
    assert.deepEqual(ids(u.orderAfterMove(list, 3, -1)), [1, 3, 2, 4]);
  });

  await test("helpers: copied by itself only when exactly one account is in use; unused wait behind Show more", () => {
    assert.equal(u.accountToCopy(codes([[1, "normal"]])).id, 1);
    assert.equal(u.accountToCopy(codes([[1, "unused"], [2, "normal"]])).id, 2);
    assert.equal(u.accountToCopy(codes([[1, "favourite"], [2, "unused"], [3, "unused"]])).id, 1);
    assert.equal(u.accountToCopy(codes([[1, "unused"]])), null, "only an unused one: nothing copied");
    assert.equal(u.accountToCopy(codes([[1, "normal"], [2, "favourite"]])), null);
    assert.equal(u.accountToCopy([{ id: 1, usage: "normal", accountNumber: "" }, { id: 2, usage: "normal", accountNumber: "9" }]).id, 2, "no number: not counted");
    assert.equal(u.accountToCopy([]), null);
    assert.equal(u.firstShown(codes([[1, "normal"], [2, "unused"], [3, "unused"]]), 5), 1);
    assert.equal(u.firstShown(codes([[1, "unused"], [2, "unused"]]), 5), 5, "all unused: shown as usual");
    assert.equal(u.firstShown(codes([[1, "normal"], [2, "normal"], [3, "normal"], [4, "normal"], [5, "normal"], [6, "normal"], [7, "unused"]]), 5), 5);
    assert.equal(u.firstShown(codes([[1, "favourite"], [2, "normal"]]), 5), 2);
  });

  h.freshDb();
  await db.initDb();

  await test("migration: an older database gets the column, every account normal, runs once", async () => {
    const p = await person("Old");
    await qr.addPaymentQrCode(p.uid, typed("momo", "0911111111", "a"));
    await qr.addPaymentQrCode(p.uid, typed("acb", "123456", "b"));
    h.raw().exec("ALTER TABLE payment_qr_codes DROP COLUMN usage");
    assert.ok(!h.raw().prepare("PRAGMA table_info(payment_qr_codes)").all().some((x) => x.name === "usage"));
    await db.initDb();
    await db.initDb();
    const columns = h.raw().prepare("PRAGMA table_info(payment_qr_codes)").all().filter((x) => x.name === "usage");
    assert.equal(columns.length, 1);
    assert.equal(columns[0].dflt_value, "'normal'");
    assert.equal(columns[0].notnull, 1);
    assert.deepEqual(await usages(p.uid), ["a:normal", "b:normal"]);
  });

  let P;
  await test("marking: order follows usage; Undo puts usage and order back", async () => {
    P = await person("Usage");
    for (const label of ["a", "b", "c", "d"]) await qr.addPaymentQrCode(P.uid, typed("acb", `10${label.charCodeAt(0)}`, label));
    assert.deepEqual(await labels(P.uid), ["a", "b", "c", "d"]);
    const c1 = await byLabel(P.uid, "c");
    const first = ids(await live(P.uid));
    const before = await qr.setPaymentQrUsage(c1.id, "favourite");
    assert.deepEqual(before, { usage: "normal", order: first });
    assert.deepEqual(await usages(P.uid), ["c:favourite", "a:normal", "b:normal", "d:normal"]);
    const d = await byLabel(P.uid, "d");
    await qr.setPaymentQrUsage(d.id, "favourite");
    assert.deepEqual(await labels(P.uid), ["d", "c", "a", "b"], "newest favourite on top; several allowed");
    const a = await byLabel(P.uid, "a");
    const undoA = await qr.setPaymentQrUsage(a.id, "unused");
    assert.deepEqual(await usages(P.uid), ["d:favourite", "c:favourite", "b:normal", "a:unused"]);
    await qr.undoPaymentQrUsage(a.id, undoA);
    assert.deepEqual(await usages(P.uid), ["d:favourite", "c:favourite", "a:normal", "b:normal"]);
    await qr.setPaymentQrUsage(a.id, "unused");
    await qr.setPaymentQrUsage(c1.id, "normal");
    assert.deepEqual(await usages(P.uid), ["d:favourite", "c:normal", "b:normal", "a:unused"], "unstarred: top of normal");
    await qr.setPaymentQrUsage(a.id, "normal");
    assert.deepEqual(await labels(P.uid), ["d", "c", "b", "a"], "used again: end of normal");
    await qr.setPaymentQrUsage(a.id, "unused");
    // sort_order is a clean 0..n-1 in list order
    const rows = h.raw().prepare("SELECT label, sort_order FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL ORDER BY sort_order").all(P.uid);
    assert.deepEqual(rows.map((x) => [x.label, x.sort_order]), [["d", 0], ["c", 1], ["b", 2], ["a", 3]]);
    assert.equal(await qr.setPaymentQrUsage(999999, "favourite"), null, "unknown id");
  });

  await test("moving inside a group only; the database order matches the helper", async () => {
    // d:fav, c:normal, b:normal, a:unused
    const id = async (label) => (await byLabel(P.uid, label)).id;
    await qr.movePaymentQrCode(await id("d"), 1);
    await qr.movePaymentQrCode(await id("c"), -1);
    await qr.movePaymentQrCode(await id("a"), -1);
    await qr.movePaymentQrCode(await id("b"), 1);
    assert.deepEqual(await labels(P.uid), ["d", "c", "b", "a"], "no move crosses a group");
    await qr.movePaymentQrCode(await id("b"), -1);
    assert.deepEqual(await labels(P.uid), ["d", "b", "c", "a"]);
    const list = await live(P.uid);
    assert.deepEqual(ids(u.sortByUsage([...list].reverse())), ids(list));
  });

  await test("a deleted account does not hold a place; restoring keeps its usage", async () => {
    const d = await byLabel(P.uid, "d");
    await qr.deletePaymentQrCode(d.id);
    assert.deepEqual(await labels(P.uid), ["b", "c", "a"]);
    await qr.restorePaymentQrCode(d.id);
    assert.deepEqual(await usages(P.uid), ["d:favourite", "b:normal", "c:normal", "a:unused"]);
  });

  await test("a scan replacing the same typed account keeps its usage and place", async () => {
    const p = await person("Replace");
    await qr.addPaymentQrCode(p.uid, typed("acb", "55", "x"));
    await qr.addPaymentQrCode(p.uid, typed("sacombank", "0011012345678", "y"));
    await qr.setPaymentQrUsage((await byLabel(p.uid, "y")).id, "favourite");
    await qr.replaceTypedPaymentQr(p.uid, scan(SAMPLE));
    const list = await live(p.uid);
    assert.deepEqual(list.map((x) => [x.label, x.usage, x.source]), [["y", "favourite", "scan"], ["x", "normal", "typed"]]);
  });

  await test("merging people keeps each account's usage", async () => {
    const from = await person("M1");
    const into = await person("M2");
    await qr.addPaymentQrCode(from.uid, typed("momo", "0922222222", "f"));
    await qr.addPaymentQrCode(from.uid, typed("acb", "777", "g"));
    await qr.addPaymentQrCode(into.uid, typed("tpbank", "888", "h"));
    await qr.setPaymentQrUsage((await byLabel(from.uid, "f")).id, "unused");
    await qr.setPaymentQrUsage((await byLabel(from.uid, "g")).id, "favourite");
    await c.mergePeople(from.id, into.id);
    const merged = await usages(into.uid);
    assert.deepEqual([...merged].sort(), ["f:unused", "g:favourite", "h:normal"]);
    assert.equal(merged[0], "g:favourite");
    assert.equal(merged[merged.length - 1], "f:unused");
    await db.undoItem((await db.listUndoItems())[0].id);
    assert.deepEqual(await usages(from.uid), ["g:favourite", "f:unused"]);
  });

  await test("CSV v10 carries usage; v9 files import as normal", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "11");
    const rows = csv.parseCsv(text);
    assert.equal(rows[0][rows[0].length - 2], "payment_qr_usage");
    assert.ok(rows.every((r) => r.length === rows[0].length));
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    const mine = parsed.paymentQr.filter((x) => x.counterpartyUid === P.uid);
    assert.deepEqual(mine.map((x) => `${x.label}:${x.usage}`).sort(), ["a:unused", "b:normal", "c:normal", "d:favourite"]);
    // newer-wins into the same data changes nothing
    const snap = () => JSON.stringify(h.raw().prepare("SELECT uid, usage, sort_order, deleted_at FROM payment_qr_codes ORDER BY uid").all());
    const s1 = snap();
    await qr.importPaymentQr(parsed.paymentQr);
    assert.equal(snap(), s1);
    // a newer file changes the usage
    await qr.importPaymentQr(parsed.paymentQr.map((x) => (x.label === "b" && x.counterpartyUid === P.uid ? { ...x, usage: "favourite", updatedAt: "2099-01-01" } : x)));
    assert.equal((await byLabel(P.uid, "b")).usage, "favourite");
    // version 9: no usage column (nor the debt group column of version 11)
    const v9 = rows
      .map((cells, i) => (i === 0 ? cells.slice(0, -2) : [cells[0] === "11" ? "9" : cells[0], ...cells.slice(1, -2)]))
      .map((cells) => cells.map((x) => `"${x.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v9), "9");
    const p9 = csv.parseIOMoneyCsv(v9);
    assert.deepEqual(p9.invalidRows, []);
    assert.equal(p9.paymentQr.length, parsed.paymentQr.length);
    assert.ok(p9.paymentQr.every((x) => x.usage === "normal"));
    // an empty phone gets back the same usage and order
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    await qr.importPaymentQr(parsed.paymentQr);
    assert.deepEqual(await usages(P.uid), ["d:favourite", "b:normal", "c:normal", "a:unused"]);
    // a bad value in the file is a normal account
    const odd = csv.parseIOMoneyCsv(text.replace(/"unused"(\r?\n|$)/, '"???"$1'));
    assert.deepEqual(odd.invalidRows, []);
    assert.ok(odd.paymentQr.some((x) => x.label === "a" && x.usage === "normal"));
  });

  await test("contacts backup v3 carries usage; v2 reads as normal", async () => {
    const people = await db.listCounterparties();
    const file = JSON.stringify(cb.toContactsBackup(people, await qr.listPaymentQrCodes(), { avatars: new Map(), qr: new Map() }));
    const json = JSON.parse(file);
    assert.equal(json.version, 3);
    const none = (e) => e.map((x) => ({ ...x, files: { avatarUri: null, qrImages: new Map() } }));
    h.freshDb();
    await db.initDb();
    await cb.applyContactsImport(none(await cb.previewContactsImport(file)));
    assert.deepEqual(await usages(P.uid), ["d:favourite", "b:normal", "c:normal", "a:unused"]);
    const v2 = JSON.stringify({ ...json, version: 2, people: json.people.map((p) => ({ ...p, paymentQr: (p.paymentQr || []).map(({ usage, ...rest }) => rest) })) });
    const read = cb.parseContactsBackup(v2);
    const codesRead = read.people.flatMap((p) => p.paymentQr);
    assert.ok(codesRead.length >= 4 && codesRead.every((x) => x.usage === "normal"));
    const bad = JSON.stringify({ ...json, people: json.people.map((p) => ({ ...p, paymentQr: (p.paymentQr || []).map((q) => ({ ...q, usage: 7 })) })) });
    assert.ok(cb.parseContactsBackup(bad).people.flatMap((p) => p.paymentQr).every((x) => x.usage === "normal"));
  });
})();
