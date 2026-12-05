// Account details read from text (OCR of a picture without a QR, or pasted). Every sample is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const out = path.join(BUILD, "domain");
const { readAccountText, bankFromName, joinTextLines, foundSomething, foldText } = require(path.join(out, "accountText.js"));
const { BANKS } = require(path.join(out, "banks.js"));
const { BANK_ALIASES } = require(path.join(out, "bankAliases.js"));
const test = (name, fn) => {
  return nodeTest(name, async () => { await fn(); });
};
const read = (text, expected) => {
  const got = readAccountText(text);
  // The numbers offered besides the one filled in.
  got.otherNumbers = got.choices.map((c) => c.accountNumber).filter((n) => n !== got.accountNumber);
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(got[key], value, key + " of\n" + text + "\n" + JSON.stringify(got));
  return got;
};

test("every bank has aliases, and its own names find it", () => {
  for (const bank of BANKS) {
    assert.ok(BANK_ALIASES[bank.id] && BANK_ALIASES[bank.id].length > 0, bank.id);
    assert.equal(bankFromName(bank.shortName), bank.id, bank.shortName);
    assert.equal(bankFromName(bank.name), bank.id, bank.name);
    assert.equal(bankFromName(foldText(bank.name).toUpperCase()), bank.id, "no diacritics: " + bank.name);
  }
  assert.deepEqual(Object.keys(BANK_ALIASES).sort(), BANKS.map((b) => b.id).sort());
  for (const names of Object.values(BANK_ALIASES)) for (const n of names) assert.equal(n, foldText(n).replace(/[^a-z0-9]+/g, " ").trim(), "alias written folded: " + n);
});

test("common forms and reading mistakes", () => {
  const cases = {
    VCB: "vietcombank",
    "Ngân hàng TMCP Ngoại thương": "vietcombank",
    "VIETCORNBANK": "vietcombank",
    "Vietc0mbank": "vietcombank",
    "VIETCOM BANK": "vietcombank",
    "Ngân hàng Vietcombanl": "vietcombank",
    MB: "mb",
    MBBank: "mb",
    "MB Bank": "mb",
    TCB: "techcombank",
    "Techcombank": "techcombank",
    "Ngan hang Ky Thuong": "techcombank",
    BIDV: "bidv",
    VTB: "vietinbank",
    "V1ETINBANK": "vietinbank",
    ACB: "acb",
    TPBank: "tpbank",
    VPBank: "vpbank",
    Timo: "timo",
    "Timo by BVBank": "timo",
    "Cake by VPBank": "cake",
    MoMo: "momo",
    "Ví MoMo": "momo",
    ZaloPay: "zalopay",
    "Zalo Pay": "zalopay",
    ShopeePay: "shopeepay",
    "Nam A Bank": "namabank",
    "Ngân hàng TMCP Đông Nam Á": "seabank",
    "LienVietPostBank": "lpbank",
    "Viet Capital Bank": "bvbank"
  };
  for (const [name, id] of Object.entries(cases)) assert.equal(bankFromName(name), id, name);
  for (const name of ["Zalo", "bank", "Việt Nam", "năm nay", "TP HCM", "ngân hàng", "Hà Nội"]) assert.equal(bankFromName(name), null, name);
});

test("pasted chat messages", () => {
  read("VCB 0123456789 NGUYEN VAN A", { bankId: "vietcombank", accountNumber: "0123456789", accountName: "NGUYEN VAN A", otherNumbers: [] });
  read("Chuyển khoản giúp mình vào STK 1903 5678 9012 34 Techcombank, chủ TK Trần Thị B nhé", {
    bankId: "techcombank",
    accountNumber: "19035678901234",
    accountName: "Trần Thị B"
  });
  read("mb 0987.654.321 tran van c", { bankId: "mb", accountNumber: "0987654321", accountName: "" });
  read("STK: 0071-0001-23456\nNgân hàng: Vietcombank\nChủ tài khoản: LÊ THỊ D", { bankId: "vietcombank", accountNumber: "0071000123456", accountName: "LÊ THỊ D" });
  read("Ck cho e qua momo 0912 345 678 nha", { bankId: "momo", accountNumber: "0912345678" });
  read("+84 912 345 678 ZaloPay", { bankId: "zalopay", accountNumber: "0912345678" });
  // Only a number: taken, the bank stays empty.
  read("0123456789", { bankId: null, accountNumber: "0123456789", otherNumbers: [] });
});

test("bank app receipt: the receiving account, not the sender's", () => {
  const text = [
    "Vietcombank",
    "Chuyển tiền thành công",
    "500.000 VND",
    "04/12/2026 10:32:15",
    "Tài khoản nguồn",
    "1012345678",
    "Tên người nhận",
    "NGUYEN VAN A",
    "Tài khoản nhận",
    "0987654321",
    "Ngân hàng nhận",
    "MB Bank",
    "Mã giao dịch",
    "5123456789012",
    "Nội dung",
    "NGUYEN VAN B chuyen tien"
  ].join("\n");
  const got = read(text, { bankId: "mb", accountNumber: "0987654321", accountName: "NGUYEN VAN A" });
  assert.ok(got.otherNumbers.includes("1012345678"));
});

