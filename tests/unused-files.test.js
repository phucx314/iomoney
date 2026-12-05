const { test: nodeTest } = require("node:test");
const { BUILD, OUT } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const Module = require("module");
const u = require(path.join(BUILD, "shared/unusedFiles.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const OLD = 1700000000000;
const NOW = OLD + 86400000;
const A = `qr-${OLD}-aaaaaa.jpg`;
const OTHER = `qr-${OLD}-bbbbbb.png`;

// application/*.ts over a real folder; File.uri is spelled "file:/..." unlike the stored uris
const ROOT = path.join(OUT, "unused");
fs.rmSync(ROOT, { recursive: true, force: true });
const dir = path.join(ROOT, "payment-qr");
const av = path.join(ROOT, "avatars");
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(av);
class FDir {
  constructor(...p) { this.path = path.join(...p.map((x) => x.path ?? x)); }
  get exists() { return fs.existsSync(this.path); }
  list() { return fs.readdirSync(this.path).map((n) => new FFile(this, n)); }
}
class FFile {
  constructor(d, n) {
    const base = d.path ?? d.replace(/^file:\/*/, "");
    this.path = n ? path.join(base, n) : base;
    this.name = path.basename(this.path);
    this.uri = "file:/" + this.path.replace(/\\/g, "/");
  }
  get exists() { return fs.existsSync(this.path); }
  delete() { fs.unlinkSync(this.path); }
}
const rows = new Map();
let failList = false;
let scan = async () => [];
const repo = {
  listUnreadPaymentQrImages: async () => [...rows.values()].filter((r) => !r.payload && r.image_uri && !r.state),
  listPaymentQrImagesInUse: async () => {
    if (failList) throw new Error("db");
    return [...rows.values()].map((r) => r.image_uri).filter(Boolean);
  },
  convertPaymentQrImage: async (id, d) => Object.assign(rows.get(id), { payload: d.payload, image_uri: "" }),
  markPaymentQrImageUnreadable: async (id) => { rows.get(id).state = "failed"; },
  relinkPaymentQrImage: async (id, uri) => { rows.get(id).image_uri = uri; }
};
const load = Module._load;
Module._load = function (r, ...rest) {
  if (r === "expo-file-system") return { Directory: FDir, File: FFile, Paths: { document: { path: ROOT }, cache: { uri: "file:///cache" } } };
  if (r === "expo-camera") return { scanFromURLAsync: (uri) => scan(uri) };
  if (r === "expo") return { requireOptionalNativeModule: () => null };
  if (/^(expo-|react-native-view-shot)/.test(r)) return {};
  if (r.endsWith("data/paymentQrRepository")) return repo;
  return load.call(this, r, ...rest);
};
global.__DEV__ = false;
const app = require(path.join(BUILD, "application/paymentQr.js"));
const contacts = require(path.join(BUILD, "application/contacts.js"));
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";
const names = { ok: `qr-${OLD}-ok.jpg`, bad: `qr-${OLD}-bad.jpg`, orphan: `qr-${OLD}-orphan.jpg` };

(async () => {
  await test("same file, any spelling: kept", () => {
    const uris = [
      `file:///data/user/0/com.local.iomoney/files/payment-qr/${A}`,
      `file:/data/user/0/x/${A}`,
      `/data/data/x/payment-qr/${A}`,
      `file:///x/payment-qr%2F${A}`,
      `file:///x/${A.replace(/-/g, "%2D")}`,
      `content://p/${A}?w=1`,
      `C:\\x\\${A}`
    ];
    for (const uri of uris) assert.deepEqual(u.unusedFileNames([A, OTHER], [uri], "qr-", NOW), [OTHER], uri);
  });
  await test("unreadable entry or not the app's file: nothing deleted", () => {
    assert.deepEqual(u.unusedFileNames([A, OTHER], ["file:///x/"], "qr-", NOW), []);
    assert.deepEqual(u.unusedFileNames([A, OTHER], [""], "qr-", NOW), []);
    assert.deepEqual(u.unusedFileNames(["me.jpg", `cp-1-${OLD}.jpg`, "qr-notime.jpg"], [], "qr-", NOW), []);
    assert.deepEqual(u.unusedFileNames([A], [], "qr-", NOW), [A]);
  });
  await test("just written: kept; bad percent sequences do not throw", () => {
    assert.deepEqual(u.unusedFileNames([`cp-import-${NOW - 1000}-x.jpg`, `cp-9-${NOW + 99999}.jpg`], [], "cp-", NOW), []);
    assert.equal(u.fileBaseName("file:///x/a%zz.jpg"), "a%zz.jpg");
  });
  await test("conversion: files found by name, unreadable kept, missing not marked, orphan removed", async () => {
    for (const n of Object.values(names)) fs.writeFileSync(path.join(dir, n), "x");
    rows.set(1, { id: 1, image_uri: `file:///data/user/0/old.install/files/payment-qr/${names.ok}` });
    rows.set(2, { id: 2, image_uri: `file:///data/user/0/old.install/files/payment-qr/${names.bad}` });
    rows.set(3, { id: 3, image_uri: `file:///data/user/0/x/payment-qr/qr-${OLD}-gone.jpg` });
    scan = async (uri) => (uri.includes("-ok") ? [{ data: SAMPLE }] : []);
    assert.equal(await app.convertOldPaymentQrImages(), 1);
    assert.equal(rows.get(1).payload, SAMPLE);
    assert.equal(rows.get(2).state, "failed");
    assert.ok(rows.get(2).image_uri.endsWith(names.bad) && !rows.get(2).image_uri.includes("old.install"));
    assert.equal(rows.get(3).state, undefined, "a missing file is not marked");
    assert.deepEqual(fs.readdirSync(dir), [names.bad]);
  });
  await test("in-use list unreadable: nothing deleted", async () => {
    fs.writeFileSync(path.join(dir, names.orphan), "x");
    failList = true;
    await app.tidyOldPaymentQrImages();
    assert.equal(fs.readdirSync(dir).length, 2);
  });
  await test("contact photos: kept whatever the spelling", () => {
    const keep = `cp-1-${OLD}.jpg`;
    for (const n of [keep, `cp-2-${OLD}.jpg`, "profile.jpg"]) fs.writeFileSync(path.join(av, n), "x");
    contacts.pruneContactPhotos([`file:///data/data/elsewhere/avatars/${keep}`]);
    assert.deepEqual(fs.readdirSync(av).sort(), [keep, "profile.jpg"]);
  });
})();
