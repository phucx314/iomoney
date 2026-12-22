/**
 * Spending challenges: what each kind asks, and how far along one is. Pure functions; the data
 * layer (data/challengeRepository.ts) reads each day's spending and logging counts and saves the
 * status these return.
 *
 * - A challenge starts on the day it is made and runs for whole days (start and end included).
 *   Only transactions dated inside that window count.
 * - Spending is what reports count as expense: not transfers between own accounts, not cash debt
 *   money, not rows excluded from reports, not deleted rows. "Logging" is any row at all.
 * - A finished challenge (completed) never changes again, and neither does a failed one once its
 *   window is over. Inside the window the status follows the data: a cap that went over fails at
 *   once, and comes back if the row that took it over is fixed.
 */

export type ChallengeKind = "cap" | "no_spend" | "cut_down" | "streak";
export type ChallengeStatus = "active" | "completed" | "failed" | "cancelled";

export const CHALLENGE_KINDS: ChallengeKind[] = ["cap", "no_spend", "cut_down", "streak"];

/** At most this many run at once. */
export const MAX_ACTIVE_CHALLENGES = 3;

/** How long a cap, no-spend or cut-down challenge runs, in days. */
export const CHALLENGE_DURATIONS = [7, 14, 30];
/** How many days in a row a logging streak asks for. */
export const STREAK_LENGTHS = [7, 14, 21, 30];
/** How much less a cut-down challenge asks for, in percent. */
export const CUT_DOWN_PERCENTS = [10, 20, 30, 50];
/** A suggested cap: this share of what the same days cost before. */
export const SUGGESTED_CAP_SHARE = 0.8;
/** Suggested amounts are rounded to this (VND). */
const ROUND_TO = 10_000;