test("two banks in one line of text: the sender's bank is skipped", () => {
  read(
    [
      "Từ tài khoản: 20001234567 - ACB",
      "Đến tài khoản: 31410001234567",
      "Ngân hàng thụ hưởng: BIDV",
      "Tên người thụ hưởng: PHAM VAN E",
      "Mã giao dịch: 202612041234567"
    ].join("\n"),
    { bankId: "bidv", accountNumber: "31410001234567", accountName: "PHAM VAN E" }
  );
});

test("label and value side by side, in English, no diacritics", () => {
  read("Account name: NGUYEN VAN F\nAccount number: 0071000123456\nBank: Vietcombank", { bankId: "vietcombank", accountNumber: "0071000123456", accountName: "NGUYEN VAN F" });
  read("NGAN HANG TMCP KY THUONG VIET NAM\nSo tai khoan 19O3 1234 5678 90", { bankId: "techcombank", accountNumber: "190312345678 90".replace(/\D/g, "") });
  read("Số tài khoản  1234567890\nSố tiền  500.000.000 VND\nNgày  04-12-2026", { accountNumber: "1234567890", otherNumbers: [] });
});

test("amounts, dates, phone numbers and references are not the account", () => {
  read("Số tiền: 500.000.000 VND\nNgày: 04/12/2026\nSTK: 0011004455667\nNgân hàng: Vietcombank\nHotline 1900123456", {
    bankId: "vietcombank",
    accountNumber: "0011004455667",
    otherNumbers: []
  });
  read("Ref: FT26338123456789\nAmount 1,250,000 VND", { accountNumber: "", otherNumbers: [] });
  const got = read("SĐT: 0912345678\nSTK: 101234567890 VietinBank", { bankId: "vietinbank", accountNumber: "101234567890" });
  assert.deepEqual(got.otherNumbers, ["0912345678"]);
  assert.equal(got.clear, true, "a phone number does not make the user pick");
});

test("a card number is never chosen, only offered", () => {
  read("Số thẻ: 9704 1234 5678 9012\nVietinBank", { accountNumber: "", otherNumbers: ["9704123456789012"], bankId: "vietinbank" });
  read("4111 1111 1111 1111", { accountNumber: "", otherNumbers: ["4111111111111111"] });
  read("Thẻ 9704 0000 1111 2222\nSTK 0123456789", { accountNumber: "0123456789", otherNumbers: ["9704000011112222"] });
});

test("several numbers with nothing to tell them apart: none chosen, all offered", () => {
  read("0123456789\n9876543210", { accountNumber: "", otherNumbers: ["0123456789", "9876543210"] });
  const many = read("111111111\n222222222\n333333333\n444444444\n555555555\n666666666", { accountNumber: "" });
  assert.equal(many.otherNumbers.length, 6);
  assert.equal(many.clear, false);
});

test("names: only when labelled or in capitals next to the number", () => {
  read("Techcombank 19031234567890\nNguyen Van G", { accountName: "" });
  read("Techcombank 19031234567890\nNGUYEN VAN G", { accountName: "NGUYEN VAN G" });
  read("Techcombank 19031234567890\nCHUYEN TIEN THANH CONG", { accountName: "" });
  read("Techcombank 19031234567890\nVIETCOMBANK", { accountName: "" });
  read("STK 19031234567890 Techcombank\nTên TK: Đỗ Thế Hà", { accountName: "Đỗ Thế Hà" });
  read("Người nhận: TO VAN H\nSTK 0123456789", { accountName: "TO VAN H" });
});

test("nothing usable", () => {
  for (const text of ["", "Hello world", "Cảm ơn bạn nhiều nha", "Ngày 04/12/2026 lúc 10:30", "123456789012345678901234"]) {
    const got = readAccountText(text);
    assert.equal(foundSomething(got), false, text + JSON.stringify(got));
  }
  assert.equal(foundSomething(readAccountText("Ngân hàng MB")), true);
});

const pairs = (got) => got.choices.map((c) => [c.bankId, c.accountNumber]);

test("one clear account: filled straight away", () => {
  for (const text of ["VCB 0123456789 NGUYEN VAN A", "STK: 0071000123456\nNgân hàng: Vietcombank", "Momo 0912345678"]) assert.equal(readAccountText(text).clear, true, text);
  const receipt = readAccountText("Tài khoản nguồn: 1012345678\nTài khoản nhận: 0987654321\nNgân hàng nhận: MB Bank");
  assert.equal(receipt.clear, true, "the sender's account does not make the user pick");
  assert.deepEqual(pairs(receipt), [["mb", "0987654321"], [null, "1012345678"]]);
  assert.equal(receipt.choices[1].likely, false);
});

