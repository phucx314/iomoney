import { useAccountLook } from "../components/accountLook";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { listDebtPaymentNoteSuggestions } from "../../../data/db";
import { nameDisambiguators, personLabel } from "../../../domain/people";
import { Counterparty, DebtDirection, DebtDraft, DebtKind, DebtSummary } from "../../../domain/types";
import { AmountField, Card, categoryLeading, CheckboxRow, ChipGroup, DateField, Field, FocusFrame, Icon, PageModal, PrimaryButton, SecondaryButton, SegmentedControl, SelectButton, SuggestionChips, useCommonStyles, useFieldFocus } from "../../../shared/components";
import { addDaysToCsvDate, csvDateToPickerDate, pickerDateToCsvDate } from "../../../shared/date";
import { compactVnd, formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { categoryLabel, debtAutoCategory, isDebtAutoCategory, sortCategoriesByLabel } from "../../../domain/category";
import { t } from "../../../i18n";
import { useRecentCategories } from "../components/useRecentCategories";

type DebtEditorModalProps = {
  visible: boolean;
  draft: DebtDraft | null;
  counterparties: Counterparty[];
  /** All debts: recent people, amounts and defaults come from them. */
  debts: DebtSummary[];
  /** Category choices for pay-later debts. */
  categories: string[];
  /** Account choices for cash debts. */
  accounts: string[];
  /** Kind and direction cannot change once a payment exists. */
  locked: boolean;
  /** Person already chosen (opened from a person's "+"): the keyboard opens on the amount. */
  focusAmount: boolean;
  /** Changes whenever the form is (re)opened with a fresh draft, e.g. after "Save & add another". */
  resetKey: number;
  busy: boolean;
  editing: boolean;
  onChange: (draft: DebtDraft) => void;
  onClose: () => void;
  onSave: () => void;
  /** Saves and keeps the form open for the next debt with the same person. */
  onSaveAndAddAnother: () => void;
  /** Picks a contact; the person is matched or created and chosen in the form. */
  onPickFromContacts: () => void;
};

const DIRECTIONS: DebtDirection[] = ["i_owe_them", "they_owe_me"];
const KINDS: DebtKind[] = ["deferred", "cash"];
const QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000];
type DateChoice = "today" | "yesterday" | "pick";
type DueChoice = "none" | "week" | "month_end" | "month" | "pick";

/**
 * New / edit debt. Order follows how people say it: who, which way, did money move,
 * how much, for what, then the rest. Defaults come from the last debt with the same
 * person, so a repeat ("lunch with Lan again") is one tap and an amount.
 */
