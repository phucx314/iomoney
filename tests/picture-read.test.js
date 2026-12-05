// A picture: QR first, its text only when no QR is usable; the copy is always deleted. Made-up data.
global.__DEV__ = false;
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const SAMPLE = "00020101021138570010A00000072701270006970403011300110123456780208QRIBFTTA53037045802VN63049E6F";

let scan = async () => [];
let reader = { readText: async () => [] };
let readerCalls = 0;
let picked = { canceled: false, assets: [{ uri: "file:///cache/ImagePicker/a.jpg" }] };
let clipboard = "";
const deleted = [];
class FFile {
  constructor(uri) {
    this.uri = uri;
  }
  delete() {
    deleted.push(this.uri);
  }
}
const load = Module._load;
Module._load = function (r, ...rest) {
  if (r === "expo") return { requireOptionalNativeModule: (name) => (name === "TextReader" ? { readText: (uri) => (readerCalls++, reader.readText(uri)) } : null) };
  if (r === "expo-camera") return { scanFromURLAsync: (uri) => scan(uri) };
  if (r === "expo-image-picker") return { launchImageLibraryAsync: async () => picked };
  if (r === "expo-clipboard") return { getStringAsync: async () => clipboard };
  if (r === "expo-file-system") return { File: FFile, Directory: class {}, Paths: { cache: { uri: "file:///cache" }, document: {} } };
  if (/^(expo-|react-native-view-shot)/.test(r)) return {};
  if (r.endsWith("data/paymentQrRepository")) return {};
  return load.call(this, r, ...rest);
};
const app = require(path.join(BUILD, "application/paymentQr.js"));
const test = async (name, fn) => {
  return nodeTest(name, async () => {
    deleted.length = 0;
    readerCalls = 0;
    scan = async () => [];
    reader = { readText: async () => [] };
    await fn();
  });
};
const line = (text, y) => ({ text, x: 0, y, width: 100, height: 20 });

(async () => {
  await test("a usable QR wins: the text is not read", async () => {
    scan = async () => [{ data: SAMPLE }];
    const read = await app.pickQrFromPhotos();
    assert.equal(read.codes.length, 1);
    assert.equal(read.text, null);
    assert.equal(readerCalls, 0);
    assert.deepEqual(deleted, ["file:///cache/ImagePicker/a.jpg"]);
  });
  await test("no QR: the account is read from the text", async () => {
    reader = { readText: async () => [line("Số tài khoản", 0), line("0123456789", 30), line("Vietcombank", 60)] };
    const read = await app.pickQrFromPhotos();
    assert.deepEqual(read.codes, []);
    assert.equal(read.text.accountNumber, "0123456789");
    assert.equal(read.text.bankId, "vietcombank");
    assert.equal(deleted.length, 1);
  });
  await test("a damaged QR: the text is read too", async () => {
    scan = async () => [{ data: SAMPLE.slice(0, -1) + "0" }];
    reader = { readText: async () => [line("STK 0123456789 MB", 0)] };
    const read = await app.pickQrFromPhotos();
    assert.equal(read.codes[0].kind, "damaged");
    assert.equal(read.text.bankId, "mb");
  });
  await test("reader fails: null text, no crash, copy still deleted", async () => {
    reader = { readText: async () => Promise.reject(new Error("model")) };
    const read = await app.pickQrFromPhotos();
    assert.deepEqual(read, { codes: [], text: null, textLoading: false });
    assert.equal(deleted.length, 1);
  });
  await test("scanner missing but text read: the text is used; both failing: the scanner's error", async () => {
    scan = async () => Promise.reject(new Error("ML Kit is not available"));
    reader = { readText: async () => [line("STK 0123456789", 0)] };
    assert.equal((await app.pickQrFromPhotos()).text.accountNumber, "0123456789");
    reader = { readText: async () => Promise.reject(new Error("x")) };
    await assert.rejects(app.pickQrFromPhotos(), (e) => e instanceof app.QrScannerUnavailableError);
    assert.equal(deleted.length, 2);
  });
  await test("camera photo: read, then deleted even when reading throws", async () => {
    reader = { readText: async () => [line("0912345678 MoMo", 0)] };
    const read = await app.readCameraPicture("file:///cache/Camera/p.jpg");
    assert.equal(read.text.bankId, "momo");
    scan = async () => Promise.reject(new Error("boom"));
    reader = { readText: async () => Promise.reject(new Error("x")) };
    await assert.rejects(app.readCameraPicture("file:///cache/Camera/q.jpg"));
    assert.deepEqual(deleted, ["file:///cache/Camera/p.jpg", "file:///cache/Camera/q.jpg"]);
    app.dropCameraPicture("file:///cache/Camera/r.jpg");
    assert.equal(deleted.length, 3);
  });
  await test("cancelled picker: nothing read", async () => {
    picked = { canceled: true };
    assert.equal(await app.pickQrFromPhotos(), null);
    picked = { canceled: false, assets: [{ uri: "file:///cache/ImagePicker/a.jpg" }] };
  });
  await test("copied text", async () => {
    clipboard = "   ";
    assert.equal(await app.readCopiedAccount(), null);
    clipboard = "VCB 0123456789 NGUYEN VAN A";
    const copied = await app.readCopiedAccount();
    assert.deepEqual([copied.bankId, copied.accountNumber, copied.accountName, copied.clear], ["vietcombank", "0123456789", "NGUYEN VAN A", true]);
    clipboard = ["VCB 0123456789", "MB 0987654321"].join("\n");
    assert.equal((await app.readCopiedAccount()).clear, false, "two accounts: the user picks");
    clipboard = "x".repeat(5000) + "\nSTK 0123456789";
    assert.equal((await app.readCopiedAccount()).accountNumber, "", "only the start of a long text is read");
  });
})();
