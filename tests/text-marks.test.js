// Room for Vietnamese marks in tight line boxes: padding inside the Text, margins that give it back.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const { markRoomFor, MARK_ABOVE, MARK_BELOW, NATURAL_LINE } = require(path.join(BUILD, "domain/textMarks.js"));

test("no lineHeight: room for the marks past the font's own line, the layout unchanged", () => {
  const room = markRoomFor(14, undefined, 1);
  assert.equal(room.paddingTop, Math.ceil(14 * MARK_ABOVE));
  assert.equal(room.paddingBottom, Math.ceil(14 * MARK_BELOW));
  assert.equal(room.marginTop, -room.paddingTop);
  assert.equal(room.marginBottom, -room.paddingBottom);
});

test("a taller lineHeight already gives room each side: only the rest is added", () => {
  const lead = (19 - 14 * NATURAL_LINE) / 2;
  const room = markRoomFor(14, 19, 1);
  assert.equal(room.paddingTop, Math.ceil(14 * MARK_ABOVE - lead));
  assert.equal(room.paddingBottom, Math.ceil(14 * MARK_BELOW - lead));
  // A line box with room enough needs nothing.
  assert.deepEqual(markRoomFor(10, 30, 1), { paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0 });
});

test("the style's own margins are kept, less the room", () => {
  const room = markRoomFor(12, 17, 1, { top: 4, bottom: 8 });
  assert.equal(room.marginTop, 4 - room.paddingTop);
  assert.equal(room.marginBottom, 8 - room.paddingBottom);
});

test("a larger system font needs more room (padding in dp does not grow with it)", () => {
  const normal = markRoomFor(11, 14, 1);
  const large = markRoomFor(11, 14, 1.5);
  assert.ok(large.paddingTop > normal.paddingTop);
  assert.equal(large.paddingTop, Math.ceil((11 * MARK_ABOVE - (14 - 11 * NATURAL_LINE) / 2) * 1.5));
});

test("enough for the font's stacked tones: Bricolage ExtraBold 'Ể' tops at 1.158em, ascent 0.93em; 'ỵ' at -0.393em, descent -0.27em", () => {
  assert.ok(0.93 + MARK_ABOVE >= 1.158);
  assert.ok(0.27 + MARK_BELOW >= 0.393);
});
