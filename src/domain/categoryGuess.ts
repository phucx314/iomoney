/**
 * Guesses a category from the user's own history: the categories they gave to rows with the same
 * (or a close) note. Pure: the rows come from data/categoryHistory.ts.
 *
 * - Exact: the note matches once amounts, dates, accents, case and spacing are set aside
 *   ("Ăn trưa 50k" = "an trua"). One such row is enough, if its category is not contested.
 * - Near: the note starts the same way ("an tru" while typing "an trua"), or shares most words
 *   (Dice >= 0.6). Needs at least two rows for the winner and a clear lead.
 * Rows count more when recent; the most used category still wins over one recent change of mind.
 */

/** A plain income or expense row (no transfer, debt or deleted rows), newest first. */
export type CategoryHistoryRow = { note: string; category: string; amount: number };

export type CategoryGuess = {
  category: string;
  match: "exact" | "near";
  /** Rows behind the guess (with the winning category). */
  rows: number;
};

type Hit = { category: string; sign: 1 | -1; order: number };

export type CategoryIndex = {
  /** Note key -> its rows, newest first. */
  exact: Map<string, Hit[]>;
  /** Word -> note keys that contain it. */
  byToken: Map<string, string[]>;
  /** Every note key, sorted (prefix search). */
  keys: string[];
  /** Words of each note key. */
  tokens: Map<string, string[]>;
};

/** Words too common to tell notes apart. */
const STOP_WORDS = new Set(["va", "voi", "and", "the", "for", "of", "to", "with"]);
const DATE = /\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/g;
// 50k, 1.5tr, 200.000d, 120000 vnd, 1tr5, 30 nghin...
const AMOUNT = /\b\d+(?:[.,]\d+)*\s*(?:k|nghin|ngan|tr|trieu|m|million|b|ty|ti|d|vnd|dong)?\d*\b/g;

/** The note with amounts, dates, accents, case, punctuation and extra spaces set aside. */
export function noteKey(note: string): string {
  return note
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(DATE, " ")
    .replace(AMOUNT, " ")
    // Once accents are gone Vietnamese is plain a-z.
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function words(key: string): string[] {
  return Array.from(new Set(key.split(" ").filter((word) => word.length >= 2 && !STOP_WORDS.has(word))));
}

export function emptyCategoryIndex(): CategoryIndex {
  return { exact: new Map(), byToken: new Map(), keys: [], tokens: new Map() };
}

/**
 * Adds `rows` (newest first, continuing from `firstOrder`). Call finishCategoryIndex after the
 * last part: adding in parts lets the app build a big index without freezing the screen.
 */
export function addCategoryRows(index: CategoryIndex, rows: CategoryHistoryRow[], firstOrder: number, keyOf = new Map<string, string>()) {
  rows.forEach((row, i) => {
    const category = row.category.trim();
    if (!category || !row.note.trim() || row.amount === 0) return;
    let key = keyOf.get(row.note);
    if (key === undefined) keyOf.set(row.note, (key = noteKey(row.note)));
    if (!key) return;
    const hit: Hit = { category, sign: row.amount < 0 ? -1 : 1, order: firstOrder + i };
    const hits = index.exact.get(key);
    if (hits) {
      hits.push(hit);
      return;
    }
    index.exact.set(key, [hit]);
    const list = words(key);
    index.tokens.set(key, list);
    for (const word of list) {
      const keys = index.byToken.get(word);
      if (keys) keys.push(key);
      else index.byToken.set(word, [key]);
    }
  });
}

export function finishCategoryIndex(index: CategoryIndex) {
  index.keys = Array.from(index.exact.keys()).sort();
  return index;
}

/** The whole index at once; `rows` newest first. */
export function buildCategoryIndex(rows: CategoryHistoryRow[]): CategoryIndex {
  const index = emptyCategoryIndex();
  addCategoryRows(index, rows, 0);
  return finishCategoryIndex(index);
}

const EXACT_SHARE = 0.5;
const NEAR_SHARE = 0.6;
const NEAR_DICE = 0.6;
const PREFIX_MIN = 3;
const PREFIX_LIMIT = 200;

/** Recent rows weigh more: 1, 0.9, 0.81... never below 0.15. */
const recency = (position: number) => Math.max(0.9 ** position, 0.15);

function vote(hits: { hit: Hit; weight: number }[]) {
  hits.sort((a, b) => a.hit.order - b.hit.order);
  const score = new Map<string, { weight: number; rows: number; newest: number }>();
  let total = 0;
  hits.forEach(({ hit, weight }, position) => {
    const w = weight * recency(position);
    total += w;
    const entry = score.get(hit.category);
    if (entry) {
      entry.weight += w;
      entry.rows += 1;
    } else score.set(hit.category, { weight: w, rows: 1, newest: hit.order });
  });
  let best: { category: string; weight: number; rows: number; newest: number } | null = null;
  for (const [category, entry] of score) {
    if (!best || entry.weight > best.weight || (entry.weight === best.weight && entry.newest < best.newest)) best = { category, ...entry };
  }
  return best && total > 0 ? { ...best, share: best.weight / total } : null;
}

/** Note keys starting with `key` (the user is still typing the last word). */
function keysStartingWith(index: CategoryIndex, key: string): string[] {
  const { keys } = index;
  let low = 0;
  let high = keys.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (keys[mid] < key) low = mid + 1;
    else high = mid;
  }
  const found: string[] = [];
  for (let i = low; i < keys.length && found.length < PREFIX_LIMIT && keys[i].startsWith(key); i++) if (keys[i] !== key) found.push(keys[i]);
  return found;
}

/**
 * The category the user's history points to for `note`, or null when it is not clear enough.
 * `sign`: -1 for an expense, 1 for income; 0 when not known (rows of both kinds count).
 */
export function guessCategoryFromHistory(index: CategoryIndex, note: string, sign: -1 | 0 | 1 = 0): CategoryGuess | null {
  const key = noteKey(note);
  if (!key) return null;
  const fits = (hit: Hit) => !sign || hit.sign === sign;

  const exactHits = (index.exact.get(key) ?? []).filter(fits);
  if (exactHits.length > 0) {
    const best = vote(exactHits.map((hit) => ({ hit, weight: 1 })));
    // Rows with this very note disagree: say nothing rather than guess.
    return best && best.share >= EXACT_SHARE ? { category: best.category, match: "exact", rows: best.rows } : null;
  }

  const similar = new Map<string, number>();
  if (key.length >= PREFIX_MIN) for (const other of keysStartingWith(index, key)) similar.set(other, 1);
  const own = words(key);
  if (own.length > 0) {
    const overlap = new Map<string, number>();
    for (const word of own) for (const other of index.byToken.get(word) ?? []) overlap.set(other, (overlap.get(other) ?? 0) + 1);
    for (const [other, shared] of overlap) {
      const dice = (2 * shared) / (own.length + (index.tokens.get(other)?.length ?? 0));
      if (dice >= NEAR_DICE) similar.set(other, Math.max(similar.get(other) ?? 0, dice));
    }
  }
  const nearHits: { hit: Hit; weight: number }[] = [];
  for (const [other, weight] of similar) for (const hit of index.exact.get(other) ?? []) if (fits(hit)) nearHits.push({ hit, weight });
  if (nearHits.length < 2) return null;
  const best = vote(nearHits);
  return best && best.rows >= 2 && best.share >= NEAR_SHARE ? { category: best.category, match: "near", rows: best.rows } : null;
}
