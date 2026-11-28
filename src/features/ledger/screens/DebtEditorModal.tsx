import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Counterparty, DebtDirection, DebtDraft } from "../../../domain/types";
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
  busy: boolean;
  editing: boolean;
  onChange: (draft: DebtDraft) => void;
  onClose: () => void;
  onSave: () => void;
};

const DIRECTION_OPTIONS: DebtDirection[] = ["lent", "borrowed"];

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

export function DebtEditorModal({ visible, draft, counterparties, busy, editing, onChange, onClose, onSave }: DebtEditorModalProps) {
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
  const tone = draft.direction === "lent" ? colors.debtReceivable : colors.debtPayable;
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
          title="Type"
          options={DIRECTION_OPTIONS}
          value={draft.direction}
          onChange={(direction) => onChange({ ...draft, direction })}
          label={(direction) => (direction === "lent" ? "They owe me" : "I owe them")}
        />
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
          sign={<Icon name={draft.direction === "lent" ? "arrow-up" : "arrow-down"} size={18} color={tone} />}
          hint={draft.direction === "lent" ? `You lend money, cash out: ${formatVnd(-draft.amount)}` : `You borrow money, cash in: ${formatVnd(draft.amount)}`}
        />
        <DateField label="Start date" value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
        <CheckboxRow checked={Boolean(draft.dueDate)} label="Has due date" onPress={() => onChange({ ...draft, dueDate: draft.dueDate ? "" : draft.date })} />
        {draft.dueDate ? <DateField label="Due date" value={draft.dueDate} onChange={(dueDate) => onChange({ ...draft, dueDate })} /> : null}
      </Card>

      <Card>
        <Field label="Note" value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} />
        <Field label="Account" value={draft.account} onChangeText={(account) => onChange({ ...draft, account })} />
        <Field label="Currency" value={draft.currency} onChangeText={(currency) => onChange({ ...draft, currency })} />
      </Card>
    </PageModal>
  );
}
