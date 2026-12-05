// Made-up transfer and receipt screens (every number, name and code is invented). Each case is plain
// text (pasted) or boxes as text recognition gives them. `want`: what a person reading it expects.
const row = (y, ...cells) => cells.map(([text, x, w]) => ({ text, x, y, width: w ?? text.length * 14, height: 30 }));
const col = (text, x, w) => [text, x, w];
// One line of recognised text with its words, as ML Kit gives (words far apart inside one line).
const wordsLine = (y, parts) => {
  const words = parts.map(([text, x]) => ({ text, x, y, width: text.length * 14, height: 30 }));
  const last = words[words.length - 1];
  return [{ text: parts.map((p) => p[0]).join(" "), x: words[0].x, y, width: last.x + last.width - words[0].x, height: 30, words }];
};
const keyboard = (y) => [
  ...row(y, col("1", 120), col("2", 330), col("3", 540), col("-", 750)),
  ...row(y + 110, col("4", 120), col("5", 330), col("6", 540)),
  ...row(y + 220, col("7", 120), col("8", 330), col("9", 540)),
  ...row(y + 330, col(",", 120), col("0", 330), col(".", 540))
];

const momoToBank = (chips) => [
  ...row(40, col("16:04", 40), col("40.0 KB/s", 560)),
  ...row(140, col("Đến ngân hàng", 100)),
  ...row(240, col("NGUYEN VAN AN", 170)),
  ...row(300, col("19034567891234 - Techcombank", 170)),
  ...row(390, col("Chưa ghi nhận báo cáo lừa đảo", 70), col("Bảo mật bởi AI", 560)),
  ...row(500, col("Số tiền chuyển *", 50)),
  ...row(560, col("185.000", 50)),
  ...row(630, col("Một trăm tám mươi lăm nghìn đồng", 50)),
  ...row(740, col("Lời nhắn (33/70)", 50)),
  ...row(800, col("NGUYEN VAN BINH chuyen tien qua MoMo", 50)),
  ...row(960, col("Tiếp tục", 330)),
  ...chips,
  ...keyboard(1250)
];