export type Challenge = {
  id: number;
  uid: string;
  kind: ChallengeKind;
  /** A category name, or "" for all spending. Not used by a logging streak. */
  category: string;
  /** cap: the most to spend (VND). no_spend: days without spending. cut_down: percent less. streak: days. */
  target: number;
  /** cut_down: what the same number of days just before the start cost, read when it was made. */
  baseline: number;
  /** yyyy-mm-dd, both included. */
  startDate: string;
  endDate: string;
  status: ChallengeStatus;
  /** What it ended with: the money spent (cap, cut_down) or the days counted (no_spend, streak). */
  result: number | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** One day inside a window: what was spent (in the challenge's category, or in all) and how many rows were logged. */
export type ChallengeDay = { day: string; spend: number; count: number };

export type ChallengeProgress = {
  status: "active" | "completed" | "failed";
  /** cap, cut_down: spent so far. */
  spent: number;
  /** cap: the cap. cut_down: the most it may cost to succeed. */
  limit: number;
  /** no_spend: days without spending so far. streak: days logged so far. */
  days: number;
  /** no_spend, streak: the days asked for. */
  goalDays: number;
  /** For a progress bar, 0..1 (cap and cut_down: the share of the limit used, may pass 1 before clamping). */
  ratio: number;
  /** Days left, today included (0 once it is over). */
  daysLeft: number;
};

const DAY_MS = 86_400_000;

function keyToUtc(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** yyyy-mm-dd plus `days` (may be negative). */
export function addDaysToKey(key: string, days: number) {
  const date = new Date(keyToUtc(key) + days * DAY_MS);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/** Whole days from `from` to `to` (to - from). */
export function daysBetweenKeys(from: string, to: string) {
  return Math.round((keyToUtc(to) - keyToUtc(from)) / DAY_MS);
}

/** yyyy-mm-dd shown as dd/MM/yyyy. */
export function keyToCsvDate(key: string) {
  const [year, month, day] = key.split("-");
  return `${day}/${month}/${year}`;
}

/** The window of a challenge started today that runs `days` days. */
export function challengeWindow(today: string, days: number) {
  return { startDate: today, endDate: addDaysToKey(today, Math.max(1, Math.round(days)) - 1) };
}

/** The same number of days just before a window, for "less than before". */
export function previousWindow(startDate: string, endDate: string) {
  const length = daysBetweenKeys(startDate, endDate) + 1;
  return { startDate: addDaysToKey(startDate, -length), endDate: addDaysToKey(startDate, -1) };
}

/** The most a cut-down challenge may cost to succeed. */
export function cutDownLimit(baseline: number, percent: number) {
  return Math.max(0, Math.floor(baseline * (1 - percent / 100)));
}

/** A suggested amount, rounded down to a round number (at least one step). */
export function roundSuggestion(amount: number) {
  if (amount <= 0) return 0;
  return Math.max(ROUND_TO, Math.floor(amount / ROUND_TO) * ROUND_TO);
}

/**
 * Whether the challenge's status may still change: running, or failed with its window not over yet
 * (or over without its result kept yet: it is judged once more, then kept).
 */
export function stillOpen(challenge: Pick<Challenge, "status" | "endDate" | "result">, today: string) {
  if (challenge.status === "active") return true;
  return challenge.status === "failed" && (today <= challenge.endDate || challenge.result === null);
}

/**
 * How far along a challenge is on `today`, from its window's days (days with nothing logged may
 * be left out). Rows dated outside the window are ignored.
 */
export function evaluateChallenge(challenge: Pick<Challenge, "kind" | "target" | "baseline" | "startDate" | "endDate">, days: ChallengeDay[], today: string): ChallengeProgress {
  const { kind, startDate, endDate } = challenge;
  const target = Math.max(0, challenge.target);
  const byDay = new Map<string, ChallengeDay>();
  for (const day of days) {
    if (day.day < startDate || day.day > endDate) continue;
    const seen = byDay.get(day.day);
    byDay.set(day.day, seen ? { day: day.day, spend: seen.spend + day.spend, count: seen.count + day.count } : day);
  }
  const spent = [...byDay.values()].reduce((sum, day) => sum + Math.max(0, day.spend), 0);
  const ended = today > endDate;
  const length = daysBetweenKeys(startDate, endDate) + 1;
  const daysLeft = ended ? 0 : today < startDate ? length : daysBetweenKeys(today, endDate) + 1;
  const base = { spent: 0, limit: 0, days: 0, goalDays: 0, daysLeft };

  if (kind === "cap") {
    const status = spent > target ? "failed" : ended ? "completed" : "active";
    return { ...base, status, spent, limit: target, ratio: target > 0 ? spent / target : spent > 0 ? 1 : 0 };
  }

  if (kind === "cut_down") {
    const limit = cutDownLimit(challenge.baseline, target);
    const status = ended ? (spent <= limit ? "completed" : "failed") : "active";
    return { ...base, status, spent, limit, ratio: limit > 0 ? spent / limit : spent > 0 ? 1 : 0 };
  }

  // Days that are over: from the start to yesterday (or to the end, once it is over).
  const lastClosed = ended ? endDate : addDaysToKey(today, -1);
  const closedDays: string[] = [];
  for (let key = startDate; key <= lastClosed && key <= endDate; key = addDaysToKey(key, 1)) closedDays.push(key);

  if (kind === "no_spend") {
    const goal = Math.min(target, length);
    const quiet = closedDays.filter((key) => (byDay.get(key)?.spend ?? 0) <= 0).length;
    // Today still can be one if nothing is spent yet; every later day can.
    const todayOpen = !ended && today >= startDate ? ((byDay.get(today)?.spend ?? 0) <= 0 ? 1 : 0) : 0;
    const later = ended ? 0 : today < startDate ? length : daysBetweenKeys(today, endDate);
    const status = quiet >= goal ? "completed" : quiet + todayOpen + later < goal ? "failed" : "active";
    return { ...base, status, days: quiet, goalDays: goal, ratio: goal > 0 ? quiet / goal : 1 };
  }

  // Logging streak: every day of the window, today included once it has a row.
  const goal = length;
  const missed = closedDays.some((key) => (byDay.get(key)?.count ?? 0) <= 0);
  let logged = closedDays.length;
  if (!ended && today >= startDate && today <= endDate && (byDay.get(today)?.count ?? 0) > 0) logged += 1;
  const status = missed ? "failed" : logged >= goal ? "completed" : "active";
  return { ...base, status, days: missed ? closedDays.filter((key) => (byDay.get(key)?.count ?? 0) > 0).length : logged, goalDays: goal, ratio: goal > 0 ? logged / goal : 1 };
}

/** What a finished challenge keeps as its result (see Challenge.result). */
export function resultOf(kind: ChallengeKind, progress: ChallengeProgress) {
  return kind === "cap" || kind === "cut_down" ? progress.spent : progress.days;
}

/** What the user picks when making one. */
export type ChallengeDraft = {
  kind: ChallengeKind;
  category: string;
  target: number;
  /** cap, no_spend, cut_down: the window's length. streak: the same as its target. */
  days: number;
};

/** Spending in the days just before a new window: per category, and in all. */
export type SpendingBefore = { total: number; byCategory: { category: string; spend: number }[] };

/** Why a draft cannot start, or null when it can. */
export type DraftProblem = "too_many" | "no_target" | "too_many_days" | "nothing_before" | null;

export function draftProblem(draft: ChallengeDraft, activeCount: number, before: SpendingBefore | null): DraftProblem {
  if (activeCount >= MAX_ACTIVE_CHALLENGES) return "too_many";
  if (!(draft.target > 0)) return "no_target";
  if (draft.kind === "no_spend" && draft.target > draft.days) return "too_many_days";
  if (draft.kind === "cut_down" && baselineFor(draft, before) <= 0) return "nothing_before";
  return null;
}

/** What the days before cost in the draft's category (or in all). */
export function baselineFor(draft: Pick<ChallengeDraft, "category">, before: SpendingBefore | null) {
  if (!before) return 0;
  if (!draft.category) return before.total;
  return before.byCategory.find((item) => item.category === draft.category)?.spend ?? 0;
}

/**
 * A first draft for a kind, from the user's own spending in the days before (the same number of
 * days the window runs): the category they spent most on, a cap at 80% of what it cost, 20% less,
 * no-spend days about a third of the window.
 */
export function suggestDraft(kind: ChallengeKind, days: number, before: SpendingBefore | null, keepCategory?: string): ChallengeDraft {
  if (kind === "streak") return { kind, category: "", target: days, days };
  const top = before?.byCategory.find((item) => item.spend > 0)?.category ?? "";
  const category = keepCategory !== undefined ? keepCategory : top;
  if (kind === "no_spend") return { kind, category, target: Math.max(1, Math.round(days / 3)), days };
  if (kind === "cut_down") return { kind, category, target: 20, days };
  const spent = baselineFor({ category }, before);
  return { kind, category, target: roundSuggestion(spent * SUGGESTED_CAP_SHARE), days };
}

/** How many no-spend days may be asked for in a window of `days`. */
export function noSpendChoices(days: number) {
  return [1, 2, 3, 5, 7, 10, 14, 20].filter((count) => count <= days);
}
