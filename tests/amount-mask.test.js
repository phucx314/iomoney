// Hidden totals (Home, Ledger, Debts): every total shows as the same mask, no sign or digits leak.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness"); // format.js reaches the database module (csv): the test SQLite stands in.
const { AMOUNT_MASK, maskAmount, formatSignedVnd, compactVnd } = require(path.join(BUILD, "shared/format.js"));

test("hidden: any amount becomes the same mask, without sign or digits", () => {
  for (const text of [formatSignedVnd(1255000), formatSignedVnd(-26745000), compactVnd(-1100000), "0", ""]) {
    assert.equal(maskAmount(text, true), AMOUNT_MASK);
  }
  assert.doesNotMatch(AMOUNT_MASK, /[0-9+\-−]/);
});

test("shown: the amount is left as it is", () => {
  assert.equal(maskAmount(formatSignedVnd(-26745000), false), formatSignedVnd(-26745000));
  assert.equal(maskAmount("+21tr", false), "+21tr");
});
