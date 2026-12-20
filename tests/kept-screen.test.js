// A kept (parked) page that changed while hidden shows every view when it comes back.
// Bug: a Home card set the Ledger's filter while the Ledger was parked; back on the Ledger the
// Filter button was an empty gap. Android (Fabric) flattens layout-only views, so the page's
// buttons were direct children of KeptScreen's clipping view; views inserted there in the commit
// that un-parks it are inserted while clipping is still on, have no size yet, and stay detached.
// The fix keeps one inner view (never flattened) as the clipping view's only child, so new views
// go inside it. Android itself cannot run here: this checks the views React asks for.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const { BUILD } = require("./support/paths");
const { React, render, waitFor } = require("./support/render");

// Just enough of react-native for KeptScreen: View is the native "RCTView".
const View = (props) => React.createElement("RCTView", props);
const fakeRn = {
  View,
  Keyboard: { dismiss() {} },
  StyleSheet: { create: (styles) => styles, absoluteFillObject: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } }
};
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (request === "react-native" && parent && /keepAlive\.js$/.test(parent.filename)) return fakeRn;
  return load.call(this, request, parent, ...rest);
};
const { KeptScreen } = require(path.join(BUILD, "shared/ui/keepAlive.js"));

/**
 * The Ledger's top: the Filter button turns into a button + reset row once a filter is on. Its
 * root has only layout styles, like the real page's: on Android such a view is flattened away.
 */
function Page({ filtered }) {
  return React.createElement(
    View,
    { style: { flex: 1 } },
    React.createElement(View, { testID: "search" }),
    filtered
      ? React.createElement(View, { testID: "filter-row" }, React.createElement(View, { testID: "filter" }), React.createElement(View, { testID: "reset" }))
      : React.createElement(View, { testID: "filter" })
  );
}
const app = (active, filtered) => React.createElement(KeptScreen, { active }, React.createElement(Page, { filtered }));

const kept = (stop) => stop.tree()[0];
const ids = (node) => [node.props?.testID, ...node.children.flatMap(ids)].filter(Boolean);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test("the clipping view has one child that is never flattened", async () => {
  const stop = render(app(false, false));
  await waitFor(() => kept(stop), "the first commit");
  const parked = kept(stop);
  assert.equal(parked.props.removeClippedSubviews, true, "parked: Android may detach it");
  assert.equal(parked.children.length, 1);
  assert.equal(parked.children[0].props.collapsable, false);
  assert.deepEqual(ids(parked.children[0]), ["search", "filter"]);
  stop();
});

test("changed while parked, then shown: the new views go inside the same inner view", async () => {
  const stop = render(app(false, false));
  await waitFor(() => kept(stop), "the first commit");
  const inner = kept(stop).children[0];

  // A Home card sets the filter: parked, the page does not even render...
  stop.update(app(false, true));
  await settle();
  assert.deepEqual(ids(kept(stop).children[0]), ["search", "filter"]);
  // ...and it all comes in one commit with un-parking (the case that lost the button).
  stop.update(app(true, true));
  await settle();
  const shown = kept(stop);
  assert.equal(shown.props.removeClippedSubviews, false);
  assert.equal(shown.children.length, 1, "only the inner view is a child of the clipping view");
  assert.equal(shown.children[0].tag, inner.tag, "the same inner view, not a new one");
  assert.equal(shown.children[0].props.collapsable, false, "kept as a real view on Android");
  assert.deepEqual(ids(shown.children[0]), ["search", "filter-row", "filter", "reset"]);
  stop();
});

test("usePageShown: false while parked, true when shown (what used to happen on mount follows it)", async () => {
  const { usePageShown } = require(path.join(BUILD, "shared/ui/keepAlive.js"));
  const Probe = () => React.createElement(View, { testID: usePageShown() ? "shown" : "hidden" });
  const page = (active) => React.createElement(KeptScreen, { active }, React.createElement(Probe));
  const probe = (stop) => kept(stop)?.children[0]?.children[0]?.props.testID;
  const stop = render(page(true));
  await waitFor(() => probe(stop), "the first commit");
  assert.equal(probe(stop), "shown");
  stop.update(page(false));
  await waitFor(() => probe(stop) === "hidden", "parked");
  stop.update(page(true));
  await waitFor(() => probe(stop) === "shown", "shown again");
  stop();
  const outside = render(React.createElement(Probe));
  await waitFor(() => outside.tree()[0], "the first commit");
  assert.equal(outside.tree()[0].props.testID, "shown", "outside a kept page: always shown");
  outside();
});

test("parking does not render the page again; only what reads usePageShown updates", async () => {
  const { usePageShown } = require(path.join(BUILD, "shared/ui/keepAlive.js"));
  let pageRenders = 0;
  const Probe = () => React.createElement(View, { testID: usePageShown() ? "shown" : "hidden" });
  // Not memoized, like the Notes page: every render of its parent with a new element renders it.
  const Page = ({ label }) => {
    pageRenders += 1;
    return React.createElement(View, { testID: label }, React.createElement(Probe));
  };
  const page = (active, label) => React.createElement(KeptScreen, { active }, React.createElement(Page, { label }));
  const probe = (stop) => kept(stop)?.children[0]?.children[0]?.children[0]?.props.testID;
  const label = (stop) => kept(stop)?.children[0]?.children[0]?.props.testID;
  const stop = render(page(true, "first"));
  await waitFor(() => probe(stop) === "shown", "the first commit");
  const before = pageRenders;
  stop.update(page(false, "second"));
  await waitFor(() => probe(stop) === "hidden", "parked");
  assert.equal(pageRenders, before, "the page itself did not render on parking");
  assert.equal(label(stop), "first", "it keeps what it last showed");
  stop.update(page(true, "third"));
  await waitFor(() => probe(stop) === "shown", "shown again");
  assert.equal(label(stop), "third", "shown again with the newest props");
  stop();
});
