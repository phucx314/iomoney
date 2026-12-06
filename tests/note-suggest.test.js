// Note suggestions: text matches first, then first-letter matches ("bbxx" -> "bánh bao xá xíu"),
// ignoring case and Vietnamese marks. The notes here are made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const { rankNoteSuggestions: rank, noteInitials } = require(path.join(BUILD, "domain/noteSuggest.js"));

test("first letters of a note: folded, one per word", () => {
  assert.equal(noteInitials("Bánh bao xá xíu"), "bbxx");
  assert.equal(noteInitials("  Đổ xăng,  xe máy "), "dxxm");
  assert.equal(noteInitials(""), "");
});

test("bbxx finds bánh bao xá xíu", () => {
  assert.deepEqual(rank("bbxx", ["Cà phê sữa", "bánh bao xá xíu", "bún bò"]), ["bánh bao xá xíu"]);
  assert.deepEqual(rank("bb", ["Cà phê sữa", "bánh bao xá xíu", "bún bò"]), ["bánh bao xá xíu", "bún bò"]);
});

test("notes containing the text come before first-letter matches; each group most recent first", () => {
  const notes = ["bánh bao", "cơm bb", "bún bò Huế", "xe bbq"];
  // "bb" is in "cơm bb" and "xe bbq"; "bánh bao" and "bún bò Huế" only by first letters.
  assert.deepEqual(rank("bb", notes), ["cơm bb", "xe bbq", "bánh bao", "bún bò Huế"]);
});

test("case and Vietnamese marks are ignored; đ counts as d", () => {
  const notes = ["Đi chợ", "BÁNH MÌ", "đổ xăng"];
  assert.deepEqual(rank("banh", notes), ["BÁNH MÌ"]);
  assert.deepEqual(rank("DI CHO", notes), ["Đi chợ"]);
  assert.deepEqual(rank("dx", notes), ["đổ xăng"]);
  assert.deepEqual(rank("BM", notes), ["BÁNH MÌ"]);
  assert.deepEqual(rank("đc", notes), ["Đi chợ"]);
});

test("a query with spaces, or one letter, is matched as text only", () => {
  const notes = ["bánh bao xá xíu", "bò bít tết"];
  assert.deepEqual(rank("b b", notes), []);
  assert.deepEqual(rank("banh  bao", notes), ["bánh bao xá xíu"]);
  assert.deepEqual(rank("x", notes), ["bánh bao xá xíu"]);
  assert.deepEqual(rank("   ", notes), []);
});

test("no duplicates or empty notes; at most the limit", () => {
  const notes = ["bún bò", "bún bò", "", "  ", "bánh bao", "bột báng"];
  assert.deepEqual(rank("bb", notes), ["bún bò", "bánh bao", "bột báng"]);
  assert.deepEqual(rank("bb", notes, 2), ["bún bò", "bánh bao"]);
  const many = Array.from({ length: 20 }, (_, i) => `bánh bao ${i}`);
  assert.equal(rank("bb", many).length, 8);
});
