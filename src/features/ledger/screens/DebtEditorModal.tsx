import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Counterparty, DebtDirection, DebtDraft, DebtKind } from "../../../domain/types";
import {
  AmountField,
  Card,
  ChipGroup,
  CheckboxRow,
  DateField,
  Field,
  Icon,
  PageModal,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  SelectButton,
  SuggestionChips,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";

type DebtEditorModalProps = {
  visible: boolean;
  draft: DebtDraft | null;
  counterparties: Counterparty[];
  /** Category choices for pay-later debts. */
  categories: string[];
  /** Account choices for cash debts. */
  accounts: string[];
  /** Kind and direction cannot change once a payment exists. */
  locked: boolean;
  busy: boolean;
  editing: boolean;
  onChange: (draft: DebtDraft) => void;
  onClose: () => void;
  onSave: () => void;
};

const DIRECTION_OPTIONS: DebtDirection[] = ["they_owe_me", "i_owe_them"];
const KIND_OPTIONS: DebtKind[] = ["deferred", "cash"];

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  return {
    nameRow: {
      minHeight: sizing.control,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceSoft,
      flexDirection: "row",
      alignItems: "center",
      paddingRight: space.xs
    },
    nameInput: { flex: 1, minWidth: 0, minHeight: sizing.control, paddingHorizontal: space.md + 2, color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.medium },
    typeButton: {
      minHeight: 38,
      paddingHorizontal: space.md,
      borderRadius: radius.round,
      backgroundColor: c.accentSoft,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs
    },
    typeText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: f.bold }
  };
});

