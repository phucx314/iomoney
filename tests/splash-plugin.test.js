// The Android splash config plugin (modules/splash/app.plugin.js): what it sets in styles.xml and
// colors.xml, the files it writes, that a second run changes nothing, and that Coine stays inside
// the circle Android 12+ masks the splash icon to.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { XML } = require("expo/config-plugins");
const plugin = require("../modules/splash/app.plugin.js");

const { COLOR, LIGHT, DARK, LOGO, BACKGROUND } = plugin.SPLASH;
const RES = path.join(__dirname, "..", "modules", "splash", "res");

// values/styles.xml and colors.xml as Expo's prebuild template writes them (SDK 54).
const TEMPLATE_STYLES = `<resources xmlns:tools="http://schemas.android.com/tools">
  <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
    <item name="android:editTextBackground">@drawable/rn_edit_text_material</item>
    <item name="colorPrimary">@color/colorPrimary</item>
  </style>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowBackground">@drawable/ic_launcher_background</item>
  </style>
</resources>`;
const TEMPLATE_COLORS = `<resources>
  <color name="splashscreen_background">#FFFFFF</color>
  <color name="colorPrimary">#023c69</color>
</resources>`;

const items = (xml, style) => Object.fromEntries(xml.resources.style.find((group) => group.$.name === style).item.map((item) => [item.$.name, item._]));

test("splash plugin: AppTheme's window is the plain color, the splash window has Coine; a second run changes nothing", async () => {
  const once = plugin.setStyles(await XML.parseXMLAsync(TEMPLATE_STYLES));
  assert.equal(items(once, "AppTheme")["android:windowBackground"], `@color/${COLOR}`);
  assert.equal(items(once, "AppTheme")["colorPrimary"], "@color/colorPrimary");
  assert.equal(items(once, "Theme.App.SplashScreen")["android:windowBackground"], `@drawable/${BACKGROUND}`);
  const twice = plugin.setStyles(await XML.parseXMLAsync(XML.format(once)));
  assert.equal(XML.format(twice), XML.format(once));
});

test("splash plugin: the background color, light and dark, set once however often it runs", async () => {
  for (const value of [LIGHT, DARK]) {
    const once = plugin.setColor(await XML.parseXMLAsync(TEMPLATE_COLORS), value);
    const twice = plugin.setColor(await XML.parseXMLAsync(XML.format(once)), value);
    assert.equal(XML.format(twice), XML.format(once));
    const colors = once.resources.color.filter((color) => color.$.name === COLOR);
    assert.deepEqual(colors.map((color) => color._), [value]);
  }
  assert.equal(LIGHT, "#F2F5EC");
  assert.equal(DARK, "#0B1611");
});

test("splash plugin: writes the drawables and values-v31, the same files on a second run", async () => {
  const res = fs.mkdtempSync(path.join(os.tmpdir(), "iomoney-splash-"));
  try {
    await plugin.writeResources(res);
    const snapshot = () =>
      plugin
        .resourceFiles(res)
        .sort()
        .map((file) => [file.replace(/\\/g, "/"), fs.readFileSync(path.join(res, file)).toString("base64")]);
    const first = snapshot();
    await plugin.writeResources(res);
    assert.deepEqual(snapshot(), first);
    const names = first.map(([file]) => file);
    for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) assert.ok(names.includes(`drawable-${density}/${LOGO}.png`), density);
    assert.ok(names.includes(`drawable/${BACKGROUND}.xml`));
    assert.ok(names.includes("values-v31/styles.xml"));
    const v31 = await XML.parseXMLAsync(fs.readFileSync(path.join(res, "values-v31", "styles.xml"), "utf8"));
    assert.deepEqual(items(v31, "Theme.App.SplashScreen"), {
      "android:windowBackground": `@color/${COLOR}`,
      "android:windowSplashScreenBackground": `@color/${COLOR}`,
      "android:windowSplashScreenAnimatedIcon": `@drawable/${LOGO}`
    });
    assert.equal(v31.resources.style.find((group) => group.$.name === "Theme.App.SplashScreen").$.parent, "AppTheme");
    const layers = fs.readFileSync(path.join(res, "drawable", `${BACKGROUND}.xml`), "utf8");
    assert.ok(layers.includes(`@color/${COLOR}`) && layers.includes(`@drawable/${LOGO}`));
  } finally {
    fs.rmSync(res, { recursive: true, force: true });
  }
});

/** A non-interlaced 8-bit RGBA PNG's size and alpha channel. */
function readPng(file) {
  const data = fs.readFileSync(file);
  let at = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (at < data.length) {
    const length = data.readUInt32BE(at);
    const type = data.toString("latin1", at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      assert.equal(body[8], 8, "bit depth");
      assert.equal(body[9], 6, "RGBA");
      assert.equal(body[12], 0, "not interlaced");
    }
    if (type === "IDAT") idat.push(body);
    at += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      }
      pixels[y * stride + x] = value & 0xff;
    }
  }
  return { width, height, alpha: (x, y) => pixels[y * stride + x * 4 + 3] };
}

test("splash plugin: Coine is a 288dp picture at every density, all of it inside the middle 192dp circle", () => {
  for (const [density, scale] of [
    ["mdpi", 1],
    ["hdpi", 1.5],
    ["xhdpi", 2],
    ["xxhdpi", 3],
    ["xxxhdpi", 4]
  ]) {
    const png = readPng(path.join(RES, `drawable-${density}`, `${LOGO}.png`));
    assert.equal(png.width, 288 * scale, density);
    assert.equal(png.height, 288 * scale, density);
    if (density !== "mdpi" && density !== "xhdpi") continue;
    const centre = png.width / 2;
    let drawn = 0;
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        if (png.alpha(x, y) === 0) continue;
        drawn++;
        const r = Math.hypot(x + 0.5 - centre, y + 0.5 - centre) / scale;
        assert.ok(r <= 96, `${density}: a drawn pixel ${r.toFixed(1)}dp from the centre`);
      }
    }
    // Most of the circle is Coine, not a speck.
    assert.ok(drawn > Math.PI * (60 * scale) ** 2, `${density}: ${drawn} pixels drawn`);
  }
});
