import { Counterparty, DebtSummary } from "./types";

/**
 * People and what they owe: shared by the Debts rows, the person sheet, reminders and
 * pickers, so every place answers "can I remind them?" and "which Minh is this?" the same way.
 */

/** Lowercase, Vietnamese marks removed (đ -> d), single spaces. */
export function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Digits only; +84 / 84 at the start becomes 0. */
export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 11) return `0${digits.slice(2)}`;
  return digits;
}

/**
 * What a person owes the user right now, net of what the user owes them. Pass ALL of the
 * person's debts (not a filtered list): a filter on "they owe me" would hide the offset.
 */
export function netOwedBy(debts: DebtSummary[]) {
  const live = debts.filter((debt) => !debt.deletedAt);
  const theyOwe = live.filter((debt) => debt.direction === "they_owe_me" && debt.remainingAmount > 0);
  const iOwe = live.filter((debt) => debt.direction === "i_owe_them" && debt.remainingAmount > 0);
  const owed = theyOwe.reduce((sum, debt) => sum + debt.remainingAmount, 0);
  const offset = iOwe.reduce((sum, debt) => sum + debt.remainingAmount, 0);
  return { theyOwe, owed, offset, net: owed - offset };
}

/** Net amount this person owes the user (negative: the user owes them), over all their debts. */
export function netOwedToMe(counterpartyId: number, allDebts: DebtSummary[]) {
  return netOwedBy(allDebts.filter((debt) => debt.counterpartyId === counterpartyId)).net;
}

/** A "please pay me back" reminder only makes sense when they owe the user more than the user owes them. */
export function canRemind(counterpartyId: number, allDebts: DebtSummary[]) {
  return netOwedToMe(counterpartyId, allDebts) > 0;
}

/**
 * Tells apart live people who share a name: id -> short extra text, only for those people.
 * Last 3 digits of the phone ("…286"), else the first words of their note, else "#id".
 * If two of them would still read the same, "#id" is added.
 */
export function nameDisambiguators(people: Counterparty[]): Map<number, string> {
  const live = people.filter((person) => !person.deletedAt);
  const byName = new Map<string, Counterparty[]>();
  for (const person of live) {
    const key = normalizeName(person.name);
    if (!key) continue;
    byName.set(key, [...(byName.get(key) ?? []), person]);
  }
  const result = new Map<number, string>();
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const labels = group.map((person) => [person, baseDisambiguator(person)] as const);
    for (const [person, label] of labels) {
      const clash = labels.filter(([, other]) => other === label).length > 1;
      result.set(person.id, clash && label !== `#${person.id}` ? `${label} #${person.id}` : label);
    }
  }
  return result;
}

function baseDisambiguator(person: Counterparty) {
  const digits = normalizePhone(person.phone ?? "");
  if (digits.length >= 3) return `…${digits.slice(-3)}`;
  const words = (person.note ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
  if (words) return words.length > 24 ? `${words.slice(0, 23)}…` : words;
  return `#${person.id}`;
}

/** "Minh · …286" when another live person is also called Minh, otherwise just "Minh". */
export function personLabel(person: Pick<Counterparty, "id" | "name">, disambiguators: Map<number, string>) {
  const extra = disambiguators.get(person.id);
  return extra ? `${person.name} · ${extra}` : person.name;
}
