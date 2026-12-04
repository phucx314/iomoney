import { BANK_ALIASES } from "./bankAliases";
import { findBank } from "./banks";

/**
 * Reads a bank account out of free text: what text recognition found in a picture without a QR, or
 * text the user pasted ("VCB 0123456789 NGUYEN VAN A"). Pure guessing from context, so everything
 * found is only a suggestion for the user to check.
 */

/** An account found in the text, with the bank written next to it when that is clear. */
export type AccountChoice = {
  bankId: string | null;
  accountNumber: string;
  /** Only filled when the text clearly says who holds it. */
  accountName: string;
  /** The line it was found in, as read. */
  context: string;
  /** False for numbers that are probably something else: phone and card numbers, the sender's account. */
  likely: boolean;
};

export type AccountTextRead = {
  /** The best guess, filled in straight away when `clear`: one account stands out. */
  bankId: string | null;
  accountNumber: string;
  accountName: string;
  /** False when the user should pick: several accounts or banks, or none standing out. */
  clear: boolean;
  /** Every number that may be an account, likely ones first. */
  choices: AccountChoice[];
  /** Every bank named, in reading order: for a number whose bank cannot be told. */
  banks: string[];
};

/**
 * One line of recognised text and where it is in the picture (any unit, top-left origin), with its
 * words and their boxes when the reader gives them.
 */
export type TextLine = { text: string; x: number; y: number; width: number; height: number; words?: TextLine[] };

/**
 * Between two pieces of text on one row, a gap wider than this many times the text's height is a
 * column break (a label and its value, two buttons), not a space: no number is read across it.
 */
const COLUMN_GAP = 1.2;
/** How a column break is written in the text: a tab, which a number never spans. */
const COLUMN = "\t";

const MIN_DIGITS = 9;
const MAX_DIGITS = 19;
const MAX_CHOICES = 30;
const MAX_CONTEXT = 90;
const MAX_NAME_DISTANCE = 3;