module.exports = [
  {
    name: "MoMo to bank: two amount chips side by side (separate boxes)",
    items: momoToBank(row(1070, col("1.850.000", 80), col("18.500.000", 340))),
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "MoMo to bank: the two chips read as one line, words far apart",
    items: momoToBank(wordsLine(1070, [["1.850.000", 80], ["18.500.000", 340]])),
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "MoMo to bank: pasted as text, chips on one line",
    text: "Đến ngân hàng\nNGUYEN VAN AN\n19034567891234 - Techcombank\nSố tiền chuyển *\n185.000\nLời nhắn (33/70)\nNGUYEN VAN BINH chuyen tien qua MoMo\nTiếp tục\n1.850.000 18.500.000",
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "MoMo to bank: chips without dots, separate boxes",
    items: momoToBank(row(1070, col("1850000", 80), col("18500000", 340))),
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "MoMo to bank: three chips",
    items: momoToBank(row(1070, col("185.000", 60), col("1.850.000", 260), col("18.500.000", 480))),
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "MoMo to wallet: phone number, amount chips",
    items: [
      ...row(140, col("Chuyển tiền đến ví MoMo", 100)),
      ...row(240, col("TRAN THI CUC", 170)),
      ...row(300, col("0901 234 567", 170)),
      ...row(500, col("Số tiền", 50)),
      ...row(560, col("50.000đ", 50)),
      ...row(1070, col("100.000", 60), col("200.000", 260), col("500.000", 460))
    ],
    want: { accountNumber: "0901234567", bankId: "momo", clear: true, choices: 1 }
  },
  {
    name: "Vietcombank receipt",
    text: [
      "Vietcombank",
      "Chuyển tiền thành công",
      "1.500.000 VND",
      "Một triệu năm trăm nghìn đồng",
      "Thời gian 04/12/2026 10:32:15",
      "Tài khoản nguồn 0071001234567",
      "Tài khoản nhận 0451000987654",
      "Tên người nhận LE VAN DUNG",
      "Ngân hàng nhận Vietcombank",
      "Mã giao dịch 5123456789",
      "Phí giao dịch Miễn phí",
      "Nội dung LE VAN DUNG chuyen tien"
    ].join("\n"),
    want: { accountNumber: "0451000987654", bankId: "vietcombank", clear: true }
  },
  {
    name: "Vietcombank receipt as boxes, label and value columns",
    items: [
      ...row(100, col("Chuyển tiền thành công", 200)),
      ...row(180, col("1.500.000 VND", 250)),
      ...row(300, col("Tài khoản nguồn", 40), col("0071001234567", 520)),
      ...row(360, col("Tài khoản nhận", 40), col("0451000987654", 520)),
      ...row(420, col("Tên người nhận", 40), col("LE VAN DUNG", 520)),
      ...row(480, col("Ngân hàng nhận", 40), col("Vietcombank", 520)),
      ...row(540, col("Số tiền", 40), col("1.500.000 VND", 520)),
      ...row(600, col("Phí", 40), col("0 VND", 520)),
      ...row(660, col("Mã giao dịch", 40), col("5123456789", 520)),
      ...row(720, col("Thời gian", 40), col("10:32 04/12/2026", 520))
    ],
    want: { accountNumber: "0451000987654", bankId: "vietcombank", clear: true }
  },
  {
    name: "Techcombank receipt in English",
    text: [
      "Transfer successful",
      "VND 2,000,000",
      "To account 19039876543210",
      "Beneficiary NGUYEN THI EM",
      "Bank Techcombank",
      "Fee VND 0",
      "Reference FT26338ABCDE123",
      "Transaction date 04 Dec 2026 09:15"
    ].join("\n"),
    want: { accountNumber: "19039876543210", bankId: "techcombank", clear: true }
  },
  {
    name: "MB transfer form with balance and amount chips",
    items: [
      ...row(100, col("Chuyển tiền", 200)),
      ...row(180, col("Từ tài khoản", 40), col("0681001234567", 520)),
      ...row(240, col("Số dư", 40), col("12.345.678 VND", 520)),
      ...row(340, col("Số tài khoản", 40), col("0681009876543", 520)),
      ...row(400, col("Ngân hàng", 40), col("MB Bank", 520)),
      ...row(460, col("Tên người nhận", 40), col("HOANG VAN GIANG", 520)),
      ...row(560, col("Số tiền", 40), col("300.000", 520)),
      ...row(640, col("3.000.000", 60), col("30.000.000", 280), col("300.000.000", 520))
    ],
    want: { accountNumber: "0681009876543", bankId: "mb", clear: true }
  },
  {
    name: "Balance screen: large balance, account grouped by fours",
    text: "Tài khoản thanh toán\n1903 4567 8912 34\nSố dư khả dụng\n12.345.678.901 VND\nTechcombank",
    want: { accountNumber: "19034567891234", bankId: "techcombank", clear: true, choices: 1 }
  },
  {
    name: "Amount chips only, side by side",
    items: row(640, col("100.000", 60), col("200.000", 260), col("500.000", 460), col("1.000.000", 660)),
    want: { accountNumber: "", choices: 0 }
  },
  {
    name: "Amounts pasted on one line",
    text: "1.000.000 2.000.000 5.000.000\n10,000,000 20,000,000",
    want: { accountNumber: "", choices: 0 }
  },
  {
    name: "Transaction history: amounts, times and dates",
    text: "Hôm nay\nGrab -125.000đ 18:05\nLương +15.000.000 08:00\nChuyển tiền -1.850.000 04/12/2026\nSố dư 123.456.789",
    want: { accountNumber: "", choices: 0 }
  },
  {
    name: "Receipt with reference codes and dates",
    text: "Giao dịch thành công\nMã GD: 2026120412345678\nSố tham chiếu 987654321012\n04/12/2026 16:04:33\nSố tiền 1.850.000 VND",
    want: { accountNumber: "", choices: 0 }
  },
  {
    name: "Total and fee labels with plain amounts",
    text: "Tổng tiền: 1850000000\nTổng cộng 2500000000\nTotal 1850000000\nPhí 110000000",
    want: { accountNumber: "", choices: 0 }
  },
  {
    name: "Currency written before a plain amount",
    text: "VND 185000000\n₫ 1850000000",
    want: { accountNumber: "", choices: 0 }
  },
  { name: "Pasted: bank, number, name", text: "VCB 0123456789 NGUYEN VAN A", want: { accountNumber: "0123456789", bankId: "vietcombank", clear: true } },
  { name: "Pasted: amount in the same sentence", text: "Chuyển giúp mình 1.850.000 vào MB 0987654321 nhé", want: { accountNumber: "0987654321", bankId: "mb", clear: true, choices: 1 } },
  { name: "Pasted: comma amount and labelled account", text: "Gửi 1,850,000 vào stk 0123456789 vietcombank", want: { accountNumber: "0123456789", bankId: "vietcombank", clear: true, choices: 1 } },
  { name: "Pasted: wallet phone grouped", text: "MoMo: 0912 345 678", want: { accountNumber: "0912345678", bankId: "momo", clear: true } },
  {
    name: "Wallet only in a message, bank account labelled",
    text: "Mình dùng ZaloPay nha\nSTK Techcombank 19031234567890",
    want: { accountNumber: "19031234567890", bankId: "techcombank", clear: true }
  },
  {
    name: "Wallet in prose next to an unlabelled long number",
    text: "Lời nhắn: tra tien an trua qua MoMo\n18500001850000",
    want: { bankId: null }
  },
  { name: "Card number offered, not chosen", text: "Số thẻ 4111 1111 1111 1111", want: { accountNumber: "", choices: 1 } },
  { name: "Dash-grouped account", text: "STK: 0123-456-789 (ACB)", want: { accountNumber: "0123456789", bankId: "acb", clear: true } },
  { name: "Dotted account, not money shaped", text: "STK 0071.000.123456 Vietcombank", want: { accountNumber: "0071000123456", bankId: "vietcombank", clear: true } },
  { name: "Account then an amount on the same line", text: "0123456789 500.000đ", want: { accountNumber: "0123456789", clear: true, choices: 1 } },
  {
    name: "Account and amount in two columns",
    items: row(300, col("0123456789", 40), col("1.850.000", 520)),
    want: { accountNumber: "0123456789", clear: true, choices: 1 }
  },
  {
    name: "MB receipt in English with fee and total",
    text: "MB Bank\nAmount: 500,000 VND\nFee: 5,500 VND\nTotal: 505,500 VND\nBeneficiary account: 0681001234567\nBeneficiary: PHAN THI HOA",
    want: { accountNumber: "0681001234567", bankId: "mb", clear: true, choices: 1 }
  },
  {
    name: "Plus-84 phone for a wallet",
    text: "ZaloPay\n+84 912 345 678",
    want: { accountNumber: "0912345678", bankId: "zalopay", clear: true }
  }
];
