import { BANKS, findBank } from "./banks";
import { plainText, type Subscription } from "./subscriptions";

/**
 * What the user keeps about an account beyond its name: its kind (cash, bank, e-wallet, card), who
 * issues it, a card's last 4 digits and expiry, and whether it is still in use. Labels, input
 * cleaning and the checks behind the card warnings. Never a full card number or a CVV. Pure functions.
 */

export type AccountKind = "cash" | "bank" | "ewallet" | "card" | "other";
export type AccountStatus = "active" | "locked" | "closed";

export const ACCOUNT_KINDS: AccountKind[] = ["cash", "bank", "ewallet", "card", "other"];
export const ACCOUNT_STATUSES: AccountStatus[] = ["active", "locked", "closed"];

/** The account every ledger starts with: it is cash unless the user says otherwise. */
export const CASH_ACCOUNT = "Cash";

export type AccountDetails = {
  name: string;
  kind: AccountKind;
  /** Bank or wallet name ("Techcombank", "MoMo"); "" when not set. */
  issuer: string;
  /** The known bank or wallet (domain/banks.ts) when there is one, for its logo; "" otherwise. */
  bankId: string;
  /** A card's last 4 digits, or "". */
  last4: string;
  /** A card's expiry as "YYYY-MM", or "". */
  expiry: string;
  status: AccountStatus;
};

/**
 * The kind as stored: "" (never set) reads as cash for the Cash account and "other" for the rest,
 * so existing accounts need no migration.
 */
export function readKind(stored: string | null | undefined, name: string): AccountKind {
  if (ACCOUNT_KINDS.includes(stored as AccountKind)) return stored as AccountKind;
  return name === CASH_ACCOUNT ? "cash" : "other";
}

/**
 * The known bank of a free-text issuer: the one whose short name, id or full name it is (marks and
 * case ignored). Null when none, or when more than one could be meant.
 */
export function matchBankByName(issuer: string) {
  const plain = plainText(issuer);
  if (!plain) return null;
  const matches = BANKS.filter((bank) => [bank.shortName, bank.id, bank.name].some((name) => plainText(name) === plain));
  return matches.length === 1 ? matches[0] : null;
}

/** The bank as stored, or matched from the issuer when none was stored (older accounts); "" when unknown. */
export function readBankId(stored: string | null | undefined, issuer: string) {
  if (stored && findBank(stored)) return stored;
  return matchBankByName(issuer)?.id ?? "";
}

export function readStatus(stored: string | null | undefined): AccountStatus {
  return ACCOUNT_STATUSES.includes(stored as AccountStatus) ? (stored as AccountStatus) : "active";
}

/** Digits in a row that look like a whole card number (12 to 19). */
const CARD_NUMBER = /\d(?:[ -]?\d){11,18}/;

/** Whether a text holds what looks like a full card number (so it must not be saved). */
export function looksLikeCardNumber(text: string) {
  return CARD_NUMBER.test(text);
}

/**
 * The last-4 box as typed or pasted: digits only, at most 4. Something longer (a pasted card
 * number) keeps only its last 4, and `trimmed` says so, so the user can be told why.
 */
export function sanitizeLast4(text: string) {
  const digits = text.replace(/\D/g, "");
  return { last4: digits.slice(-4), trimmed: digits.length > 4 };
}

