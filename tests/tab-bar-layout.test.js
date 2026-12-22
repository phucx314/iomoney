// Bottom tab bar: equal items, and how a label shows when it does not fit its item.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const { tabSlot, tabLabelFit, tabLabelFits, tabLabelTravel } = require(path.join(BUILD, "domain/tabBarLayout.js"));

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("items share the row equally, each starting after the ones before it", () => {
  const first = tabSlot(240, 4, 0, 6);
  const third = tabSlot(240, 4, 2, 6);
  close(first.width, 60);
  close(third.width, 60);
  close(first.x, 6);
  close(third.x, 6 + 120);
});

test("an empty or unmeasured row gives no width", () => {
  assert.deepEqual(tabSlot(0, 4, 1, 6), { x: 6, width: 0 });
  assert.deepEqual(tabSlot(240, 0, 0, 6), { x: 6, width: 0 });
});

test("a label that fits shows whole", () => {
  assert.equal(tabLabelFit(40, 52, 6, 11, 2), "whole");
  assert.equal(tabLabelFit(52, 52, 6, 11, 2), "whole");
});

test("a label too long for its item is cut and scrolls", () => {
  // Made-up widths: a 60 wide label in 52 of room, 40 left between the fades at an 11 font.
  assert.equal(tabLabelFit(60, 52, 6, 11, 2), "scroll");
});

test("when only a few letters would show, the item shows its icon alone", () => {
  // At 1.5 times an 11 font (16.5), 2 em is 33: 42 - 12 = 30 between the fades is less.
  assert.equal(tabLabelFit(80, 42, 6, 16.5, 2), "icon");
  assert.equal(tabLabelFit(80, 46, 6, 16.5, 2), "scroll");
});

test("when one item would show its icon alone, every item does", () => {
  assert.deepEqual(tabLabelFits([80, 20, 60], 42, 6, 16.5, 2), ["icon", "icon", "icon"]);
  assert.deepEqual(tabLabelFits([60, 20], 52, 6, 11, 2), ["scroll", "whole"]);
});

test("a cut label moves just far enough for its end to show inside the fade", () => {
  close(tabLabelTravel(60, 52, 6), 20);
  close(tabLabelTravel(30, 52, 6), 0);
});
