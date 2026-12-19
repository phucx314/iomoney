import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import type { MemberDraft, ShareDebt } from "../../../data/subscriptionRepository";
import { nameDisambiguators, personLabel } from "../../../domain/people";
import { forecastVnd, Rates, splitShares, Subscription, SubscriptionMember, SubscriptionPayment, compareDates } from "../../../domain/subscriptions";
import { Counterparty, DebtSummary } from "../../../domain/types";
import { t } from "../../../i18n";
import {
  AmountField,
  BottomSheetModal,
  Icon,
  IconButton,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  SelectButton,
  ToggleSwitch,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";

type ShareMode = "even" | "fixed";
type Row = { counterpartyUid: string; mode: ShareMode; amount: number; amountText: string };
/** The "add a person" picker shows this until someone is picked. */
const NOBODY = "";

/**
 * Who shares a subscription with me: each person pays an even part or a set amount, and I pay the
 * rest. With "make debts" on, every paid renewal turns their parts into debts they owe me.
 */
export function SubscriptionMembersSheet({
  subscription,
  members,
  people,
  busy,
  rates,
  onClose,
  onSave
}: {
  subscription: Subscription | null;
  members: SubscriptionMember[];
  people: Counterparty[];
  busy: boolean;
  /** For a foreign plan's price in VND (forecastVnd): parts are VND. */
  rates: Rates;
  onClose: () => void;
  onSave: (members: MemberDraft[], autoDebts: boolean) => Promise<string | null>;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [rows, setRows] = useState<Row[]>([]);
  const [autoDebts, setAutoDebts] = useState(true);
  const [problem, setProblem] = useState("");
  const live = useMemo(() => people.filter((person) => !person.deletedAt), [people]);
  const extras = useMemo(() => nameDisambiguators(live), [live]);
  const byUid = useMemo(() => new Map(live.map((person) => [person.uid, person])), [live]);
  const nameOf = (uid: string) => {
    const person = byUid.get(uid);
    return person ? personLabel(person, extras) : t("Removed person");
  };

  useEffect(() => {
    if (!subscription) return;
    setRows(
      members
        .filter((member) => member.subscriptionUid === subscription.uid)
        .map((member) => ({
          counterpartyUid: member.counterpartyUid,
          mode: member.share === null ? "even" : "fixed",
          amount: member.share ?? 0,
          amountText: member.share ? formatMoneyInput(member.share) : ""
        }))
    );
    setAutoDebts(subscription.autoDebts);
    setProblem("");
  }, [subscription?.id]);

  const change = (uid: string, part: Partial<Row>) => {
    setRows((current) => current.map((row) => (row.counterpartyUid === uid ? { ...row, ...part } : row)));
    setProblem("");
  };
  const drafts: MemberDraft[] = rows.map((row) => ({ counterpartyUid: row.counterpartyUid, share: row.mode === "fixed" ? row.amount : null }));
  // Parts are VND, so a foreign price is split at its forecast; with none, no preview and no check.
  const price = subscription ? forecastVnd(subscription, rates) : null;
  const split = splitShares(price ?? 0, drafts.map((draft) => ({ uid: draft.counterpartyUid, counterpartyUid: draft.counterpartyUid, share: draft.share })));
  const choices = [NOBODY, ...live.filter((person) => !rows.some((row) => row.counterpartyUid === person.uid)).map((person) => person.uid)];

  const save = async () => {
    const error = await onSave(drafts, autoDebts);
    if (error) setProblem(error);
  };

  return (
    <BottomSheetModal
      visible={Boolean(subscription)}
      title={subscription ? t("Share {{name}}", { name: subscription.name }) : ""}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
          <PrimaryButton icon="save" text={t("Save")} onPress={() => void save()} disabled={busy || (price !== null && !split.valid)} />
        </>
      }
    >
      {subscription ? (
        <View style={styles.stack}>
          <Text style={common.hint}>{t("Each person pays an even part or a set amount of every renewal; you pay the rest.")}</Text>
          {problem ? <Text style={styles.problem}>{problem}</Text> : null}
          {rows.map((row) => (
            <View key={row.counterpartyUid} style={styles.member}>
              <View style={styles.memberHead}>
                <Text style={[common.rowTitle, common.flex]} numberOfLines={2}>
                  {nameOf(row.counterpartyUid)}
                </Text>
                <IconButton icon="trash" size={17} color={colors.danger} label={t("Remove {{name}}", { name: nameOf(row.counterpartyUid) })} onPress={() => setRows((current) => current.filter((item) => item !== row))} />
              </View>
              <SegmentedControl<ShareMode>
                options={["even", "fixed"]}
                value={row.mode}
                onChange={(mode) => change(row.counterpartyUid, { mode })}
                label={(mode) => (mode === "even" ? t("Even part") : t("Set amount"))}
              />
              {row.mode === "fixed" ? (
                <AmountField
                  label={t("Their part of each renewal")}
                  value={row.amountText}
                  onChangeText={(value) => change(row.counterpartyUid, { amountText: value, amount: Math.abs(parseMoneyInput(value)) })}
                  onBlur={() => change(row.counterpartyUid, { amountText: row.amount > 0 ? formatMoneyInput(row.amount) : "" })}
                  calculatorValue={row.amount}
                  onCalculatorApply={(amount) => change(row.counterpartyUid, { amount, amountText: amount > 0 ? formatMoneyInput(amount) : "" })}
                />
              ) : null}
            </View>
          ))}
          <SelectButton
            title={t("Add a person")}
            options={choices}
            value={NOBODY}
            onChange={(uid) => {
              if (!uid) return;
              setRows((current) => [...current, { counterpartyUid: uid, mode: "even", amount: 0, amountText: "" }]);
            }}
            label={(uid) => (uid ? nameOf(uid) : t("Choose a person"))}
          />
          {rows.length > 0 && price !== null ? (
            <View>
              {split.shares.map((share) => (
                <Text key={share.counterpartyUid} style={common.rowMeta}>
                  {t("{{name}} pays {{amount}}", { name: nameOf(share.counterpartyUid), amount: formatVnd(share.amount) })}
                </Text>
              ))}
              <Text style={[common.rowTitle, styles.mine]}>{t("Your part: {{amount}}", { amount: formatVnd(split.mine) })}</Text>
              {!split.valid ? <Text style={styles.problem}>{t("The set amounts are more than the price.")}</Text> : null}
            </View>
          ) : null}
          <View style={styles.switchLine}>
            <View style={common.flex}>
              <Text style={common.rowTitle}>{t("Make debts when paid")}</Text>
              <Text style={common.rowMeta}>{t("Each paid renewal adds what each person owes you")}</Text>
            </View>
            <ToggleSwitch value={autoDebts} onValueChange={setAutoDebts} accessibilityLabel={t("Make debts when paid")} />
          </View>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

export type MemberStatus =
  /** No paid renewal made them a debt yet. */
  | { kind: "none" }
  | { kind: "paid" }
  | { kind: "owes"; remaining: number; debt: DebtSummary };

/** Each member's part and whether they paid it for the latest paid renewal. */
export function memberStatuses(
  subscription: Subscription,
  members: SubscriptionMember[],
  payments: SubscriptionPayment[],
  shareDebts: ShareDebt[],
  debts: DebtSummary[],
  rates: Rates = {}
) {
  const mine = members.filter((member) => member.subscriptionUid === subscription.uid);
  const latest = payments.filter((payment) => payment.subscriptionUid === subscription.uid).sort((a, b) => compareDates(b.dueDate, a.dueDate))[0];
  // Before the first paid renewal, parts of the forecast price (VND); 0 when it has none.
  const { shares } = splitShares(latest?.amount ?? forecastVnd(subscription, rates) ?? 0, mine);
  return mine.map((member) => {
    const link = latest ? shareDebts.find((item) => item.paymentUid === latest.uid && item.memberUid === member.uid) : undefined;
    const debt = link ? debts.find((item) => item.uid === link.debtUid && !item.deletedAt) : undefined;
    const status: MemberStatus = !debt ? { kind: "none" } : debt.remainingAmount <= 0 ? { kind: "paid" } : { kind: "owes", remaining: debt.remainingAmount, debt };
    return { member, share: shares.find((share) => share.memberUid === member.uid)?.amount ?? 0, status, dueDate: latest?.dueDate ?? "" };
  });
}

/** The "Shared with" part of a subscription's details: each person, their part, paid or not, and a QR to ask for it. */
export function SubscriptionMemberRows({
  rows,
  people,
  onRequest
}: {
  rows: ReturnType<typeof memberStatuses>;
  people: Counterparty[];
  /** A request QR for what this person owes now. */
  onRequest: (row: ReturnType<typeof memberStatuses>[number]) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const live = people.filter((person) => !person.deletedAt);
  const extras = nameDisambiguators(live);
  return (
    <View>
      {rows.map((row, index) => {
        const person = live.find((item) => item.uid === row.member.counterpartyUid);
        const name = person ? personLabel(person, extras) : t("Removed person");
        const status =
          row.status.kind === "paid"
            ? t("Paid for {{date}}", { date: row.dueDate })
            : row.status.kind === "owes"
              ? t("Owes {{amount}} for {{date}}", { amount: formatVnd(row.status.remaining), date: row.dueDate })
              : t("Nothing to pay yet");
        return (
          <View key={row.member.uid} style={[styles.memberRow, index < rows.length - 1 && common.rowDivider]}>
            <View style={common.flex}>
              <Text style={common.rowTitle} numberOfLines={2}>
                {name}
              </Text>
              <Text style={common.rowMeta}>{t("{{amount}} each renewal", { amount: formatVnd(row.share) })}</Text>
              {/* The tone is on the icon: debtReceivable reads under 4.5:1 as small text on light surfaces. */}
              <View style={styles.statusLine}>
                {row.status.kind !== "none" ? (
                  <Icon name={row.status.kind === "owes" ? "hand-coins" : "check-circle"} size={14} color={row.status.kind === "owes" ? colors.debtReceivable : colors.income} />
                ) : null}
                <Text style={[common.rowMeta, styles.statusText, row.status.kind !== "none" && { color: colors.subtle }]}>{status}</Text>
              </View>
            </View>
            {row.status.kind !== "paid" && person ? <IconButton icon="qr" label={t("Request with QR")} color={colors.accent} onPress={() => onRequest(row)} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  return {
    stack: { gap: space.md },
    problem: { color: c.dangerText, fontSize: t.typography.size.label + 1, fontFamily: t.typography.fontFamily.semiBold },
    member: { gap: space.sm, padding: space.md, borderRadius: radius.lg, backgroundColor: c.surfaceRaised },
    memberHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
    mine: { ...markMargins(type.size.body, Math.round(type.size.body * 1.35), { top: space.xs }) },
    switchLine: { flexDirection: "row", alignItems: "center", gap: space.md },
    memberRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
    statusLine: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: 2 },
    statusText: { flexShrink: 1, ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: 0 }) }
  };
});
