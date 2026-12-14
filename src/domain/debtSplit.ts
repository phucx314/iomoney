import { splitShares } from "./subscriptions";
import type { DebtDirection } from "./types";

/**
 * A debt split between several people ("electricity 1.000.000 between the 5 of us"): one debt per
 * person, saved together under one group id. Who pays what comes from splitShares, the same rule
 * shared subscriptions use: set amounts first, the rest evenly in whole dong.
 */

export type DebtSplitMode = "even" | "custom";

/** One person of a split: someone in the contact book (id) or a new name. */
export type SplitPerson = {
  counterpartyId: number | null;
  name: string;
  /** "custom" only: their set amount; null takes an even part of what is left. */
  share: number | null;
};

export type DebtSplitDraft = {
  people: SplitPerson[];
  /** "Count me in": I take an even part too (only when they owe me). */
  includeMe: boolean;
  mode: DebtSplitMode;
  /** Money moved now and I am in: my part is an expense in this category. */
  myCategory: string;
  /** Kept as a saved group under this name, when not empty. */
  saveAs: string;
};

export type SplitProblem = "" | "empty" | "over" | "short" | "zero";

export type SplitResult = {
  /** Each person's part, in the order of `people`. */
  shares: number[];
  /** My part: what is left of the total (0 when I am not in). */
  mine: number;
  problem: SplitProblem;
};

/** At least this many people make it a split. */
export const MIN_SPLIT_PEOPLE = 2;

/** Only money they owe me is split with me in it; when I owe several people, each lent me their part. */
export function splitIncludesMe(split: Pick<DebtSplitDraft, "includeMe">, direction: DebtDirection) {
  return direction === "they_owe_me" && split.includeMe;
}

/**
 * Who owes what of `total`. Even: the total in equal whole-dong parts, the odd dong to me (or the
 * first person when I am not in). Custom: set amounts as typed, anyone left empty takes an even part
 * of the rest. A problem means it cannot be saved as it is.
 */
export function splitDebt(total: number, people: SplitPerson[], includeMe: boolean, mode: DebtSplitMode): SplitResult {
  const members = people.map((person, index) => ({ uid: String(index), counterpartyUid: "", share: mode === "custom" ? person.share : null }));
  const { shares, mine } = splitShares(total, members, { includeMe });
  const amounts = shares.map((share) => share.amount);
  const problem: SplitProblem =
    people.length < MIN_SPLIT_PEOPLE || Math.round(total) <= 0
      ? "empty"
      : mine < 0
        ? "over"
        : !includeMe && mine > 0
          ? "short"
          : amounts.some((amount) => amount <= 0)
            ? "zero"
            : "";
  return { shares: amounts, mine: Math.max(0, mine), problem };
}

/** The same person twice in one split: by id, or by name for new people. */
export function samePerson(a: SplitPerson, b: SplitPerson) {
  if (a.counterpartyId !== null || b.counterpartyId !== null) return a.counterpartyId === b.counterpartyId;
  return a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
}

export const EMPTY_SPLIT: DebtSplitDraft = { people: [], includeMe: true, mode: "even", myCategory: "", saveAs: "" };

// ---------------------------------------------------------------------------
// Saved groups ("Room 4B"): the same people again next month in one tap
// ---------------------------------------------------------------------------

export type SavedSplitGroup = { name: string; counterpartyIds: number[] };

export const MAX_SAVED_GROUPS = 12;

/** Saved groups as stored; anything unreadable is left out. */
export function parseSavedGroups(raw: string | null): SavedSplitGroup[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is SavedSplitGroup => Boolean(item) && typeof item.name === "string" && Array.isArray(item.counterpartyIds))
      .map((item) => ({ name: item.name.trim(), counterpartyIds: item.counterpartyIds.filter((id) => Number.isInteger(id)) }))
      .filter((item) => item.name && item.counterpartyIds.length >= MIN_SPLIT_PEOPLE)
      .slice(0, MAX_SAVED_GROUPS);
  } catch {
    return [];
  }
}

/** Adds a group, or replaces the one with the same name (case aside); the newest first. */
export function withSavedGroup(groups: SavedSplitGroup[], group: SavedSplitGroup): SavedSplitGroup[] {
  const name = group.name.trim();
  const ids = Array.from(new Set(group.counterpartyIds));
  if (!name || ids.length < MIN_SPLIT_PEOPLE) return groups;
  return [{ name, counterpartyIds: ids }, ...groups.filter((item) => item.name.toLowerCase() !== name.toLowerCase())].slice(0, MAX_SAVED_GROUPS);
}
