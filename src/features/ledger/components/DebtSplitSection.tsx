import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { DebtSplitDraft, DebtSplitMode, SplitPerson, splitDebt, splitIncludesMe, SplitResult } from "../../../domain/debtSplit";
import { categoryLabel } from "../../../domain/category";
import { DebtDirection, DebtKind } from "../../../domain/types";
import { Card, categoryLeading, Field, Icon, PillButton, SegmentedControl, SelectButton, useCommonStyles } from "../../../shared/components";
import { ToggleSwitch } from "../../../shared/ui/inputs";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { t } from "../../../i18n";
import { HelpButton, HelpNote } from "./HelpTip";

/** A person's key in a split: the same person is never in it twice. */
export function splitPersonKey(person: SplitPerson) {
  return person.counterpartyId !== null ? `id:${person.counterpartyId}` : `new:${person.name.trim().toLowerCase()}`;
}

/** The split as the form shows it: who pays what, and what stops it from being saved. */
export function splitOf(split: DebtSplitDraft, total: number, direction: DebtDirection): SplitResult & { includeMe: boolean } {
  const includeMe = splitIncludesMe(split, direction);
  return { ...splitDebt(total, split.people, includeMe, split.mode), includeMe };
}

/** Money moved and I am in: my part is an expense, so it needs a category. */
export function needsMyCategory(split: DebtSplitDraft, result: SplitResult & { includeMe: boolean }, kind: DebtKind) {
  return result.includeMe && kind === "cash" && result.mine > 0;
}

/** One line on who pays what, or what is wrong. */
function summaryText(result: SplitResult & { includeMe: boolean }, people: SplitPerson[], nameOf: (person: SplitPerson) => string) {
  const { shares, mine, includeMe } = result;
  const sum = shares.reduce((total, share) => total + share, 0);
  const allSame = shares.every((share) => share === shares[0]);
  if (allSame) {
    return includeMe ? t("Each person {{each}}, you pay {{mine}}.", { each: formatVnd(shares[0]), mine: formatVnd(mine) }) : t("Each person {{each}}.", { each: formatVnd(shares[0]) });
  }
  const rest = shares.slice(1);
  if (!includeMe && rest.length > 0 && rest.every((share) => share === rest[0])) {
    return t("{{name}} pays {{first}}, the others {{each}} each.", { name: nameOf(people[0]), first: formatVnd(shares[0]), each: formatVnd(rest[0]) });
  }
  return includeMe ? t("They pay {{sum}} in all, you pay {{mine}}.", { sum: formatVnd(sum), mine: formatVnd(mine) }) : t("They pay {{sum}} in all.", { sum: formatVnd(sum) });
}

function problemText(problem: SplitResult["problem"]) {
  if (problem === "over") return t("The set amounts are more than the total.");
  if (problem === "short") return t("The amounts add up to less than the total.");
  if (problem === "zero") return t("Everyone's part must be more than zero.");
  return t("Enter the total to split.");
}

/**
 * How a debt between several people is split: me in or not, even parts or set amounts, what my
 * part counts as when money moved, and keeping the people as a group for next time. The summary
 * line is the one confirmation of the split; "Your part counts as" shows only when I am in and
 * money moved, and the group name only after "Save as a group".
 */
