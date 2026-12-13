import { ReactNode, useSyncExternalStore } from "react";
import { View } from "react-native";
import { AccountDetails, AccountKind, labelParts, readKind } from "../../../domain/accounts";
import type { AccountLinks } from "../../../domain/walletLinks";
import { t } from "../../../i18n";
import { Icon } from "../../../shared/components";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { accountLabel, KIND_ICONS } from "./accountText";
import { BankMark } from "./BankMark";

/**
 * Account details by name, for the account pickers and rows anywhere in the app: the app sets them
 * when accounts load (setAccountDirectory), pickers read them (useAccountLook). Kept here so every
 * picker shows the same logo or icon and label without passing them through each screen.
 *
 * Pickers also end with "+ Add account": it asks the app to open the account sheet
 * (requestAddAccount), and the new account is picked once saved.
 */

type DirectoryEntry = AccountDetails & Partial<AccountLinks>;

let directory = new Map<string, DirectoryEntry>();
const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach((listener) => listener());

export function setAccountDirectory(accounts: DirectoryEntry[]) {
  directory = new Map(accounts.map((account) => [account.name, account]));
  notifyAll();
}

/** The open "add an account" request: called with the new name once saved. */
let addRequest: ((name: string) => void) | null = null;

export function requestAddAccount(onAdded: (name: string) => void) {
  addRequest = onAdded;
  notifyAll();
}

/** The app's account sheet closes the request: with the saved name, or null when cancelled. */
export function finishAddAccount(name: string | null) {
  const done = addRequest;
  addRequest = null;
  notifyAll();
  if (done && name) done(name);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const readDirectory = () => directory;
const readAddOpen = () => addRequest !== null;

/** Whether the app should show its account sheet for a picker's "+ Add account". */
export function useAddAccountOpen() {
  return useSyncExternalStore(subscribe, readAddOpen, readAddOpen);
}

/** An account not in the directory yet (typed on an old record): its name as it is. */
const fallback = (name: string): AccountDetails => ({ name, kind: readKind("", name), issuer: "", bankId: "", accountNumber: "", last4: "", expiry: "", status: "active" });

/** The option at the end of every account picker. Never an account name (names are trimmed text). */
export const ADD_ACCOUNT = "\u0000add-account";

export function useAccountLook() {
  const accounts = useSyncExternalStore(subscribe, readDirectory, readDirectory);
  const details = (name: string) => accounts.get(name) ?? fallback(name);
  /** For pickers: "Techcombank ••4321" (short enough for one line at 360dp). */
  const label = (name: string) => (name === ADD_ACCOUNT ? t("Add account") : name ? labelParts(details(name)).name : name);
  const leading = (name: string, size: number) =>
    name === ADD_ACCOUNT ? <AccountMarkBox size={size}><AddIcon size={size} /></AccountMarkBox> : name ? <AccountMark details={details(name)} size={size} /> : null;
  return {
    details,
    label,
    /** A wallet's linked bank accounts and cards (names), or none. */
    linkedTo: (name: string) => accounts.get(name)?.linkedTo ?? [],
    /** With a card's expiry and a status that is not "in use": "Techcombank ••4321 · expires 08/27". */
    fullLabel: (name: string) => (name ? accountLabel(details(name)) : name),
    leading,
    /**
     * Everything an account SelectButton needs: the options with "+ Add account" at the end, and a
     * change handler that opens the account sheet for it and picks the new account once saved.
     */
    picker: (options: string[], onChange: (name: string) => void, emptyLabel?: string) => ({
      options: [...options, ADD_ACCOUNT],
      pinned: [ADD_ACCOUNT],
      label: (name: string) => (!name && emptyLabel ? emptyLabel : label(name)),
      leading,
      onChange: (name: string) => (name === ADD_ACCOUNT ? requestAddAccount(onChange) : onChange(name))
    })
  };
}

const ICON_SHARE = 0.5;
/** A bank's logo plate is wider than tall; in a row it takes the place of the round icon. */
const MARK_HEIGHT_SHARE = 0.72;

const useStyles = makeStyles((theme) => ({
  circle: { borderRadius: theme.radius.round, alignItems: "center", justifyContent: "center" },
  mark: { alignItems: "center", justifyContent: "center" }
}));

export function AccountKindIcon({ kind, size }: { kind: AccountKind; size: number }) {
  const styles = useStyles();
  const theme = useTheme();
  const color = theme.colors.accent;
  return (
    <View style={[styles.circle, { width: size, height: size, backgroundColor: softTint(theme, color) }]}>
      <Icon name={KIND_ICONS[kind]} size={Math.round(size * ICON_SHARE)} color={color} />
    </View>
  );
}

/** BankMark's width for its height. */
const BANK_MARK_RATIO = 1.9;

/**
 * The bank's logo (or its monogram) when the bank is known, else the kind's icon, in a box as wide
 * as a logo either way, so names line up in a list whatever comes before them.
 */
export function AccountMark({ details, size }: { details: Pick<AccountDetails, "kind" | "bankId">; size: number }) {
  const styles = useStyles();
  const height = Math.round(size * MARK_HEIGHT_SHARE);
  return (
    <View style={[styles.mark, { height: size, width: Math.round(height * BANK_MARK_RATIO) }]}>
      {details.bankId ? <BankMark bankId={details.bankId} height={height} /> : <AccountKindIcon kind={details.kind} size={size} />}
    </View>
  );
}

/** The same box as AccountMark, for something else to line up with the accounts. */
function AccountMarkBox({ size, children }: { size: number; children: ReactNode }) {
  const styles = useStyles();
  const height = Math.round(size * MARK_HEIGHT_SHARE);
  return <View style={[styles.mark, { height: size, width: Math.round(height * BANK_MARK_RATIO) }]}>{children}</View>;
}

function AddIcon({ size }: { size: number }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={[styles.circle, { width: size, height: size, backgroundColor: softTint(theme, theme.colors.accent) }]}>
      <Icon name="add" size={Math.round(size * ICON_SHARE)} color={theme.colors.accent} />
    </View>
  );
}
