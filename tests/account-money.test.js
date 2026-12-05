// Amounts are never accounts; real account formats still read. Generated (seeded) and made-up samples.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const out = path.join(BUILD, "domain");
const { readAccountText, joinTextLines } = require(path.join(out, "accountText.js"));
const corpus = require("./fixtures/account-corpus.js");
const test = (name, fn) => {
  return nodeTest(name, async () => { await fn(); });
};

// Small seeded generator: the same samples every run.
// Fixed by default; IOMONEY_TEST_SEED=<number> or =random tries other samples.
const SEED = process.env.IOMONEY_TEST_SEED === "random" ? Math.floor(Math.random() * 2147483647) : Number(process.env.IOMONEY_TEST_SEED) || 20261205;
if (SEED !== 20261205) console.log("seed", SEED);
let seed = SEED;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = (list) => list[int(0, list.length - 1)];
const digits = (n, first = "123456789") => pick(first.split("")) + Array.from({ length: n - 1 }, () => int(0, 9)).join("");
const money = () => {
  const value = String(int(1, 999)) + Array.from({ length: int(1, 4) }, () => String(int(0, 999)).padStart(3, "0")).join("");
  const sep = pick([".", ","]);
  const grouped = value.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return pick(["", "-", "+"]) + pick([`${grouped}`, `${grouped}đ`, `${grouped} đ`, `${grouped} VND`, `${grouped}₫`, `VND ${grouped}`, `${grouped} vnđ`]);
};
const box = (text, x, y = 500) => ({ text, x, y, width: text.length * 14, height: 30 });
const RUNS = 400;

test("regression corpus: every case reads as a person would", () => {
  for (const c of corpus) {
    const got = readAccountText(c.items ? joinTextLines(c.items) : c.text);
    for (const [key, value] of Object.entries(c.want)) {
      const actual = key === "choices" ? got.choices.length : got[key];
      assert.deepEqual(actual, value, `${c.name}: ${key}\n${JSON.stringify(got)}`);
    }
  }
});

test("a money-formatted amount, alone, is never an account", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const text = money();
    assert.deepEqual(readAccountText(text).choices, [], text);
  }
});

test("several amounts side by side (text, columns, boxes, one line of far-apart words) give no account", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const amounts = Array.from({ length: int(2, 4) }, money);
    const texts = [amounts.join(" "), amounts.join("  "), amounts.join("\t"), amounts.join(" | "), amounts.join("\n")];
    const items = amounts.map((a, k) => box(a, 40 + k * 260));
    texts.push(joinTextLines(items));
    texts.push(joinTextLines([{ text: amounts.join(" "), x: 40, y: 500, width: 1000, height: 30, words: items }]));
    for (const text of texts) assert.deepEqual(readAccountText(text).choices, [], JSON.stringify(text));
  }
});

test("amounts under amount labels give no account, even without grouping", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const label = pick(["Số tiền", "Số tiền chuyển", "Amount", "Tổng tiền", "Tổng cộng", "Total", "Phí", "Fee", "Số dư", "Balance"]);
    const plain = digits(int(9, 12));
    for (const text of [`${label}: ${plain}`, `${label}\n${plain}`, `${label}\t${plain}`]) assert.deepEqual(readAccountText(text).choices, [], text);
  }
});

test("plain account numbers of 9-19 digits still read", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const n = digits(int(9, 19), "0123456789");
    const labelled = readAccountText(`STK ${n}`);
    assert.ok(labelled.choices.some((c) => c.accountNumber === n), n);
    const bare = readAccountText(n);
    assert.deepEqual(bare.choices.map((c) => c.accountNumber), [n]);
  }
});

test("accounts grouped by spaces (4-4-4...) still read as one number", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const n = digits(int(9, 19), "0123456789");
    const grouped = n.replace(/(\d{4})(?=\d)/g, "$1 ");
    const got = readAccountText(`Số tài khoản ${grouped}`);
    assert.deepEqual(got.choices.map((c) => c.accountNumber), [n], grouped);
  }
});

test("account with a dash before the bank: the bank goes with it", () => {
  const banks = [
    ["Techcombank", "techcombank"],
    ["Vietcombank", "vietcombank"],
    ["MB Bank", "mb"],
    ["BIDV", "bidv"],
    ["ACB", "acb"]
  ];
  for (let i = 0; i < RUNS; i += 1) {
    const n = digits(int(9, 15), "0123456789");
    const [name, id] = pick(banks);
    for (const text of [`${n} - ${name}`, `${name} - ${n}`, `${name} ${n}`, `${n} (${name})`]) {
      const got = readAccountText(text);
      assert.deepEqual([got.choices[0]?.accountNumber, got.choices[0]?.bankId], [n, id], text);
    }
  }
});

test("wallet phone numbers like 0901 234 567 still read with their wallet", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const phone = "0" + pick(["3", "5", "7", "8", "9"]) + digits(8, "0123456789");
    const grouped = pick([phone, `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`, `${phone.slice(0, 4)}.${phone.slice(4, 7)}.${phone.slice(7)}`, `+84 ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`]);
    const wallet = pick([["MoMo", "momo"], ["ZaloPay", "zalopay"]]);
    const got = readAccountText(`${wallet[0]}: ${grouped}`);
    assert.deepEqual([got.accountNumber, got.bankId, got.clear], [phone, wallet[1], true], grouped);
  }
});

test("an account next to an amount: only the account", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const n = digits(int(10, 14), "0123456789");
    const a = money().replace(/^[+-]/, "");
    for (const text of [`${n} ${a}`, `${a} ${n}`, `${n}\t${a}`, `STK ${n}, ${a}`, joinTextLines([box(n, 40), box(a, 520)])]) {
      assert.deepEqual(readAccountText(text).choices.map((c) => c.accountNumber), [n], JSON.stringify(text));
    }
  }
});

test("a wallet named in a sentence is not the bank of a number that is not a phone", () => {
  for (let i = 0; i < RUNS; i += 1) {
    const n = digits(int(11, 16), "123456789");
    const got = readAccountText(`NGUYEN VAN B chuyen tien qua MoMo\n${n}`);
    assert.ok(got.choices.every((c) => c.bankId !== "momo"), n);
  }
});
