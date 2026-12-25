// The hero art's animations wait for its page: Home stays mounted while another tab shows
// (KeptScreen), wrapped in <AmbienceShown value={active}>. Hidden, the pieces stop once the
// switch is over (at once on web); shown again, they start only once the tab switch is over.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const { BUILD } = require("./support/paths");
const { React, render, waitFor } = require("./support/render");

// engine.js only needs these from its imports for useAmbienceSettled.
const fakes = {
  "react-native": { AccessibilityInfo: {}, AppState: { currentState: "active" }, Platform: { OS: "android" } },
  "react-native-reanimated": { useReducedMotion: () => false },
  "../ThemeProvider": { useThemeController: () => ({ animationsEnabled: true }) }
};
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (parent && /ambience[\\/]engine\.js$/.test(parent.filename) && request in fakes) return fakes[request];
  return load.call(this, request, parent, ...rest);
};
const { AmbienceShown, useAmbienceSettled } = require(path.join(BUILD, "theme/ambience/engine.js"));

function Art() {
  return React.createElement("RCTView", { testID: useAmbienceSettled() ? "moving" : "still" });
}
const app = (shown) => React.createElement(AmbienceShown, { value: shown }, React.createElement(Art));
const state = (stop) => stop.tree()[0]?.props.testID;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("shown: still at first, moving once the tab switch is over", async () => {
  const stop = render(app(true));
  await waitFor(() => state(stop), "the first commit");
  assert.equal(state(stop), "still", "the first frames draw the still art");
  await wait(200);
  assert.equal(state(stop), "still", "not yet during the tab bar's slide (220 ms)");
  await waitFor(() => state(stop) === "moving", "the start", 2000);
  stop();
});

test("hidden: stops once the switch is over, and waits again when shown", async () => {
  const stop = render(app(true));
  await waitFor(() => state(stop) === "moving", "the start", 2000);
  stop.update(app(false));
  await wait(150);
  assert.equal(state(stop), "moving", "not during the tab bar's slide: the hidden page stays attached and redrawing it costs frames");
  await waitFor(() => state(stop) === "still", "the stop", 1000);
  stop.update(app(true));
  await wait(150);
  assert.equal(state(stop), "still", "back on the page: still during the switch");
  await waitFor(() => state(stop) === "moving", "the start again", 2000);
  stop();
});

test("hidden again before it started: it never starts", async () => {
  const stop = render(app(true));
  await waitFor(() => state(stop), "the first commit");
  await wait(100);
  stop.update(app(false));
  await wait(600);
  assert.equal(state(stop), "still");
  stop();
});

test("outside any page wrapper the art counts as shown", async () => {
  const stop = render(React.createElement(Art));
  await waitFor(() => state(stop) === "moving", "the start", 2000);
  stop();
});

test("hidden and back before the stop: the pieces never stopped", async () => {
  const stop = render(app(true));
  await waitFor(() => state(stop) === "moving", "the start", 2000);
  stop.update(app(false));
  await wait(100);
  stop.update(app(true));
  await wait(500);
  assert.equal(state(stop), "moving");
  stop();
});

test("web: hidden, the pieces stop at once (they move on the JS thread there)", async () => {
  fakes["react-native"].Platform.OS = "web";
  try {
    const stop = render(app(true));
    await waitFor(() => state(stop) === "moving", "the start", 2000);
    stop.update(app(false));
    await waitFor(() => state(stop) === "still", "the stop", 100);
    stop();
  } finally {
    fakes["react-native"].Platform.OS = "android";
  }
});
