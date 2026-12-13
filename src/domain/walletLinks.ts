import { AccountDetails, expiryState } from "./accounts";

/**
 * E-wallets linked to the user's own bank accounts and cards (MoMo paid from Vietcombank, say),
 * kept by hand: nothing is read from the wallet or bank apps. Links are stored by account id, so a
 * rename never breaks one; screens get them as names (AccountLinks). Pure functions.
 */

/** An account's links as names: a wallet's linked accounts, and the wallets an account is linked to. */
export type AccountLinks = { linkedTo: string[]; linkedBy: string[] };

type Linkable = Pick<AccountDetails, "name" | "kind" | "status">;

/** A wallet may be linked to a bank account or card of the user's that is not closed; never to a wallet or itself. */
export function canLink(wallet: Linkable, target: Linkable) {
  return (
    wallet.kind === "ewallet" &&
    wallet.status !== "closed" &&
    (target.kind === "bank" || target.kind === "card") &&
    target.status !== "closed" &&
    target.name !== wallet.name
  );
}

/** Short names for a row ("VCB, TPBank"): each account's bank, else its name; each once. */
export function shortLinkNames(names: string[], details: (name: string) => Pick<AccountDetails, "name" | "issuer">) {
  return Array.from(new Set(names.map((name) => details(name).issuer || name))).join(", ");
}

/** Why a linked account needs attention (the card-warning reasons), or null. */
export function linkProblem(account: Pick<AccountDetails, "kind" | "status" | "expiry">, today: string): "closed" | "locked" | "expired" | "soon" | null {
  if (account.status === "closed" || account.status === "locked") return account.status;
  const state = account.kind === "card" ? expiryState(account.expiry, today) : null;
  return state === "expired" || state === "soon" ? state : null;
}

export type WalletWarning = { wallet: string; account: string; reason: NonNullable<ReturnType<typeof linkProblem>> };

/**
 * Wallets whose linked card or bank account needs attention: one entry per wallet, for its worst
 * linked account (closed or locked first, then expired, then soon). Shown on the wallet's row only:
 * the bell keeps one notice per card (cardWarnings).
 */
export function walletWarnings(accounts: Array<AccountDetails & Partial<AccountLinks>>, today: string): WalletWarning[] {
  const byName = new Map(accounts.map((account) => [account.name, account]));
  const order = { closed: 0, locked: 1, expired: 2, soon: 3 };
  const found: WalletWarning[] = [];
  for (const wallet of accounts) {
    if (wallet.kind !== "ewallet" || !wallet.linkedTo?.length) continue;
    const problems = wallet.linkedTo
      .map((name) => {
        const linked = byName.get(name);
        const reason = linked ? linkProblem(linked, today) : null;
        return reason ? { wallet: wallet.name, account: name, reason } : null;
      })
      .filter((item): item is WalletWarning => item !== null)
      .sort((a, b) => order[a.reason] - order[b.reason]);
    if (problems[0]) found.push(problems[0]);
  }
  return found;
}

/**
 * One-tap choices for the other side of a transfer: a wallet's linked accounts (topping up or
 * withdrawing). From the side that is a linked wallet; nothing already chosen.
 */
export function transferSuggestions(from: string, to: string, linkedTo: (name: string) => string[]) {
  const fromLinks = linkedTo(from).filter((name) => name !== to);
  if (fromLinks.length > 0) return { side: "to" as const, names: fromLinks };
  const toLinks = linkedTo(to).filter((name) => name !== from);
  if (toLinks.length > 0) return { side: "from" as const, names: toLinks };
  return null;
}

/**
 * A wallet expense or income paid from (or into) one of its linked accounts: it is recorded on THAT
 * account, since that is where the money moved, and the wallet stays in the note ("via MoMo") as
 * context only. So the wallet's balance does not change and nothing is counted twice. `via` is the
 * worded note part. `fundedFrom` "" (the wallet's own balance) changes nothing.
 */
export function applyFunding<T extends { account: string; note: string }>(draft: T, fundedFrom: string, via: string): T {
  if (!fundedFrom || fundedFrom === draft.account) return draft;
  const note = draft.note.trim();
  return { ...draft, account: fundedFrom, note: note.endsWith(via) ? note : note ? `${note} · ${via}` : via };
}
