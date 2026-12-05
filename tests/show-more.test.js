const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const Module = require("module");
const React = require("react");
const test = (name, fn) => {
  return nodeTest(name, async () => { await fn(); });
};
const load = Module._load;
const slots = [];
let at = 0;
const useState = (init) => {
  const i = at++;
  if (!(i in slots)) slots[i] = init;
  return [slots[i], (v) => (slots[i] = v)];
};
Module._load = function (r, ...rest) {
  if (r === "react") return { ...React, useState };
  if (r === "react-native") return { Pressable: "Pressable", Text: "Text", View: "View" };
  if (r.endsWith("/i18n")) return { t: (k) => k };
  if (r.endsWith("/theme")) return { makeStyles: () => () => ({}), useTheme: () => ({ colors: {} }) };
  if (r.endsWith("icons/Icon")) return { Icon: "Icon" };
  return load.call(this, r, ...rest);
};
const { ShowMoreList } = require(path.join(BUILD, "shared/ui/showMore.js"));
const v = require(path.join(BUILD, "domain/vietqr.js"));
const kids = (n) => (Array.isArray(n) ? n.flatMap(kids) : n && typeof n === "object" ? [n] : []);
function draw(props) {
  at = 0;
  const out = ShowMoreList({ moreText: (c) => `more ${c}`, renderItem: (item, index, last) => ({ row: item, index, last }), ...props });
  const all = kids(out.props.children);
  const rows = all.filter((n) => n.row !== undefined);
  const footer = all.find((n) => n.type === "View");
  const inner = footer ? kids(footer.props.children) : [];
  const buttons = inner.filter((n) => n.type === "View").flatMap((n) => kids(n.props.children)).map((n) => n.props);
  const note = inner.find((n) => n.type === "Text")?.props.children ?? "";
  return { rows, buttons, note };
}
const range = (n) => Array.from({ length: n }, (_, i) => i);
const reset = () => (slots.length = 0);

test("fits: no control, last row known", () => {
  reset();
  for (const n of [0, 1, 3]) {
    const d = draw({ items: range(n), first: 3 });
    assert.equal(d.rows.length, n);
    assert.equal(d.buttons.length, 0);
    if (n) assert.equal(d.rows[n - 1].last, true);
  }
});
test("4 of 3: one tap shows all, then collapses; indexes are the full list's", () => {
  reset();
  let d = draw({ items: range(4), first: 3 });
  assert.deepEqual(d.rows.map((r) => r.index), [0, 1, 2]);
  assert.equal(d.rows[2].last, false);
  assert.deepEqual(d.buttons.map((b) => b.text), ["more 1"]);
  d.buttons[0].onPress();
  d = draw({ items: range(4), first: 3 });
  assert.deepEqual(d.rows.map((r) => r.index), [0, 1, 2, 3]);
  assert.deepEqual(d.buttons.map((b) => b.text), ["Show less"]);
  d.buttons[0].onPress();
  assert.equal(draw({ items: range(4), first: 3 }).rows.length, 3);
});
test("batches reach every row; note counts the hidden ones", () => {
  reset();
  const items = range(750);
  const note = (hidden) => `hidden ${hidden.length}`;
  let d = draw({ items, first: 100, step: 100, note });
  assert.equal(d.note, "hidden 650");
  let taps = 0;
  while (d.buttons[0].text.startsWith("more")) {
    d.buttons[0].onPress();
    taps += 1;
    d = draw({ items, first: 100, step: 100, note });
  }
  assert.equal(taps, 7);
  assert.equal(d.rows.length, 750);
  assert.equal(d.note, "");
});
test("held outside: the caller's count wins", () => {
  reset();
  let shown = 60;
  const props = () => ({ items: range(100), first: 30, step: 30, shown, onShownChange: (c) => (shown = c) });
  assert.equal(draw(props()).rows.length, 60);
  draw(props()).buttons[0].onPress();
  assert.equal(shown, 90);
  shown = 30;
  assert.equal(draw(props()).rows.length, 30);
});
test("holder name: the QR wins, else the contact, nothing for an empty name", () => {
  const blank = { accountName: "", payload: "x" };
  assert.deepEqual(v.withHolderName(blank, " Minh "), { accountName: "Minh", payload: "x" });
  assert.equal(blank.accountName, "");
  const named = { accountName: "NGUYEN VAN A" };
  assert.equal(v.withHolderName(named, "Minh"), named);
  assert.equal(v.withHolderName(blank, "  "), blank);
});
