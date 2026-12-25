import { useAccountLook } from "../components/accountLook";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { listNoteSuggestions, loadCategoryIndex } from "../../../data/db";
import { CategorySuggester, suggestedCategory } from "../../../application/categorySuggester";
import { AppIcon, CATEGORY_ICON_GROUPS, categoryIcon, categoryLabel, categoryMatches, sortCategoriesByLabel } from "../../../domain/category";
import { INCOME_REPORT_GROUPS, REPORT_GROUP_LABEL, normalizeReportGroup } from "../../../domain/reportGroup";
import { CategoryMetadata, RecurrenceDraft, RecurrenceFrequency, ReportGroup, TransactionInput } from "../../../domain/types";
import {
  AmountField,
  BottomSheetModal,
  Card,
  CategoryIcon,
  CheckboxRow,
  DateField,
  Field,
  Icon,
  PageModal,
  PrimaryButton,
  SecondaryButton,
  SearchBox,
  SegmentedControl,
  SelectButton,
  SuggestionChips,
  useCommonStyles
} from "../../../shared/components";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";
import { useRecentCategories } from "../components/useRecentCategories";
import { t } from "../../../i18n";

type EditorModalProps = {
  visible: boolean;
  draft: TransactionInput | null;
  categories: string[];
  categoryMetadata: CategoryMetadata[];
  /** Accounts a new entry may pick (closed ones left out; the row's own stays). */
  accounts: string[];
  busy: boolean;
  editing: boolean;
  recurrence: RecurrenceDraft;
  onRecurrenceChange: (recurrence: RecurrenceDraft) => void;
  onChange: (draft: TransactionInput) => void;
  onCreateCategory: (name: string, icon: AppIcon, defaultReportGroup: ReportGroup) => Promise<void>;
  onClose: () => void;
  /** `fundedFrom`: a wallet's linked account the money really moved on ("" = the wallet's own balance). */
  onSave: (fundedFrom: string) => void;
};

