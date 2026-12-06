import { foldText } from "./accountText";

/**
 * Note suggestions while typing a note. Matching ignores case and Vietnamese marks (đ counts as d).
 * - Notes that contain the typed text come first.
 * - Then notes whose first letters start with it: "bbxx" finds "bánh bao xá xíu". Only for a single
 *   word of at least 2 characters ("banh bao" is matched as text only).
 * Each group keeps the order of `notes` (most recent first).
 */

/** At most this many suggestions (the screens show fewer). */
export const NOTE_SUGGESTION_LIMIT = 8;
/** The repositories rank at most this many recent notes, so typing stays fast. */
export const NOTE_CANDIDATE_LIMIT = 500;

/** Folded, with every run of spaces as one space. */
function fold(text: string): string {
  return foldText(text).replace(/\s+/g, " ").trim();
}

/** The first letter of each word, folded: "Bánh bao xá xíu" -> "bbxx". */
export function noteInitials(note: string): string {
  return fold(note)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word[0])
    .join("");
}

/** `notes`: distinct candidates, most recent first. */
export function rankNoteSuggestions(query: string, notes: string[], limit = NOTE_SUGGESTION_LIMIT): string[] {
  const wanted = fold(query);
  if (!wanted) return [];
  const byInitials = wanted.length >= 2 && !wanted.includes(" ");
  const contains: string[] = [];
  const initials: string[] = [];
  const seen = new Set<string>();
  for (const note of notes) {
    if (!note.trim() || seen.has(note)) continue;
    seen.add(note);
    if (fold(note).includes(wanted)) contains.push(note);
    else if (byInitials && noteInitials(note).startsWith(wanted)) initials.push(note);
  }
  return [...contains, ...initials].slice(0, limit);
}
