// Home's card art: showing or hiding Home re-renders MovingArt (it follows the page), and those
// renders must not render the Svg and its pieces again unless what is drawn changes (the pieces
// start or stop). On Android any prop update that reaches an Svg element makes react-native-svg
// throw the whole drawing away and draw it again in software, on the UI thread.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const { BUILD } = require("./support/paths");
const { React, render, waitFor } = require("./support/render");

// Renders of the Svg and of a piece drawn in it.
const renders = { svg: 0, piece: 0 };

const Shown = React.createContext(true);
const engine = { running: false };
const fakes = {
  "react-native": { View: (props) => React.createElement("RCTView", props) },
  "react-native-svg": {
    __esModule: true,
    default: ({ children, ...props }) => {
      renders.svg += 1;
      return React.createElement("RNSVGSvgView", props, children);
    }
  },
  "./engine": {
    useAmbienceSettled: () => React.useContext(Shown),
    useAmbienceRunning: () => engine.running
  }
};
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (parent && /ambience[\\/]movingArt\.js$/.test(parent.filename) && request in fakes) return fakes[request];
  return load.call(this, request, parent, ...rest);
};
const { MovingArt, artOverlay } = require(path.join(BUILD, "theme/ambience/movingArt.js"));

const Flake = artOverlay(
  () => React.createElement("RCTView", { testID: "flake-moving" }),
  () => {
    renders.piece += 1;
    return React.createElement("RNSVGCircle", { r: 2 });
  }
);
// The art component (a theme's HeroArt): rendered once, as Home does not re-render on a switch.
function HeroArt() {
  return React.createElement(MovingArt, { width: 300, height: 160 }, React.createElement("RNSVGPath", { d: "M0 0" }), React.createElement(Flake));
}
const art = React.createElement(HeroArt);
const page = (shown) => React.createElement(Shown.Provider, { value: shown }, art);
const flat = (nodes) => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);
const types = (stop) => flat(stop.tree()).map((node) => node.type);

test("animations off: showing and hiding the page do not render the art again", async () => {
  engine.running = false;
  const stop = render(page(true));
  await waitFor(() => types(stop).includes("RNSVGCircle"), "the still art");
  renders.svg = 0;
  renders.piece = 0;
  for (const shown of [false, true, false, true]) {
    stop.update(page(shown));
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.deepEqual(renders, { svg: 0, piece: 0 }, "the Svg and its still pieces were not rendered again");
  assert.ok(types(stop).includes("RNSVGCircle"), "the flake is still drawn in place");
  stop();
});

test("animations on: starting draws the pieces over the art, and stopping puts them back", async () => {
  engine.running = true;
  const stop = render(page(false));
  await waitFor(() => types(stop).includes("RNSVGCircle"), "the still art");
  stop.update(page(true));
  await waitFor(() => types(stop).includes("RCTView") && flat(stop.tree()).some((node) => node.props?.testID === "flake-moving"), "the moving flake");
  assert.ok(!types(stop).includes("RNSVGCircle"), "running: the still flake leaves the Svg");
  stop.update(page(false));
  await waitFor(() => types(stop).includes("RNSVGCircle"), "the still flake again");
  stop();
  engine.running = false;
});
