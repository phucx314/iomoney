// E-wallets linked to the user's bank accounts and cards: links by id (rename-safe), soft deleted
// with Undo, never wallet to wallet; transfers suggest them; an expense paid from one is recorded on
// it once; warnings follow links with one bell notice per card; backups carry them. Data is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const wl = require(path.join(BUILD, "domain/walletLinks.js"));
const a = require(path.join(BUILD, "domain/accounts.js"));
const db = require(path.join(BUILD, "data/db.js"));
const ar = require(path.join(BUILD, "data/accountRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const today = new Date();
const pad = (n) => String(n).padStart(2, "0");
const todayCsv = `${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`;
const thisMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
const acct = (name, kind, extra = {}) => ({ name, kind, issuer: "", bankId: "", accountNumber: "", last4: "", expiry: "", status: "active", ...extra });
const WALLET = acct("MoMo", "ewallet", { bankId: "momo", accountNumber: "0900000001" });
const BANK = acct("VCB", "bank", { bankId: "vietcombank", accountNumber: "0071000123456" });
const CARD = acct("TP card", "card", { bankId: "tpbank", last4: "1297", expiry: thisMonth });
const idOf = (name) => h.raw().prepare("SELECT id FROM accounts WHERE name = ?").get(name).id;
const balances = async () => Object.fromEntries((await db.listAccountBalances()).map((x) => [x.name, x]));
const liveLinks = () => h.raw().prepare("SELECT COUNT(*) AS n FROM account_links WHERE deleted_at IS NULL").get().n;

test("links: a wallet to the user's bank accounts and cards only; never wallet to wallet, itself, or a closed account", () => {
  assert.equal(wl.canLink(WALLET, BANK), true);
  assert.equal(wl.canLink(WALLET, CARD), true);
  assert.equal(wl.canLink(WALLET, acct("ZaloPay", "ewallet")), false);
  assert.equal(wl.canLink(WALLET, WALLET), false);
  assert.equal(wl.canLink(BANK, CARD), false, "only a wallet links");
  assert.equal(wl.canLink(WALLET, { ...BANK, status: "closed" }), false);
  assert.equal(wl.canLink(WALLET, acct("Cash", "cash")), false);
  const details = (name) => ({ VCB: { name, issuer: "Vietcombank" }, "VCB 2": { name, issuer: "Vietcombank" }, "TP card": { name, issuer: "TPBank" } })[name] ?? { name, issuer: "" };
  assert.equal(wl.shortLinkNames(["VCB", "VCB 2", "TP card", "Old"], details), "Vietcombank, TPBank, Old");
});

test("transfer suggestions: a wallet's linked accounts for the other side, nothing already chosen", () => {
  const linked = (name) => (name === "MoMo" ? ["VCB", "TP card"] : []);
  assert.deepEqual(wl.transferSuggestions("MoMo", "", linked), { side: "to", names: ["VCB", "TP card"] });
  assert.deepEqual(wl.transferSuggestions("MoMo", "VCB", linked), { side: "to", names: ["TP card"] });
  assert.deepEqual(wl.transferSuggestions("VCB", "MoMo", linked), { side: "from", names: ["TP card"] });
  assert.equal(wl.transferSuggestions("VCB", "Cash", linked), null);
});

test("funding: paid from a linked account, the row goes on that account with the wallet in the note", () => {
  const draft = { account: "MoMo", note: "Grab ride", amount: -50000 };
  assert.deepEqual(wl.applyFunding(draft, "VCB", "via MoMo"), { account: "VCB", note: "Grab ride · via MoMo", amount: -50000 });
  assert.equal(wl.applyFunding(draft, "", "via MoMo"), draft, "the wallet's own balance changes nothing");
  const twice = wl.applyFunding(wl.applyFunding(draft, "VCB", "via MoMo"), "TP card", "via MoMo");
  assert.equal(twice.note, "Grab ride · via MoMo");
});

test("warnings follow links: the wallet row shows its linked card; the card keeps one warning with the wallet's plans", () => {
  const accounts = [
    { ...WALLET, linkedTo: ["VCB", "TP card"], linkedBy: [] },
    { ...BANK, status: "active", linkedTo: [], linkedBy: ["MoMo"] },
    { ...CARD, linkedTo: [], linkedBy: ["MoMo"] }
  ];
  assert.deepEqual(wl.walletWarnings(accounts, todayCsv), [{ wallet: "MoMo", account: "TP card", reason: "soon" }]);
  const locked = accounts.map((x) => (x.name === "VCB" ? { ...x, status: "locked" } : x));
  assert.deepEqual(wl.walletWarnings(locked, todayCsv), [{ wallet: "MoMo", account: "VCB", reason: "locked" }], "worst first");
  const plans = [{ id: 1, uid: "s-1", name: "Video Plus", account: "MoMo", status: "active" }];
  const warnings = a.cardWarnings(accounts, plans, todayCsv);
  assert.deepEqual(warnings.map((w) => [w.account.name, w.reason, w.plans.length, w.via]), [["TP card", "soon", 1, ["MoMo"]]]);
});

(async () => {
  h.freshDb();
  await db.initDb();
  await ar.saveAccountDetails(null, BANK);
  await ar.saveAccountDetails(null, CARD);
  await ar.saveAccountDetails(null, acct("ZaloPay", "ewallet", { bankId: "zalopay" }));

  await test("saved links: set, changed, and never to a wallet or itself", async () => {
    await ar.saveAccountDetails(null, WALLET, undefined, undefined, [idOf("VCB"), idOf("TP card"), idOf("ZaloPay")]);
    let all = await balances();
    assert.deepEqual(all.MoMo.linkedTo, ["VCB", "TP card"], "ZaloPay (a wallet) is not linked");
    assert.deepEqual([all.VCB.linkedBy, all["TP card"].linkedBy, all.ZaloPay.linkedBy], [["MoMo"], ["MoMo"], []]);
    await ar.saveAccountDetails(idOf("MoMo"), WALLET, undefined, undefined, [idOf("TP card"), idOf("MoMo")]);
    all = await balances();
    assert.deepEqual([all.MoMo.linkedTo, all.VCB.linkedBy], [["TP card"], []]);
    // Linked again: the old row comes back, no second row.
    await ar.saveAccountDetails(idOf("MoMo"), WALLET, undefined, undefined, [idOf("VCB"), idOf("TP card")]);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM account_links").get().n, 2);
    // Saved without links (undefined): they stay.
    await ar.saveAccountDetails(idOf("MoMo"), WALLET);
    assert.equal(liveLinks(), 2);
  });

  await test("a rename keeps the links (they are by id)", async () => {
    await ar.saveAccountDetails(idOf("VCB"), { ...BANK, name: "Vietcombank main" });
    const all = await balances();
    assert.deepEqual(all.MoMo.linkedTo, ["Vietcombank main", "TP card"]);
    assert.deepEqual(all["Vietcombank main"].linkedBy, ["MoMo"]);
  });

  await test("closing or deleting an account drops its links; Undo brings them back", async () => {
    const closed = await ar.setAccountStatus(idOf("TP card"), "closed");
    assert.equal(closed.links.length, 1);
    assert.deepEqual((await balances()).MoMo.linkedTo, ["Vietcombank main"]);
    await ar.undoAccountChange(idOf("TP card"), closed);
    assert.deepEqual([(await balances()).MoMo.linkedTo, (await balances())["TP card"].status], [["Vietcombank main", "TP card"], "active"]);
    const deleted = await ar.deleteUnusedAccount(idOf("Vietcombank main"));
    assert.equal(deleted.links.length, 1);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM account_links WHERE deleted_at IS NOT NULL").get().n, 1, "soft deleted, not removed");
    assert.deepEqual((await balances()).MoMo.linkedTo, ["TP card"]);
    await ar.undoAccountChange(idOf("Vietcombank main"), deleted);
    assert.deepEqual((await balances()).MoMo.linkedTo, ["Vietcombank main", "TP card"]);
    // A wallet that becomes a bank account loses its links (no bank-to-account links).
    await ar.saveAccountDetails(idOf("ZaloPay"), acct("ZaloPay", "ewallet", { bankId: "zalopay" }), undefined, undefined, [idOf("TP card")]);
    await ar.saveAccountDetails(idOf("ZaloPay"), acct("ZaloPay", "bank"));
    assert.deepEqual((await balances())["TP card"].linkedBy, ["MoMo"]);
  });

  await test("an expense paid from a linked account moves that account once; the wallet does not change", async () => {
    const before = await balances();
    const row = wl.applyFunding({ externalId: null, note: "Grab ride", amount: -50000, category: "Transport", reportGroup: "expense", debtId: null, account: "MoMo", currency: "VND", date: todayCsv, event: "", excludeReport: false, important: false }, "Vietcombank main", "via MoMo");
    await db.createTransactions([row]);
    const after = await balances();
    assert.equal(after.MoMo.currentBalance, before.MoMo.currentBalance);
    assert.equal(after["Vietcombank main"].currentBalance, before["Vietcombank main"].currentBalance - 50000);
    const spent = h.raw().prepare("SELECT COUNT(*) AS n, SUM(amount) AS total FROM transactions WHERE deleted_at IS NULL AND report_group = 'expense'").get();
    assert.deepEqual([spent.n, spent.total], [1, -50000], "counted once in reports");
    assert.equal(h.raw().prepare("SELECT note FROM transactions").get().note, "Grab ride · via MoMo");
  });

  await test("bell: a card expiring behind a wallet's plan is one notice, not one per wallet", async () => {
    const accounts = await db.listAccountBalances();
    const plans = [{ id: 1, uid: "s-1", name: "Video Plus", account: "MoMo", status: "active" }, { id: 2, uid: "s-2", name: "Music", account: "TP card", status: "active" }];
    const warnings = a.cardWarnings(accounts, plans, todayCsv);
    assert.deepEqual(warnings.map((w) => [w.account.name, w.plans.length, w.via]), [["TP card", 2, ["MoMo"]]]);
    const count = () => h.raw().prepare("SELECT COUNT(*) AS n FROM app_notifications").get().n;
    const start = count();
    assert.equal(await ar.notifyCardWarnings(warnings, () => "made-up warning"), 1);
    assert.equal(await ar.notifyCardWarnings(warnings, () => "made-up warning"), 0);
    assert.equal(count(), start + 1);
  });

  await test("backup: links come back by name; an older file without them keeps the links here", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    const wallet = parsed.accountDetails.find((item) => item.name === "MoMo");
    assert.deepEqual(wallet.linkedTo, ["Vietcombank main", "TP card"]);
    assert.equal(parsed.accountDetails.find((item) => item.name === "TP card").linkedTo, undefined, "only wallets carry links");
    h.freshDb();
    await db.initDb();
    const sqlite = await database();
    await ar.importAccountDetailsInside(sqlite, parsed.accountDetails);
    assert.deepEqual((await balances()).MoMo.linkedTo, ["Vietcombank main", "TP card"]);
    // Before 2.35: no linkedTo in the record.
    const { linkedTo: _gone, ...old } = wallet;
    await ar.importAccountDetailsInside(sqlite, [{ ...old, status: "active" }]);
    assert.deepEqual((await balances()).MoMo.linkedTo, ["Vietcombank main", "TP card"]);
    // A file's list replaces the links here.
    await ar.importAccountDetailsInside(sqlite, [{ ...wallet, linkedTo: ["TP card", "Nobody"] }]);
    assert.deepEqual((await balances()).MoMo.linkedTo, ["TP card"]);
  });
})();