/** "08/27", "8/2027", "0827" -> "2027-08"; "" for empty; null when it is not a month and year. */
export function parseExpiryInput(text: string): string | null {
  const value = text.trim();
  if (!value) return "";
  const match = /^(\d{1,2})\s*[/.-]?\s*(\d{2}|\d{4})$/.exec(value);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** "2027-08" -> "08/27"; "" when not set. */
export function expiryText(expiry: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(expiry);
  return match ? `${match[2]}/${match[1].slice(2)}` : "";
}

/** Checks details before they are saved; the first problem, or null. Codes, so the screen words them. */
export function detailsProblem(details: AccountDetails): "name" | "cardNumber" | "last4" | "expiry" | null {
  if (!details.name.trim()) return "name";
  if (looksLikeCardNumber(details.name) || looksLikeCardNumber(details.issuer)) return "cardNumber";
  if (details.last4 && !/^\d{4}$/.test(details.last4)) return "last4";
  if (details.expiry && !/^\d{4}-(0[1-9]|1[0-2])$/.test(details.expiry)) return "expiry";
  return null;
}

/** What is kept: trimmed; last 4 and expiry only for the kinds that have them (expiry for cards only). */
export function cleanDetails(details: AccountDetails): AccountDetails {
  const kind = details.kind;
  const bank = kind === "cash" ? null : findBank(details.bankId);
  return {
    name: details.name.trim(),
    kind,
    // A known bank names itself; "Other" keeps what was typed.
    issuer: kind === "cash" ? "" : bank ? bank.shortName : details.issuer.trim(),
    bankId: bank?.id ?? "",
    last4: kind === "card" || kind === "bank" || kind === "ewallet" ? details.last4 : "",
    expiry: kind === "card" ? details.expiry : "",
    status: details.status
  };
}

/** Parts of an account's label: its name, "••4321", and a card's expiry ("08/27"). */
export function labelParts(details: Pick<AccountDetails, "name" | "last4" | "expiry" | "kind">) {
  return {
    name: details.last4 ? `${details.name} ••${details.last4}` : details.name,
    expiry: details.kind === "card" ? expiryText(details.expiry) : ""
  };
}

/** Days a card's expiry is warned about ahead. */
export const EXPIRY_WARNING_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * A card's expiry against today (dd/MM/yyyy): it works until the end of its month. "expired" after
 * that, "soon" within EXPIRY_WARNING_DAYS of it, "ok" otherwise, null without an expiry.
 */
export function expiryState(expiry: string, today: string): "ok" | "soon" | "expired" | null {
  const match = /^(\d{4})-(\d{2})$/.exec(expiry);
  if (!match) return null;
  const [day, month, year] = today.split("/").map(Number);
  const todayMs = Date.UTC(year, month - 1, day);
  // Last day of the expiry month: day 0 of the next month.
  const lastDay = Date.UTC(Number(match[1]), Number(match[2]), 0);
  const left = Math.round((lastDay - todayMs) / DAY_MS);
  if (left < 0) return "expired";
  return left <= EXPIRY_WARNING_DAYS ? "soon" : "ok";
}

/** The accounts a new entry may pick: all but closed ones (a closed one still shows on old records). */
export function pickableAccounts(names: string[], details: Map<string, AccountDetails>) {
  return names.filter((name) => details.get(name)?.status !== "closed");
}

export type CardWarning = {
  account: AccountDetails;
  reason: "expired" | "soon" | "locked" | "closed";
  /** The plans in use (active or trial) still paid from it. */
  plans: Subscription[];
};

/**
 * Accounts that need the user's attention because plans are still charged to them: a card that
 * expired or expires soon, or any account marked locked or closed. Suggestions only: nothing is
 * changed. Closed or locked first, then expired, then soon.
 */
export function cardWarnings(accounts: AccountDetails[], subscriptions: Subscription[], today: string): CardWarning[] {
  const warnings: CardWarning[] = [];
  for (const account of accounts) {
    const plans = subscriptions.filter((item) => (item.status === "active" || item.status === "trial") && item.account === account.name);
    if (plans.length === 0) continue;
    if (account.status === "closed" || account.status === "locked") {
      warnings.push({ account, reason: account.status, plans });
      continue;
    }
    const state = account.kind === "card" ? expiryState(account.expiry, today) : null;
    if (state === "expired" || state === "soon") warnings.push({ account, reason: state, plans });
  }
  const order = { closed: 0, locked: 1, expired: 2, soon: 3 };
  return warnings.sort((a, b) => order[a.reason] - order[b.reason] || a.account.name.localeCompare(b.account.name));
}

/** The active plans paid from an account (a card's details list them). */
export function plansPaidFrom(name: string, subscriptions: Subscription[]) {
  return subscriptions.filter((item) => (item.status === "active" || item.status === "trial") && item.account === name);
}
