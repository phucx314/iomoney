import { findPayCodes, parseNotificationAmount, PendingPayCode, REQUEST_CODE_TTL_MS } from "../domain/payCode";
import { database } from "./database";

/**
 * Codes of request QRs (money coming in, domain/requestQr.ts), waiting for the bank's notification.
 * Kept apart from quick pay's pay_codes, which record a payment by themselves: a request's match is
 * only remembered (the amount the bank showed and when), and the user decides whether to record it.
 * Nothing of the notification's text is kept. A code is matched once, and deleted once the user
 * recorded or skipped it.
 */
export const REQUEST_CODES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS request_codes (
    code TEXT PRIMARY KEY NOT NULL,
    debt_id INTEGER,
    counterparty_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    matched_at TEXT,
    matched_amount REAL
  );`;

/** A request open in the sheet: its debt (null: everything the person owes), the amount and the note (without the code). */
export type RequestCodeDraft = { code: string; debtId: number | null; counterpartyId: number; amount: number; note: string };

/** Money a bank notification showed for a request: waiting for the user to record or skip it. */
export type RequestMatch = {
  code: string;
  debtId: number | null;
  counterpartyId: number;
  /** What the notification showed, else what was asked for. */
  amount: number;
  /** What the QR asked for. */
  expected: number;
  note: string;
  matchedAt: string;
};

type Row = { code: string; debt_id: number | null; counterparty_id: number; amount: number; note: string; matched_at: string | null; matched_amount: number | null };

/** Saves a request's code, or its new amount and note; it waits REQUEST_CODE_TTL_MS from when it was made. A matched code is not changed. */
export async function saveRequestCode(draft: RequestCodeDraft, now = new Date()) {
  const db = await database();
  const created = now.toISOString();
  const expires = new Date(now.getTime() + REQUEST_CODE_TTL_MS).toISOString();
  await db.runAsync(
    `INSERT INTO request_codes (code, debt_id, counterparty_id, amount, note, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET amount = excluded.amount, note = excluded.note
     WHERE request_codes.matched_at IS NULL`,
    [draft.code.toUpperCase(), draft.debtId, draft.counterpartyId, Math.abs(draft.amount), draft.note, created, expires]
  );
}

/** Codes still waiting for a notification (direction "in"). Expired ones that never matched are deleted on the way. */
export async function listWaitingRequestCodes(now = new Date()): Promise<PendingPayCode[]> {
  const db = await database();
  const at = now.toISOString();
  await db.runAsync("DELETE FROM request_codes WHERE expires_at <= ? AND matched_at IS NULL", [at]);
  const rows = await db.getAllAsync<{ code: string; expires_at: string }>("SELECT code, expires_at FROM request_codes WHERE matched_at IS NULL AND expires_at > ? ORDER BY created_at", [at]);
  return rows.map((row) => ({ code: row.code, expiresAt: row.expires_at, direction: "in" as const }));
}

/** Every code kept now, requests' and quick pays', waiting or done: a new code must be none of them. */
export async function listPayCodesInUse() {
  const db = await database();
  return (await db.getAllAsync<{ code: string }>("SELECT code FROM request_codes UNION SELECT code FROM pay_codes")).map((row) => row.code);
}

function fromRow(row: Row): RequestMatch {
  return {
    code: row.code,
    debtId: row.debt_id,
    counterpartyId: row.counterparty_id,
    amount: row.matched_amount ?? row.amount,
    expected: row.amount,
    note: row.note,
    matchedAt: row.matched_at ?? ""
  };
}

/**
 * A bank notification's text against the waiting request codes. For the first one found: remembers
 * the amount it shows (or the one asked for) and when, never the text, and returns it for the user
 * to confirm. A code already matched, expired or unknown gives null, so one notification is asked about once.
 */
export async function takeRequestMatch(text: string, now = new Date()): Promise<RequestMatch | null> {
  const db = await database();
  const at = now.toISOString();
  for (const code of findPayCodes(text)) {
    const row = await db.getFirstAsync<Row>("SELECT * FROM request_codes WHERE code = ? AND matched_at IS NULL AND expires_at > ?", [code, at]);
    if (!row) continue;
    const amount = parseNotificationAmount(text) ?? row.amount;
    const claim = await db.runAsync("UPDATE request_codes SET matched_at = ?, matched_amount = ? WHERE code = ? AND matched_at IS NULL", [at, amount, code]);
    if (claim.changes !== 1) continue;
    return fromRow({ ...row, matched_at: at, matched_amount: amount });
  }
  return null;
}

/** Matches the user has not recorded or skipped yet, oldest first. */
export async function listRequestMatches(): Promise<RequestMatch[]> {
  const db = await database();
  const rows = await db.getAllAsync<Row>("SELECT * FROM request_codes WHERE matched_at IS NOT NULL ORDER BY matched_at, code");
  return rows.map(fromRow);
}

/** Recorded or skipped: the code is done and forgotten. */
export async function dropRequestCode(code: string) {
  const db = await database();
  await db.runAsync("DELETE FROM request_codes WHERE code = ?", [code.toUpperCase()]);
}
