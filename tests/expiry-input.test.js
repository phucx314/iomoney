// A card's expiry box formats itself to MM/YY while typing (typeExpiryInput).
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness"); // the accounts domain module comes along; the test SQLite stands in.
const { typeExpiryInput } = require(path.join(BUILD, "shared/expiryInput.js"));
const { parseExpiryInput } = require(path.join(BUILD, "domain/accounts.js"));

/** Types `keys` at the end ("⌫" deletes the last character) and returns every box state. */
function typeKeys(keys, start = "") {
  let text = start;
  const seen = [];
  for (const key of keys) {
    const after = key === "⌫" ? text.slice(0, -1) : text + key;
    const edit = typeExpiryInput(text, after);
    assert.equal(edit.caret, edit.text.length);
    text = edit.text;
    seen.push(text);
  }
  return seen;
}

test("digits become MM/YY as they are typed, and stop there", () => {
  assert.deepEqual(typeKeys([..."122699"]), ["1", "12/", "12/2", "12/26", "12/26", "12/26"]);
});

test("a first digit 2-9 is a month on its own", () => {
  assert.deepEqual(typeKeys([..."427"]), ["04/", "04/2", "04/27"]);
  assert.deepEqual(typeKeys([..."13"]), ["1", "01/3"]);
  assert.deepEqual(typeKeys(["1", "/"]), ["1", "01/"]);
});

test("00 is no month", () => {
  assert.deepEqual(typeKeys([..."009"]), ["0", "0", "09/"]);
});

test("backspace after the slash takes the digit before it too", () => {
  assert.deepEqual(typeKeys(["⌫", "⌫", "⌫"], "12/2"), ["12/", "1", ""]);
});

test("pasting reads the date however it is written", () => {
  for (const pasted of ["12/26", "1226", "12-2026", "12/2026"]) {
    assert.deepEqual(typeExpiryInput("", pasted), { text: "12/26", caret: 5 });
  }
  // Not a date: left as pasted, and saving says so.
  assert.equal(typeExpiryInput("", "13/26").text, "13/26");
  assert.equal(parseExpiryInput("13/26"), null);
});

test("what the box shows is what parseExpiryInput saves", () => {
  assert.equal(parseExpiryInput(typeKeys([..."1226"]).pop()), "2026-12");
  assert.equal(parseExpiryInput(typeKeys([..."427"]).pop()), "2027-04");
});
