import { bankByBin, findBank } from "./banks";

/**
 * Reads what a payment QR says. VietQR (NAPAS) is EMVCo TLV text: two digits id, two digits
 * length, value. Field 38 holds the NAPAS id, the bank's BIN and the account (or card) number,
 * 59 the account name, 54 the amount, 63 a CRC over everything before it. The bank and account are
 * only read from a code whose CRC is right, so a wrong account number is never shown.
 */
export type ParsedQr =
  | {
      kind: "vietqr";
      payload: string;
      bin: string;
      /** Null when the bank is not in the registry (the BIN is still exact). */
      bankId: string | null;
      accountNumber: string;
      accountName: string;
      /** Fixed amount inside the code, if any (a QR made for one payment). */
      amount: number | null;
      /** Transfer note inside the code (field 62, sub-field 08), "" when none. */
      note: string;
      /** A wallet that receives through a bank account ("99MM..." MoMo, "99ZP..." ZaloPay). */
      walletLabel: string;
    }
  | { kind: "wallet"; payload: string; bankId: string; accountNumber: string; accountName: string }
  | { kind: "other"; payload: string; accountName: string }
  /** Looks like a payment code but its check code is wrong: must not be saved. */
  | { kind: "damaged"; payload: string };

const NAPAS_GUID = "A000000727";
/** Transfer to an account (a card number would be QRIBFTTC, which is never made here). */
const TO_ACCOUNT = "QRIBFTTA";
/**
 * Longest typed account a QR is made for. Believed to be the NAPAS limit, but not confirmed in its
 * specification; longer ones are copied instead. Scanned codes are not limited by it.
 */
const TYPED_QR_MAX = 19;
const ACCOUNT_NUMBER = /^[0-9A-Za-z]{1,40}$/;

type Tlv = Map<string, string>;

function parseTlv(text: string): Tlv | null {
  const fields: Tlv = new Map();
  let at = 0;
  while (at < text.length) {
    const head = text.slice(at, at + 4);
    if (!/^\d{4}$/.test(head)) return null;
    const length = Number(head.slice(2));
    const value = text.slice(at + 4, at + 4 + length);
    if (value.length !== length) return null;
    if (!fields.has(head.slice(0, 2))) fields.set(head.slice(0, 2), value);
    at += 4 + length;
  }
  return fields.size > 0 ? fields : null;
}

function utf8Bytes(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return bytes;
}

