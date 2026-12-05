import { guessCategory } from "../data/db";
import type { TransactionInput } from "../domain/types";
import { keywordCategory } from "./smartParser";

/** The category a note points to: the user's history first, then the keyword rules; null if neither. */
export async function suggestedCategory(note: string, sign: -1 | 1, categories: string[]): Promise<string | null> {
  if (!note.trim()) return null;
  let fromHistory: string | null = null;
  try {
    fromHistory = (await guessCategory(note, sign))?.category ?? null;
  } catch {
    fromHistory = null;
  }
  return fromHistory ?? keywordCategory(note, categories, sign);
}

type Deps = {
  /** The form's draft as it is now (it may change while a guess runs). */
  getDraft: () => TransactionInput | null;
  /** Shows `category` in the form (with the report group that goes with it). */
  apply: (draft: TransactionInput, category: string) => void;
  guess: (note: string, sign: -1 | 1) => Promise<string | null>;
};

/**
 * The transaction form's category, following its note (new rows only):
 * - a pause in typing, or picking an earlier note, sets the category the note points to;
 * - the default category from Settings may be replaced; a category the user picks never is;
 * - a note that points nowhere (or is cleared) puts back the category the form opened with, if
 *   the category shown is still a guess;
 * - an existing row being edited never changes by itself.
 */
export class CategorySuggester {
  private editing = false;
  private picked = false;
  private openedNote = "";
  private openedCategory = "";
  private guessed: string | null = null;

  constructor(private readonly deps: Deps) {}

  /** The form opened (or opened again) with `draft`. */
  open(draft: TransactionInput | null, editing: boolean) {
    this.editing = editing;
    this.picked = false;
    this.openedNote = draft?.note ?? "";
    this.openedCategory = draft?.category ?? "";
    this.guessed = null;
  }

  /** The user chose a category in the form: from now on it stays. */
  markPicked() {
    this.picked = true;
  }

  /** Whether a note is worth a look: the note the form opened with keeps its category. */
  wants(note: string) {
    if (this.editing || this.picked) return false;
    return note !== this.openedNote || this.guessed !== null;
  }

  async suggest(note: string): Promise<void> {
    const start = this.deps.getDraft();
    if (!start || this.editing || this.picked || start.debtId) return;
    const sign = start.amount < 0 || start.reportGroup === "expense" ? -1 : 1;
    const category = note.trim() ? await this.deps.guess(note, sign) : null;
    const now = this.deps.getDraft();
    // Too late: the note changed meanwhile, or the user picked a category.
    if (!now || now.note !== note || this.picked) return;
    const showsGuess = this.guessed !== null && now.category === this.guessed;
    const target = category ?? (showsGuess ? this.openedCategory : null);
    if (target === null || target === now.category) return;
    this.guessed = category;
    this.deps.apply(now, target);
  }
}
