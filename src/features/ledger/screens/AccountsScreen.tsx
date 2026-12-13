import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import {
  ACCOUNT_KINDS,
  ACCOUNT_STATUSES,
  AccountDetails,
  AccountKind,
  AccountStatus,
  expiryState,
  expiryText,
  parseExpiryInput,
  plansPaidFrom,
  sanitizeLast4
} from "../../../domain/accounts";
import type { Subscription } from "../../../domain/subscriptions";
import { AccountBalance } from "../../../domain/types";
import { t } from "../../../i18n";
import {
  BottomSheetModal,
  Card,
  DangerButton,
  Field,
  IconButton,
  NavRow,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SegmentedControl,
  SelectButton,
  useCommonStyles
} from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { AccountKindIcon } from "../components/accountLook";
import { accountLabel, accountStatusLabel, KIND_ICONS, kindGroupLabel, kindLabel } from "../components/accountText";
import { HelpButton, HelpNote } from "../components/HelpTip";

type AccountsScreenProps = {
  accounts: AccountBalance[];
  /** For a card's plans and the plan count on each row. */
  subscriptions: Subscription[];
  today: string;
  onBack: () => void;
  /** Saves details (id null: a new account); returns an error to show, or null once saved. */
  onSave: (id: number | null, details: AccountDetails) => Promise<string | null>;
  /** Deletes an unused account, or offers to mark a used one closed. */
  onDelete: (account: AccountBalance) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/**
 * Settings > Accounts & cards: what each account is (cash, bank, e-wallet, card), a card's last 4
 * digits and expiry, and whether it is still in use. Nothing here asks for balances, and old
 * records stay as they are.
 */
export function AccountsScreen({ accounts, subscriptions, today, onBack, onSave, onDelete, scrollOffset, onScrollOffsetChange }: AccountsScreenProps) {
  const common = useCommonStyles();
  const { colors } = useTheme();
  /** undefined: closed; null: a new account. */
  const [editing, setEditing] = useState<AccountBalance | null | undefined>(undefined);
  const groups = useMemo(
    () => ACCOUNT_KINDS.map((kind) => ({ kind, items: accounts.filter((account) => account.kind === kind) })).filter((group) => group.items.length > 0),
    [accounts]
  );

  const rowTint = (account: AccountBalance) => {
    if (account.status === "closed") return colors.muted;
    if (account.status === "locked") return colors.warning;
    const state = account.kind === "card" ? expiryState(account.expiry, today) : null;
    return state === "expired" ? colors.danger : state === "soon" ? colors.warning : undefined;
  };

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Accounts & cards")}
        subtitle={t("Wallets, cards and bank accounts")}
        onBack={onBack}
        right={<IconButton icon="add" size={18} bordered label={t("Add account")} onPress={() => setEditing(null)} />}
      />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        {groups.map((group) => (
          <View key={group.kind}>
            <SectionHeader title={kindGroupLabel(group.kind)} />
            <Card style={common.rowsCard}>
              {group.items.map((account, index) => {
                const plans = plansPaidFrom(account.name, subscriptions).length;
                return (
                  <NavRow
                    key={account.id}
                    icon={KIND_ICONS[account.kind]}
                    tint={rowTint(account)}
                    title={accountLabel(account)}
                    subtitle={[account.issuer, plans ? t("{{count}} plans", { count: plans }) : ""].filter(Boolean).join(" · ") || undefined}
                    onPress={() => setEditing(account)}
                    last={index === group.items.length - 1}
                  />
                );
              })}
            </Card>
          </View>
        ))}
      </ScrollScreen>
      <AccountSheet
        account={editing}
        subscriptions={subscriptions}
        onClose={() => setEditing(undefined)}
        onSave={async (details) => {
          const error = await onSave(editing ? editing.id : null, details);
          if (!error) setEditing(undefined);
          return error;
        }}
        onDelete={(account) => {
          setEditing(undefined);
          onDelete(account);
        }}
      />
    </View>
  );
}

const emptyDetails = (): AccountDetails => ({ name: "", kind: "bank", issuer: "", last4: "", expiry: "", status: "active" });

