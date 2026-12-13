// The Dashboard hero's period chip: a date range as short as it reads clearly. Dates are made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness"); // format.js reaches the database module (csv): the test SQLite stands in.
const { compactRangeLabel } = require(path.join(BUILD, "shared/format.js"));

test("the hero chip's range: the year once, none this year, both across years", () => {
  // This year: no year.
  assert.equal(compactRangeLabel("01/11/2026", "15/12/2026", 2026), "01/11 – 15/12");
  // Another year, both dates in it: the year once.
  assert.equal(compactRangeLabel("01/11/2025", "15/12/2025", 2026), "01/11 – 15/12/2025");
  assert.equal(compactRangeLabel("01/02/2027", "28/02/2027", 2026), "01/02 – 28/02/2027");
  // Across years: both full dates.
  assert.equal(compactRangeLabel("20/12/2025", "10/01/2026", 2026), "20/12/2025 – 10/01/2026");
  // One day.
  assert.equal(compactRangeLabel("07/12/2026", "07/12/2026", 2026), "07/12");
  assert.equal(compactRangeLabel("07/12/2024", "07/12/2024", 2026), "07/12/2024");
  // Not dd/MM/yyyy: shown as given.
  assert.equal(compactRangeLabel("2026-11-01", "15/12/2026", 2026), "2026-11-01 – 15/12/2026");
});