export function DebtEditorModal({
  visible,
  draft,
  counterparties,
  debts,
  categories,
  accounts,
  locked,
  focusAmount,
  resetKey,
  busy,
  editing,
  onChange,
  onClose,
  onSave,
  onSaveAndAddAnother,
  onPickFromContacts
}: DebtEditorModalProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const nameFocus = useFieldFocus();
  const [amountText, setAmountText] = useState("");
  const [noteSuggestions, setNoteSuggestions] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [dateChoice, setDateChoice] = useState<DateChoice>("today");
  const [dueChoice, setDueChoice] = useState<DueChoice>("none");
  // Set once the user picks a category here; until then it follows the toggles.
  const [categoryPicked, setCategoryPicked] = useState(false);
  // Editing a debt marked "not sure": typing a new amount means it is known now, so the mark goes (once).
  const [clearUncertainOnType, setClearUncertainOnType] = useState(false);

  useEffect(() => {
    if (!visible || !draft) return;
    setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "");
    const today = pickerDateToCsvDate(new Date());
    setDateChoice(draft.date === today ? "today" : draft.date === addDaysToCsvDate(today, -1) ? "yesterday" : "pick");
    setDueChoice(draft.dueDate ? "pick" : "none");
    setMoreOpen(Boolean(draft.dueDate));
    setCategoryPicked(false);
    setClearUncertainOnType(Boolean(editing && draft.amountUncertain));
    // What the pickers show is what gets saved: fill an empty category / account with the real default.
    const missingCategory = !editing && !draft.category.trim();
    const missingAccount = !draft.account?.trim();
    if (missingCategory || missingAccount) {
      onChange({
        ...draft,
        ...(missingCategory ? { category: debtAutoCategory(draft.direction, draft.kind) } : {}),
        ...(missingAccount ? { account: accounts[0] ?? "Cash" } : {})
      });
    }
  }, [visible, resetKey]);

  useEffect(() => {
    const query = draft?.note.trim() ?? "";
    if (query.length < 2) {
      setNoteSuggestions([]);
      return;
    }
    const timeout = setTimeout(() => {
      listDebtPaymentNoteSuggestions(query)
        .then((items) => setNoteSuggestions(items.filter((item) => item !== draft?.note).slice(0, 5)))
        .catch(() => setNoteSuggestions([]));
    }, 180);
    return () => clearTimeout(timeout);
  }, [draft?.note]);

  // What a pay-later debt is for: its payments are expenses when I owe them, income when they owe me.
  const recentCategories = useRecentCategories(visible, categories, draft?.direction === "they_owe_me" ? "income" : "expense");

  // People ordered by their latest debt.
  const recentPeople = useMemo(() => {
    const seen = new Set<number>();
    const ordered: Counterparty[] = [];
    for (const debt of [...debts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      if (seen.has(debt.counterpartyId)) continue;
      seen.add(debt.counterpartyId);
      const person = counterparties.find((item) => item.id === debt.counterpartyId);
      if (person) ordered.push(person);
    }
    for (const person of counterparties) if (!seen.has(person.id)) ordered.push(person);
    return ordered;
  }, [counterparties, debts]);
  // "Minh · …286" vs "Minh · …517": chips are told apart and picked by id, never by name.
  const extras = useMemo(() => nameDisambiguators(counterparties), [counterparties]);
  const label = (person: Counterparty) => personLabel(person, extras);

  if (!draft) return null;
  const selected = draft.counterpartyId ? counterparties.find((item) => item.id === draft.counterpartyId) ?? null : null;
  const personQuery = selected?.name ?? draft.newCounterpartyName;
  const matches = personQuery.trim()
    ? recentPeople.filter((item) => item.id !== draft.counterpartyId && foldText(item.name).includes(foldText(personQuery))).slice(0, 5)
    : [];
  const recentChips = recentPeople.slice(0, 5);
  const debtsWithPerson = draft.counterpartyId ? debts.filter((debt) => debt.counterpartyId === draft.counterpartyId) : [];
  const recentAmounts = Array.from(new Set([...debtsWithPerson].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((debt) => debt.principal))).slice(0, 3);
  const amountChips = Array.from(new Set([...recentAmounts, ...QUICK_AMOUNTS]));
  const categoryOptions = Array.from(new Set([...(draft.category ? [draft.category] : []), ...sortCategoriesByLabel(categories)]));
  const look = useAccountLook();
  const accountOptions = Array.from(new Set([...(draft.account ? [draft.account] : []), ...accounts, "Cash"]));
  const tone = draft.direction === "they_owe_me" ? colors.debtReceivable : colors.debtPayable;
  const theyOwe = draft.direction === "they_owe_me";
  /**
   * The category follows "Which way" and "Did money change hands now?" (debtAutoCategory) until
   * the user picks one in this form; a category that is not one of the automatic ones (e.g. a
   * duplicated or existing debt's "Eating out") is never replaced.
   */
  const withAutoCategory = (next: DebtDraft): DebtDraft =>
    !categoryPicked && (!next.category.trim() || isDebtAutoCategory(next.category)) ? { ...next, category: debtAutoCategory(next.direction, next.kind) } : next;

  /**
   * Choosing a person changes only who: which way, money moved and the account stay as they are
   * (the defaults chosen in Settings for a new debt), never copied from an earlier debt.
   */
  const choosePerson = (person: Counterparty) => {
    onChange({ ...draft, counterpartyId: person.id, newCounterpartyName: "", newCounterpartyType: person.type });
  };
  const typePerson = (name: string) => onChange({ ...draft, counterpartyId: null, newCounterpartyName: name, newCounterpartyType: "person" });
  const setAmount = (value: string) => {
    setAmountText(value);
    onChange({ ...draft, amount: Math.abs(parseMoneyInput(value)), ...(clearUncertainOnType ? { amountUncertain: false } : {}) });
    if (clearUncertainOnType) setClearUncertainOnType(false);
  };
  const pickDate = (choice: DateChoice) => {
    setDateChoice(choice);
    const today = pickerDateToCsvDate(new Date());
    if (choice === "today") onChange({ ...draft, date: today });
    if (choice === "yesterday") onChange({ ...draft, date: addDaysToCsvDate(today, -1) });
  };
  const pickDue = (choice: DueChoice) => {
    setDueChoice(choice);
    const from = csvDateToPickerDate(draft.date);
    if (choice === "none") onChange({ ...draft, dueDate: "" });
    if (choice === "week") onChange({ ...draft, dueDate: addDaysToCsvDate(draft.date, 7) });
    if (choice === "month_end") onChange({ ...draft, dueDate: pickerDateToCsvDate(new Date(from.getFullYear(), from.getMonth() + 1, 0)) });
    if (choice === "month") onChange({ ...draft, dueDate: pickerDateToCsvDate(new Date(from.getFullYear(), from.getMonth() + 1, from.getDate())) });
    if (choice === "pick" && !draft.dueDate) onChange({ ...draft, dueDate: addDaysToCsvDate(draft.date, 7) });
  };
  // "Not sure of the amount" may stay at 0 (not known yet).
  const canSave = !busy && (draft.amount > 0 || Boolean(draft.amountUncertain)) && Boolean(draft.counterpartyId || draft.newCounterpartyName.trim()) && (draft.kind === "cash" || Boolean(draft.category.trim()));

  return (
    <PageModal
      visible={visible}
      title={editing ? t("Edit debt") : t("New debt")}
      onClose={onClose}
      closeLabel={t("Close debt editor")}
      footer={
        <>
          {editing ? (
            <SecondaryButton text={t("Cancel")} icon="close" onPress={onClose} />
          ) : (
            <SecondaryButton text={t("Save & add")} icon="add" onPress={onSaveAndAddAnother} disabled={!canSave} />
          )}
          <PrimaryButton text={t("Save")} icon="save" onPress={onSave} disabled={!canSave} />
        </>
      }
    >
      <Card>
        <Text style={[common.fieldLabel, nameFocus.label]}>{t("Who")}</Text>
        <FocusFrame tone={nameFocus.tone} radius={theme.radius.lg}>
        <View style={[styles.nameRow, nameFocus.box(colors.surfaceSoft)]}>
          <Icon name="person" size={18} color={nameFocus.tone ?? colors.subtle} />
          <TextInput
            value={personQuery}
            onChangeText={typePerson}
            onFocus={nameFocus.onFocus}
            onBlur={nameFocus.onBlur}
            style={styles.nameInput}
            placeholder={t("Name")}
            placeholderTextColor={colors.placeholder}
            autoFocus={!editing && !draft.counterpartyId && !focusAmount}
          />
          <Pressable accessibilityLabel={t("Choose from contacts")} style={styles.contactsButton} onPress={onPickFromContacts}>
            <Icon name="people" size={16} color={colors.accent} />
            <Text style={styles.contactsText}>{t("Contacts")}</Text>
          </Pressable>
        </View>
        </FocusFrame>
        {matches.length > 0 ? (
          <SuggestionChips items={matches.map(label)} icon="person" onPick={(text) => choosePerson(matches.find((item) => label(item) === text)!)} />
        ) : !draft.counterpartyId && recentChips.length > 0 && !personQuery.trim() ? (
          <ChipGroup options={recentChips.map((item) => item.id)} value={null} onChange={(id) => choosePerson(recentChips.find((item) => item.id === id)!)} label={(id) => {
              const person = recentChips.find((item) => item.id === id);
              return person ? label(person) : "";
            }} />
        ) : null}
        {!draft.counterpartyId && draft.newCounterpartyName.trim() ? <Text style={common.hint}>{t("New person: {{name}}", { name: draft.newCounterpartyName.trim() })}</Text> : null}
        {selected && extras.has(selected.id) ? <Text style={common.hint}>{label(selected)}</Text> : null}

        <SegmentedControl
          title={t("Which way")}
          options={DIRECTIONS}
          value={draft.direction}
          onChange={(direction) => {
            if (!locked) onChange(withAutoCategory({ ...draft, direction }));
          }}
          label={(direction) => (direction === "i_owe_them" ? t("I owe them") : t("They owe me"))}
        />
        <SegmentedControl
          title={t("Did money change hands now?")}
          options={KINDS}
          value={draft.kind}
          onChange={(kind) => {
            if (!locked) onChange(withAutoCategory({ ...draft, kind }));
          }}
          label={(kind) => (kind === "deferred" ? (theyOwe ? t("No, record income when paid") : t("No, record expense when paid")) : t("Yes, money moved"))}
        />
        {locked ? <Text style={common.hint}>{t("This debt has payments, so its direction and kind stay as they are.")}</Text> : null}
      </Card>

      <Card>
        <AmountField
          label={t("Amount")}
          value={amountText}
          onChangeText={setAmount}
          onBlur={() => setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "")}
          calculatorValue={draft.amount}
          onCalculatorApply={(amount) => setAmount(formatMoneyInput(amount))}
          autoFocus={focusAmount}
          sign={<Icon name={theyOwe ? "arrow-up" : "arrow-down"} size={18} color={tone} />}
        />
        <ChipGroup options={amountChips} value={draft.amount || null} onChange={(amount) => setAmount(formatMoneyInput(amount))} label={(amount) => compactVnd(amount)} />
        <CheckboxRow
          checked={Boolean(draft.amountUncertain)}
          label={t("Not sure of the amount")}
          hint={draft.amountUncertain ? t("Enter an estimate, or leave 0 if you don't know yet. Find these later with the \"Amount not sure\" filter.") : undefined}
          onPress={() => {
            setClearUncertainOnType(false);
            onChange({ ...draft, amountUncertain: !draft.amountUncertain });
          }}
        />
        <Text style={common.hint}>
          {draft.kind === "deferred"
            ? theyOwe
              ? t("Nothing moves now. When they pay, {{amount}} is saved as income.", { amount: formatVnd(draft.amount) })
              : t("Nothing moves now. When you pay, {{amount}} is saved as an expense.", { amount: formatVnd(draft.amount) })
            : theyOwe
              ? t("{{amount}} leaves your account now. Not counted as expense.", { amount: formatVnd(draft.amount) })
              : t("{{amount}} comes into your account now. Not counted as income.", { amount: formatVnd(draft.amount) })}
        </Text>

        {draft.kind === "deferred" ? (
          categoryOptions.length > 0 ? (
            <SelectButton
              title={t("Category (what it was for)")}
              options={categoryOptions}
              value={draft.category}
              onChange={(category) => {
                setCategoryPicked(true);
                onChange({ ...draft, category });
              }}
              label={categoryLabel}
              leading={categoryLeading}
              recent={recentCategories}
            />
          ) : (
            <Field
              label={t("Category (what it was for)")}
              value={draft.category}
              onChangeText={(category) => {
                setCategoryPicked(true);
                onChange({ ...draft, category });
              }}
            />
          )
        ) : (
          <SelectButton title={t("Account")} options={accountOptions} value={draft.account} onChange={(account) => onChange({ ...draft, account })} label={look.label} leading={look.leading} />
        )}
      </Card>

      <Card>
        <Field label={t("Note")} value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} placeholder={t("Lunch, tickets, rent...")} />
        <SuggestionChips items={noteSuggestions} onPick={(note) => onChange({ ...draft, note })} icon="leaf" />
        <Text style={common.fieldLabel}>{t("Date")}</Text>
        <ChipGroup options={["today", "yesterday", "pick"] as DateChoice[]} value={dateChoice} onChange={pickDate} label={(choice) => (choice === "today" ? t("Today") : choice === "yesterday" ? t("Yesterday") : t("Other day"))} />
        {dateChoice === "pick" ? <DateField label={t("Date")} value={draft.date} onChange={(date) => onChange({ ...draft, date })} /> : null}

        <Pressable style={styles.more} onPress={() => setMoreOpen((open) => !open)} accessibilityLabel={moreOpen ? t("Hide more options") : t("Show more options")}>
          <Text style={styles.moreText}>{t("More")}</Text>
          <Icon name={moreOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.accent} />
        </Pressable>
        {moreOpen ? (
          <>
            <Text style={common.fieldLabel}>{t("Due date")}</Text>
            <ChipGroup
              options={["none", "week", "month_end", "month", "pick"] as DueChoice[]}
              value={dueChoice}
              onChange={pickDue}
              label={(choice) => (choice === "none" ? t("None") : choice === "week" ? t("1 week") : choice === "month_end" ? t("End of month") : choice === "month" ? t("1 month") : t("Pick"))}
            />
            {draft.dueDate ? <DateField label={t("Due date")} value={draft.dueDate} onChange={(dueDate) => onChange({ ...draft, dueDate })} /> : null}
          </>
        ) : null}
      </Card>
    </PageModal>
  );
}

/** Lowercase without Vietnamese marks, so "lan" finds "Lân". */
function foldText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  return {
    nameRow: {
      minHeight: sizing.control,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceSoft,
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: space.md,
      gap: space.sm
    },
    nameInput: { flex: 1, minWidth: 0, minHeight: sizing.control, paddingRight: space.md, color: c.text, fontSize: type.size.bodyLarge, fontFamily: type.fontFamily.medium },
    contactsButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: space.md,
      minHeight: 38,
      marginRight: space.xs,
      borderRadius: radius.round,
      backgroundColor: c.accentSoft
    },
    contactsText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: type.fontFamily.bold },
    more: { flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", paddingVertical: space.sm },
    moreText: { color: c.accent, fontSize: type.size.body, fontFamily: type.fontFamily.bold }
  };
});
