import {
  addCategoryRows,
  CategoryGuess,
  CategoryHistoryRow,
  CategoryIndex,
  emptyCategoryIndex,
  finishCategoryIndex,
  guessCategoryFromHistory
} from "../domain/categoryGuess";
import { database } from "./database";

/** Rows read for the index: newest first, enough for years of use. */
const HISTORY_LIMIT = 20000;
/** Rows indexed between two screen updates. */
const BUILD_PART = 1000;
const DATE_KEY = "substr(date, 7, 4) || substr(date, 4, 2) || substr(date, 1, 2)";

/**
 * Plain income and expense rows with a note, newest first. Transfers, debt rows (the debt itself
 * and its payments) and deleted rows are left out: their category says nothing about the note.
 */
export async function listCategoryHistoryRows(limit = HISTORY_LIMIT): Promise<CategoryHistoryRow[]> {
  const db = await database();
  return db.getAllAsync<CategoryHistoryRow>(
    `SELECT note, category, amount FROM transactions
     WHERE deleted_at IS NULL AND transfer_id IS NULL AND debt_id IS NULL AND debt_payment_id IS NULL
       AND report_group IN ('expense', 'income', 'gift', 'refund')
       AND TRIM(note) <> '' AND TRIM(category) <> '' AND amount <> 0
     ORDER BY ${DATE_KEY} DESC, created_at DESC, id DESC
     LIMIT ?`,
    [limit]
  );
}

/** Changes whenever a row is added, edited, deleted, restored or purged. */
async function historyStamp(): Promise<string> {
  const db = await database();
  const row = await db.getFirstAsync<{ n: number; u: string | null; i: number | null; c: number | null }>(
    "SELECT COUNT(*) AS n, MAX(updated_at) AS u, MAX(id) AS i, TOTAL(LENGTH(category)) AS c FROM transactions"
  );
  return `${row?.n ?? 0}|${row?.u ?? ""}|${row?.i ?? 0}|${row?.c ?? 0}`;
}

let cached: { stamp: string; index: CategoryIndex } | null = null;
let building: { stamp: string; promise: Promise<CategoryIndex> } | null = null;

/**
 * The index, built once and again only after the rows changed (a cheap check per call), so
 * guessing while the user types reads no rows.
 */
export async function loadCategoryIndex(): Promise<CategoryIndex> {
  const stamp = await historyStamp();
  if (cached?.stamp === stamp) return cached.index;
  if (building?.stamp === stamp) return building.promise;
  const promise = listCategoryHistoryRows().then(async (rows) => {
    // In parts, giving the screen a turn between them: a slow phone stays smooth while it builds.
    const index = emptyCategoryIndex();
    const keyOf = new Map<string, string>();
    for (let from = 0; from < rows.length; from += BUILD_PART) {
      if (from > 0) await new Promise((resolve) => setTimeout(resolve, 0));
      addCategoryRows(index, rows.slice(from, from + BUILD_PART), from, keyOf);
    }
    finishCategoryIndex(index);
    cached = { stamp, index };
    return index;
  });
  building = { stamp, promise };
  try {
    return await promise;
  } finally {
    if (building?.promise === promise) building = null;
  }
}

/** The category the user's own history gives `note`, or null (see domain/categoryGuess). */
export async function guessCategory(note: string, sign: -1 | 0 | 1 = 0): Promise<CategoryGuess | null> {
  if (!note.trim()) return null;
  return guessCategoryFromHistory(await loadCategoryIndex(), note, sign);
}

/** Tests: forget the index (a fresh database can repeat a stamp). */
export function resetCategoryIndex() {
  cached = null;
  building = null;
}
