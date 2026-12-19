import { useAccountLook } from "../components/accountLook";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { listDebtPaymentNoteSuggestions, listSplitGroups, splitEditBlockText } from "../../../data/db";
import { CategorySuggester, suggestedCategory } from "../../../application/categorySuggester";
import { DebtSplitDraft, EMPTY_SPLIT, MIN_SPLIT_PEOPLE, planSplitEdit, SavedSplitGroup, samePerson, splitIncludesMe, SplitPerson } from "../../../domain/debtSplit";
import { SplitGroupsSheet } from "../components/SplitGroupsSheet";
import { DebtSplitSection, needsMyCategory, splitOf, splitPersonKey } from "../components/DebtSplitSection";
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
// A split is most often "I paid for the group": that way first.
const SPLIT_DIRECTIONS: DebtDirection[] = ["they_owe_me", "i_owe_them"];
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
  // A split: the line "They owe me · Gave them money · Cash · Today" opened to its controls.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [dateChoice, setDateChoice] = useState<DateChoice>("today");
  const [dueChoice, setDueChoice] = useState<DueChoice>("none");
  // Set once the user picks a category here; until then it follows the toggles.
  const [categoryPicked, setCategoryPicked] = useState(false);
  // Editing a debt marked "not sure": typing a new amount means it is known now, so the mark goes (once).
  const [clearUncertainOnType, setClearUncertainOnType] = useState(false);
  const [splitGroups, setSplitGroups] = useState<SavedSplitGroup[]>([]);
  const [groupsOpen, setGroupsOpen] = useState(false);
  // Why a person of an edited split cannot be taken out, after a tap on them.
  const [pillNotice, setPillNotice] = useState("");

  useEffect(() => {
    if (!visible || !draft) return;
    setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "");
    const today = pickerDateToCsvDate(new Date());
    setDateChoice(draft.date === today ? "today" : draft.date === addDaysToCsvDate(today, -1) ? "yesterday" : "pick");
    setDueChoice(draft.dueDate ? "pick" : "none");
    setMoreOpen(Boolean(draft.dueDate));
    setDetailsOpen(Boolean(draft.dueDate));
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

  // Saved groups ("Room 4B"), for new debts.
  const loadGroups = () =>
    listSplitGroups()
      .then(setSplitGroups)
      .catch(() => setSplitGroups([]));
  useEffect(() => {
    setPillNotice("");
    if (!visible || editing) return;
    loadGroups();
  }, [visible, resetKey, editing]);

  // A person picked from the phone's contacts while splitting joins the split.
  useEffect(() => {
    if (!draft?.split || !draft.counterpartyId) return;
    const person = counterparties.find((item) => item.id === draft.counterpartyId);
    const next: SplitPerson = { counterpartyId: draft.counterpartyId, name: person?.name ?? "", share: null };
    const people = draft.split.people.some((item) => samePerson(item, next)) ? draft.split.people : [...draft.split.people, next];
    onChange({ ...draft, counterpartyId: null, newCounterpartyName: "", split: { ...draft.split, people } });
  }, [draft?.counterpartyId]);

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

  // A split's category follows the note, as a transaction's does (application/categorySuggester.ts),
  // until the user picks one: "Your part counts as" (an expense) when money moved, and the debt's
  // own category when nothing moves now (income when they owe me, an expense when I owe them).
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const myCategorySuggester = useRef<CategorySuggester<{ note: string; category: string }> | null>(null);
  if (!myCategorySuggester.current) {
    myCategorySuggester.current = new CategorySuggester<{ note: string; category: string }>({
      getDraft: () => {
        const current = draftRef.current;
        return current?.split ? { note: current.note, category: current.split.myCategory } : null;
      },
      guess: (note, sign) => suggestedCategory(note, sign, categoriesRef.current),
      apply: (_shown, myCategory) => {
        const current = draftRef.current;
        if (current?.split) changeNow({ ...current, split: { ...current.split, myCategory } });
      },
      sign: () => -1,
      fixed: () => false
    });
  }
  const debtCategorySuggester = useRef<CategorySuggester<{ note: string; category: string }> | null>(null);
  if (!debtCategorySuggester.current) {
    debtCategorySuggester.current = new CategorySuggester<{ note: string; category: string }>({
      getDraft: () => {
        const current = draftRef.current;
        return current?.split ? { note: current.note, category: current.category } : null;
      },
      guess: (note, sign) => suggestedCategory(note, sign, categoriesRef.current),
      apply: (_shown, category) => {
        const current = draftRef.current;
        // No guess any more: the automatic category for the toggles as they are now.
        if (current?.split) changeNow({ ...current, category: isDebtAutoCategory(category) ? debtAutoCategory(current.direction, current.kind) : category });
      },
      sign: () => (draftRef.current?.direction === "they_owe_me" ? 1 : -1),
      fixed: () => draftRef.current?.kind !== "deferred"
    });
  }
  // Both guesses may land before the next render: each builds on the one before.
  function changeNow(next: DebtDraft) {
    draftRef.current = next;
    onChangeRef.current(next);
  }
  const suggestFromNote = (note: string) =>
    myCategorySuggester.current
      ?.suggest(note)
      .catch(() => undefined)
      .then(() => debtCategorySuggester.current?.suggest(note))
      .catch(() => undefined);
  const splitOn = Boolean(visible && draft?.split && !editing);
  // A new split (opened, or turned on from one person): a note typed already counts too. An edited
  // split keeps the category it was saved with.
  useEffect(() => {
    if (!splitOn || !draft?.split) return;
    myCategorySuggester.current?.open({ note: "", category: draft.split.myCategory }, Boolean(draft.split.edit));
    debtCategorySuggester.current?.open({ note: "", category: draft.category }, Boolean(draft.split.edit));
    if (draft.note.trim()) suggestFromNote(draft.note);
  }, [splitOn, resetKey]);
  useEffect(() => {
    const note = draft?.note ?? "";
    if (!splitOn || !(myCategorySuggester.current?.wants(note) || debtCategorySuggester.current?.wants(note))) return;
    const timeout = setTimeout(() => suggestFromNote(note), 400);
    return () => clearTimeout(timeout);
  }, [draft?.note]);
  // Pay later, or the other way round: the note is read again as income or an expense.
  useEffect(() => {
    if (!splitOn || draft?.kind !== "deferred" || !draft.note.trim()) return;
    debtCategorySuggester.current?.suggest(draft.note).catch(() => undefined);
  }, [draft?.kind, draft?.direction]);

  // What a pay-later debt is for: its payments are expenses when I owe them, income when they owe me.
  const recentCategories = useRecentCategories(visible, categories, draft?.direction === "they_owe_me" ? "income" : "expense");
  // My part of a split when money moved is an expense.
  const recentExpenseCategories = useRecentCategories(visible, categories, "expense");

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

  const look = useAccountLook();
  if (!draft) return null;
  const split = !editing ? draft.split ?? null : null;
  // "Edit split": the split's debts as saved, so people who paid stay and parts stay above it.
  const groupEdit = split?.edit ?? null;
  const splitReady = Boolean(split && split.people.length >= MIN_SPLIT_PEOPLE);
  const splitResult = split ? splitOf(split, draft.amount, draft.direction) : null;
  const editBlock = groupEdit && split && splitResult && !splitResult.problem ? splitEditBlockText(planSplitEdit(groupEdit.members, split.people, splitResult.shares).block) : "";
  const selected = draft.counterpartyId ? counterparties.find((item) => item.id === draft.counterpartyId) ?? null : null;
  const personQuery = selected?.name ?? draft.newCounterpartyName;
  const matches = personQuery.trim()
    ? recentPeople
        .filter((item) => item.id !== draft.counterpartyId && !split?.people.some((person) => person.counterpartyId === item.id) && foldText(item.name).includes(foldText(personQuery)))
        .slice(0, 5)
    : [];
  // A typed name nobody has yet joins a split as a new person.
  const typedNew = split && draft.newCounterpartyName.trim() && !counterparties.some((item) => foldText(item.name) === foldText(draft.newCounterpartyName)) ? draft.newCounterpartyName.trim() : "";
  const recentChips = recentPeople.filter((item) => !split?.people.some((person) => person.counterpartyId === item.id)).slice(0, 5);
  const debtsWithPerson = draft.counterpartyId ? debts.filter((debt) => debt.counterpartyId === draft.counterpartyId) : [];
  const recentAmounts = Array.from(new Set([...debtsWithPerson].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((debt) => debt.principal))).slice(0, 3);
  const amountChips = Array.from(new Set([...recentAmounts, ...QUICK_AMOUNTS]));
  const categoryOptions = Array.from(new Set([...(draft.category ? [draft.category] : []), ...sortCategoriesByLabel(categories)]));
  const accountOptions = Array.from(new Set([...(draft.account ? [draft.account] : []), ...accounts, "Cash"]));
  const tone = draft.direction === "they_owe_me" ? colors.debtReceivable : colors.debtPayable;
  const theyOwe = draft.direction === "they_owe_me";
  /**
   * The category follows "Which way" and "Does money go through your account now?" (debtAutoCategory) until
   * the user picks one in this form; a category that is not one of the automatic ones (e.g. a
   * duplicated or existing debt's "Eating out") is never replaced.
   */
  const withAutoCategory = (next: DebtDraft): DebtDraft =>
    !categoryPicked && (!next.category.trim() || isDebtAutoCategory(next.category) || Boolean(debtCategorySuggester.current?.isGuess(next.category)))
      ? { ...next, category: debtAutoCategory(next.direction, next.kind) }
      : next;

  /**
   * Choosing a person changes only who: which way, money moved and the account stay as they are
   * (the defaults chosen in Settings for a new debt), never copied from an earlier debt.
   */
  const choosePerson = (person: Counterparty) => {
    if (split) addToSplit({ counterpartyId: person.id, name: person.name, share: null });
    else onChange({ ...draft, counterpartyId: person.id, newCounterpartyName: "", newCounterpartyType: person.type });
  };

  // Splitting between several people: one debt each, saved together.
  const splitName = (person: SplitPerson) => {
    const known = person.counterpartyId !== null ? counterparties.find((item) => item.id === person.counterpartyId) : undefined;
    return known ? label(known) : person.name.trim();
  };
  const defaultMyCategory = recentExpenseCategories[0] ?? (categories.includes("Other") ? "Other" : categories[0] ?? "");
  const setSplit = (next: DebtSplitDraft) => onChange({ ...draft, split: next });
  // A new split starts as "They owe me" (I paid for the group), whatever a single debt's default is.
  const startSplit = (people: SplitPerson[]) =>
    onChange(
      withAutoCategory({
        ...draft,
        direction: "they_owe_me",
        counterpartyId: null,
        newCounterpartyName: "",
        newCounterpartyType: "person",
        split: { ...EMPTY_SPLIT, myCategory: defaultMyCategory, people }
      })
    );
  const addToSplit = (person: SplitPerson) => {
    if (!split) return;
    const people = split.people.some((item) => samePerson(item, person)) ? split.people : [...split.people, person];
    onChange({ ...draft, counterpartyId: null, newCounterpartyName: "", split: { ...split, people } });
  };
  // One person left is a debt with them alone again (not when editing a saved split).
  const removeFromSplit = (index: number) => {
    if (!split) return;
    const leaving = split.people[index];
    const paid = groupEdit?.members.find((member) => member.counterpartyId !== null && member.counterpartyId === leaving.counterpartyId && member.paid > 0);
    if (paid) return setPillNotice(splitEditBlockText({ reason: "paid_removed", name: splitName(leaving), paid: paid.paid }));
    setPillNotice("");
    const people = split.people.filter((_, at) => at !== index);
    if (people.length > 1 || groupEdit) return setSplit({ ...split, people });
    const only = people[0];
    onChange({ ...draft, split: null, counterpartyId: only?.counterpartyId ?? null, newCounterpartyName: only && only.counterpartyId === null ? only.name : "", newCounterpartyType: "person" });
  };
  const splitFromHere = () => {
    const first: SplitPerson[] = draft.counterpartyId
      ? [{ counterpartyId: draft.counterpartyId, name: selected?.name ?? "", share: null }]
      : draft.newCounterpartyName.trim()
        ? [{ counterpartyId: null, name: draft.newCounterpartyName.trim(), share: null }]
        : [];
    startSplit(first);
  };
  const liveGroups = splitGroups
    .map((group) => ({ ...group, counterpartyIds: group.counterpartyIds.filter((id) => counterparties.some((item) => item.id === id)) }))
    .filter((group) => group.counterpartyIds.length >= MIN_SPLIT_PEOPLE);
  const pickGroup = (group: SavedSplitGroup) =>
    startSplit(group.counterpartyIds.map((id) => ({ counterpartyId: id, name: counterparties.find((item) => item.id === id)?.name ?? "", share: null })));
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
  const canSave = split
    ? !busy && splitReady && Boolean(splitResult && !splitResult.problem) && !editBlock && (draft.kind === "cash" || Boolean(draft.category.trim())) && !(splitResult && needsMyCategory(split, splitResult, draft.kind) && !split.myCategory.trim())
    : !busy && (draft.amount > 0 || Boolean(draft.amountUncertain)) && Boolean(draft.counterpartyId || draft.newCounterpartyName.trim()) && (draft.kind === "cash" || Boolean(draft.category.trim()));
  const amountHint =
    draft.kind === "deferred"
      ? theyOwe
        ? t("No money goes through your account now. When they pay, {{amount}} is saved as income.", { amount: formatVnd(draft.amount) })
        : t("No money goes through your account now. When you pay, {{amount}} is saved as an expense.", { amount: formatVnd(draft.amount) })
      : theyOwe
        ? split && splitResult?.includeMe
          ? t("{{amount}} leaves your account now: their parts as money lent, your part as an expense.", { amount: formatVnd(draft.amount) })
          : t("{{amount}} leaves your account now. Not counted as expense.", { amount: formatVnd(draft.amount) })
        : t("{{amount}} comes into your account now. Not counted as income.", { amount: formatVnd(draft.amount) });

  const peopleBlock = (
    <>
      <Text style={[common.fieldLabel, nameFocus.label]}>{split ? t("Split with") : t("Who")}</Text>
      {split && split.people.length > 0 ? (
        <View style={styles.pills}>
          {split.people.map((person, index) => (
            <Pressable
              key={splitPersonKey(person)}
              accessibilityRole="button"
              accessibilityLabel={t("Remove {{name}}", { name: splitName(person) })}
              hitSlop={4}
              style={({ pressed }) => [styles.pill, pressed && common.pressed]}
              onPress={() => removeFromSplit(index)}
            >
              <Text style={styles.pillText} numberOfLines={1}>
                {splitName(person)}
              </Text>
              <Icon name="close" size={14} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <FocusFrame tone={nameFocus.tone} radius={theme.radius.lg}>
      <View style={[styles.nameRow, nameFocus.box(colors.surfaceSoft)]}>
        <Icon name="person" size={18} color={nameFocus.tone ?? colors.subtle} />
        <TextInput
          value={personQuery}
          onChangeText={typePerson}
          onFocus={nameFocus.onFocus}
          onBlur={nameFocus.onBlur}
          style={styles.nameInput}
          placeholder={split ? t("Add a person") : t("Name")}
          onSubmitEditing={() => {
            if (typedNew) addToSplit({ counterpartyId: null, name: typedNew, share: null });
          }}
          placeholderTextColor={colors.placeholder}
          autoFocus={!editing && !split && !draft.counterpartyId && !focusAmount}
        />
        <Pressable accessibilityLabel={t("Choose from contacts")} style={styles.contactsButton} onPress={onPickFromContacts}>
          <Icon name="people" size={16} color={colors.accent} />
          <Text style={styles.contactsText}>{t("Contacts")}</Text>
        </Pressable>
      </View>
      </FocusFrame>
      {typedNew ? <SuggestionChips items={[t("Add \"{{name}}\"", { name: typedNew })]} icon="add" onPick={() => addToSplit({ counterpartyId: null, name: typedNew, share: null })} /> : null}
      {matches.length > 0 ? (
        <SuggestionChips items={matches.map(label)} icon="person" onPick={(text) => choosePerson(matches.find((item) => label(item) === text)!)} />
      ) : !draft.counterpartyId && recentChips.length > 0 && !personQuery.trim() ? (
        <ChipGroup options={recentChips.map((item) => item.id)} value={null} onChange={(id) => choosePerson(recentChips.find((item) => item.id === id)!)} label={(id) => {
            const person = recentChips.find((item) => item.id === id);
            return person ? label(person) : "";
          }} />
      ) : null}
      {!split && !draft.counterpartyId && draft.newCounterpartyName.trim() ? <Text style={common.hint}>{t("New person: {{name}}", { name: draft.newCounterpartyName.trim() })}</Text> : null}
      {!split && selected && extras.has(selected.id) ? <Text style={common.hint}>{label(selected)}</Text> : null}
      {pillNotice ? <Text style={[common.hint, { color: colors.dangerText }]}>{pillNotice}</Text> : null}
      {split && !splitReady ? <Text style={common.hint}>{t("Add one more person to split.")}</Text> : null}
      {!editing && !split && !draft.counterpartyId && !personQuery.trim() && liveGroups.length > 0 ? (
        <>
          <View style={styles.groupsHead}>
            <Text style={common.fieldLabel}>{t("Groups")}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Manage saved groups")} hitSlop={12} style={({ pressed }) => [styles.manage, pressed && common.pressed]} onPress={() => setGroupsOpen(true)}>
              <Icon name="edit" size={14} color={colors.accent} />
              <Text style={styles.manageText}>{t("Manage")}</Text>
            </Pressable>
          </View>
          <ChipGroup options={liveGroups.map((group) => group.name)} value={null} onChange={(name) => pickGroup(liveGroups.find((group) => group.name === name)!)} label={(name) => name} />
        </>
      ) : null}
      {!editing && !split && (draft.counterpartyId || draft.newCounterpartyName.trim()) ? (
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.more, pressed && common.pressed]} onPress={splitFromHere}>
          <Icon name="people" size={16} color={colors.accent} />
          <Text style={styles.moreText}>{t("Split with more people")}</Text>
        </Pressable>
      ) : null}
    </>
  );

  const pickDirection = (direction: DebtDirection) => {
    if (!locked) onChange(withAutoCategory({ ...draft, direction }));
  };
  const directionLabel = (direction: DebtDirection) => (direction === "i_owe_them" ? t("I owe them") : t("They owe me"));
  const kindControl = (
    <SegmentedControl
      title={t("Does money go through your account now?")}
      options={KINDS}
      value={draft.kind}
      onChange={(kind) => {
        if (!locked) onChange(withAutoCategory({ ...draft, kind }));
      }}
      label={(kind) =>
        kind === "cash"
          ? theyOwe
            ? t("Yes, I give them money")
            : t("Yes, they give me money")
          : theyOwe
            ? t("No, record income when they pay")
            : t("No, record expense when I pay")
      }
    />
  );
  const lockedHint = locked ? <Text style={common.hint}>{t("This debt has payments, so its direction and kind stay as they are.")}</Text> : null;
  const directionBlock = (
    <>
      <SegmentedControl title={t("Which way")} options={DIRECTIONS} value={draft.direction} onChange={pickDirection} label={directionLabel} />
      {kindControl}
      {lockedHint}
    </>
  );

  const amountField = (
    <AmountField
      label={split ? t("Total") : t("Amount")}
      value={amountText}
      onChangeText={setAmount}
      onBlur={() => setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "")}
      calculatorValue={draft.amount}
      onCalculatorApply={(amount) => setAmount(formatMoneyInput(amount))}
      autoFocus={focusAmount}
      sign={<Icon name={theyOwe ? "arrow-up" : "arrow-down"} size={18} color={tone} />}
    />
  );

  const accountSelect = <SelectButton title={t("Account")} value={draft.account} {...look.picker(accountOptions, (account) => onChange({ ...draft, account }))} />;
  const categoryOrAccount =
    draft.kind === "deferred" ? (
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
          searchable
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
      accountSelect
    );

  /**
   * A split's one category, right under its note and there from the start: the debt's own when
   * nothing moves now, my part's when money moved and I am in. Otherwise no category applies: one
   * line in its place says why (the way it goes is the switch just above).
   */
  const includeMe = split ? splitIncludesMe(split, draft.direction) : false;
  const myPartIsZero = Boolean(splitReady && splitResult && !splitResult.problem && includeMe && splitResult.mine === 0);
  const noCategoryReason =
    draft.kind === "deferred"
      ? ""
      : !theyOwe
        ? t("Borrowed money isn't income, so no category is needed.")
        : !includeMe
          ? t("Your part isn't counted, so no category is needed.")
          : myPartIsZero
            ? t("Your part is 0, so no category is needed.")
            : "";
  const splitCategory = !split ? null : draft.kind === "deferred" ? (
    <SelectButton
      title={t("Category")}
      options={categoryOptions}
      value={draft.category}
      onChange={(category) => {
        setCategoryPicked(true);
        debtCategorySuggester.current?.markPicked();
        onChange({ ...draft, category });
      }}
      label={categoryLabel}
      leading={categoryLeading}
      searchable
      recent={recentCategories}
    />
  ) : noCategoryReason ? (
    <View style={styles.noCategory}>
      <Icon name="info" size={14} color={colors.muted} />
      <Text style={[common.hint, common.flex]}>{noCategoryReason}</Text>
    </View>
  ) : (
    <SelectButton
      title={t("Your part counts as")}
      options={Array.from(new Set([...(split.myCategory ? [split.myCategory] : []), ...sortCategoriesByLabel(categories)]))}
      value={split.myCategory}
      onChange={(myCategory) => {
        myCategorySuggester.current?.markPicked();
        setSplit({ ...split, myCategory });
      }}
      label={categoryLabel}
      leading={categoryLeading}
      searchable
      recent={recentExpenseCategories}
    />
  );

  const noteBlock = (
    <>
      <Field label={t("Note")} value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} placeholder={t("Lunch, tickets, rent...")} />
      <SuggestionChips items={noteSuggestions} onPick={(note) => onChange({ ...draft, note })} icon="leaf" />
    </>
  );

  const dateBlock = (
    <>
      <Text style={common.fieldLabel}>{t("Date")}</Text>
      <ChipGroup options={["today", "yesterday", "pick"] as DateChoice[]} value={dateChoice} onChange={pickDate} label={(choice) => (choice === "today" ? t("Today") : choice === "yesterday" ? t("Yesterday") : t("Other day"))} />
      {dateChoice === "pick" ? <DateField label={t("Date")} value={draft.date} onChange={(date) => onChange({ ...draft, date })} /> : null}
    </>
  );

  const dueBlock = (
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
  );

  const groupsSheet = (
    <SplitGroupsSheet
      visible={groupsOpen}
      groups={liveGroups}
      nameOf={(id) => {
        const person = counterparties.find((item) => item.id === id);
        return person ? label(person) : "";
      }}
      onClose={() => setGroupsOpen(false)}
      onChanged={loadGroups}
    />
  );

  // A split: which way, the total, what for (its category) and who first; the usual choices (money
  // moved, account, date) as one line that opens them; then the split, its summary the one check.
  const defaultsLine = [
    // Short, by direction: what happened now (the kind control says it in full).
    draft.kind === "cash"
      ? theyOwe
        ? t("Gave them money")
        : t("They gave me money")
      : theyOwe
        ? t("Income when paid")
        : t("Expense when paid"),
    draft.kind === "cash" ? look.label(draft.account) : "",
    dateChoice === "today" ? t("Today") : dateChoice === "yesterday" ? t("Yesterday") : draft.date,
    draft.dueDate ? t("Due {{date}}", { date: draft.dueDate }) : ""
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PageModal
      visible={visible}
      title={editing ? t("Edit debt") : groupEdit ? t("Edit split") : t("New debt")}
      onClose={onClose}
      closeLabel={t("Close debt editor")}
      footer={
        <>
          {editing || split ? (
            <SecondaryButton text={t("Cancel")} icon="close" onPress={onClose} />
          ) : (
            <SecondaryButton text={t("Save & add")} icon="add" onPress={onSaveAndAddAnother} disabled={!canSave} />
          )}
          <PrimaryButton text={t("Save")} icon="save" onPress={onSave} disabled={!canSave} />
        </>
      }
    >
      {split ? (
        <>
          <Card>
            <SegmentedControl options={SPLIT_DIRECTIONS} value={draft.direction} onChange={pickDirection} label={directionLabel} />
            {lockedHint}
            {amountField}
            {noteBlock}
            {splitCategory}
            {peopleBlock}
          </Card>
          <Card>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: detailsOpen }}
              accessibilityLabel={`${defaultsLine}. ${detailsOpen ? t("Hide more options") : t("Show more options")}`}
              style={({ pressed }) => [styles.defaults, pressed && common.pressed]}
              onPress={() => setDetailsOpen((open) => !open)}
            >
              <Icon name={locked ? "lock" : "settings"} size={18} color={colors.subtle} />
              <Text style={styles.defaultsText}>{defaultsLine}</Text>
              <Icon name={detailsOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.accent} />
            </Pressable>
            {detailsOpen ? (
              <>
                {kindControl}
                <Text style={common.hint}>{amountHint}</Text>
                {draft.kind === "cash" ? accountSelect : null}
                {dateBlock}
                {dueBlock}
              </>
            ) : null}
          </Card>
          {splitReady ? (
            <DebtSplitSection
              split={split}
              total={draft.amount}
              direction={draft.direction}
              nameOf={splitName}
              problem={editBlock}
              onChange={setSplit}
            />
          ) : null}
          {groupsSheet}
        </>
      ) : (
        <>
          <Card>
            {peopleBlock}
            {directionBlock}
          </Card>

          <Card>
            {amountField}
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
            <Text style={common.hint}>{amountHint}</Text>
            {categoryOrAccount}
          </Card>
          {groupsSheet}

          <Card>
            {noteBlock}
            {dateBlock}

            <Pressable style={styles.more} onPress={() => setMoreOpen((open) => !open)} accessibilityLabel={moreOpen ? t("Hide more options") : t("Show more options")}>
              <Text style={styles.moreText}>{t("More")}</Text>
              <Icon name={moreOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.accent} />
            </Pressable>
            {moreOpen ? dueBlock : null}
          </Card>
        </>
      )}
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
    // A split's usual choices on one line; it opens them.
    defaults: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: sizing.control, borderRadius: radius.lg },
    noCategory: { flexDirection: "row", alignItems: "center", gap: space.xs, minHeight: 24 },
    defaultsText: { flex: 1, minWidth: 0, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.medium, lineHeight: 20 },
    moreText: { color: c.accent, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    pills: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    groupsHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
    manage: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 24, paddingHorizontal: space.sm },
    manageText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: type.fontFamily.bold },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      maxWidth: "100%",
      minHeight: 40,
      paddingLeft: space.md,
      paddingRight: space.sm + 2,
      borderRadius: radius.round,
      backgroundColor: c.accentSoft
    },
    pillText: { flexShrink: 1, color: c.accent, fontSize: type.size.body, fontFamily: type.fontFamily.bold }
  };
});
