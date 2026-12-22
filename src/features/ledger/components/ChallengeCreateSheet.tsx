import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  addDaysToKey,
  baselineFor,
  CHALLENGE_DURATIONS,
  CHALLENGE_KINDS,
  ChallengeDraft,
  ChallengeKind,
  CUT_DOWN_PERCENTS,
  cutDownLimit,
  draftProblem,
  keyToCsvDate,
  noSpendChoices,
  SpendingBefore,
  STREAK_LENGTHS,
  suggestDraft
} from "../../../domain/challenges";
import { categoryLabel, sortCategoriesByLabel } from "../../../domain/category";
import { t } from "../../../i18n";
import { BottomSheetModal, categoryLeading, ChipGroup, Field, HintNote, Icon, PrimaryButton, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { kindDescription, kindIcon, kindName } from "./challengeText";

/** "All spending" in the category picker. */
const ALL = "all";

const useStyles = makeStyles((theme) => {
  const { space, radius, colors: c } = theme;
  return {
    kinds: { gap: space.sm, paddingBottom: space.sm },
    kind: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: 64,
      padding: space.md,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface
    },
    kindIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    pressed: { opacity: PRESSED_OPACITY },
    form: { gap: space.md, paddingBottom: space.sm },
    group: { gap: space.sm }
  };
});

/**
 * Making a challenge: pick a kind, then its category, length and goal, prefilled from the user's
 * own spending in the days before (`readBefore`). It starts today.
 */
