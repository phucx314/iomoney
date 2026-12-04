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

/** One line of recognised text and where it is in the picture (any unit, top-left origin). */
export type TextLine = { text: string; x: number; y: number; width: number; height: number };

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
  "content"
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

/** Which kind of label the end of these words is, if any. Labels meaning something else win. */
function labelBefore(before: string[]): "other" | "source" | "phone" | "account" | null {
  const tail = before.slice(-6);
  const near = (labels: string[][]) => labels.some((label) => endOf(tail, label) >= 0);
  if (near(OTHER_LABELS)) return "other";
  if (near(SOURCE_LABELS)) return "source";
  if (near(PHONE_LABELS)) return "phone";
  if (near(NUMBER_LABELS)) return "account";
  return null;
}

type Label = ReturnType<typeof labelBefore>;
type Found = { digits: string; line: number; index: number; end: number; score: number; card: boolean; phone: boolean; label: Label };

/** A currency right after the number makes it an amount ("500000000 đ", not "đều"). */
const CURRENCY_AFTER = /^\s*(?:vnđ|vnd|đồng|dong|đ|d|₫)(?![\p{L}\p{N}])/iu;
const AMOUNT = /^\d{1,3}(?:\.\d{3})+$/;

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

/** Account-like numbers in one line: 9 to 19 digits, spaces, dots or dashes allowed inside. */
function numbersIn(line: string, lineIndex: number): Omit<Found, "score" | "label">[] {
  const found: Omit<Found, "score" | "label">[] = [];
  const take = (raw: string, index: number, plus: boolean) => {
    let digits = raw.replace(/\D/g, "");
    if (digits.length > MAX_DIGITS && /\s/.test(raw)) {
      // Two numbers side by side: each is looked at on its own.
      let at = index;
      for (const part of raw.split(/(\s+)/)) {
        if (/\S/.test(part)) take(part, at, false);
        at += part.length;
      }
      return;
    }
    let phone = false;
    if (plus && /^84\d{9}$/.test(digits)) {
      digits = `0${digits.slice(2)}`;
      phone = true;
    }
    if (digits.length < MIN_DIGITS || digits.length > MAX_DIGITS) return;
    const end = index + raw.length;
    if (AMOUNT.test(raw.trim()) || CURRENCY_AFTER.test(line.slice(end))) return;
    phone = phone || /^0[35789]\d{8}$/.test(digits);
    const grouped4 = /^\d{4}([ .\-]\d{4}){3}$/.test(raw.trim()) || /^\d{4}([ .\-]\d{4}){3}[ .\-]\d{3}$/.test(raw.trim());
    const card = (digits.length === 16 && (grouped4 || luhn(digits) || digits.startsWith("9704"))) || (digits.length === 19 && digits.startsWith("9704"));
    found.push({ digits, line: lineIndex, index, end, card, phone });
  };
  const pattern = /(\+?)(\d(?:[ .\-]?\d)*)/g;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) take(match[2], match.index + match[1].length, match[1] === "+");
  return found;
}

const hasDigits = (text: string) => /\d/.test(text);

/** A line that only holds a label (the value is on the next line). */
const labelOnly = (text: string) => !hasDigits(text) && words(text).length <= 6;

/** A person's name as written: letters and spaces, two to seven words. Null otherwise. */
function cleanName(text: string, capsOnly: boolean): string | null {
  let name = text
    .replace(/^[\s:.\-–—=]+/, "")
    .split(/\s[-–—|]\s|[|;,/()\d:]/)[0]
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
    .map((line) => fixDigits(line.normalize("NFC").replace(/\s+/g, " ").trim()))
    .filter(Boolean);
  const lineWords = lines.map(words);
  const banks = lines.flatMap((_, index) => banksInWords(lineWords[index], index));
  const walletNamed = banks.some((hit) => findBank(hit.bankId)?.kind === "wallet");

  const all = lines.flatMap((line, index) => numbersIn(line, index));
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
    if (banks.some((hit) => Math.abs(hit.line - item.line) <= 1)) score += 2;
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
  const bankFor = pairBanks(lines, lineWords, banks, scored, onlyBank);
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
      context: lines[item.line].length > MAX_CONTEXT ? `${lines[item.line].slice(0, MAX_CONTEXT - 3)}...` : lines[item.line],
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

/**
 * The bank written next to each number: on its line (in order when a line has several numbers and
 * banks), else on the line just above or below (two lines at most) that has no number of its own.
 * "Từ tài khoản 2000... - ACB" names the sender's bank, so it only belongs to the number on its line.
 * Without one, the only bank in the whole text; null when that cannot be told.
 */
function pairBanks(lines: string[], lineWords: string[][], banks: BankHit[], numbers: Found[], onlyBank: string | null) {
  const numberLines = new Set(numbers.map((item) => item.line));
  const sender = (hit: BankHit) => {
    const label = labelBefore(lineWords[hit.line].slice(0, hit.start));
    return label === "other" || label === "source";
  };
  const distinct = (hits: BankHit[]) => [...new Set(hits.map((hit) => hit.bankId))];
  // Bank names above their numbers ("VCB\n0123...") or below them: whichever comes first in the text.
  const bankLines = banks.filter((hit) => !numberLines.has(hit.line) && !sender(hit)).map((hit) => hit.line);
  const banksFirst = bankLines.length > 0 && numbers.length > 0 && Math.min(...bankLines) < Math.min(...numbers.map((item) => item.line));

  // `nearOnly`: no falling back on the only bank in the text.
  return (item: Found, nearOnly = false): string | null => {
    const same = banks.filter((hit) => hit.line === item.line).sort((a, b) => a.start - b.start);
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
      const near = banks.filter((hit) => Math.abs(hit.line - item.line) === distance && !numberLines.has(hit.line) && !sender(hit));
      if (near.length === 0) continue;
      const above = distinct(near.filter((hit) => hit.line < item.line));
      const below = distinct(near.filter((hit) => hit.line > item.line));
      if (above.length > 1 || below.length > 1) return null;
      if (above.length === 1 && below.length === 1) return banksFirst ? above[0] : below[0];
      return above[0] ?? below[0];
    }
    return nearOnly ? null : onlyBank;
  };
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

/**
 * Lines of recognised text put back in reading order: lines at the same height become one line,
 * left to right, so a label and its value side by side ("Số tài khoản    0123456789") stay together.
 */
export function joinTextLines(items: TextLine[]): string {
  const sorted = items.filter((item) => item.text.trim()).sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));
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
  return rows.map((row) => row.items.sort((a, b) => a.x - b.x).map((item) => item.text.trim()).join("  ")).join("\n");
}