/** CRC-16/CCITT-FALSE as four uppercase hex digits. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of utf8Bytes(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parsePaymentQr(raw: string): ParsedQr {
  const payload = raw.trim();
  return payload.startsWith("000201") ? parseEmv(payload) : parseWallet(payload);
}

function parseEmv(payload: string): ParsedQr {
  const crcAt = payload.length - 8;
  if (crcAt < 0 || payload.slice(crcAt, crcAt + 4) !== "6304") return { kind: "damaged", payload };
  if (crc16(payload.slice(0, crcAt + 4)) !== payload.slice(crcAt + 4).toUpperCase()) return { kind: "damaged", payload };
  const fields = parseTlv(payload);
  // A right CRC with lengths that do not add up (e.g. a name counted in bytes): the code is kept
  // as it is, but nothing is read from it.
  if (!fields) return { kind: "other", payload, accountName: "" };
  const accountName = (fields.get("59") ?? "").trim();
  const napas = parseTlv(fields.get("38") ?? "");
  const beneficiary = napas?.get("00") === NAPAS_GUID ? parseTlv(napas.get("01") ?? "") : null;
  const bin = beneficiary?.get("00") ?? "";
  const accountNumber = (beneficiary?.get("01") ?? "").trim();
  if (!/^\d{6}$/.test(bin) || !ACCOUNT_NUMBER.test(accountNumber)) return { kind: "other", payload, accountName };
  const amount = Number(fields.get("54"));
  return {
    kind: "vietqr",
    payload,
    bin,
    bankId: bankByBin(bin)?.id ?? null,
    accountNumber,
    accountName,
    amount: Number.isFinite(amount) && amount > 0 ? amount : null,
    note: (parseTlv(fields.get("62") ?? "")?.get("08") ?? "").trim(),
    walletLabel: /^99MM/i.test(accountNumber) ? "MoMo" : /^99ZP/i.test(accountNumber) ? "ZaloPay" : ""
  };
}

/** MoMo's own "2|99|phone|name|..." codes and wallet links; anything else is kept as "other". */
function parseWallet(payload: string): ParsedQr {
  const momo = payload.match(/^2\|99\|(0\d{9})\|([^|]*)/);
  if (momo) return { kind: "wallet", payload, bankId: "momo", accountNumber: momo[1], accountName: momo[2].trim() };
  const host = payload.match(/^https?:\/\/([^/?#:@]+)(?=[/?#:]|$)/i)?.[1].toLowerCase() ?? "";
  if (host === "momo.vn" || host.endsWith(".momo.vn")) return { kind: "wallet", payload, bankId: "momo", accountNumber: "", accountName: "" };
  if (host === "zalopay.vn" || host.endsWith(".zalopay.vn")) return { kind: "wallet", payload, bankId: "zalopay", accountNumber: "", accountName: "" };
  return { kind: "other", payload, accountName: "" };
}

/** Codes found in one image, the most useful first: VietQR, then wallets, then anything else. */
export function rankPaymentQrs(payloads: string[]): ParsedQr[] {
  const order = { vietqr: 0, wallet: 1, other: 2, damaged: 3 } as const;
  return [...new Set(payloads.map((item) => item.trim()).filter(Boolean))].map(parsePaymentQr).sort((a, b) => order[a.kind] - order[b.kind]);
}

/** The only payment code among those found, or null when there is none or it is not clear which one. */
export function singlePaymentQr(codes: ParsedQr[]) {
  const payable = codes.filter((code) => code.kind === "vietqr" || code.kind === "wallet");
  return payable.length === 1 ? payable[0] : null;
}

/** What a scanned code saves; null for a damaged code (never saved). */
export function paymentQrDraft(code: ParsedQr) {
  if (code.kind === "damaged") return null;
  return {
    payload: code.payload,
    bankId: code.kind === "other" ? null : code.bankId,
    accountNumber: code.kind === "other" ? "" : code.accountNumber,
    accountName: code.accountName,
    label: code.kind === "vietqr" ? code.walletLabel : "",
    source: "scan" as const
  };
}

// ---------------------------------------------------------------------------
// Accounts typed by hand
// ---------------------------------------------------------------------------

/** An account number without the spaces, dots and dashes people write in it. Always text: zeros at the start count. */
export function cleanAccountNumber(typed: string) {
  return typed.normalize("NFKC").replace(/[\s.\-\u2010-\u2015\u2212\u200B-\u200D\u2060\uFEFF]/g, "");
}

/** What a VietQR can hold: letters and digits, 40 at most. `account` is already cleaned. */
export function isAccountNumber(account: string) {
  return ACCOUNT_NUMBER.test(account);
}

const tlv = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

/** A static VietQR for a bank account: no amount and no name inside. */
export function buildVietQr(bin: string, account: string) {
  if (!/^\d{6}$/.test(bin) || !ACCOUNT_NUMBER.test(account)) throw new Error("not a bank account");
  const beneficiary = tlv("00", bin) + tlv("01", account);
  const body =
    tlv("00", "01") +
    tlv("01", "11") +
    tlv("38", tlv("00", NAPAS_GUID) + tlv("01", beneficiary) + tlv("02", TO_ACCOUNT)) +
    tlv("53", "704") +
    tlv("58", "VN") +
    "6304";
  return body + crc16(body);
}

/** Longest transfer note put in a QR: what bank apps keep without cutting it. */
export const TRANSFER_NOTE_MAX = 25;

/** A transfer note every bank accepts: no Vietnamese marks (đ -> d), only letters, digits and single spaces, 25 at most. */
export function cleanTransferNote(note: string) {
  const plain = note.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
  return plain
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .replace(/ +/g, " ")
    .trim()
    .slice(0, TRANSFER_NOTE_MAX)
    .trim();
}

/**
 * A VietQR for one payment: the amount (whole VND; none when 0) and the transfer note are filled in,
 * so the bank app only asks to confirm. The note is cleaned (cleanTransferNote).
 */
export function buildVietQrWithAmount(bin: string, account: string, amount: number, note: string) {
  if (!/^\d{6}$/.test(bin) || !ACCOUNT_NUMBER.test(account)) throw new Error("not a bank account");
  const whole = Number.isFinite(amount) ? Math.round(amount) : 0;
  const cleanNote = cleanTransferNote(note);
  const beneficiary = tlv("00", bin) + tlv("01", account);
  const body =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("38", tlv("00", NAPAS_GUID) + tlv("01", beneficiary) + tlv("02", TO_ACCOUNT)) +
    tlv("53", "704") +
    (whole > 0 ? tlv("54", String(whole)) : "") +
    tlv("58", "VN") +
    (cleanNote ? tlv("62", tlv("08", cleanNote)) : "") +
    "6304";
  return body + crc16(body);
}

/**
 * The bank account a payment QR can be made for, or null (a wallet, an unknown bank, an old
 * picture, a number that is not an account): those can only be copied. A scanned VietQR gives its
 * own BIN and account; a typed account needs a known bank.
 */
export function quickPayAccount(code: { payload: string; bankId: string | null; accountNumber: string }): { bin: string; account: string } | null {
  if (code.payload) {
    const parsed = parsePaymentQr(code.payload);
    if (parsed.kind === "vietqr") return { bin: parsed.bin, account: parsed.accountNumber };
  }
  const bank = findBank(code.bankId);
  const account = cleanAccountNumber(code.accountNumber);
  return bank?.kind === "bank" && bank.bin && isAccountNumber(account) && account.length <= TYPED_QR_MAX ? { bin: bank.bin, account } : null;
}

/**
 * The QR made for a typed account, or "" when it can only be copied: for a wallet a phone number is
 * not known to be a valid transfer target, and for other banks the BIN is not known. Nor is one made for a number that may be too long for bank apps.
 */
export function typedQrPayload(bankId: string | null, account: string) {
  const bank = findBank(bankId);
  return bank?.kind === "bank" && bank.bin && isAccountNumber(account) && account.length <= TYPED_QR_MAX ? buildVietQr(bank.bin, account) : "";
}

/** Something to show or scan: a QR, or an old picture of one. A copy-only account has neither. */
export function hasPaymentQr(code: { payload: string; imageUri: string }) {
  return Boolean(code.payload || code.imageUri);
}

/**
 * The same key = the same account, typed or scanned. "" when there is no account number, or when
 * the code asks for a fixed amount (it does not replace a code for any amount).
 */
export function paymentAccountKey(code: { payload: string; bankId: string | null; accountNumber: string; label: string }) {
  const account = cleanAccountNumber(code.accountNumber).toUpperCase();
  if (!account) return "";
  const parsed = code.payload ? parsePaymentQr(code.payload) : null;
  if (parsed?.kind === "vietqr" && parsed.amount) return "";
  // Without a known bank, the label says which one it is.
  const bank = parsed?.kind === "vietqr" ? parsed.bankId ?? `bin:${parsed.bin}` : code.bankId ?? `other:${code.label.trim().toLowerCase()}`;
  return `${bank}|${account}`;
}

/** Groups of four so a number can be checked by eye; short numbers and plain names stay as they are. */
export function groupAccountNumber(account: string) {
  const compact = cleanAccountNumber(account);
  return compact.length >= 7 && /\d/.test(compact) ? compact.replace(/(.{4})(?=.)/g, "$1 ") : compact;
}

/**
 * A new code whose QR names no account holder starts with the contact's name, for the user to
 * check. A name found in the QR always wins.
 */
export function withHolderName<T extends { accountName: string }>(draft: T, contactName: string): T {
  const name = contactName.trim();
  return draft.accountName.trim() || !name ? draft : { ...draft, accountName: name };
}

/** Fixed amount inside a saved code (a QR made for one payment), or null. */
export function paymentQrAmount(payload: string) {
  const parsed = parsePaymentQr(payload);
  return parsed.kind === "vietqr" ? parsed.amount : null;
}