export function ChallengeCreateSheet({
  visible,
  categories,
  activeCount,
  today,
  readBefore,
  busy,
  onClose,
  onStart
}: {
  visible: boolean;
  /** Category names to pick from. */
  categories: string[];
  activeCount: number;
  /** yyyy-mm-dd. */
  today: string;
  /** What the `days` days before today cost (per category and in all). */
  readBefore: (days: number) => Promise<SpendingBefore>;
  busy: boolean;
  onClose: () => void;
  onStart: (draft: ChallengeDraft) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const [kind, setKind] = useState<ChallengeKind | null>(null);
  const [draft, setDraft] = useState<ChallengeDraft | null>(null);
  const [amountText, setAmountText] = useState("");
  const [before, setBefore] = useState<SpendingBefore | null>(null);

  // Closed: back to the list of kinds next time.
  useEffect(() => {
    if (visible) return;
    setKind(null);
    setDraft(null);
    setBefore(null);
  }, [visible]);

  // The days before, for each length picked: they set the suggestion (and a cut-down's goal).
  const days = draft?.days ?? CHALLENGE_DURATIONS[0];
  useEffect(() => {
    if (!visible || !kind || kind === "streak") return;
    let live = true;
    readBefore(days)
      .then((found) => {
        if (live) setBefore(found);
      })
      .catch(() => {
        if (live) setBefore({ total: 0, byCategory: [] });
      });
    return () => {
      live = false;
    };
  }, [visible, kind, days, readBefore]);

  // What the user set themself stays; the rest follows the suggestion for the days picked.
  const [categoryPicked, setCategoryPicked] = useState(false);
  const [amountTyped, setAmountTyped] = useState(false);
  const choose = (next: ChallengeKind) => {
    setKind(next);
    setDraft(suggestDraft(next, next === "streak" ? STREAK_LENGTHS[0] : CHALLENGE_DURATIONS[0], null));
    setBefore(null);
    setAmountText("");
    setCategoryPicked(false);
    setAmountTyped(false);
  };

  // A new reading of the days before: the suggested category, and the cap from what it cost.
  useEffect(() => {
    if (!kind || kind === "streak" || !before || !draft) return;
    const next = suggestDraft(kind, draft.days, before, categoryPicked ? draft.category : undefined);
    const target = kind === "cap" && !amountTyped ? next.target : draft.target;
    if (kind === "cap" && !amountTyped) setAmountText(target > 0 ? formatMoneyInput(target) : "");
    setDraft({ ...draft, category: next.category, target });
    // Only a new reading suggests again; picks are read through the flags at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [before, kind]);

  const update = (patch: Partial<ChallengeDraft>) => setDraft((current) => (current ? { ...current, ...patch } : current));
  const categoryOptions = [ALL, ...sortCategoriesByLabel(categories.filter((name) => name && name !== ALL))];
  const problem = draft ? draftProblem(draft, activeCount, kind === "cut_down" ? before : null) : "no_target";
  const baseline = draft ? baselineFor(draft, before) : 0;
  const length = draft ? (draft.kind === "streak" ? draft.target : draft.days) : 0;
  const endDate = keyToCsvDate(addDaysToKey(today, Math.max(1, length) - 1));

  const footer = kind ? (
    <>
      <SecondaryButton icon="chevron-left" text={t("Back")} onPress={() => setKind(null)} />
      <PrimaryButton icon="trophy" text={t("Start")} onPress={() => draft && onStart(draft)} disabled={busy || problem !== null} />
    </>
  ) : undefined;

  return (
    <BottomSheetModal visible={visible} title={kind ? kindName(kind) : t("New challenge")} onClose={onClose} footer={footer}>
      {!kind || !draft ? (
        <View style={styles.kinds}>
          {CHALLENGE_KINDS.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityLabel={kindName(item)}
              style={({ pressed }) => [styles.kind, pressed && styles.pressed]}
              onPress={() => choose(item)}
            >
              <View style={[styles.kindIcon, { backgroundColor: softTint(theme, colors.accent) }]}>
                <Icon name={kindIcon(item)} size={20} color={colors.accent} />
              </View>
              <View style={common.flex}>
                <Text style={common.rowTitle}>{kindName(item)}</Text>
                <Text style={common.rowMeta}>{kindDescription(item)}</Text>
              </View>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
          ))}
          {activeCount >= 3 ? <HintNote icon="info" text={t("Three challenges are running: finish or stop one to start another.")} /> : null}
        </View>
      ) : (
        <View style={styles.form}>
          {draft.kind !== "streak" ? (
            <SelectButton
              title={t("Category")}
              options={categoryOptions}
              value={draft.category || ALL}
              onChange={(value) => {
                setCategoryPicked(true);
                const category = value === ALL ? "" : value;
                // A cap not typed by hand follows the category picked.
                if (draft.kind === "cap" && !amountTyped && before) {
                  const target = suggestDraft("cap", draft.days, before, category).target;
                  setAmountText(target > 0 ? formatMoneyInput(target) : "");
                  update({ category, target });
                } else update({ category });
              }}
              label={(value) => (value === ALL ? t("All spending") : categoryLabel(value))}
              leading={categoryLeading}
              searchable
            />
          ) : null}

          <View style={styles.group}>
            <Text style={common.fieldLabel}>{draft.kind === "streak" ? t("Days in a row") : t("Length")}</Text>
            {draft.kind === "streak" ? (
              <ChipGroup options={STREAK_LENGTHS} value={draft.target} onChange={(value) => update({ target: value, days: value })} label={(value) => t("{{count}} days", { count: value })} />
            ) : (
              <ChipGroup
                options={CHALLENGE_DURATIONS}
                value={draft.days}
                onChange={(value) => update({ days: value, target: draft.kind === "no_spend" ? Math.min(draft.target, value) : draft.target })}
                label={(value) => t("{{count}} days", { count: value })}
              />
            )}
          </View>

          {draft.kind === "cap" ? (
            <Field
              label={t("Most to spend")}
              value={amountText}
              onChangeText={(text) => {
                setAmountText(text);
                setAmountTyped(true);
                update({ target: Math.abs(parseMoneyInput(text)) });
              }}
              onBlur={() => setAmountText(draft.target > 0 ? formatMoneyInput(draft.target) : "")}
              money
              keyboardType="decimal-pad"
              hint={baseline > 0 ? t("The {{count}} days before cost {{amount}}.", { count: draft.days, amount: formatVnd(baseline) }) : undefined}
            />
          ) : null}

          {draft.kind === "no_spend" ? (
            <View style={styles.group}>
              <Text style={common.fieldLabel}>{t("Days without spending")}</Text>
              <ChipGroup options={noSpendChoices(draft.days)} value={draft.target} onChange={(value) => update({ target: value })} label={(value) => String(value)} />
            </View>
          ) : null}

          {draft.kind === "cut_down" ? (
            <View style={styles.group}>
              <Text style={common.fieldLabel}>{t("Spend less by")}</Text>
              <ChipGroup options={CUT_DOWN_PERCENTS} value={draft.target} onChange={(value) => update({ target: value })} label={(value) => `${value}%`} />
              {before && baseline <= 0 ? (
                <HintNote icon="info" color={colors.warning} text={t("Nothing was spent here in the days before, so there is nothing to cut.")} />
              ) : baseline > 0 ? (
                <HintNote
                  icon="info"
                  text={t("The {{count}} days before cost {{amount}}: stay under {{limit}}.", { count: draft.days, amount: formatVnd(baseline), limit: formatVnd(cutDownLimit(baseline, draft.target)) })}
                />
              ) : null}
            </View>
          ) : null}

          <HintNote icon="calendar" text={t("From today to {{date}}.", { date: endDate })} />
          {problem === "too_many" ? <HintNote icon="info" color={colors.warning} text={t("Three challenges are running: finish or stop one to start another.")} /> : null}
        </View>
      )}
    </BottomSheetModal>
  );
}
