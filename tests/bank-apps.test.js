// Banking apps quick pay can open: the list, which are installed, and the launch steps in order.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { BUILD } = require("./support/paths");
const a = require(path.join(BUILD, "domain/bankApps.js"));
const { findBank } = require(path.join(BUILD, "domain/banks.js"));

test("the list: unique ids and packages, known logos, the same packages as the manifest's <queries>", () => {
  const ids = a.BANK_APPS.map((app) => app.id);
  const packages = a.BANK_APPS.map((app) => app.androidPackage);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(packages).size, packages.length);
  for (const app of a.BANK_APPS) {
    assert.match(app.androidPackage, /^[A-Za-z][\w]*(\.[A-Za-z][\w]*)+$/, app.id);
    assert.ok(app.name && app.short, app.id);
    if (app.bankId) assert.ok(findBank(app.bankId), `${app.id}: ${app.bankId} is in banks.ts`);
  }
  for (const id of ["vcb", "mb", "tcb", "bidv", "icb", "acb", "tpb", "vpb", "stb", "vba", "momo", "zalopay", "cake", "timo", "vib", "hdb", "shb", "ocb", "msb", "seab", "lpb", "eib", "nab", "shinhan"]) assert.ok(a.findBankApp(id), id);
  const manifest = fs.readFileSync(path.join(__dirname, "../modules/app-launcher/android/src/main/AndroidManifest.xml"), "utf8");
  assert.deepEqual([...manifest.matchAll(/<package android:name="([^"]+)"/g)].map((match) => match[1]), packages);
  // <queries> only: no permission (QUERY_ALL_PACKAGES or any other).
  assert.ok(!/<uses-permission/.test(manifest));
});

test("only installed apps are offered; chosen ones keep their order", () => {
  const onPhone = new Set(["com.mbmobile", "com.mservice.momotransfer", "com.VCB"]);
  const installed = a.installedBankApps((pkg) => onPhone.has(pkg));
  assert.deepEqual(installed.map((app) => app.id), ["vcb", "mb", "momo"]);
  assert.deepEqual(a.chosenBankApps(["momo", "tcb", "mb", "nope"], installed).map((app) => app.id), ["momo", "mb"]);
  assert.deepEqual(a.installedBankApps(() => false), []);
});

test("the row remembers the two apps opened last, latest first", () => {
  assert.equal(a.BANK_APP_ROW_LIMIT, 2);
  assert.deepEqual(a.rememberBankApp([], "momo"), ["momo"]);
  assert.deepEqual(a.rememberBankApp(["momo"], "tcb"), ["tcb", "momo"]);
  // A third app pushes out the one opened longest ago; it never grows.
  assert.deepEqual(a.rememberBankApp(["tcb", "momo"], "mb"), ["mb", "tcb"]);
  // Opening the second one moves it to the front.
  assert.deepEqual(a.rememberBankApp(["mb", "tcb"], "tcb"), ["tcb", "mb"]);
  assert.deepEqual(a.rememberBankApp(["tcb", "mb"], "tcb"), ["tcb", "mb"]);
});

test("Settings: an app just ticked goes first, at most two", () => {
  assert.deepEqual(a.chooseBankApps([], ["mb"]), ["mb"]);
  assert.deepEqual(a.chooseBankApps(["mb"], ["mb", "vcb"]), ["vcb", "mb"]);
  assert.deepEqual(a.chooseBankApps(["vcb", "mb"], ["vcb", "mb", "momo"]), ["momo", "vcb"]);
  assert.deepEqual(a.chooseBankApps(["vcb", "mb"], ["mb"]), ["mb"]);
  assert.deepEqual(a.chooseBankApps(["vcb", "mb"], []), []);
});

test("short names fit a button: at most 8 characters", () => {
  for (const app of a.BANK_APPS) assert.ok(app.short.length <= 8, `${app.id}: ${app.short}`);
  assert.equal(a.findBankApp("tcb").short, "TCB");
  assert.equal(a.findBankApp("stb").short, "STB");
  assert.equal(a.findBankApp("vcb").short, "VCB");
  assert.equal(a.findBankApp("icb").short, "VTB");
});

const mocked = (overrides = {}) => {
  const calls = [];
  const steps = {
    isInstalled: (pkg) => (calls.push(`installed?${pkg}`), true),
    saveImage: async () => (calls.push("save"), "content://media/external/images/media/7"),
    copyNote: async () => void calls.push("copy"),
    launch: (pkg) => (calls.push(`launch:${pkg}`), true),
    ...overrides(calls)
  };
  return { calls, steps };
};
const mb = () => a.findBankApp("mb");

test("save the QR, then copy the note, then open the app", async () => {
  const { calls, steps } = mocked(() => ({}));
  assert.equal(await a.launchBankApp(mb(), steps), "opened");
  assert.deepEqual(calls, ["installed?com.mbmobile", "save", "copy", "launch:com.mbmobile"]);
});

