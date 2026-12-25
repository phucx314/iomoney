/**
 * Searching a short list by what the user types: lower case, without Vietnamese marks ("an ngoai"
 * finds "Ăn ngoài"), each typed word in the text, in any order. Pure.
 */

/** Lower case without Vietnamese marks and with single spaces ("Đổ  xăng" → "do xang"). */
export function plainSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Typed words shorter than this match only the start of a word ("an" finds "Ăn ngoài", not "Xăng"). */
const ANYWHERE_FROM = 3;

/**
 * Whether every word of `query` is in one of `texts` (an empty query matches everything): a short
 * word at the start of a word there, a longer one anywhere ("combank" finds "Vietcombank").
 */
export function searchMatches(query: string, ...texts: string[]) {
  const words = plainSearch(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystacks = texts.map(plainSearch);
  return words.every((word) =>
    haystacks.some((text) => (word.length >= ANYWHERE_FROM ? text.includes(word) : text.split(/[^a-z0-9]+/).some((part) => part.startsWith(word))))
  );
}
