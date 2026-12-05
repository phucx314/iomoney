// Renders React components in Node with React Native's own renderer (Fabric, shipped in
// node_modules/react-native) and a fake native side that only keeps the tree. Enough to run
// hooks and effects for real: state updates, transitions and passive effects are scheduled the
// way they are on the phone. Nothing is drawn; host elements are plain strings ("RCTView").
const Module = require("module");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const fromRoot = Module.createRequire(path.join(ROOT, "package.json"));

const roots = new Map();
global.nativeFabricUIManager = {
  createNode: (tag, type, root, props, handle) => ({ tag, type, props, children: [], handle }),
  cloneNode: (node) => ({ ...node }),
  cloneNodeWithNewChildren: (node) => ({ ...node, children: [] }),
  cloneNodeWithNewProps: (node, props) => ({ ...node, props: { ...node.props, ...props } }),
  cloneNodeWithNewChildrenAndProps: (node, props) => ({ ...node, children: [], props: { ...node.props, ...props } }),
  appendChild: (parent, child) => parent.children.push(child),
  createChildSet: () => [],
  appendChildToSet: (set, child) => set.push(child),
  completeRoot: (root, set) => roots.set(root, set),
  registerEventHandler() {},
  setNativeProps() {},
  measure() {},
  measureInWindow() {},
  measureLayout() {},
  dispatchCommand() {},
  sendAccessibilityEvent() {},
  findNodeAtPoint() {},
  setIsJSResponder() {},
  unstable_DefaultEventPriority: 32,
  unstable_DiscreteEventPriority: 2,
  unstable_getCurrentEventPriority: () => 32
};

const anyAttribute = new Proxy({}, { get: () => true, has: () => true });
const nativeInterface = {
  ReactNativeViewConfigRegistry: {
    customBubblingEventTypes: {},
    customDirectEventTypes: {},
    get: (name) => ({ uiViewClassName: name, validAttributes: anyAttribute, bubblingEventTypes: {}, directEventTypes: {} })
  },
  UIManager: {},
  RawEventEmitter: { emit() {} },
  ReactFiberErrorDialog: { showErrorDialog: () => true },
  createPublicInstance: (tag, viewConfig, handle) => ({ tag, handle }),
  createPublicRootInstance: () => ({}),
  createPublicTextInstance: () => ({}),
  deepDiffer: () => true,
  deepFreezeAndThrowOnMutationInDev() {},
  flattenStyle: (style) => style,
  getInternalInstanceHandleFromPublicInstance: (instance) => instance.handle,
  getNativeTagFromPublicInstance: (instance) => instance.tag,
  getNodeFromPublicInstance: () => null,
  legacySendAccessibilityEvent() {}
};

const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === "react-native/Libraries/ReactPrivate/ReactNativePrivateInitializeCore") return {};
  if (request === "react-native/Libraries/ReactPrivate/ReactNativePrivateInterface") return nativeInterface;
  return load.call(this, request, ...rest);
};

global.__DEV__ = true;
const React = fromRoot("react");
const Fabric = fromRoot("react-native/Libraries/Renderer/implementations/ReactFabric-dev.js");

let nextRoot = 1;
/**
 * Mounts `element` in a new root; returns a function that unmounts it. Its `tree()` gives the
 * native views as last committed ({ type, props, children }), and `update(element)` renders again.
 */
function render(element) {
  const tag = nextRoot++;
  Fabric.render(element, tag, null, true);
  const stop = () => Fabric.stopSurface(tag);
  stop.tree = () => roots.get(tag) ?? [];
  stop.update = (next) => Fabric.render(next, tag, null, true);
  return stop;
}

/** Waits until `check()` is true (renders, effects and database reads run meanwhile). */
async function waitFor(check, what, timeoutMs = 5000) {
  const until = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

module.exports = { React, render, waitFor };
