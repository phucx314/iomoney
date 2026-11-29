import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { TransferDraft } from "../../../domain/types";
import {
  AmountField,
  Card,
  DateField,
  Field,
  Icon,
  PageModal,
  PrimaryButton,
  SecondaryButton,
  SelectButton,
  useCommonStyles
} from "../../../shared/components";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";

type TransferModalProps = {
  visible: boolean;
  draft: TransferDraft | null;
  accounts: string[];
  busy: boolean;
  onChange: (draft: TransferDraft) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
};

/** Moves money between two of the user's own accounts. Never income or expense. */
export function TransferModal({ visible, draft, accounts, busy, onChange, onClose, onSave, onDelete }: TransferModalProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [amountText, setAmountText] = useState("");

  useEffect(() => {
    if (visible && draft) setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "");
  }, [visible]);

  if (!draft) return null;
  const accountOptions = Array.from(new Set([...accounts, draft.fromAccount, draft.toAccount].filter(Boolean)));
  const updateAmount = (value: string) => {
    setAmountText(value);
    onChange({ ...draft, amount: Math.abs(parseMoneyInput(value)) });
  };
  const sameAccount = draft.fromAccount.trim() !== "" && draft.fromAccount.trim() === draft.toAccount.trim();

  return (
    <PageModal
      visible={visible}
      title={draft.transferId ? "Edit transfer" : "New transfer"}
      onClose={onClose}
      closeLabel="Close transfer"
      footer={
        <>
          {draft.transferId && onDelete ? <SecondaryButton text="Delete" icon="trash" onPress={onDelete} /> : <SecondaryButton text="Cancel" icon="close" onPress={onClose} />}
          <PrimaryButton text="Save" icon="save" onPress={onSave} disabled={busy || sameAccount || draft.amount <= 0} />
        </>
      }
    >
      <Card>
        <AmountField
          label="Amount"
          value={amountText}
          onChangeText={updateAmount}
          onBlur={() => setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "")}
          calculatorValue={draft.amount}
          onCalculatorApply={(amount) => updateAmount(formatMoneyInput(amount))}
          hint="Moves money between your own accounts. Not counted as income or expense."
        />
        {accountOptions.length > 0 ? (
          <SelectButton title="From account" options={accountOptions} value={draft.fromAccount} onChange={(fromAccount) => onChange({ ...draft, fromAccount })} />
        ) : (
          <Field label="From account" value={draft.fromAccount} onChangeText={(fromAccount) => onChange({ ...draft, fromAccount })} />
        )}
        <View style={styles.swapRow}>
          <Pressable
            accessibilityLabel="Swap accounts"
            style={styles.swapButton}
            onPress={() => onChange({ ...draft, fromAccount: draft.toAccount, toAccount: draft.fromAccount })}
          >
            <Icon name="swap" size={18} color={colors.accent} />
          </Pressable>
        </View>
        {accountOptions.length > 0 ? (
          <SelectButton title="To account" options={accountOptions} value={draft.toAccount} onChange={(toAccount) => onChange({ ...draft, toAccount })} />
        ) : (
          <Field label="To account" value={draft.toAccount} onChangeText={(toAccount) => onChange({ ...draft, toAccount })} />
        )}
        {sameAccount ? <Text style={[common.hint, { color: colors.expense }]}>Choose two different accounts.</Text> : null}
      </Card>
      <Card>
        <Field label="Note" value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} placeholder="Optional" />
        <DateField label="Date" value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
      </Card>
    </PageModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, radius } = t;
  return {
    swapRow: { alignItems: "center", marginVertical: -4 },
    swapButton: {
      width: 36,
      height: 36,
      borderRadius: radius.round,
      backgroundColor: c.surfaceSoft,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center"
    }
  };
});
