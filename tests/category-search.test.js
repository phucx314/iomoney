// Searching category pickers: the label as shown and the stored name, without Vietnamese marks,
// each typed word anywhere. Made-up names only.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
require("./support/harness");
const search = require(path.join(BUILD, "shared/search.js"));
const category = require(path.join(BUILD, "domain/category.js"));
const i18n = require(path.join(BUILD, "i18n/index.js"));

test("plain search text: lower case, no marks, single spaces", () => {
  assert.equal(search.plainSearch("  Đổ   XĂNG "), "do xang");
  assert.equal(search.plainSearch("Ăn ngoài"), "an ngoai");
});

test("every typed word must be there, in any order, in any of the texts", () => {
  assert.equal(search.searchMatches("an ngoai", "Ăn ngoài"), true);
  assert.equal(search.searchMatches("ngoai an", "Ăn ngoài"), true);
  assert.equal(search.searchMatches("an xang", "Ăn ngoài"), false);
  assert.equal(search.searchMatches("eating", "Ăn ngoài", "Eating out"), true);
  assert.equal(search.searchMatches("   ", "anything"), true);
  assert.equal(search.searchMatches("x", ""), false);
  // short words: the start of a word only; longer ones anywhere
  assert.equal(search.searchMatches("an", "Xăng xe"), false);
  assert.equal(search.searchMatches("xa", "Xăng xe"), true);
  assert.equal(search.searchMatches("combank", "Vietcombank"), true);
  assert.equal(search.searchMatches("vietcom", "Vietcombank"), true);
  assert.equal(search.searchMatches("an", "Phí (an toàn)"), true);
});

test("categories match their Vietnamese label and their stored name", async () => {
  await i18n.i18n.changeLanguage("vi");
  try {
    assert.equal(category.categoryLabel("Eating out"), "Ăn ngoài");
    assert.equal(category.categoryMatches("an ngoai", "Eating out"), true);
    assert.equal(category.categoryMatches("ĂN", "Eating out"), true);
    assert.equal(category.categoryMatches("eating", "Eating out"), true);
    assert.equal(category.categoryMatches("xang", "Eating out"), false);
    // a category the user made: its own name, marks or not
    assert.equal(category.categoryMatches("tien nha", "Tiền nhà test"), true);
    const found = ["Eating out", "Fuel", "Rent", "Tiền nhà test"].filter((name) => category.categoryMatches("an", name));
    assert.deepEqual(found, ["Eating out"]);
  } finally {
    await i18n.i18n.changeLanguage("en");
  }
});
