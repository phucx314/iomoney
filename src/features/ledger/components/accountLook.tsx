import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { AccountDetails, AccountKind, labelParts, readKind } from "../../../domain/accounts";
import { Icon } from "../../../shared/components";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { accountLabel, KIND_ICONS } from "./accountText";

/**
 * Account details by name, for the account pickers and rows anywhere in the app: the app sets them
 * when accounts load (setAccountDirectory), pickers read them (useAccountLook). Kept here so every
 * picker shows the same icon and label without passing them through each screen.
 */

let directory = new Map<string, AccountDetails>();
const listeners = new Set<() => void>();

export function setAccountDirectory(accounts: AccountDetails[]) {
  directory = new Map(accounts.map((account) => [account.name, account]));
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => directory;

/** An account not in the directory yet (typed on an old record): its name as it is. */
const fallback = (name: string): AccountDetails => ({ name, kind: readKind("", name), issuer: "", last4: "", expiry: "", status: "active" });

export function useAccountLook() {
  const accounts = useSyncExternalStore(subscribe, read, read);
  const details = (name: string) => accounts.get(name) ?? fallback(name);
  return {
    details,
    /** For pickers: "Techcombank ••4321" (short enough for one line at 360dp). */
    label: (name: string) => (name ? labelParts(details(name)).name : name),
    /** With a card's expiry and a status that is not "in use": "Techcombank ••4321 · expires 08/27". */
    fullLabel: (name: string) => (name ? accountLabel(details(name)) : name),
    leading: (name: string, size: number) => (name ? <AccountKindIcon kind={details(name).kind} size={size} /> : null),
    /** Names a new entry may pick: closed accounts are left out. */
    pickable: (names: string[]) => names.filter((name) => accounts.get(name)?.status !== "closed")
  };
}

const ICON_SHARE = 0.5;

const useStyles = makeStyles((theme) => ({
  circle: { borderRadius: theme.radius.round, alignItems: "center", justifyContent: "center" }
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