test("two banks and two numbers: each bank with its number, the user picks", () => {
  const lines = read("VCB 0123456789\nMB 0987654321", { clear: false });
  assert.deepEqual(pairs(lines), [["vietcombank", "0123456789"], ["mb", "0987654321"]]);
  assert.deepEqual(lines.banks, ["vietcombank", "mb"]);
  assert.equal(lines.choices[0].context, "VCB 0123456789");
  assert.deepEqual(pairs(read("Gửi VCB 0123456789 hoặc MB 0987654321 đều được", { clear: false })), [["vietcombank", "0123456789"], ["mb", "0987654321"]]);
  // Bank name on the line above each number, or below it.
  assert.deepEqual(pairs(read("Vietcombank\n0123456789\nMB Bank\n0987654321", { clear: false })), [["vietcombank", "0123456789"], ["mb", "0987654321"]]);
  assert.deepEqual(pairs(read("0123456789\nVietcombank\n0987654321\nMB Bank", { clear: false })), [["vietcombank", "0123456789"], ["mb", "0987654321"]]);
  // Labelled ones stay paired too, each with its own holder.
  const both = read("Vietcombank - STK: 0123456789 - NGUYEN VAN A\nMB Bank - STK: 0987654321 - TRAN THI B", { clear: false });
  assert.deepEqual(both.choices.map((c) => c.accountName), ["NGUYEN VAN A", "TRAN THI B"]);
});

test("numbers without banks: number only", () => {
  const got = read("0123456789\n9876543210", { clear: false, bankId: null, banks: [] });
  assert.deepEqual(pairs(got), [[null, "0123456789"], [null, "9876543210"]]);
});

test("one bank with several numbers: all with that bank", () => {
  const got = read("Vietcombank\nSTK 1: 0123456789\nSTK 2: 0987654321", { clear: false });
  assert.deepEqual(pairs(got), [["vietcombank", "0123456789"], ["vietcombank", "0987654321"]]);
});

test("two banks, one number: the number is known, the bank is picked apart", () => {
  const got = read("Chuyển vào Vietcombank hoặc MB đều được\nSTK 0123456789", { clear: false, accountNumber: "0123456789", bankId: null, banks: ["vietcombank", "mb"] });
  assert.deepEqual(pairs(got), [[null, "0123456789"]]);
  // Two banks and no number: nothing to pick, the bank stays empty.
  read("Vietcombank hay MB?", { clear: true, bankId: null, banks: ["vietcombank", "mb"], choices: [] });
});

test("likely accounts first; phone and card numbers last", () => {
  const got = read("SĐT 0912345678\nThẻ 4111 1111 1111 1111\nVCB 0123456789\nMB 0987654321", { clear: false });
  assert.deepEqual(got.choices.map((c) => [c.accountNumber, c.likely]), [
    ["0123456789", true],
    ["0987654321", true],
    ["4111111111111111", false],
    ["0912345678", false]
  ]);
  const long = readAccountText(Array.from({ length: 40 }, (_, i) => `STK ${String(100000000 + i)}`).join("\n"));
  assert.equal(long.choices.length, 30, "a long list is cut");
});

test("lines put back in reading order", () => {
  const text = joinTextLines([
    { text: "0123456789", x: 300, y: 102, width: 200, height: 20 },
    { text: "Chuyển tiền", x: 10, y: 10, width: 200, height: 24 },
    { text: "Số tài khoản", x: 10, y: 100, width: 200, height: 22 },
    { text: "MB Bank", x: 300, y: 150, width: 120, height: 20 },
    { text: "Ngân hàng", x: 10, y: 149, width: 150, height: 22 },
    { text: "  ", x: 0, y: 0, width: 1, height: 1 }
  ]);
  // Label and value far apart: a column break (tab), which no number is read across.
  assert.equal(text, "Chuyển tiền\nSố tài khoản\t0123456789\nNgân hàng\tMB Bank");
  read(text, { bankId: "mb", accountNumber: "0123456789" });
  // Close together on a row: one line with a space; far apart words inside one line: split.
  assert.equal(joinTextLines([{ text: "STK", x: 10, y: 0, width: 60, height: 30 }, { text: "0123456789", x: 85, y: 0, width: 200, height: 30 }]), "STK 0123456789");
  const words = [
    { text: "1.850.000", x: 80, y: 0, width: 126, height: 30 },
    { text: "18.500.000", x: 340, y: 0, width: 140, height: 30 }
  ];
  assert.equal(joinTextLines([{ text: "1.850.000 18.500.000", x: 80, y: 0, width: 400, height: 30, words }]), "1.850.000\t18.500.000");
  const near = [
    { text: "1903", x: 80, y: 0, width: 56, height: 30 },
    { text: "4567", x: 146, y: 0, width: 56, height: 30 }
  ];
  assert.equal(joinTextLines([{ text: "1903 4567", x: 80, y: 0, width: 122, height: 30, words: near }]), "1903 4567");
  // The column break is shown as a wide space where the line is shown.
  assert.equal(readAccountText("Số tài khoản\t0123456789").choices[0].context, "Số tài khoản   0123456789");
});