/** Lower case, no diacritics (đ becomes d). Keeps everything else as it is. */
export function foldText(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/** Words of folded text, with the letter shapes text recognition mixes up made the same. */
function words(text: string) {
  return foldText(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => {
      // A digit inside a word is usually a misread letter (V1ETINBANK, VIETC0MBANK).
      const fixed = /[a-z]/.test(word) && /\d/.test(word) && word.replace(/\d/g, "").length >= 3 ? word.replace(/0/g, "o").replace(/1/g, "i").replace(/5/g, "s") : word;
      return fixed.replace(/rn/g, "m");
    });
}

const phrase = (text: string) => words(text);

type Alias = { bankId: string; words: string[]; joined: string };
const ALIASES: Alias[] = Object.entries(BANK_ALIASES).flatMap(([bankId, names]) =>
  names.map((name) => {
    const aliasWords = phrase(name);
    return { bankId, words: aliasWords, joined: aliasWords.join("") };
  })
);

/** At most one letter added, dropped or changed. */
function nearlySame(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

const wordMatches = (word: string, alias: string) => (alias.length >= 7 ? nearlySame(word, alias) : word === alias);

type BankHit = { bankId: string; line: number; start: number; end: number; size: number };

/** Banks named in one line, as word ranges. A name inside a longer one ("Timo by BVBank") is not counted. */
function banksInWords(lineWords: string[], line: number): BankHit[] {
  const hits: BankHit[] = [];
  for (const alias of ALIASES) {
    for (let start = 0; start < lineWords.length; start += 1) {
      if (alias.words.length > 1) {
        const span = lineWords.slice(start, start + alias.words.length);
        if (span.length === alias.words.length && span.every((word, i) => wordMatches(word, alias.words[i]))) {
          hits.push({ bankId: alias.bankId, line, start, end: start + alias.words.length, size: alias.joined.length });
        }
      }
      // A one-word name may be read as two or three words ("VIETCOM BANK").
      const most = alias.joined.length >= 6 ? 3 : 1;
      for (let count = 1; count <= most && start + count <= lineWords.length; count += 1) {
        if (count > 1 && alias.words.length > 1) break;
        const joined = lineWords.slice(start, start + count).join("");
        if (wordMatches(joined, alias.joined)) hits.push({ bankId: alias.bankId, line, start, end: start + count, size: alias.joined.length });
      }
    }
  }
  return hits.filter((hit) => !hits.some((other) => other !== hit && other.start <= hit.start && other.end >= hit.end && (other.end - other.start > hit.end - hit.start || other.size > hit.size)));
}

/** The bank or wallet a name means ("VCB", "Ngân hàng TMCP Ngoại thương"), or null. */
export function bankFromName(name: string): string | null {
  const ids = new Set(banksInWords(words(name), 0).map((hit) => hit.bankId));
  return ids.size === 1 ? [...ids][0] : null;
}

const NUMBER_LABELS = [
  "stk",
  "so tk",
  "so tai khoan",
  "tai khoan",
  "tk",
  "account",
  "account number",
  "account no",
  "acc",
  "acct",
  "a c",
  "tk nhan",
  "tai khoan nhan",
  "tai khoan thu huong",
  "tk thu huong",
  "den tai khoan",
  "toi tai khoan",
  "den tk",
  "toi tk"
].map(phrase);

/** The sender's account: still an account, offered last. */
const SOURCE_LABELS = ["nguon", "tk nguon", "tai khoan nguon", "tu tai khoan", "tu tk", "tai khoan chuyen", "tk chuyen", "tai khoan gui"].map(phrase);

/** Numbers after these are not accounts at all. */
const OTHER_LABELS = [
  "ma giao dich",
  "ma gd",
  "ma gdich",
  "so giao dich",
  "so gd",
  "ma tham chieu",
  "so tham chieu",
  "tham chieu",
  "ref",
  "reference",
  "trace",
  "so lenh",
  "transaction",
  "transaction id",
  "so the",
  "the ghi no",
  "the tin dung",
  "card",
  "card number",
  "so tien",
  "amount",
  "phi",
  "fee",
  "so du",
  "balance",
  "ngay",
  "date",
  "thoi gian",
  "time",
  "hotline",
  "tong dai",
  "cif",
  "ma khach hang",
  "cmnd",
  "cccd",
  "can cuoc",
  "mst",
  "ma so thue",
  "ma don",
  "don hang",
  "order",
  "otp",
  "ma xac thuc",
  "hoa don",
  "invoice",
  "noi dung",
  "content",
  "tong tien",
  "tong cong",
  "tong thanh toan",
  "total",
  "thanh tien",
  "so but toan"
].map(phrase);

const PHONE_LABELS = ["sdt", "so dien thoai", "dien thoai", "phone", "tel", "so dt", "dt"].map(phrase);

const NAME_LABELS = [
  "chu tk",
  "chu tai khoan",
  "ten tk",
  "ten tai khoan",
  "ten chu tk",
  "ten chu tai khoan",
  "account name",
  "account holder",
  "holder",
  "ten nguoi nhan",
  "nguoi nhan",
  "ten nguoi thu huong",
  "nguoi thu huong",
  "thu huong",
  "beneficiary",
  "beneficiary name",
  "ho ten",
  "ho va ten"
].map(phrase);

/** Lines with these are never a name, even in capitals. */
const NOT_A_NAME = ["ngan hang", "chuyen tien", "chuyen khoan", "thanh cong", "giao dich", "tai khoan", "so du", "noi dung", "loi nhan", "thu huong", "nguoi nhan"].map(phrase);
const NOT_NAME_WORDS = new Set(["vnd", "bank", "stk", "tk", "atm", "qr", "napas", "ck", "chuyen", "khoan", "giao", "dich", "and", "from", "transfer", "account"]);

/** Index just after the last place `label` ends inside `list`, or -1. */
function endOf(list: string[], label: string[]) {
  for (let start = list.length - label.length; start >= 0; start -= 1) {
    if (label.every((word, i) => list[start + i] === word)) return start + label.length;
  }
  return -1;
}

/**
 * Which kind of label comes last in these words (a few words back at most), if any: the one closest
 * to the number is the one about it ("Số tiền 500.000 STK 0123..." labels an account). When two end
 * at the same word, labels meaning something else win.
 */
function labelBefore(before: string[]): "other" | "source" | "phone" | "account" | null {
  const tail = before.slice(-6);
  const kinds: ["other" | "source" | "phone" | "account", string[][]][] = [
    ["other", OTHER_LABELS],
    ["source", SOURCE_LABELS],
    ["phone", PHONE_LABELS],
    ["account", NUMBER_LABELS]
  ];
  let found: "other" | "source" | "phone" | "account" | null = null;
  let closest = -1;
  for (const [kind, labels] of kinds) {
    for (const label of labels) {
      const end = endOf(tail, label);
      if (end > closest) {
        found = kind;
        closest = end;
      }
    }
  }
  return found;
}

type Label = ReturnType<typeof labelBefore>;
type Found = { digits: string; line: number; index: number; end: number; score: number; card: boolean; phone: boolean; label: Label };

/** A currency right after the number makes it an amount ("500000000 đ", not "đều"). */
const CURRENCY_AFTER = /^\s*(?:vnđ|vnd|đồng|dong|đ|d|₫)(?![\p{L}\p{N}])/iu;
/**
 * A currency right after the number, unless it starts an amount written as money just after
 * ("0123456789 VND 1.850.000": the currency between two numbers goes with the amount).
 */
function currencyAfter(after: string) {
  const match = CURRENCY_AFTER.exec(after);
  return Boolean(match) && !/^\s*[+\-]?\d{1,3}(?:[.,]\d{3})+(?!\d)/.test(after.slice(match![0].length));
}

/**
 * Or right before it ("VND 185000000"), unless that currency ends an amount just before
 * ("500.000 VND 0123456789": the account follows an amount).
 */
function currencyBefore(before: string) {
  const match = /(?:vnđ|vnd|₫)\s*[+\-]?$/iu.exec(before);
  if (!match) return false;
  const head = before.slice(0, match.index);
  return !/[\p{L}\p{N}]$/u.test(head) && !/\d\s*$/.test(head);
}
/**
 * Money as it is written: thousands grouped by dots or commas ("1.850.000", "2,000,000"). Account
 * numbers are never written that way, so a number in this shape is an amount, however long.
 */
const MONEY = /^\d{1,3}(?:[.,]\d{3})+$/;

/** The Luhn check card numbers pass. */
function luhn(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Digits misread as letters inside a long number ("01234S6789"). */
function fixDigits(line: string) {
  return line.replace(/\d[\dOoIl|SB .\-]*\d/g, (run) => {
    const letters = run.replace(/[\d .\-]/g, "").length;
    const digits = run.replace(/\D/g, "").length;
    // Only a letter or two between digits, inside something long enough to be an account.
    if (letters === 0 || letters > 2 || digits < 7 || /[OoIl|SB]{2}/.test(run) || /\s[OoIl|SB]|[OoIl|SB]\s/.test(run)) return run;
    return run.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
  });
}

type Piece = { text: string; index: number };

/**
 * Account-like numbers in one line: 9 to 19 digits, written plain or in groups.
 * - Groups split by spaces join into one number ("1903 4567 8912 34", "0901 234 567").
 * - A group written with dots, commas or dashes ("0123-456-789", "1.850.000") is a whole number on
 *   its own: it never joins the next one across a space, and its separators must all be the same.
 * - Money-shaped groups ("1.850.000") and numbers with a currency next to them are amounts.
 * - A column break (tab) is never crossed.
 */
function numbersIn(line: string, lineIndex: number): Omit<Found, "score" | "label">[] {
  const found: Omit<Found, "score" | "label">[] = [];
  const add = (raw: string, index: number, plus: boolean) => {
    let digits = raw.replace(/\D/g, "");
    let phone = false;
    if (plus && /^84\d{9}$/.test(digits)) {
      digits = `0${digits.slice(2)}`;
      phone = true;
    }
    if (digits.length < MIN_DIGITS || digits.length > MAX_DIGITS) return;
    const end = index + raw.length;
    if (currencyAfter(line.slice(end)) || currencyBefore(line.slice(0, index))) return;
    phone = phone || /^0[35789]\d{8}$/.test(digits);
    const grouped4 = /^\d{4}([ .\-]\d{4}){3}$/.test(raw) || /^\d{4}([ .\-]\d{4}){3}[ .\-]\d{3}$/.test(raw);
    const card = (digits.length === 16 && (grouped4 || luhn(digits) || digits.startsWith("9704"))) || (digits.length === 19 && digits.startsWith("9704"));
    found.push({ digits, line: lineIndex, index, end, card, phone });
  };
  // Plain groups side by side: one number, or each on its own when together they are too long.
  const addGroups = (group: Piece[], plus: boolean) => {
    if (group.length === 0) return;
    const last = group[group.length - 1];
    const raw = line.slice(group[0].index, last.index + last.text.length);
    if (group.length > 1 && raw.replace(/\D/g, "").length > MAX_DIGITS) group.forEach((piece, i) => add(piece.text, piece.index, plus && i === 0));
    else add(raw, group[0].index, plus);
  };
  const addWritten = (piece: Piece, plus: boolean) => {
    const separators = new Set(piece.text.replace(/\d/g, ""));
    if (separators.size > 1 || MONEY.test(piece.text)) return;
    if (piece.text.replace(/\D/g, "").length <= MAX_DIGITS) return add(piece.text, piece.index, plus);
    // Too long for one account: a list ("0123456789,0987654321"), each part on its own.
    let at = piece.index;
    for (const part of piece.text.split(/(\D)/)) {
      if (/^\d+$/.test(part)) add(part, at, false);
      at += part.length;
    }
  };
  const pattern = /(\+?)(\d(?:[ .,\-]?\d)*)/g;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
    const plus = match[1] === "+";
    const pieces: Piece[] = [];
    let at = match.index + match[1].length;
    for (const part of match[2].split(/( )/)) {
      if (part !== " ") pieces.push({ text: part, index: at });
      at += part.length;
    }
    let group: Piece[] = [];
    pieces.forEach((piece, i) => {
      if (/^\d+$/.test(piece.text)) {
        group.push(piece);
        return;
      }
      addGroups(group, plus && group[0] === pieces[0]);
      group = [];
      addWritten(piece, plus && i === 0);
    });
    addGroups(group, plus && group[0] === pieces[0]);
  }
  return found;
}

const hasDigits = (text: string) => /\d/.test(text);

/** A line that only holds a label (the value is on the next line). */
const labelOnly = (text: string) => !hasDigits(text) && words(text).length <= 6;

/** A person's name as written: letters and spaces, two to seven words. Null otherwise. */
function cleanName(text: string, capsOnly: boolean): string | null {
  let name = text
    .replace(/^[\s:.\-–—=]+/, "")
    .split(/\s[-–—|]\s|[|;,/()\d:\t]/)[0]
    .replace(/\s+/g, " ")
    .trim();
  if (!/^[\p{L} ]+$/u.test(name) || name.length < 4 || name.length > 60) return null;
  let nameWords = name.split(" ");
  // "chị Trần Thị B nhé": a written name is its words with capitals.
  const capital = (word: string) => word[0] !== word[0].toLowerCase();
  const first = nameWords.findIndex(capital);
  if (first >= 0) {
    const after = nameWords.slice(first).findIndex((word) => !capital(word));
    nameWords = nameWords.slice(first, after < 0 ? undefined : first + after);
  }
  name = nameWords.join(" ");
  if (nameWords.length < 2 || nameWords.length > 7) return null;
  if (capsOnly && name !== name.toUpperCase()) return null;
  const folded = words(name);
  if (folded.some((word) => word.length > 7 || NOT_NAME_WORDS.has(word))) return null;
  if (NOT_A_NAME.some((stop) => endOf(folded, stop) >= 0)) return null;
  if (banksInWords(folded, 0).length > 0) return null;
  if ([...NUMBER_LABELS, ...OTHER_LABELS, ...NAME_LABELS].some((label) => label.length > 1 && endOf(folded, label) >= 0)) return null;
  return name;
}

/** A name labelled as the account holder's, from the label's line or the next one. */
function labelledNames(lines: string[]) {
  const names: { name: string; line: number }[] = [];
  lines.forEach((line, index) => {
    const folded = foldText(line);
    for (const label of NAME_LABELS) {
      // Where the label ends in the original line: found word by word on the folded text.
      const pattern = new RegExp(`(^|[^a-z0-9])${label.join("[^a-z0-9]+")}(?![a-z0-9])`);
      const match = pattern.exec(folded);
      if (!match) continue;
      const rest = line.slice(match.index + match[0].length);
      const name = cleanName(rest, false) ?? (!/\p{L}/u.test(rest) && index + 1 < lines.length ? cleanName(lines[index + 1], false) : null);
      if (name) {
        names.push({ name, line: /\p{L}/u.test(rest) ? index : index + 1 });
        break;
      }
    }
  });
  return names;
}

/**
 * Finds the accounts in text. Nothing is ever certain: a number is only chosen when the text points
 * at it, a card-looking number never is, and when several accounts or banks stand out the user picks.
 */
export function readAccountText(text: string): AccountTextRead {
  const lines = text
    .split(/\r?\n/)
    // Spaces become one space; a column break stays a tab.
    .map((line) => fixDigits(line.normalize("NFC").replace(/[^\S\t]+/g, " ").replace(/ ?\t[\t ]*/g, COLUMN).trim()))
    .filter(Boolean);
  const lineWords = lines.map(words);
  const banks = lines.flatMap((_, index) => banksInWords(lineWords[index], index));
  const all = lines.flatMap((line, index) => numbersIn(line, index));
  const where = bankPlaces(lines, lineWords, banks, all);
  // Only a wallet named like a label counts ("MoMo: 0912...", not "chuyển tiền qua MoMo").
  const walletNamed = banks.some((hit) => findBank(hit.bankId)?.kind === "wallet" && where.labelLike(hit));

  const scored: Found[] = all.map((item) => {
    let score = 0;
    const before = words(lines[item.line].slice(0, item.index));
    let label = labelBefore(before);
    if (!label && before.length === 0 && item.line > 0 && labelOnly(lines[item.line - 1])) label = labelBefore(lineWords[item.line - 1]);
    if (label === "account") score += 5;
    if (label === "other") score -= 6;
    if (label === "source") score -= 4;
    if (label === "phone") score += walletNamed ? 4 : -2;
    if (item.phone && label !== "account") score += walletNamed ? 3 : -1;
    // A bank written next to it, as a label: a bank in a sentence nearby says nothing about it.
    if (banks.some((hit) => where.nextTo(hit, item, 1))) score += 2;
    if (item.digits.length <= 14) score += 1;
    return { ...item, score, label };
  });

  // The same number seen twice keeps its best reading.
  const best = new Map<string, Found>();
  for (const item of scored) {
    const seen = best.get(item.digits);
    if (!seen || item.score > seen.score) best.set(item.digits, item);
  }
  const ranked = [...best.values()].sort((a, b) => b.score - a.score || a.line - b.line || a.index - b.index);
  const top = ranked[0];
  const runnerUp = ranked[1];
  const chosen =
    top && !top.card && ((ranked.length === 1 && top.score > -5) || (top.score >= 0 && (!runnerUp || runnerUp.score < top.score))) ? top : null;

  const namedBanks = [...new Set(banks.map((hit) => hit.bankId))];
  const onlyBank = namedBanks.length === 1 ? namedBanks[0] : null;
  const bankFor = pairBanks(lines, banks, scored, where);
  const nameFor = holderNames(lines);

  // A phone number is only an account for a wallet, when labelled as one, or with a bank written next to it.
  const phoneOnly = (item: Found) =>
    !walletNamed && item.label !== "account" && (item.label === "phone" || (item.phone && !bankFor(item, true)));
  const choices: AccountChoice[] = ranked
    // Card numbers are offered; references, amounts and hotlines are not.
    .filter((item) => item.label !== "other" || item.card)
    .slice(0, MAX_CHOICES)
    .map((item) => ({
      bankId: bankFor(item),
      accountNumber: item.digits,
      accountName: nameFor(item),
      context: shown(lines[item.line]),
      likely: !item.card && item.score >= 0 && item.label !== "source" && !phoneOnly(item)
    }))
    // Likely ones first, each group still best first.
    .sort((a, b) => Number(b.likely) - Number(a.likely));

  const picked = chosen ? choices.find((choice) => choice.accountNumber === chosen.digits) ?? null : null;
  // One account stands out, and its bank is known or there is no other bank to choose from.
  const clear = picked
    ? choices.every((choice) => choice === picked || !choice.likely) && (picked.bankId !== null || namedBanks.length <= 1)
    : choices.length === 0;
  return {
    bankId: picked ? picked.bankId : onlyBank,
    accountNumber: picked?.accountNumber ?? "",
    accountName: picked?.accountName ?? "",
    clear,
    choices,
    banks: namedBanks
  };
}

/** Words that go with a bank's name in a label or heading ("Ngân hàng nhận: MB", "Ví MoMo"). */
const BANK_LABEL_WORDS = [
  "ngan hang",
  "ngan hang nhan",
  "ngan hang thu huong",
  "ten ngan hang",
  "nh",
  "bank",
  "bank name",
  "beneficiary bank",
  "receiving bank",
  "den",
  "toi",
  "vao",
  "vi",
  "vi dien tu",
  "wallet",
  "chi nhanh",
  "cn",
  "pgd",
  "tmcp",
  "viet nam",
  "vn"
].flatMap(phrase);
/** Words that may stand between a bank and its number on one line ("MB - STK: 0123..."). */
const LINK_WORDS = new Set([...BANK_LABEL_WORDS, ...NUMBER_LABELS.flat(), "so", "la"]);
/** Where a line splits into separate parts: " - ", "·", "|", ":", brackets, a column break... */
const PARTS = /\s[-–—·|•]\s|[:|·•\t()[\],;/]/;
/** A heading names the bank with at most this many other words; a sentence has more. */
const MOST_HEADING_WORDS = 2;

/**
 * Which bank names are written like labels, so they can belong to a number. A bank named inside a
 * sentence ("NGUYEN VAN B chuyen tien qua MoMo") says nothing about the numbers around it.
 * - On a number's line: next to it, with at most two words or a short label between and no other
 *   number in between ("VCB 0123...", "0123... - Techcombank", "MB - STK: 0987...").
 * - On a line near it: as a heading, a part of its line that is the bank's name with at most two
 *   other words ("Ngân hàng nhận: MB Bank", "VIETCOMBANK - NGUYEN VAN A").
 * A wallet's account is a phone number, so a wallet is never paired with any other number.
 */
function bankPlaces(lines: string[], lineWords: string[][], banks: BankHit[], numbers: Omit<Found, "score" | "label">[]) {
  const numberLines = new Set(numbers.map((item) => item.line));
  const headings = lines.map((line) => {
    const ids = new Set<string>();
    for (const part of line.split(PARTS)) {
      const partWords = words(part);
      const hits = banksInWords(partWords, 0);
      if (hits.length === 0) continue;
      const other = partWords.filter((word, i) => !hits.some((hit) => i >= hit.start && i < hit.end) && !LINK_WORDS.has(word));
      if (other.length <= MOST_HEADING_WORDS) hits.forEach((hit) => ids.add(hit.bankId));
    }
    return ids;
  });
  const span = (item: Omit<Found, "score" | "label">) => ({
    from: words(lines[item.line].slice(0, item.index)).length,
    to: words(lines[item.line].slice(0, item.end)).length
  });
  const linked = (hit: BankHit, item: Omit<Found, "score" | "label">) => {
    if (hit.line !== item.line) return false;
    const { from, to } = span(item);
    const between = hit.end <= from ? lineWords[hit.line].slice(hit.end, from) : hit.start >= to ? lineWords[hit.line].slice(to, hit.start) : [];
    if (between.some(hasDigits)) return false;
    return between.length <= 2 || (between.length <= 4 && between.every((word) => LINK_WORDS.has(word)));
  };
  const heading = (hit: BankHit) => headings[hit.line].has(hit.bankId);
  const sender = (hit: BankHit) => {
    const label = labelBefore(lineWords[hit.line].slice(0, hit.start));
    return label === "other" || label === "source";
  };
  const fits = (hit: BankHit | string, item: Omit<Found, "score" | "label">) => findBank(typeof hit === "string" ? hit : hit.bankId)?.kind !== "wallet" || item.phone;
  const labelLike = (hit: BankHit) => heading(hit) || numbers.some((item) => linked(hit, item));
  return {
    labelLike,
    /** A heading no further than `distance` lines away, on a line with no number of its own. */
    headingNear: (hit: BankHit, item: Omit<Found, "score" | "label">, distance: number) => {
      const away = Math.abs(hit.line - item.line);
      return away > 0 && away <= distance && !numberLines.has(hit.line) && heading(hit) && !sender(hit) && fits(hit, item);
    },
    /** Written next to the number as a label: on its line, or as a heading up to `distance` lines away. */
    nextTo(hit: BankHit, item: Omit<Found, "score" | "label">, distance: number) {
      return (linked(hit, item) && fits(hit, item)) || this.headingNear(hit, item, distance);
    },
    banksFirst: (() => {
      // Bank names above their numbers ("VCB\n0123...") or below them: whichever comes first in the text.
      const bankLines = banks.filter((hit) => !numberLines.has(hit.line) && heading(hit) && !sender(hit)).map((hit) => hit.line);
      return bankLines.length > 0 && numbers.length > 0 && Math.min(...bankLines) < Math.min(...numbers.map((item) => item.line));
    })(),
    /**
     * Without a bank next to it: the only bank written like a label in the whole text. A bank only
     * named in a sentence counts when nothing else is named and the number is labelled an account.
     */
    fallback(item: Found): string | null {
      const labelled = [...new Set(banks.filter(labelLike).map((hit) => hit.bankId))];
      const named = [...new Set(banks.map((hit) => hit.bankId))];
      const id = labelled.length === 1 ? labelled[0] : labelled.length === 0 && named.length === 1 && item.label === "account" ? named[0] : null;
      return id && fits(id, item) ? id : null;
    }
  };
}

/**
 * The bank written next to each number (bankPlaces): on its line (in order when a line has several
 * numbers and banks), else a heading just above or below (two lines at most). "Từ tài khoản 2000... -
 * ACB" names the sender's bank, so it only belongs to the number on its line. Without one, the only
 * bank in the text; null when that cannot be told.
 */
function pairBanks(lines: string[], banks: BankHit[], numbers: Found[], where: ReturnType<typeof bankPlaces>) {
  const distinct = (hits: BankHit[]) => [...new Set(hits.map((hit) => hit.bankId))];

  // `nearOnly`: no falling back on the only bank in the text.
  return (item: Found, nearOnly = false): string | null => {
    const same = banks.filter((hit) => hit.line === item.line && where.nextTo(hit, item, 0)).sort((a, b) => a.start - b.start);
    if (same.length > 0) {
      const ids = distinct(same);
      if (ids.length === 1) return ids[0];
      const inLine = numbers.filter((other) => other.line === item.line).sort((a, b) => a.index - b.index);
      // "VCB 0123... MB 0987...": as many banks as numbers, in order.
      if (inLine.length === same.length) return same[inLine.findIndex((other) => other.index === item.index)].bankId;
      const from = words(lines[item.line].slice(0, item.index)).length;
      const to = words(lines[item.line].slice(0, item.end)).length;
      const gaps = same.map((hit) => ({ id: hit.bankId, gap: hit.end <= from ? from - hit.end : Math.max(0, hit.start - to) })).sort((a, b) => a.gap - b.gap);
      return gaps[1] && gaps[1].gap === gaps[0].gap && gaps[1].id !== gaps[0].id ? null : gaps[0].id;
    }
    for (const distance of [1, 2]) {
      const near = banks.filter((hit) => Math.abs(hit.line - item.line) === distance && where.headingNear(hit, item, distance));
      if (near.length === 0) continue;
      const above = distinct(near.filter((hit) => hit.line < item.line));
      const below = distinct(near.filter((hit) => hit.line > item.line));
      if (above.length > 1 || below.length > 1) return null;
      if (above.length === 1 && below.length === 1) return where.banksFirst ? above[0] : below[0];
      return above[0] ?? below[0];
    }
    return nearOnly ? null : where.fallback(item);
  };
}

/** A line as shown to the user: column breaks as wide spaces, cut when long. */
function shown(line: string) {
  const text = line.replace(/\t/g, "   ");
  return text.length > MAX_CONTEXT ? `${text.slice(0, MAX_CONTEXT - 3)}...` : text;
}

/** Who holds each number: a labelled name close by; else a name in capitals right next to it. */
function holderNames(lines: string[]) {
  const labelled = labelledNames(lines);
  return (item: Found) => {
    const near = labelled.filter((name) => Math.abs(name.line - item.line) <= MAX_NAME_DISTANCE).sort((a, b) => Math.abs(a.line - item.line) - Math.abs(b.line - item.line));
    if (near.length > 0) return near[0].name;
    const line = lines[item.line];
    for (const part of [line.slice(item.end), line.slice(0, item.index), lines[item.line + 1] ?? "", lines[item.line - 1] ?? ""]) {
      const name = cleanName(withoutBanks(part), true);
      if (name) return name;
    }
    return "";
  };
}

/** The text with bank names taken out ("VCB NGUYEN VAN A" -> "NGUYEN VAN A"). */
function withoutBanks(text: string) {
  const raw = text.trim().split(/\s+/);
  // Only whole words at either end are dropped, so the rest is left as written.
  let start = 0;
  let end = raw.length;
  while (start < end && banksInWords(words(raw.slice(start, start + 1).join(" ")), 0).length > 0) start += 1;
  while (end > start && banksInWords(words(raw.slice(end - 1, end).join(" ")), 0).length > 0) end -= 1;
  return raw.slice(start, end).join(" ");
}

/** True when something in the text could fill the form. */
export function foundSomething(read: AccountTextRead) {
  return Boolean(read.bankId || read.choices.length > 0 || read.banks.length > 0);
}

/** Wide apart, for text of this height: a column break, not a space (COLUMN_GAP). */
const farApart = (left: TextLine, right: TextLine) => right.x - (left.x + left.width) > COLUMN_GAP * Math.max(left.height, right.height);

/** A recognised line split where its words are far apart (two buttons read as one line). */
function lineParts(item: TextLine): TextLine[] {
  const lineWords = (item.words ?? []).filter((word) => word.text.trim()).sort((a, b) => a.x - b.x);
  if (lineWords.length < 2) return [item];
  const parts: TextLine[][] = [[lineWords[0]]];
  for (const word of lineWords.slice(1)) {
    const part = parts[parts.length - 1];
    if (farApart(part[part.length - 1], word)) parts.push([word]);
    else part.push(word);
  }
  if (parts.length === 1) return [item];
  return parts.map((part) => {
    const last = part[part.length - 1];
    return { text: part.map((word) => word.text.trim()).join(" "), x: part[0].x, y: item.y, width: last.x + last.width - part[0].x, height: item.height };
  });
}

/**
 * Lines of recognised text put back in reading order: lines at the same height become one line,
 * left to right, so a label and its value side by side ("Số tài khoản    0123456789") stay together.
 * Pieces far apart on a row are kept apart by a column break (a tab), which no number is read
 * across: two amount buttons side by side never make one long number.
 */
export function joinTextLines(items: TextLine[]): string {
  const sorted = items
    .flatMap(lineParts)
    .filter((item) => item.text.trim())
    .sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));
  const rows: { center: number; height: number; items: TextLine[] }[] = [];
  for (const item of sorted) {
    const center = item.y + item.height / 2;
    const row = rows[rows.length - 1];
    if (row && Math.abs(center - row.center) <= Math.min(row.height, item.height) / 2) {
      row.items.push(item);
      row.height = Math.max(row.height, item.height);
    } else {
      rows.push({ center, height: item.height, items: [item] });
    }
  }
  return rows
    .map((row) =>
      row.items
        .sort((a, b) => a.x - b.x)
        .map((item, i, all) => (i === 0 ? "" : farApart(all[i - 1], item) ? COLUMN : " ") + item.text.trim())
        .join("")
    )
    .join("\n");
}
