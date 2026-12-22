// Bottom tab bar: a wider selected item, the others of one width, and how a label shows when it
// does not fit its item.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const { tabSlots, tabLabelFit, tabLabelFits, tabLabelTravel } = require(path.join(BUILD, "domain/tabBarLayout.js"));

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("the selected item is ratio times as wide as the others, which share one width", () => {
  // 240 = 3 x 53.33 + 1.5 x 53.33.
  const slots = tabSlots(240, 4, 1, 6, 1.5);
  close(slots[0].width, 240 / 4.5);
  close(slots[1].width, (240 / 4.5) * 1.5);
  close(slots[2].width, 240 / 4.5);
  close(slots[3].width, 240 / 4.5);
  close(slots.reduce((sum, slot) => sum + slot.width, 0), 240);
});

test("each item starts after the ones before it", () => {
  const slots = tabSlots(240, 4, 1, 6, 1.5);
  close(slots[0].x, 6);
  close(slots[1].x, 6 + 240 / 4.5);
  close(slots[2].x, 6 + 2.5 * (240 / 4.5));
  close(slots[3].x + slots[3].width, 246);
});

test("the widths depend only on which item is selected", () => {
  const home = tabSlots(240, 4, 0, 6, 1.5).map((slot) => slot.width);
  const notes = tabSlots(240, 4, 3, 6, 1.5).map((slot) => slot.width);
  close(home[0], notes[3]);
  close(home[3], notes[0]);
});

test("with no item selected, or no room, the items are equal", () => {
  tabSlots(240, 4, -1, 6, 1.5).forEach((slot, index) => {
    close(slot.width, 60);
    close(slot.x, 6 + 60 * index);
  });
  assert.deepEqual(tabSlots(0, 2, 1, 6, 1.5), [{ x: 6, width: 0 }, { x: 6, width: 0 }]);
  assert.deepEqual(tabSlots(240, 0, 0, 6, 1.5), []);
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

test("each label fits in its own item's room", () => {
  // The selected item (64 of room) shows a 54 label whole; in 45 of room it is cut.
  assert.deepEqual(tabLabelFits([54, 39], [64, 45], 45, 6, 11, 2), ["whole", "whole"]);
  assert.deepEqual(tabLabelFits([54, 39], [45, 64], 45, 6, 11, 2), ["scroll", "whole"]);
});

test("icons alone go by the narrow room, for every item, whichever is selected", () => {
  // 80 in 42 would be icon alone even though the selected item has 70 of room.
  assert.deepEqual(tabLabelFits([80, 20, 60], [70, 42, 42], 42, 6, 16.5, 2), ["icon", "icon", "icon"]);
  assert.deepEqual(tabLabelFits([80, 20, 60], [46, 70, 46], 46, 6, 16.5, 2), ["scroll", "whole", "scroll"]);
});

test("a cut label moves just far enough for its end to show inside the fade", () => {
  close(tabLabelTravel(60, 52, 6), 20);
  close(tabLabelTravel(30, 52, 6), 0);
});
