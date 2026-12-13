// When the app may download (rates, icon pack): automatic only on unmetered Wi-Fi unless allowed on
// mobile data; a tapped download asks on a costly network unless "don't ask again"; large ones always ask.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const p = require(path.join(BUILD, "domain/downloadPolicy.js"));

const wifi = { connected: true, kind: "wifi", metered: false };
const meteredWifi = { connected: true, kind: "wifi", metered: true };
const cellular = { connected: true, kind: "cellular", metered: true };
const unknown = { connected: true, kind: "unknown", metered: false };
const offline = { connected: false, kind: "unknown", metered: false };
const defaults = p.DEFAULT_DOWNLOAD_SETTINGS;
const small = 3000;
const large = p.LARGE_DOWNLOAD_BYTES + 1;

test("defaults: automatic on mobile data off, asking on mobile data on", () => {
  assert.deepEqual(defaults, { autoOnMobile: false, askOnMobile: true });
});

test("automatic downloads: only on unmetered Wi-Fi, unless allowed on mobile data; never large, never offline", () => {
  assert.equal(p.autoDownload(wifi, defaults, small), "go");
  assert.equal(p.autoDownload({ connected: true, kind: "ethernet", metered: false }, defaults, small), "go");
  assert.equal(p.autoDownload(cellular, defaults, small), "skip");
  assert.equal(p.autoDownload(meteredWifi, defaults, small), "skip");
  assert.equal(p.autoDownload(unknown, defaults, small), "skip");
  assert.equal(p.autoDownload(cellular, { ...defaults, autoOnMobile: true }, small), "go");
  assert.equal(p.autoDownload(wifi, defaults, large), "skip");
  assert.equal(p.autoDownload(offline, { ...defaults, autoOnMobile: true }, small), "skip");
  assert.equal(p.autoDownload(wifi, defaults, null), "go");
});

test("tapped downloads: ask on a costly network unless 'don't ask again'; large always asks; offline says so", () => {
  assert.equal(p.manualDownload(wifi, defaults, small), "go");
  assert.equal(p.manualDownload(cellular, defaults, small), "confirm");
  assert.equal(p.manualDownload(meteredWifi, defaults, small), "confirm");
  assert.equal(p.manualDownload(cellular, { ...defaults, askOnMobile: false }, small), "go");
  assert.equal(p.manualDownload(wifi, { ...defaults, askOnMobile: false }, large), "confirm");
  assert.equal(p.manualDownload(cellular, { ...defaults, askOnMobile: false }, large), "confirm");
  assert.equal(p.manualDownload(offline, defaults, small), "offline");
});

test("sizes for the dialog", () => {
  assert.equal(p.sizeText(820), "820 B");
  assert.equal(p.sizeText(36 * 1024), "36 KB");
  assert.equal(p.sizeText(2.4 * 1024 * 1024), "2.4 MB");
});
