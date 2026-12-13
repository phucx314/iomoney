// The network check: NetInfo never pings Google (reachability off), and its state becomes the
// download policy's: Wi-Fi or mobile data, metered from the phone. Made-up states; no network.
const { test } = require("node:test");
const { BUILD, ROOT } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const n = require(path.join(BUILD, "application/netInfoConfig.js"));

test("reachability checks are off, and so is reading the Wi-Fi name", () => {
  assert.equal(n.NETINFO_CONFIG.reachabilityShouldRun(), false);
  assert.equal(n.NETINFO_CONFIG.shouldFetchWiFiSSID, false);
  assert.equal(n.NETINFO_CONFIG.useNativeReachability, false);
});

test("NetInfo is configured before it is asked, and at app start", () => {
  const source = fs.readFileSync(path.join(ROOT || path.join(__dirname, ".."), "src/application/networkState.ts"), "utf8");
  const configure = source.indexOf("NetInfo.configure(NETINFO_CONFIG)");
  const fetch = source.indexOf("NetInfo.fetch()");
  assert.ok(configure > 0 && fetch > configure);
  assert.ok(/configureNetInfo\(\);\s*\n\s*try/.test(source));
  const app = fs.readFileSync(path.join(ROOT || path.join(__dirname, ".."), "src/application/IOMoneyApp.tsx"), "utf8");
  assert.ok(/^configureNetInfo\(\);$/m.test(app));
});

test("the phone's state as the policy reads it", () => {
  assert.deepEqual(n.toNetworkState({ type: "wifi", isConnected: true, details: { isConnectionExpensive: false } }), { connected: true, kind: "wifi", metered: false });
  assert.deepEqual(n.toNetworkState({ type: "wifi", isConnected: true, details: { isConnectionExpensive: true } }), { connected: true, kind: "wifi", metered: true });
  assert.deepEqual(n.toNetworkState({ type: "cellular", isConnected: true, details: { isConnectionExpensive: true } }), { connected: true, kind: "cellular", metered: true });
  assert.deepEqual(n.toNetworkState({ type: "cellular", isConnected: true, details: null }), { connected: true, kind: "cellular", metered: true });
  assert.deepEqual(n.toNetworkState({ type: "ethernet", isConnected: true, details: {} }), { connected: true, kind: "ethernet", metered: false });
  assert.deepEqual(n.toNetworkState({ type: "none", isConnected: false, details: null }), { connected: false, kind: "unknown", metered: true });
  assert.deepEqual(n.toNetworkState({ type: "vpn", isConnected: true, details: {} }), { connected: true, kind: "other", metered: true });
  assert.equal(n.toNetworkState({ type: "wifi", isConnected: null, details: null }).connected, false);
});
