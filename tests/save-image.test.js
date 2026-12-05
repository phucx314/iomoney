global.__DEV__ = false;
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const Module = require("module");

let native = { saveImage: async () => undefined };
const rn = {
  View: "View",
  PixelRatio: { get: () => 2.625 },
  Platform: { OS: "android", Version: 34 },
  PermissionsAndroid: { PERMISSIONS: { WRITE_EXTERNAL_STORAGE: "W" }, RESULTS: { GRANTED: "granted", DENIED: "denied", NEVER_ASK_AGAIN: "never_ask_again" }, request: async () => "granted" }
};
const dropped = [];
let capture = async () => "file:///cache/a.png";
// Minimal hooks: slots live as long as the hook, effects run by hand.
const slots = [];
let at = 0;
let effect = null;
const hooks = {
  useState: (init) => {
    const i = at++;
    if (!(i in slots)) slots[i] = init;
    return [slots[i], (v) => (slots[i] = typeof v === "function" ? v(slots[i]) : v)];
  },
  useRef: (init) => {
    const i = at++;
    if (!(i in slots)) slots[i] = { current: init };
    return slots[i];
  },
  useEffect: (fn) => (effect = fn)
};
const load = Module._load;
let cardProps;
Module._load = function (r, ...rest) {
  if (r === "react") return hooks;
  if (r === "react/jsx-runtime") return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
  if (r === "react-native") return rn;
  if (r === "expo") return { requireOptionalNativeModule: () => native };
  if (r.endsWith("application/gallery")) return load.call(this, path.join(BUILD, "application/gallery.js"), ...rest);
  if (r.endsWith("domain/qrImageName")) return load.call(this, path.join(BUILD, "domain/qrImageName.js"), ...rest);
  if (r.endsWith("application/paymentQr")) return { captureQrCard: (x) => capture(x), dropQrCapture: (u) => dropped.push(u), oldQrImageUri: (u) => u };
  if (r.endsWith("/banks")) return load.call(this, path.join(BUILD, "domain/banks.js"), ...rest);
  if (r.endsWith("/i18n")) return { t: (k) => k };
  if (r.endsWith("BankQrCard")) return { BankQrCard: "Card" };
  return load.call(this, r, ...rest);
};
const g = require(path.join(BUILD, "application/gallery.js"));
const { qrImageName } = require(path.join(BUILD, "domain/qrImageName.js"));
const { useSaveQrImage, galleryProblemText } = require(path.join(BUILD, "features/ledger/components/SaveQrImage.js"));
const tick = () => new Promise((r) => setTimeout(r, 5));
const draw = (code) => {
  at = 0;
  return useSaveQrImage(code);
};
const reset = () => {
  slots.length = 0;
  dropped.length = 0;
  rn.Platform.OS = "android";
  rn.Platform.Version = 34;
};
const CODE = { id: 1, payload: "QR", imageUri: "", bankId: "mb", accountNumber: "0123456789", accountName: "A", label: "" };
const test = async (name, fn) => {
  return nodeTest(name, async () => {
    reset();
    await fn();
  });
};
(async () => {
  await test("file names", () => {
    assert.equal(qrImageName(CODE), "IOMoney-QR-MBBank-6789");
    assert.equal(qrImageName({ bankId: "namabank", accountNumber: "12 34.5" }), "IOMoney-QR-NamABank-2345");
    assert.equal(qrImageName({ bankId: null, accountNumber: "" }), "IOMoney-QR");
    assert.equal(qrImageName({ bankId: "momo", accountNumber: "../é" }), "IOMoney-QR-MoMo");
  });
  await test("Android 10+ never asks; 7-9 ask once and tell refused from blocked", async () => {
    let asked = 0;
    rn.PermissionsAndroid.request = async () => (asked++, "denied");
    for (const v of [29, 30, 33, 36]) {
      rn.Platform.Version = v;
      await g.askToSaveToGallery();
    }
    assert.equal(asked, 0);
    rn.Platform.Version = 28;
    await assert.rejects(g.askToSaveToGallery(), (e) => e.problem === "permission");
    rn.PermissionsAndroid.request = async () => "never_ask_again";
    await assert.rejects(g.askToSaveToGallery(), (e) => e.problem === "blocked");
    rn.PermissionsAndroid.request = async () => "granted";
    await g.askToSaveToGallery();
  });
  await test("native errors become readable problems", async () => {
    const problem = async (code) => {
      native.saveImage = async () => {
        throw Object.assign(new Error("x"), { code });
      };
      try {
        await g.saveToGallery("file:///a", "n");
      } catch (e) {
        return e.problem;
      }
    };
    assert.equal(await problem("ERR_GALLERY_SPACE"), "space");
    assert.equal(await problem("ERR_GALLERY_PERMISSION"), "permission");
    assert.equal(await problem("ERR_GALLERY_FAILED"), "failed");
    assert.equal(await problem(undefined), "failed");
    rn.Platform.OS = "ios";
    assert.equal(await problem("ERR_GALLERY_PERMISSION"), "blocked");
    for (const p of ["permission", "blocked", "space", "failed"]) assert.ok(galleryProblemText(p));
  });
  await test("double tap saves once; capture deleted; button goes back", async () => {
    const saved = [];
    native.saveImage = async (...args) => saved.push(args);
    const h = draw(CODE);
    h.save();
    h.save();
    await tick();
    const job = draw(CODE).host.props.job;
    assert.equal(draw(CODE).state, "saving");
    draw(CODE).save();
    job.done("file:///cache/a.png");
    await tick();
    assert.deepEqual(saved, [["file:///cache/a.png", "IOMoney-QR-MBBank-6789", "IOMoney"]]);
    assert.deepEqual(dropped, ["file:///cache/a.png"]);
    assert.equal(draw(CODE).state, "saved");
    assert.equal(draw(CODE).host, null);
    draw(CODE).save();
    await tick();
    assert.equal(saved.length, 1);
  });
  await test("drawing failed: error, nothing saved, can try again", async () => {
    const saved = [];
    native.saveImage = async (...args) => saved.push(args);
    draw(CODE).save();
    await tick();
    draw(CODE).host.props.job.fail();
    await tick();
    assert.deepEqual([draw(CODE).state, draw(CODE).problem, saved.length], ["idle", "failed", 0]);
    draw(CODE).save();
    await tick();
    assert.equal(draw(CODE).state, "saving");
    assert.equal(draw(CODE).problem, null);
  });
  await test("no space: capture still deleted", async () => {
    native.saveImage = async () => {
      throw Object.assign(new Error("x"), { code: "ERR_GALLERY_SPACE" });
    };
    draw(CODE).save();
    await tick();
    draw(CODE).host.props.job.done("file:///c.png");
    await tick();
    assert.equal(draw(CODE).problem, "space");
    assert.deepEqual(dropped, ["file:///c.png"]);
  });
  await test("old picture: the original is saved and never deleted", async () => {
    const saved = [];
    native.saveImage = async (...args) => saved.push(args);
    const old = { ...CODE, payload: "", imageUri: "file:///files/payment-qr/qr-1.jpg" };
    draw(old).save();
    await tick();
    assert.deepEqual(saved, [["file:///files/payment-qr/qr-1.jpg", "IOMoney-QR-MBBank-6789", "IOMoney"]]);
    assert.deepEqual(dropped, []);
  });
  await test("closed while drawing: nothing saved, no message", async () => {
    const saved = [];
    native.saveImage = async (...args) => saved.push(args);
    draw(CODE).save();
    await tick();
    const job = draw(CODE).host.props.job;
    effect()(); // the code changed: cleanup of the old one
    job.fail();
    await tick();
    assert.deepEqual([saved.length, draw(null).problem], [0, null]);
  });
  await test("card: 1080 px wide, captured once, after drawn; failure reported", async () => {
    global.requestAnimationFrame = (f) => setTimeout(f, 0);
    const run = async (act) => {
      slots.length = 0;
      let captures = 0;
      capture = async () => (captures++, "file:///x.png");
      const result = [];
      const job = { code: CODE, done: (u) => result.push(u), fail: () => result.push("fail") };
      draw(CODE).save();
      await tick();
      const Capture = draw(CODE).host.type;
      slots.length = 0;
      at = 0;
      const tree = Capture({ job });
      const cleanup = effect();
      const card = tree.props.children.props.children;
      cardProps = card.props;
      assert.equal(Math.round(card.props.size * 2.625), 1080);
      assert.equal(captures, 0);
      await act(card.props);
      await new Promise((r) => setTimeout(r, 140));
      cleanup();
      return [result, captures];
    };
    assert.deepEqual(await run((p) => p.onDrawn()), [["file:///x.png"], 1]);
    assert.deepEqual(await run((p) => (p.onDrawFailed(), p.onDrawn())), [["fail"], 0]);
    assert.deepEqual(await run(() => undefined), [["fail"], 0].map((x) => x)); // closed before drawn
  });
  await test("old build without the module: no crash, not offered", async () => {
    native = null;
    delete require.cache[path.join(BUILD, "application/gallery.js")];
    const old = require(path.join(BUILD, "application/gallery.js"));
    assert.equal(old.canSaveToGallery, false);
    await assert.rejects(old.saveToGallery("file:///a", "n"), (e) => e.problem === "failed");
  });
})();