export function DebtSplitSection({
  split,
  total,
  direction,
  kind,
  categories,
  recentCategories,
  nameOf,
  problem,
  onChange,
  onMyCategoryPicked
}: {
  split: DebtSplitDraft;
  total: number;
  direction: DebtDirection;
  kind: DebtKind;
  /** Expense categories for my part. */
  categories: string[];
  recentCategories: string[];
  nameOf: (person: SplitPerson) => string;
  /** Why it cannot be saved beyond the split itself (an edited split: someone already paid more). */
  problem?: string;
  onChange: (split: DebtSplitDraft) => void;
  /** The user chose "Your part counts as" here: it no longer follows the note. */
  onMyCategoryPicked?: () => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [help, setHelp] = useState(false);
  const [groupOpen, setGroupOpen] = useState(Boolean(split.saveAs));
  // What is typed in each person's amount box, until it leaves the box.
  const [shareTexts, setShareTexts] = useState<Record<string, string>>({});
  const result = splitOf(split, total, direction);
  const theyOwe = direction === "they_owe_me";
  const blocked = Boolean(result.problem || problem);
  const setMode = (mode: DebtSplitMode) => onChange({ ...split, mode });
  const setShare = (index: number, text: string) => {
    const key = splitPersonKey(split.people[index]);
    setShareTexts((current) => ({ ...current, [key]: text }));
    const value = Math.abs(parseMoneyInput(text));
    onChange({ ...split, people: split.people.map((person, at) => (at === index ? { ...person, share: text.trim() ? value : null } : person)) });
  };
  const evenPart = splitDebt(total, split.people.map((person) => ({ ...person, share: null })), result.includeMe, "even").shares[0] ?? 0;

  return (
    <Card>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{t("Split")}</Text>
        <HelpButton open={help} onPress={() => setHelp((open) => !open)} label={t("How does splitting work?")} />
      </View>
      {help ? <HelpNote lines={[t("Each person gets their own debt, reminded and paid on its own; the list shows them together.")]} /> : null}

      {theyOwe ? (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: split.includeMe }} style={styles.switchRow} onPress={() => onChange({ ...split, includeMe: !split.includeMe })}>
          {/* The summary below says how many share it. */}
          <Text style={[styles.switchLabel, common.flex]}>{t("Count me in")}</Text>
          <ToggleSwitch value={split.includeMe} onValueChange={(includeMe) => onChange({ ...split, includeMe })} accessibilityLabel={t("Count me in")} />
        </Pressable>
      ) : null}

      <SegmentedControl<DebtSplitMode> options={["even", "custom"]} value={split.mode} onChange={setMode} label={(mode) => (mode === "even" ? t("Split evenly") : t("Amount for each"))} />

      {split.mode === "custom"
        ? split.people.map((person, index) => {
            const key = splitPersonKey(person);
            const text = shareTexts[key] ?? (person.share !== null ? formatMoneyInput(person.share) : "");
            return (
              <View key={key} style={styles.shareRow}>
                <Text style={styles.shareName} numberOfLines={1}>
                  {nameOf(person)}
                </Text>
                <TextInput
                  value={text}
                  onChangeText={(value) => setShare(index, value)}
                  onBlur={() => setShareTexts((current) => ({ ...current, [key]: person.share !== null ? formatMoneyInput(person.share) : "" }))}
                  keyboardType="number-pad"
                  placeholder={formatMoneyInput(evenPart) || "0"}
                  placeholderTextColor={colors.placeholder}
                  accessibilityLabel={t("Amount for {{name}}", { name: nameOf(person) })}
                  style={styles.shareInput}
                />
              </View>
            );
          })
        : null}
      {split.mode === "custom" ? <Text style={common.hint}>{t("Leave a box empty for an even part of the rest.")}</Text> : null}

      <View style={[styles.summary, { backgroundColor: blocked ? colors.dangerSoft : colors.surfaceSoft }]}>
        <Icon name={blocked ? "alert" : "people"} size={16} color={blocked ? colors.dangerText : colors.accent} />
        <Text style={[styles.summaryText, blocked ? { color: colors.dangerText } : null]}>{result.problem ? problemText(result.problem) : problem || summaryText(result, split.people, nameOf)}</Text>
      </View>

      {needsMyCategory(split, result, kind) ? (
        <SelectButton
          title={t("Your part counts as")}
          options={Array.from(new Set([...(split.myCategory ? [split.myCategory] : []), ...categories]))}
          value={split.myCategory}
          onChange={(myCategory) => {
            onMyCategoryPicked?.();
            onChange({ ...split, myCategory });
          }}
          label={categoryLabel}
          leading={categoryLeading}
          recent={recentCategories}
        />
      ) : null}

      {groupOpen ? (
        <Field label={t("Group name")} value={split.saveAs} onChangeText={(saveAs) => onChange({ ...split, saveAs })} placeholder={t("Optional, e.g. Room 4B")} />
      ) : (
        <View style={styles.groupChip}>
          <PillButton icon="add" text={t("Save as a group")} onPress={() => setGroupOpen(true)} />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, sizing, typography: type } = theme;
  return {
    titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    title: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: type.fontFamily.bold },
    switchRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: sizing.control, paddingVertical: space.xs },
    switchLabel: { color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    shareRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: sizing.control },
    shareName: { flex: 1, minWidth: 0, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.medium },
    shareInput: {
      width: 132,
      minHeight: 44,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceSoft,
      paddingHorizontal: space.md,
      textAlign: "right",
      color: c.text,
      fontSize: type.size.bodyLarge,
      fontFamily: type.fontFamily.medium
    },
    groupChip: { flexDirection: "row" },
    summary: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, borderRadius: radius.lg, padding: space.md },
    summaryText: { flex: 1, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.medium, lineHeight: 20 }
  };
});
