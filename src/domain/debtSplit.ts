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
  /** Editing a split already saved ("Edit split"): its debts as they are. */
  edit?: SplitEdit;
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

export type SavedGroupProblem = "" | "empty" | "taken" | "missing";

/** Renames a saved group, keeping its place; a name another group has is refused. */
export function renameSavedGroup(groups: SavedSplitGroup[], from: string, to: string): { groups: SavedSplitGroup[]; problem: SavedGroupProblem } {
  const name = to.trim();
  const key = from.trim().toLowerCase();
  if (!name) return { groups, problem: "empty" };
  if (!groups.some((item) => item.name.toLowerCase() === key)) return { groups, problem: "missing" };
  if (groups.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.name.toLowerCase() !== key)) return { groups, problem: "taken" };
  return { groups: groups.map((item) => (item.name.toLowerCase() === key ? { ...item, name } : item)), problem: "" };
}

/** Takes a saved group out (case aside). */
export function withoutSavedGroup(groups: SavedSplitGroup[], name: string): SavedSplitGroup[] {
  return groups.filter((item) => item.name.toLowerCase() !== name.trim().toLowerCase());
}

// ---------------------------------------------------------------------------
// Editing a whole split at once
// ---------------------------------------------------------------------------

/** A person already in the split being edited: their debt and what they have paid on it. */
export type SplitMember = { debtId: number; counterpartyId: number; name: string; principal: number; paid: number };

/** The split as saved, for "Edit split": its debts and my part (the expense row, cash only). */
export type SplitEdit = { groupId: string; members: SplitMember[]; myPart: number };

export type SplitEditBlock = { reason: "paid_removed" | "below_paid"; name: string; paid: number } | null;

export type SplitEditPlan = {
  /** Debts that stay, with their new amount. */
  keep: { debtId: number; principal: number }[];
  /** People new to the split: a debt each. */
  add: { person: SplitPerson; principal: number }[];
  /** Debts of people taken out (none of them paid anything). */
  remove: number[];
  /** Why it cannot be saved as it is. */
  block: SplitEditBlock;
};

/**
 * What saving an edited split does to its debts: someone still in keeps their debt at their new
 * part, someone new gets a debt, someone taken out loses theirs. A person who has paid something
 * stays in, and their part never drops below what they paid.
 */
export function planSplitEdit(members: SplitMember[], people: SplitPerson[], shares: number[]): SplitEditPlan {
  const keep: SplitEditPlan["keep"] = [];
  const add: SplitEditPlan["add"] = [];
  const kept = new Set<number>();
  let block: SplitEditBlock = null;
  people.forEach((person, index) => {
    const principal = shares[index] ?? 0;
    const member = person.counterpartyId !== null ? members.find((item) => item.counterpartyId === person.counterpartyId && !kept.has(item.debtId)) : undefined;
    if (!member) {
      add.push({ person, principal });
      return;
    }
    kept.add(member.debtId);
    keep.push({ debtId: member.debtId, principal });
    if (!block && principal < member.paid) block = { reason: "below_paid", name: member.name, paid: member.paid };
  });
  const removed = members.filter((member) => !kept.has(member.debtId));
  const paidOut = removed.find((member) => member.paid > 0);
  if (paidOut) block = { reason: "paid_removed", name: paidOut.name, paid: paidOut.paid };
  return { keep, add, remove: removed.map((member) => member.debtId), block };
}

/**
 * The split form filled from a saved split: its people, the total (their parts and mine), and
 * "Split evenly" when the parts are what an even split gives, otherwise each person's amount.
 */
export function splitDraftForEdit(edit: SplitEdit, direction: DebtDirection, myCategory: string): { split: DebtSplitDraft; total: number } {
  const includeMe = direction === "they_owe_me" && edit.myPart > 0;
  const principals = edit.members.map((member) => member.principal);
  const total = principals.reduce((sum, amount) => sum + amount, 0) + (includeMe ? edit.myPart : 0);
  const people: SplitPerson[] = edit.members.map((member) => ({ counterpartyId: member.counterpartyId, name: member.name, share: null }));
  const even = splitDebt(total, people, includeMe, "even");
  const isEven = !even.problem && even.shares.every((share, index) => share === principals[index]);
  return {
    split: {
      people: isEven ? people : people.map((person, index) => ({ ...person, share: principals[index] })),
      includeMe,
      mode: isEven ? "even" : "custom",
      myCategory,
      saveAs: "",
      edit
    },
    total
  };
}
