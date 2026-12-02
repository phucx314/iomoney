import { bankByBin } from "./banks";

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
      /** A wallet that receives through a bank account ("99MM..." MoMo, "99ZP..." ZaloPay). */
      walletLabel: string;
    }
  | { kind: "wallet"; payload: string; bankId: string; accountNumber: string; accountName: string }
  | { kind: "other"; payload: string; accountName: string }
  /** Looks like a payment code but its check code is wrong: must not be saved. */
  | { kind: "damaged"; payload: string };

const NAPAS_GUID = "A000000727";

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
  if (!/^\d{6}$/.test(bin) || !/^[0-9A-Za-z]{1,40}$/.test(accountNumber)) return { kind: "other", payload, accountName };
  const amount = Number(fields.get("54"));
  return {
    kind: "vietqr",
    payload,
    bin,
    bankId: bankByBin(bin)?.id ?? null,
    accountNumber,
    accountName,
    amount: Number.isFinite(amount) && amount > 0 ? amount : null,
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
    label: code.kind === "vietqr" ? code.walletLabel : ""
  };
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
