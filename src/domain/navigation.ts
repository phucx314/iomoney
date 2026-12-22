import type { Tab } from "./types";

/**
 * Where Back goes: the pages the user came through, newest last. Opening a page remembers the one
 * it was opened from; Back returns to it. The bottom tab bar starts over. A page reachable from
 * several places (Accounts from Settings, Planning or the Subscriptions banner) so goes back to
 * where it was opened from. Pure functions.
 */

export type NavState = { tab: Tab; stack: Tab[] };

/** Pages kept for Back, at most. */
export const NAV_STACK_LIMIT = 20;

export const START: NavState = { tab: "dashboard", stack: [] };

/**
 * Opens `to`, remembering the page it is opened from. The same page again changes nothing; a page
 * already in the history goes back to it (no loops: Subscriptions -> Accounts -> Subscriptions is
 * one step back, not two pages deep).
 */
export function navTo(state: NavState, to: Tab): NavState {
  if (to === state.tab) return state;
  const at = state.stack.lastIndexOf(to);
  if (at >= 0) return { tab: to, stack: state.stack.slice(0, at) };
  return { tab: to, stack: [...state.stack, state.tab].slice(-NAV_STACK_LIMIT) };
}

/** The bottom tab bar: a main tab with a fresh history. */
export function navReset(to: Tab): NavState {
  return { tab: to, stack: [] };
}

/**
 * Where a page goes back to when there is no history (the app opened on it): its usual parent.
 * Null on Home: Back there asks to leave the app.
 */
export function fallbackParent(tab: Tab): Tab | null {
  switch (tab) {
    case "dashboard":
      return null;
    case "sync":
    case "cleanup":
    case "undo":
    case "backup":
    case "planning":
    case "reports":
    case "accounts":
    case "myAccounts":
      return "settings";
    case "contact":
      return "debts";
    case "challenges":
      return "planning";
    case "badges":
      return "challenges";
    default:
      return "dashboard";
  }
}

/** Back: the page it was opened from, else its usual parent; null on Home with no history. */
export function navBack(state: NavState): NavState | null {
  if (state.stack.length > 0) return { tab: state.stack[state.stack.length - 1], stack: state.stack.slice(0, -1) };
  const parent = fallbackParent(state.tab);
  return parent && parent !== state.tab ? { tab: parent, stack: [] } : null;
}
