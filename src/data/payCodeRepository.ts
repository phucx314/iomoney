import { findPayCodes, parseNotificationAmount, PAY_CODE_TTL_MS, PendingPayCode } from "../domain/payCode";
import { database } from "./database";
import { OverpaymentError, recordDebtPayment } from "./debtRepository";
import { todayCsvDate } from "./transactionsRepository";

/**
 * Pay codes waiting for the bank's notification (domain/payCode.ts). Only the code and what the
 * quick pay was for are kept, never anything from a notification. A code is used once.
 */
export const PAY_CODES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS pay_codes (
    code TEXT PRIMARY KEY NOT NULL,
    debt_id INTEGER NOT NULL,
    counterparty_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    account TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    payment_id INTEGER
  );
`;

export type PayCodeDraft = { code: string; debtId: number; counterpartyId: number; amount: number; note: string; account: string };

/** Saves the code of an open quick pay, or its new amount and note; it expires PAY_CODE_TTL_MS after it was made. */
export async function savePayCode(draft: PayCodeDraft, now = new Date()) {
  const db = await database();
  const created = now.toISOString();
  const expires = new Date(now.getTime() + PAY_CODE_TTL_MS).toISOString();
  await db.runAsync(
    `INSERT INTO pay_codes (code, debt_id, counterparty_id, amount, note, account, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(code) DO UPDATE SET amount = excluded.amount, note = excluded.note, account = excluded.account
     WHERE pay_codes.used_at IS NULL`,
    [draft.code, draft.debtId, draft.counterpartyId, Math.abs(draft.amount), draft.note, draft.account, created, expires]
  );
}

/** Codes still waiting: not used, not expired. Old ones are deleted on the way. */
export async function listPendingPayCodes(now = new Date()): Promise<PendingPayCode[]> {
  const db = await database();
  const at = now.toISOString();
  await db.runAsync("DELETE FROM pay_codes WHERE expires_at <= ?", [at]);
  return db.getAllAsync<PendingPayCode>("SELECT code, expires_at AS expiresAt FROM pay_codes WHERE used_at IS NULL AND expires_at > ? ORDER BY created_at", [at]);
}

export async function isPayCodeUsed(code: string) {
  const db = await database();
  const row = await db.getFirstAsync<{ used_at: string | null }>("SELECT used_at FROM pay_codes WHERE code = ?", [code.toUpperCase()]);
  return Boolean(row?.used_at);
}

/**
 * Marks a code used when its payment is recorded by hand ("Transferred?"), so a late notification
 * does not record it again. False when it was used already (the notification came first).
 */
export async function claimPayCode(code: string, now = new Date()) {
  const db = await database();
  const result = await db.runAsync("UPDATE pay_codes SET used_at = ? WHERE code = ? AND used_at IS NULL", [now.toISOString(), code.toUpperCase()]);
  return result.changes === 1;
}

/** Undoes claimPayCode when the payment could not be recorded. */
export async function releasePayCode(code: string) {
  const db = await database();
  await db.runAsync("UPDATE pay_codes SET used_at = NULL, payment_id = NULL WHERE code = ?", [code.toUpperCase()]);
}

export type PayCodeMatch =
  | {
      kind: "recorded";
      code: string;
      paymentId: number;
      debtId: number;
      counterpartyId: number;
      /** What was recorded: the notification's amount when it shows one, else the quick pay's. */
      amount: number;
      /** The quick pay's amount; differs from `amount` when the notification showed another one. */
      expected: number;
    }
  /** More than what is left on the debt (or it was settled meanwhile): the user decides in the payment form. */
  | { kind: "overpaid"; code: string; debtId: number; counterpartyId: number; amount: number; note: string; account: string };

/**
 * A bank notification's text (only ever one that holds a code) against the waiting codes: records the
 * debt payment for the first one found, like a payment made by hand, and marks the code used. A code
 * already used, expired or unknown does nothing, so the same notification twice records once.
 */
export async function applyPayCodeMatch(text: string, now = new Date()): Promise<PayCodeMatch | null> {
  const db = await database();
  for (const code of findPayCodes(text)) {
    const row = await db.getFirstAsync<{ debt_id: number; counterparty_id: number; amount: number; note: string; account: string }>(
      "SELECT debt_id, counterparty_id, amount, note, account FROM pay_codes WHERE code = ? AND used_at IS NULL AND expires_at > ?",
      [code, now.toISOString()]
    );
    if (!row) continue;
    // Claimed first: a second notification for the same code finds it used.
    const claim = await db.runAsync("UPDATE pay_codes SET used_at = ? WHERE code = ? AND used_at IS NULL", [now.toISOString(), code]);
    if (claim.changes !== 1) continue;
    const amount = parseNotificationAmount(text) ?? row.amount;
    try {
      const paymentId = await recordDebtPayment({ debtId: row.debt_id, amount, date: todayCsvDate(), note: row.note, account: row.account || "Cash" });
      await db.runAsync("UPDATE pay_codes SET payment_id = ? WHERE code = ?", [paymentId, code]);
      return { kind: "recorded", code, paymentId, debtId: row.debt_id, counterpartyId: row.counterparty_id, amount, expected: row.amount };
    } catch (error) {
      if (error instanceof OverpaymentError) {
        return { kind: "overpaid", code, debtId: row.debt_id, counterpartyId: row.counterparty_id, amount, note: row.note, account: row.account || "Cash" };
      }
      // Not recorded: the code waits again.
      await db.runAsync("UPDATE pay_codes SET used_at = NULL WHERE code = ?", [code]);
      throw error;
    }
  }
  return null;
}
