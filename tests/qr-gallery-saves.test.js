// A QR picture is put in the gallery once per content: same QR, amount, note and name -> no new picture.
// Accounts, names and uris are made up.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const q = require(path.join(BUILD, "domain/qrGallerySaves.js"));
const { buildVietQrWithAmount } = require(path.join(BUILD, "domain/vietqr.js"));
const db = require(path.join(BUILD, "data/db.js"));
const test = (name, fn) => nodeTest(name, async () => { await fn(); });

const code = (amount, note, extra = {}) => ({
  bankId: "mb",
  accountNumber: "0001112223",
  accountName: "NGUYEN VAN A",
  payload: buildVietQrWithAmount("970422", "0001112223", amount, note),
  label: [amount ? `${amount} d` : "", note].filter(Boolean).join(" · "),
  imageUri: "",
  ...extra
});

test("the key: the same picture gives the same key, any change in what it shows gives another", () => {
  const key = q.qrSaveKey(code(50000, "A tra no"));
  assert.equal(q.qrSaveKey(code(50000, "A tra no")), key);
  // Five taps on "Open MoMo" for one payment: one key.
  assert.equal(new Set([1, 2, 3, 4, 5].map(() => q.qrSaveKey(code(50000, "A tra no")))).size, 1);
  assert.notEqual(q.qrSaveKey(code(60000, "A tra no")), key);
  assert.notEqual(q.qrSaveKey(code(50000, "A tra no lan 2")), key);
  assert.notEqual(q.qrSaveKey(code(50000, "A tra no", { accountName: "TRAN THI B" })), key);
  assert.notEqual(q.qrSaveKey(code(50000, "A tra no", { label: "other label" })), key);
  // An old screenshot without a QR: its picture is what it shows.
  const old = { ...code(0, ""), payload: "", label: "", imageUri: "file:///made-up/a.png" };
  assert.notEqual(q.qrSaveKey(old), q.qrSaveKey({ ...old, imageUri: "file:///made-up/b.png" }));
  // The slot is the account only.
  assert.equal(q.qrSaveSlot(code(50000, "x")), q.qrSaveSlot(code(1, "y")));
  assert.notEqual(q.qrSaveSlot(code(50000, "x")), q.qrSaveSlot(code(50000, "x", { accountNumber: "999" })));
});

test("found by key; a new amount for the same account replaces quick pay's previous picture", () => {
  const first = { key: q.qrSaveKey(code(50000, "n")), slot: q.qrSaveSlot(code(50000, "n")), uri: "content://made-up/1" };
  const own = { key: q.qrSaveKey({ ...code(0, ""), label: "" }), slot: null, uri: "content://made-up/2" };
  let { saves, replaced } = q.addQrGallerySave([], own);
  ({ saves, replaced } = q.addQrGallerySave(saves, first));
  assert.deepEqual(replaced, []);
  assert.equal(q.findQrGallerySave(saves, first.key).uri, "content://made-up/1");
  assert.equal(q.findQrGallerySave(saves, "nope"), null);

  const second = { key: q.qrSaveKey(code(60000, "n")), slot: first.slot, uri: "content://made-up/3" };
  ({ saves, replaced } = q.addQrGallerySave(saves, second));
  assert.deepEqual(replaced.map((s) => s.uri), ["content://made-up/1"]);
  // The account's own saved picture (not quick pay) is kept.
  assert.deepEqual(saves.map((s) => s.uri), ["content://made-up/3", "content://made-up/2"]);
  assert.deepEqual(q.forgetQrGallerySave(saves, "content://made-up/3").map((s) => s.uri), ["content://made-up/2"]);
});

test("at most the limit are remembered; broken settings read as nothing", () => {
  let saves = [];
  for (let i = 0; i < q.QR_GALLERY_SAVES_LIMIT + 5; i++) saves = q.addQrGallerySave(saves, { key: `k${i}`, slot: null, uri: `content://made-up/${i}` }).saves;
  assert.equal(saves.length, q.QR_GALLERY_SAVES_LIMIT);
  assert.equal(saves[0].key, `k${q.QR_GALLERY_SAVES_LIMIT + 4}`);
  assert.deepEqual(q.parseQrGallerySaves(JSON.stringify(saves)), saves);
  assert.deepEqual(q.parseQrGallerySaves("not json"), []);
  assert.deepEqual(q.parseQrGallerySaves(JSON.stringify([{ key: "a" }, { key: "b", slot: null, uri: "" }, { key: "c", slot: 3, uri: "x" }])), []);
});

(async () => {
  h.freshDb();
  await db.initDb();
  await test("kept in the settings table", async () => {
    const { saves } = q.addQrGallerySave([], { key: q.qrSaveKey(code(50000, "n")), slot: null, uri: "content://made-up/1" });
    await db.setSetting(q.QR_GALLERY_SAVES_SETTING, JSON.stringify(saves));
    assert.deepEqual(q.parseQrGallerySaves(await db.getSetting(q.QR_GALLERY_SAVES_SETTING)), saves);
  });
})();
