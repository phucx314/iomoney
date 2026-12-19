// Bottom tab bar widths: the selected label fits inside its highlight, the others share the rest.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const { tabItemWidths, tabHighlight } = require(path.join(BUILD, "domain/tabBarLayout.js"));

const ROOM = { selectedPad: 14, otherPad: 8, min: 40 };
const sum = (widths) => widths.reduce((total, width) => total + width, 0);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("everything fits: the widths fill the row, the selected label has its room each side", () => {
  // Made-up label widths at 360dp: a long first label, two short ones, a middle one.
  const labels = [56, 16, 16, 42];
  for (let selected = 0; selected < labels.length; selected++) {
    const widths = tabItemWidths(240, labels, selected, ROOM);
    close(sum(widths), 240);
    assert.ok(widths[selected] >= labels[selected] + 2 * ROOM.selectedPad);
    widths.forEach((width, index) => assert.ok(width >= labels[index] + 2 * ROOM.otherPad));
  }
});

test("the selected item is the widest it needs; the leftover is shared evenly", () => {
  const widths = tabItemWidths(240, [56, 30, 30, 42], 0, ROOM);
  const extra = (240 - (84 + 46 + 46 + 58)) / 4;
  close(widths[0], 84 + extra);
  close(widths[1], 46 + extra);
  close(widths[2], 46 + extra);
  close(widths[3], 58 + extra);
  // A label shorter than the minimum: its item is the minimum, plus the same share.
  const short = tabItemWidths(240, [56, 16, 16, 42], 0, ROOM);
  close(short[1], ROOM.min + (240 - (84 + 40 + 40 + 58)) / 4);
});

test("too little room: the selected label keeps its room, the longest other label gives way first", () => {
  const labels = [60, 30, 30, 90];
  const widths = tabItemWidths(240, labels, 0, ROOM);
  close(sum(widths), 240);
  assert.equal(widths[0], 60 + 28);
  assert.equal(widths[1], 30 + 16);
  assert.equal(widths[2], 30 + 16);
  close(widths[3], 240 - 88 - 46 - 46);
  assert.ok(widths[3] < labels[3] + 16);
});

test("far too little room: the others stop at their minimum and the selected one is cut", () => {
  const widths = tabItemWidths(200, [150, 60, 60, 60], 0, ROOM);
  assert.deepEqual(widths.slice(1), [40, 40, 40]);
  assert.equal(widths[0], 80);
});

test("no row yet: nothing to lay out", () => {
  assert.deepEqual(tabItemWidths(0, [10, 10], 0, ROOM), [0, 0]);
  assert.deepEqual(tabItemWidths(100, [], 0, ROOM), []);
});

test("the highlight starts after the items before the selected one", () => {
  assert.deepEqual(tabHighlight([80, 50, 50, 60], 2, 6), { x: 6 + 80 + 50, width: 50 });
  assert.deepEqual(tabHighlight([80, 50, 50, 60], 0, 6), { x: 6, width: 80 });
});

test("the selected item is at least as wide as its highlight is tall (its round ends)", () => {
  const widths = tabItemWidths(240, [10, 30, 30, 30], 0, { ...ROOM, selectedMin: 50 });
  assert.ok(widths[0] >= 50);
  close(sum(widths), 240);
  // Without it, a short label's item may be narrower.
  assert.ok(tabItemWidths(400, [10, 30, 30, 30], 0, ROOM)[0] - tabItemWidths(400, [10, 30, 30, 30], 0, { ...ROOM, selectedMin: 50 })[0] < 0);
});