function AccountSheet({
  account,
  subscriptions,
  onClose,
  onSave,
  onDelete
}: {
  account: AccountBalance | null | undefined;
  subscriptions: Subscription[];
  onClose: () => void;
  onSave: (details: AccountDetails) => Promise<string | null>;
  onDelete: (account: AccountBalance) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const visible = account !== undefined;
  const [details, setDetails] = useState<AccountDetails>(emptyDetails);
  const [expiryInput, setExpiryInput] = useState("");
  const [problem, setProblem] = useState("");
  const [last4Note, setLast4Note] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const next = account ? { name: account.name, kind: account.kind, issuer: account.issuer, last4: account.last4, expiry: account.expiry, status: account.status } : emptyDetails();
    setDetails(next);
    setExpiryInput(expiryText(next.expiry));
    setProblem("");
    setLast4Note(false);
    setHelp(false);
  }, [visible, account?.id]);

  const change = (part: Partial<AccountDetails>) => {
    setDetails((current) => ({ ...current, ...part }));
    setProblem("");
  };
  const save = async () => {
    const expiry = details.kind === "card" ? parseExpiryInput(expiryInput) : "";
    if (expiry === null) {
      setProblem(t("Enter the expiry as MM/YY."));
      return;
    }
    const error = await onSave({ ...details, expiry });
    if (error) setProblem(error);
  };
  const plans = account ? plansPaidFrom(account.name, subscriptions) : [];
  const hasNumber = details.kind === "card" || details.kind === "bank" || details.kind === "ewallet";

  return (
    <BottomSheetModal
      visible={visible}
      title={account ? t("Edit account") : t("New account")}
      onClose={onClose}
      footer={
        <>
          {account ? <DangerButton icon="trash" text={t("Delete")} onPress={() => onDelete(account)} /> : null}
          <PrimaryButton icon="save" text={t("Save")} onPress={() => void save()} />
        </>
      }
    >
      <View style={styles.stack}>
        {problem ? <Text style={[common.hint, { color: colors.dangerText }]}>{problem}</Text> : null}
        <Field label={t("Name")} value={details.name} onChangeText={(name) => change({ name })} placeholder={t("e.g. Techcombank, MoMo")} />
        <SelectButton<AccountKind>
          title={t("Kind")}
          options={ACCOUNT_KINDS}
          value={details.kind}
          onChange={(kind) => change({ kind })}
          label={kindLabel}
          leading={(kind, size) => <AccountKindIcon kind={kind} size={size} />}
        />
        {details.kind !== "cash" ? (
          <Field label={t("Bank or wallet")} value={details.issuer} onChangeText={(issuer) => change({ issuer })} placeholder={t("Optional")} />
        ) : null}
        {hasNumber ? (
          <Field
            label={t("Last 4 digits")}
            labelAction={<HelpButton open={help} onPress={() => setHelp((open) => !open)} label={t("Why only 4 digits?")} />}
            value={details.last4}
            keyboardType="numeric"
            placeholder="4321"
            onChangeText={(value) => {
              const clean = sanitizeLast4(value);
              setLast4Note(clean.trimmed);
              change({ last4: clean.last4 });
            }}
            hint={last4Note ? t("Only the last 4 digits are kept. IOMoney never saves a full card number.") : undefined}
          />
        ) : null}
        {help ? <HelpNote lines={[t("Enough to tell your cards apart; the full number and CVV are never stored.")]} /> : null}
        {details.kind === "card" ? (
          <Field label={t("Expires")} value={expiryInput} keyboardType="numeric" placeholder="MM/YY" onChangeText={(value) => {
            setExpiryInput(value);
            setProblem("");
          }} />
        ) : null}
        {account ? (
          <SegmentedControl<AccountStatus> title={t("Status")} options={ACCOUNT_STATUSES} value={details.status} onChange={(status) => change({ status })} label={accountStatusLabel} />
        ) : null}
        {plans.length > 0 ? (
          <View>
            <Text style={[common.label, styles.groupLabel]}>{t("Plans paid from it")}</Text>
            {plans.map((plan) => (
              <Text key={plan.uid} style={common.rowMeta}>
                {plan.name}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((theme) => ({
  stack: { gap: theme.space.md },
  groupLabel: { marginTop: theme.space.sm, marginBottom: theme.space.xs }
}));