export function DebtEditorModal({ visible, draft, counterparties, categories, accounts, locked, busy, editing, onChange, onClose, onSave }: DebtEditorModalProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [amountText, setAmountText] = useState("");

  useEffect(() => {
    if (visible && draft) setAmountText(formatMoneyInput(draft.amount));
  }, [visible]);

  if (!draft) return null;
  const recentCounterparties = counterparties.slice(0, 5);
  const selectedCounterparty = draft.counterpartyId ? counterparties.find((item) => item.id === draft.counterpartyId) : null;
  const counterpartyQuery = selectedCounterparty?.name ?? draft.newCounterpartyName;
  const counterpartySuggestions = counterpartyQuery.trim()
    ? counterparties
        .filter((item) => item.id !== draft.counterpartyId && item.name.toLowerCase().includes(counterpartyQuery.trim().toLowerCase()))
        .slice(0, 5)
    : [];
  const tone = draft.direction === "they_owe_me" ? colors.debtReceivable : colors.debtPayable;
  const categoryOptions = Array.from(new Set([...(draft.category ? [draft.category] : []), ...categories]));
  const accountOptions = Array.from(new Set([...(draft.account ? [draft.account] : []), ...accounts, "Cash"]));
  const updateAmount = (value: string) => {
    setAmountText(value);
    onChange({ ...draft, amount: Math.abs(parseMoneyInput(value)) });
  };
  const selectCounterparty = (counterparty: Counterparty) => {
    onChange({ ...draft, counterpartyId: counterparty.id, newCounterpartyName: "", newCounterpartyType: counterparty.type });
  };
  const updateCounterpartyName = (newCounterpartyName: string) => {
    onChange({ ...draft, counterpartyId: null, newCounterpartyName });
  };

  return (
    <PageModal
      visible={visible}
      title={editing ? "Edit debt / loan" : "New debt / loan"}
      onClose={onClose}
      closeLabel="Close debt editor"
      footer={
        <>
          <SecondaryButton text="Cancel" icon="close" onPress={onClose} />
          <PrimaryButton text="Save" icon="save" onPress={onSave} disabled={busy} />
        </>
      }
    >
      <Card>
        <SegmentedControl
          title="Who owes"
          options={DIRECTION_OPTIONS}
          value={draft.direction}
          onChange={(direction) => {
            if (!locked) onChange({ ...draft, direction });
          }}
          label={(direction) => (direction === "they_owe_me" ? "They owe me" : "I owe them")}
        />
        <SegmentedControl
          title="Did money change hands now?"
          options={KIND_OPTIONS}
          value={draft.kind}
          onChange={(kind) => {
            if (!locked) onChange({ ...draft, kind });
          }}
          label={(kind) => (kind === "deferred" ? "No, pay later" : "Yes, money moved")}
        />
        <Text style={common.hint}>
          {locked
            ? "This debt has payments, so who owes and its kind stay as they are."
            : draft.kind === "deferred"
              ? "Nothing is added to your accounts now. Each payment is saved as a real expense or income in the category below, on the day it is paid."
              : "The money moves in the account below now. Repayments move it back. Neither counts as income or expense."}
        </Text>
        {recentCounterparties.length > 0 ? (
          <View style={common.field}>
            <Text style={common.fieldLabel}>Recent counterparties</Text>
            <ChipGroup
              options={recentCounterparties.map((item) => item.id)}
              value={draft.counterpartyId}
              onChange={(id) => {
                const counterparty = recentCounterparties.find((item) => item.id === id);
                if (counterparty) selectCounterparty(counterparty);
              }}
              label={(id) => recentCounterparties.find((item) => item.id === id)?.name ?? ""}
            />
          </View>
        ) : null}
        <View style={common.field}>
          <Text style={common.fieldLabel}>Counterparty name</Text>
          <View style={styles.nameRow}>
            <TextInput
              value={counterpartyQuery}
              onChangeText={updateCounterpartyName}
              style={styles.nameInput}
              placeholder="Who is it?"
              placeholderTextColor={colors.placeholder}
            />
            {!draft.counterpartyId ? (
              <Pressable
                style={styles.typeButton}
                onPress={() => onChange({ ...draft, newCounterpartyType: draft.newCounterpartyType === "person" ? "organization" : "person" })}
              >
                <Icon name={draft.newCounterpartyType === "person" ? "person" : "organization"} size={15} color={colors.accent} />
                <Text style={styles.typeText}>{draft.newCounterpartyType === "person" ? "Person" : "Org"}</Text>
              </Pressable>
            ) : null}
          </View>
          <SuggestionChips
            items={counterpartySuggestions.map((item) => item.name)}
            onPick={(name) => {
              const counterparty = counterpartySuggestions.find((item) => item.name === name);
              if (counterparty) selectCounterparty(counterparty);
            }}
          />
          {draft.counterpartyId ? <Text style={common.hint}>Using existing {selectedCounterparty?.type === "organization" ? "organization" : "person"}.</Text> : null}
        </View>
      </Card>

      <Card>
        <AmountField
          label="Amount"
          value={amountText}
          onChangeText={updateAmount}
          onBlur={() => setAmountText(formatMoneyInput(draft.amount))}
          calculatorValue={draft.amount}
          onCalculatorApply={(amount) => updateAmount(formatMoneyInput(amount))}
          sign={<Icon name={draft.direction === "they_owe_me" ? "arrow-up" : "arrow-down"} size={18} color={tone} />}
          hint={
            draft.kind === "deferred"
              ? draft.direction === "they_owe_me"
                ? `They will pay you ${formatVnd(draft.amount)} later`
                : `You will pay ${formatVnd(draft.amount)} later`
              : draft.direction === "they_owe_me"
                ? `You lend money, cash out: ${formatVnd(-draft.amount)}`
                : `You borrow money, cash in: ${formatVnd(draft.amount)}`
          }
        />
        {draft.kind === "deferred" ? (
          categoryOptions.length > 0 ? (
            <SelectButton title="Category of the payments" options={categoryOptions} value={draft.category || categoryOptions[0]} onChange={(category) => onChange({ ...draft, category })} />
          ) : (
            <Field label="Category of the payments" value={draft.category} onChangeText={(category) => onChange({ ...draft, category })} />
          )
        ) : (
          <SelectButton title="Account" options={accountOptions} value={draft.account || accountOptions[0]} onChange={(account) => onChange({ ...draft, account })} />
        )}
        <DateField label="Start date" value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
        <CheckboxRow checked={Boolean(draft.dueDate)} label="Has due date" onPress={() => onChange({ ...draft, dueDate: draft.dueDate ? "" : draft.date })} />
        {draft.dueDate ? <DateField label="Due date" value={draft.dueDate} onChange={(dueDate) => onChange({ ...draft, dueDate })} /> : null}
      </Card>

      <Card>
        <Field label="Note" value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} />
      </Card>
    </PageModal>
  );
}