export function EditorModal({
  visible,
  draft,
  categories,
  categoryMetadata,
  accounts,
  busy,
  editing,
  recurrence,
  onRecurrenceChange,
  onChange,
  onCreateCategory,
  onClose,
  onSave
}: EditorModalProps) {
  const look = useAccountLook();
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  // Searching the category sheet (never focused on open: a recent one is usually one tap).
  const [categoryQuery, setCategoryQuery] = useState("");
  const [newCategoryIcon, setNewCategoryIcon] = useState<AppIcon>("pricetag");
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  const [amountText, setAmountText] = useState("");
  // Editing a row marked "not sure": typing a new amount means it is known now, so the mark goes (once).
  const [clearUncertainOnType, setClearUncertainOnType] = useState(false);
  // Category from the note (new rows only): never once the user picks one in this form.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const metadataRef = useRef(categoryMetadata);
  metadataRef.current = categoryMetadata;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // Recent ones follow the sign: an expense gets the categories last used for expenses.
  const recentCategories = useRecentCategories(visible, categories, draft && (draft.amount < 0 || draft.reportGroup === "expense") ? "expense" : "income");
  const suggester = useRef<CategorySuggester | null>(null);
  if (!suggester.current) {
    suggester.current = new CategorySuggester({
      getDraft: () => draftRef.current,
      guess: (note, sign) => suggestedCategory(note, sign, categoriesRef.current),
      apply: (base, category) => {
        const metadata = metadataRef.current.find((item) => item.name.toLowerCase() === category.toLowerCase());
        onChangeRef.current({ ...base, category, reportGroup: normalizeReportGroup(base.amount, category, metadata?.defaultReportGroup ?? base.reportGroup) });
      }
    });
  }

  useEffect(() => {
    if (!draft) {
      setNoteSuggestions([]);
      setCategorySheetOpen(false);
      setAddingCategory(false);
      return;
    }
    const query = draft.note.trim();
    if (query.length < 2) {
      setNoteSuggestions([]);
      return;
    }
    const timeout = setTimeout(() => {
      listNoteSuggestions(query)
        .then((items) => setNoteSuggestions(items.filter((item) => item !== draft.note)))
        .catch(() => setNoteSuggestions([]));
    }, 180);
    return () => clearTimeout(timeout);
  }, [draft?.note]);

  useEffect(() => {
    if (visible && draft) setAmountText(formatMoneyInput(Math.abs(draft.amount)));
    setClearUncertainOnType(Boolean(visible && editing && draft?.amountUncertain));
    if (visible) suggester.current?.open(draft, editing);
    // Built now (only when rows changed), so the first guess while typing does not wait for it.
    if (visible && !editing) loadCategoryIndex().catch(() => undefined);
  }, [visible]);

  // Typing a note: once the user pauses, the category follows it.
  useEffect(() => {
    const note = draft?.note ?? "";
    if (!visible || !draft || !suggester.current?.wants(note)) return;
    const timeout = setTimeout(() => {
      suggester.current?.suggest(note).catch(() => undefined);
    }, 400);
    return () => clearTimeout(timeout);
  }, [draft?.note]);

  // A wallet with linked accounts: where the money really left (or came in). Starts at the wallet's own balance.
  const [fundedFrom, setFundedFrom] = useState("");
  useEffect(() => setFundedFrom(""), [visible, draft?.account]);

  if (!draft) return null;
  const linkedAccounts = look.linkedTo(draft.account);
  const amountIsExpense = draft.amount < 0 || draft.reportGroup === "expense";
  const debtLinked = Boolean(draft.debtId);
  const categoryDefaultGroup = (category: string, amount: number, fallback?: ReportGroup | null) => {
    const metadata = categoryMetadata.find((item) => item.name.toLowerCase() === category.toLowerCase());
    return normalizeReportGroup(amount, category, metadata?.defaultReportGroup ?? fallback);
  };
  const editableReportGroup = draft.reportGroup === "expense" ? categoryDefaultGroup(draft.category, 1, null) : draft.reportGroup;
  const updateAmount = (value: string, nextIsExpense = amountIsExpense, clearUncertain = false) => {
    setAmountText(value);
    const absAmount = Math.abs(parseMoneyInput(value));
    const amount = nextIsExpense ? -absAmount : absAmount;
    const fallback = draft.reportGroup === "expense" ? null : draft.reportGroup;
    const reportGroup = nextIsExpense ? "expense" : categoryDefaultGroup(draft.category, amount, fallback);
    onChange({ ...draft, amount, reportGroup, ...(clearUncertain ? { amountUncertain: false } : {}) });
  };
  /** The user typed an amount (not just flipped the sign). */
  const typeAmount = (value: string) => {
    updateAmount(value, amountIsExpense, clearUncertainOnType);
    if (clearUncertainOnType) setClearUncertainOnType(false);
  };
  const toggleAmountSign = () => {
    if (debtLinked) return;
    const nextIsExpense = !amountIsExpense;
    updateAmount(amountText || String(Math.abs(draft.amount)), nextIsExpense);
  };
  const updateCategory = (category: string) => {
    suggester.current?.markPicked();
    onChange({ ...draft, category, reportGroup: debtLinked ? draft.reportGroup : categoryDefaultGroup(category, draft.amount, draft.reportGroup) });
  };
  const updateReportGroup = (reportGroup: ReportGroup) => {
    onChange({ ...draft, reportGroup: normalizeReportGroup(draft.amount, draft.category, reportGroup) });
  };
  const startAddCategory = (name = "") => {
    setNewCategoryName(name);
    setNewCategoryIcon(categoryIcon(draft.category || "Other"));
    setAddingCategory(true);
  };
  const categoryOption = (category: string) => (
    <ActionOption
      key={category}
      text={categoryLabel(category)}
      active={category === draft.category}
      leading={<CategoryIcon category={category} size={36} />}
      onPress={() => {
        updateCategory(category);
        closeCategorySheet();
      }}
    />
  );
  const closeCategorySheet = () => {
    setCategorySheetOpen(false);
    setAddingCategory(false);
    setCategoryQuery("");
  };
  const searching = categoryQuery.trim();
  const foundCategories = sortCategoriesByLabel(categories).filter((category) => categoryMatches(searching, category));
  const createCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    const iconGroup = reportGroupFromIcon(newCategoryIcon);
    const defaultReportGroup =
      debtLinked ? draft.reportGroup : draft.amount < 0 ? "expense" : normalizeReportGroup(draft.amount, name, iconGroup ?? draft.reportGroup);
    await onCreateCategory(name, newCategoryIcon, defaultReportGroup);
    suggester.current?.markPicked();
    onChange({ ...draft, category: name, reportGroup: defaultReportGroup });
    closeCategorySheet();
  };

  return (
    <PageModal
      visible={visible}
      title={editing ? t("Edit transaction") : t("New transaction")}
      onClose={onClose}
      closeLabel={t("Close editor")}
      footer={
        <>
          <SecondaryButton text={t("Cancel")} icon="close" onPress={onClose} />
          <PrimaryButton text={t("Save")} icon="save" onPress={() => onSave(linkedAccounts.includes(fundedFrom) ? fundedFrom : "")} disabled={busy} />
        </>
      }
    >
      <Card>
        <AmountField
          label={t("Amount")}
          value={amountText}
          onChangeText={typeAmount}
          onBlur={() => setAmountText(formatMoneyInput(Math.abs(draft.amount)))}
          calculatorValue={Math.abs(draft.amount)}
          onCalculatorApply={(amount) => typeAmount(formatMoneyInput(amount))}
          hint={t("Use the sign button for outcome/income. Zero is allowed for notes.")}
          sign={
            <Pressable
              accessibilityLabel={amountIsExpense ? t("Switch to income") : t("Switch to expense")}
              style={[styles.signButton, { backgroundColor: amountIsExpense ? colors.expenseSoft : colors.incomeSoft }, debtLinked && common.disabled]}
              onPress={toggleAmountSign}
              disabled={debtLinked}
            >
              <Icon name={amountIsExpense ? "minus" : "add"} size={20} strokeWidth={2.6} color={amountIsExpense ? colors.expense : colors.income} />
            </Pressable>
          }
        />
        <CheckboxRow
          checked={Boolean(draft.amountUncertain)}
          label={t("Not sure of the amount")}
          hint={draft.amountUncertain ? t("Enter an estimate, or leave 0 if you don't know yet. Find these later with the \"Amount not sure\" filter.") : undefined}
          onPress={() => {
            setClearUncertainOnType(false);
            onChange({ ...draft, amountUncertain: !draft.amountUncertain });
          }}
        />
        <Field label={t("Note")} value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} placeholder={t("What was it for?")} />
        <SuggestionChips
          items={noteSuggestions}
          onPick={(note) => {
            onChange({ ...draft, note });
            // An earlier note: its category right away (the typing pause is not needed).
            draftRef.current = { ...draft, note };
            if (suggester.current?.wants(note)) suggester.current.suggest(note).catch(() => undefined);
          }}
          icon="leaf"
        />
        <DateField label={t("Date")} value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
      </Card>

      <Card>
        <Text style={common.fieldLabel}>{t("Category")}</Text>
        <Pressable style={styles.categoryButton} onPress={() => setCategorySheetOpen(true)}>
          <CategoryIcon category={draft.category} size={42} />
          <View style={common.flex}>
            <Text style={styles.categoryName} numberOfLines={1}>
              {draft.category ? categoryLabel(draft.category) : t("Choose category")}
            </Text>
            <Text style={common.rowMeta}>{t("Tap to change")}</Text>
          </View>
          <Icon name="chevron-down" size={18} color={colors.muted} />
        </Pressable>
        {debtLinked ? (
          <LockedGroup label={t("Debt / loan")} hint={t("Debt transactions are managed from the Debts page.")} />
        ) : amountIsExpense ? (
          <LockedGroup label={t("Expense")} hint={t("Expense is controlled by the minus sign.")} />
        ) : (
          <SegmentedControl title={t("Report group")} options={INCOME_REPORT_GROUPS} value={editableReportGroup} onChange={updateReportGroup} label={reportGroupChipLabel} />
        )}
      </Card>

      <Card>
        <SelectButton
          title={t("Account")}
          value={draft.account}
          {...look.picker(Array.from(new Set([draft.account, ...accounts].filter(Boolean))), (account) => onChange({ ...draft, account }))}
        />
        {linkedAccounts.length > 0 && !debtLinked ? (
          <SelectButton
            title={amountIsExpense ? t("Taken from") : t("Received into")}
            options={["", ...linkedAccounts]}
            value={linkedAccounts.includes(fundedFrom) ? fundedFrom : ""}
            onChange={setFundedFrom}
            label={(name) => (name ? look.label(name) : t("Wallet balance"))}
            leading={(name, size) => look.leading(name || draft.account, size)}
          />
        ) : null}
        <Field label={t("Event")} value={draft.event} onChangeText={(event) => onChange({ ...draft, event })} />
      </Card>

      <Card>
        {!editing ? (
          <>
            <CheckboxRow checked={recurrence.enabled} label={t("Repeat this transaction")} onPress={() => onRecurrenceChange({ ...recurrence, enabled: !recurrence.enabled })} />
            {recurrence.enabled ? (
              <View style={styles.recurrence}>
                <SelectButton
                  title={t("Cycle")}
                  options={["weekly", "monthly", "yearly"]}
                  value={recurrence.frequency}
                  onChange={(frequency) => onRecurrenceChange({ ...recurrence, frequency: frequency as RecurrenceFrequency })}
                  label={(frequency) => (frequency === "weekly" ? t("Weekly") : frequency === "monthly" ? t("Monthly") : t("Yearly"))}
                />
                <Text style={common.hint}>{t("Each row is added on its day, never ahead of time. Upcoming ones show as planned in Planning.")}</Text>
              </View>
            ) : null}
          </>
        ) : null}
        <CheckboxRow checked={draft.excludeReport} label={t("Exclude from reports")} onPress={() => onChange({ ...draft, excludeReport: !draft.excludeReport })} />
        {draft.excludeReport ? <Text style={common.hint}>{t("Still counts in the account balance, but not in income, expense, budgets or charts.")}</Text> : null}
        <CheckboxRow checked={draft.important} label={t("Important")} onPress={() => onChange({ ...draft, important: !draft.important })} />
      </Card>

      <BottomSheetModal visible={categorySheetOpen} title={t("Category")} onClose={closeCategorySheet}>
        <View style={styles.categorySearch}>
          <SearchBox value={categoryQuery} onChangeText={setCategoryQuery} placeholder={t("Search categories")} />
        </View>
        {searching ? null : <ActionOption icon="add-circle" text={t("Add category")} onPress={() => startAddCategory()} />}
        {addingCategory ? (
          <View style={styles.createPanel}>
            <Field label={t("Category name")} value={newCategoryName} onChangeText={setNewCategoryName} />
            <Text style={common.fieldLabel}>{t("Icon")}</Text>
            {/* About 60 icons: grouped under small headers so the grid is easy to scan. */}
            {CATEGORY_ICON_GROUPS.map((group) => (
              <View key={group.label} style={styles.iconGroup}>
                <Text style={styles.iconGroupLabel}>{t(group.label)}</Text>
                <View style={styles.iconGrid}>
                  {group.icons.map((icon) => {
                    const active = newCategoryIcon === icon;
                    return (
                      <Pressable
                        key={icon}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={icon}
                        style={[styles.iconChoice, active && styles.iconChoiceActive]}
                        onPress={() => setNewCategoryIcon(icon)}
                      >
                        <Icon name={icon} size={22} color={active ? colors.onAccent : colors.text} flourish={!active} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            <PrimaryButton icon="check" text={t("Add category")} onPress={createCategory} disabled={!newCategoryName.trim()} />
          </View>
        ) : null}
        {/* Searching: one flat list of what matches, no "Recent". */}
        {!searching && recentCategories.length > 0 ? (
          <>
            <Text style={[common.label, styles.categoryGroup]}>{t("Recent")}</Text>
            {recentCategories.map(categoryOption)}
            <Text style={[common.label, styles.categoryGroup]}>{t("All")}</Text>
          </>
        ) : null}
        {foundCategories.map(categoryOption)}
        {searching && foundCategories.length === 0 && !addingCategory ? (
          <>
            <Text style={[common.hint, styles.categoryEmpty]}>{t("Nothing matches \"{{text}}\".", { text: searching })}</Text>
            <ActionOption icon="add-circle" text={t("Create a new category")} onPress={() => startAddCategory(searching)} />
          </>
        ) : null}
      </BottomSheetModal>
    </PageModal>
  );
}

function LockedGroup({ label, hint }: { label: string; hint: string }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  return (
    <View style={common.field}>
      <Text style={common.fieldLabel}>{t("Report group")}</Text>
      <View style={styles.locked}>
        <Icon name="lock" size={16} color={colors.subtle} />
        <Text style={styles.lockedText}>{label}</Text>
      </View>
      <Text style={common.hint}>{hint}</Text>
    </View>
  );
}

function reportGroupFromIcon(icon: AppIcon): ReportGroup | null {
  if (icon === "gift") return "gift";
  if (icon === "refresh-circle") return "refund";
  return null;
}

function reportGroupChipLabel(reportGroup: ReportGroup) {
  if (reportGroup === "income") return t("Earned");
  if (reportGroup === "gift") return t("Gift");
  return t(REPORT_GROUP_LABEL[reportGroup]);
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    signButton: { width: 36, height: 36, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    categoryButton: {
      minHeight: 64,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSoft,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: space.md,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md
    },
    categoryName: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    locked: {
      minHeight: 44,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSoft,
      paddingHorizontal: space.md,
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm
    },
    lockedText: { color: c.subtle, fontSize: type.size.body, fontFamily: f.bold },
    recurrence: { gap: space.md, paddingBottom: space.sm },
    createPanel: { gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: c.surfaceSoft },
    iconGroup: { gap: space.xs },
    iconGroupLabel: {
      color: c.muted,
      fontSize: type.size.caption,
      fontFamily: type.fontFamily.bold,
      textTransform: "uppercase",
      letterSpacing: type.letterSpacing.wide
    },
    categorySearch: { paddingBottom: space.sm },
    categoryEmpty: { paddingVertical: space.sm },
    // "Recent" / "All" in the category sheet, lined up with the rows' text.
    // "Recent" / "All": in line with the options below (16), 12 above.
    categoryGroup: { paddingHorizontal: space.lg, marginTop: space.md },
    iconGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    iconChoice: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
    iconChoiceActive: { backgroundColor: c.accent, borderColor: c.accent }
  };
});
