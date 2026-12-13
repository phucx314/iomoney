import type { Tab } from "./types";

/**
 * The People tab (tab id "debts") holds two views: the debts list and the contact book.
 * The chosen view is kept while the user is on other tabs.
 */
export type PeopleView = "debts" | "contacts";

export const PEOPLE_VIEWS: PeopleView[] = ["debts", "contacts"];

/** Where "open Debts" or "open Contacts" lands: always the People tab, on that view. */
export function peopleRoute(view: PeopleView): { tab: Tab; view: PeopleView } {
  return { tab: "debts", view };
}

/**
 * Where a person's page goes back to: the page it was opened from. That page's People view
 * is left as it was, so opening a person from Contacts comes back to Contacts, and from Debts
 * to Debts. A person page never returns to itself.
 */
export function contactPageBackTab(openedFrom: Tab): Tab {
  return openedFrom === "contact" ? "debts" : openedFrom;
}