test("not installed: nothing saved or copied; not saved: the app is not opened; a failed start is reported", async () => {
  let run = mocked((calls) => ({ isInstalled: (pkg) => (calls.push(`installed?${pkg}`), false) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "not_installed");
  assert.deepEqual(run.calls, ["installed?com.mbmobile"]);

  run = mocked((calls) => ({ saveImage: async () => (calls.push("save"), null) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "not_saved");
  assert.deepEqual(run.calls, ["installed?com.mbmobile", "save"]);

  run = mocked((calls) => ({ launch: (pkg) => (calls.push(`launch:${pkg}`), false) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "failed");
  assert.deepEqual(run.calls, ["installed?com.mbmobile", "save", "copy", "launch:com.mbmobile"]);
});

test("a picture sent to the app (where turned on) instead of starting it; otherwise started as before", async () => {
  let run = mocked((calls) => ({ share: async (app, uri) => (calls.push(`share:${app.id}:${uri}`), true) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "shared");
  assert.deepEqual(run.calls, ["installed?com.mbmobile", "save", "copy", "share:mb:content://media/external/images/media/7"]);

  run = mocked((calls) => ({ share: async () => (calls.push("share"), false) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "opened");
  assert.deepEqual(run.calls, ["installed?com.mbmobile", "save", "copy", "share", "launch:com.mbmobile"]);

  // No picture place known (no QR, or a build that cannot tell): only started.
  run = mocked((calls) => ({ saveImage: async () => (calls.push("save"), ""), share: async () => (calls.push("share"), true) }));
  assert.equal(await a.launchBankApp(mb(), run.steps), "opened");
  assert.deepEqual(run.calls, ["installed?com.mbmobile", "save", "copy", "launch:com.mbmobile"]);
});

test("the QR picture is sent by default only to Techcombank, MoMo and Zalopay", () => {
  const byDefault = a.BANK_APPS.filter((app) => a.sharesQr(app, {})).map((app) => [app.id, app.androidPackage]);
  assert.deepEqual(byDefault, [
    ["tcb", "vn.com.techcombank.bb.app"],
    ["momo", "com.mservice.momotransfer"],
    ["zalopay", "vn.com.vng.zalopay"]
  ]);
});

test("sending the picture: the stored choice, off as well as on, else the app's default", () => {
  const tcb = a.findBankApp("tcb");
  const stb = a.findBankApp("stb");
  // No stored value: the flag.
  assert.equal(a.sharesQr(tcb, {}), true);
  assert.equal(a.sharesQr(stb, {}), false);
  // Stored off: off, even by default on.
  assert.equal(a.sharesQr(tcb, { tcb: false }), false);
  // Stored on: on, even without the flag.
  assert.equal(a.sharesQr(stb, { stb: true }), true);
  assert.equal(a.sharesQr(tcb, { tcb: true }), true);
  // Another app's choice changes nothing.
  assert.equal(a.sharesQr(tcb, { momo: false }), true);
});

test("stored choices: the object kept as is; 2.22.1's list of ids turned on; anything else dropped", () => {
  assert.deepEqual(a.parseShareQrChoices('{"tcb":false,"stb":true}'), { tcb: false, stb: true });
  assert.deepEqual(a.parseShareQrChoices('["stb","momo",3]'), { stb: true, momo: true });
  assert.deepEqual(a.parseShareQrChoices('{"tcb":"no","momo":false}'), { momo: false });
  for (const raw of [null, undefined, "", "not json", "7", "null"]) assert.deepEqual(a.parseShareQrChoices(raw), {});
  // Round trip: turning off a default app sticks.
  const stored = JSON.stringify({ ...a.parseShareQrChoices(null), tcb: false });
  assert.equal(a.sharesQr(a.findBankApp("tcb"), a.parseShareQrChoices(stored)), false);
});

test("the picture is sent only when on, in the gallery, and the app takes a picture; otherwise started", () => {
  const uri = "content://media/external/images/media/7";
  const takes = "com.example.bank.ShareActivity";
  assert.equal(a.canShareQr(true, uri, takes), true);
  assert.equal(a.canShareQr(false, uri, takes), false);
  // Another version of the app that takes no picture, or a build that cannot ask.
  assert.equal(a.canShareQr(true, uri, null), false);
  assert.equal(a.canShareQr(true, uri, undefined), false);
  // Not in the gallery, or a file path another app cannot be let read.
  assert.equal(a.canShareQr(true, "", takes), false);
  assert.equal(a.canShareQr(true, "file:///sdcard/Pictures/qr.png", takes), false);
});

test("Play Store links: the store app, then the web page", () => {
  assert.deepEqual(a.storeLinks("com.mbmobile"), {
    market: "market://details?id=com.mbmobile",
    web: "https://play.google.com/store/apps/details?id=com.mbmobile"
  });
});

test("the QR picture is not sent into the payee's own wallet where it refuses its own QR (MoMo only for now)", () => {
  const momo = a.findBankApp("momo");
  const tcb = a.findBankApp("tcb");
  const zalopay = a.findBankApp("zalopay");
  assert.deepEqual(a.WALLETS_REFUSING_OWN_QR, ["momo"]);
  // A MoMo wallet paid from MoMo: only started.
  assert.equal(a.qrSuitsApp(momo, "momo"), false);
  // The same QR into a bank app, and a bank account into MoMo: sent.
  assert.equal(a.qrSuitsApp(tcb, "momo"), true);
  assert.equal(a.qrSuitsApp(momo, "techcombank"), true);
  // Zalopay to a Zalopay wallet: unchanged until seen on a phone.
  assert.equal(a.qrSuitsApp(zalopay, "zalopay"), true);
  // No payee bank known, or an app without a bank: unchanged.
  assert.equal(a.qrSuitsApp(momo, null), true);
  assert.equal(a.qrSuitsApp({ bankId: null }, null), true);
});
