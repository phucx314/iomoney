// The top block of a list (search, tabs, filter) hides after enough travel down and comes back
// after enough travel up, counted from where the scroll last turned; near the top it always shows.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const r = require(path.join(BUILD, "shared/scrollReveal.js"));

const BLOCK = 150;
/** Resting at 300 (below the block), shown. */
const AT_300 = { ...r.REVEAL_START, lastY: 300, turnY: 300 };
/** Scrolls through the offsets one after another; the hidden flag after each. */
function run(offsets, start = AT_300) {
  let state = start;
  return offsets.map((y) => {
    state = r.nextReveal(state, y, BLOCK);
    return state.hidden;
  });
}

test("the travel is one constant between 48 and 64", () => {
  assert.ok(r.REVEAL_TRAVEL >= 48 && r.REVEAL_TRAVEL <= 64);
});

test("near the top the block always shows, however far it went", () => {
  assert.deepEqual(run([40, 80, 120, 149], r.REVEAL_START), [false, false, false, false]);
  // Hidden further down, then back within the block's height: shown again.
  assert.deepEqual(run([400, 500, 100]), [true, true, false]);
});

test("scrolling down hides it only after the travel; jitters change nothing", () => {
  const T = r.REVEAL_TRAVEL;
  // Small moves either way from 300.
  assert.deepEqual(run([310, 305, 312, 308]), [false, false, false, false]);
  assert.deepEqual(run([300 + T - 1, 300 + T + 30]), [false, true]);
});

test("scrolling up brings it back only after the same travel, counted from the turn", () => {
  const T = r.REVEAL_TRAVEL;
  const down = [500, 800];
  assert.deepEqual(run([...down, 800 - T + 1]), [true, true, true]);
  assert.deepEqual(run([...down, 800 - T + 1, 800 - T - 1]), [true, true, true, false]);
});

test("turning down again past the travel hides it again", () => {
  const T = r.REVEAL_TRAVEL;
  const states = run([600, 1000, 900, 880, 880 + T - 1, 880 + T]);
  assert.deepEqual(states, [true, true, false, false, false, true]);
});

test("the back-to-top button shows far down, but not at the end of the list", () => {
  assert.equal(r.showsBackToTop(r.BACK_TO_TOP_AFTER, false), false);
  assert.equal(r.showsBackToTop(r.BACK_TO_TOP_AFTER + 1, false), true);
  assert.equal(r.showsBackToTop(2000, true), false);
});
