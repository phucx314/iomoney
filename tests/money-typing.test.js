// Amount boxes group thousands while typing (typeMoneyInput) and read amounts back (parseMoneyInput).
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness"); // moneyInput reaches i18n, which reaches the settings database.
const { typeMoneyInput, parseMoneyInput, formatMoneyInput } = require(path.join(BUILD, "shared/moneyInput.js"));

/** Types `keys` one by one at the caret, as a keyboard would, and returns each box state. */
function typeKeys(start, caret, keys, options) {
  let text = start;
  let at = caret;
  const seen = [];
  for (const key of keys) {
    const after = key === "⌫" ? text.slice(0, Math.max(0, at - 1)) + text.slice(at) : text.slice(0, at) + key + text.slice(at);
    const edit = typeMoneyInput(text, after, options);
    text = edit.text;
    at = edit.caret;
    seen.push(text);
  }
  return { text, caret: at, seen };
}

/** "1.2|34" → the text and caret ("|" marks the caret). */
function box(marked) {
  const caret = marked.indexOf("|");
  return { text: marked.replace("|", ""), caret };
}

function marked(result) {
  return result.text.slice(0, result.caret) + "|" + result.text.slice(result.caret);
}

test("typing groups thousands as the digits come (Vietnamese marks)", () => {
  const { seen } = typeKeys("", 0, "1000000", { language: "vi" });
  assert.deepEqual(seen, ["1", "10", "100", "1.000", "10.000", "100.000", "1.000.000"]);
});

test("typing groups thousands with English marks", () => {
  const result = typeKeys("", 0, "2500000", { language: "en" });
  assert.equal(result.text, "2,500,000");
  assert.equal(result.caret, result.text.length);
});

test("a digit typed in the middle keeps the caret after it", () => {
  const start = box("1.2|34.567");
  const result = typeMoneyInput(start.text, "1.29|34.567".replace("|", ""), { language: "vi" });
  assert.equal(marked(result), "12.9|34.567");
});

test("deleting a digit in the middle regroups and keeps the caret in place", () => {
  const start = box("1.234.5|67");
  const result = typeKeys(start.text, start.caret, ["⌫"], { language: "vi" });
  assert.equal(marked(result), "123.4|67");
});

test("backspace on a grouping mark deletes the digit before it", () => {
  const start = box("12.|345");
  const result = typeKeys(start.text, start.caret, ["⌫"], { language: "vi" });
  assert.equal(marked(result), "1|.345");
});

test("deleting back to nothing empties the box", () => {
  const result = typeKeys("1.000", 5, ["⌫", "⌫", "⌫", "⌫"], { language: "vi" });
  assert.deepEqual(result.seen, ["100", "10", "1", ""]);
});

test("decimals: the language's decimal mark, digits after it kept as typed", () => {
  assert.equal(typeKeys("", 0, "1234,50", { language: "vi" }).text, "1.234,50");
  assert.equal(typeKeys("", 0, "12.99", { language: "en", decimals: true }).text, "12.99");
  assert.equal(typeKeys("", 0, ",5", { language: "vi" }).text, "0,5");
});

test("only one decimal mark; the grouping key does nothing in a plain amount", () => {
  assert.equal(typeKeys("", 0, "12,3,4", { language: "vi" }).text, "12,34");
  assert.equal(typeKeys("", 0, "1.000.000", { language: "vi" }).text, "1.000.000");
});

test("with decimals, the grouping key at the end starts the decimals (keyboards with only that key)", () => {
  assert.equal(typeKeys("", 0, "12.99", { language: "vi", decimals: true }).text, "12,99");
  assert.equal(typeKeys("", 0, "12,99", { language: "en", decimals: true }).text, "12.99");
});

test("leading zeros go, a leading minus stays", () => {
  assert.equal(typeKeys("", 0, "007", { language: "vi" }).text, "7");
  assert.equal(typeKeys("", 0, "-1500", { language: "en" }).text, "-1,500");
});

test("pasting reads the amount whichever way it was written", () => {
  assert.deepEqual(typeMoneyInput("", "1,500,000", { language: "vi" }), { text: "1.500.000", caret: 9 });
  assert.deepEqual(typeMoneyInput("", "1.500.000đ", { language: "en" }), { text: "1,500,000", caret: 9 });
  assert.deepEqual(typeMoneyInput("", "12.99", { language: "vi" }), { text: "12,99", caret: 5 });
});

test("formatMoneyInput and parseMoneyInput use the language's marks and agree", () => {
  assert.equal(formatMoneyInput(1234567.5, "vi"), "1.234.567,5");
  assert.equal(formatMoneyInput(1234567.5, "en"), "1,234,567.5");
  for (const language of ["en", "vi"]) {
    for (const value of [5, 1000, 25500, 1234567.25, 12.99]) {
      assert.equal(parseMoneyInput(formatMoneyInput(value, language), language), value);
    }
  }
  assert.equal(parseMoneyInput("1.000", "vi"), 1000);
  assert.equal(parseMoneyInput("1.000", "en"), 1);
  assert.equal(parseMoneyInput("12,5", "vi"), 12.5);
  assert.equal(parseMoneyInput("12,", "vi"), 12);
});
