import { useAccountLook } from "../components/accountLook";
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
  SuggestionChips,
  useCommonStyles
} from "../../../shared/components";
import { transferSuggestions } from "../../../domain/walletLinks";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { t } from "../../../i18n";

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

  const look = useAccountLook();
  if (!draft) return null;
  const accountOptions = Array.from(new Set([...accounts, draft.fromAccount, draft.toAccount].filter(Boolean)));
  const updateAmount = (value: string) => {
    setAmountText(value);
    onChange({ ...draft, amount: Math.abs(parseMoneyInput(value)) });
  };
  const sameAccount = draft.fromAccount.trim() !== "" && draft.fromAccount.trim() === draft.toAccount.trim();
  // Topping up or withdrawing: a wallet's linked accounts, one tap away for the other side.
  const suggested = transferSuggestions(draft.fromAccount, draft.toAccount, look.linkedTo);
  const suggestedLabels = suggested ? suggested.names.map(look.label) : [];
  const pickSuggested = (label: string) => {
    const name = suggested?.names.find((item) => look.label(item) === label);
    if (!suggested || !name) return;
    onChange(suggested.side === "to" ? { ...draft, toAccount: name } : { ...draft, fromAccount: name });
  };

  return (
    <PageModal
      visible={visible}
      title={draft.transferId ? t("Edit transfer") : t("New transfer")}
      onClose={onClose}
      closeLabel={t("Close transfer")}
      footer={
        <>
          {draft.transferId && onDelete ? <SecondaryButton text={t("Delete")} icon="trash" onPress={onDelete} /> : <SecondaryButton text={t("Cancel")} icon="close" onPress={onClose} />}
          <PrimaryButton text={t("Save")} icon="save" onPress={onSave} disabled={busy || sameAccount || draft.amount <= 0} />
        </>
      }
    >
      <Card>
        <AmountField
          label={t("Amount")}
          value={amountText}
          onChangeText={updateAmount}
          onBlur={() => setAmountText(draft.amount ? formatMoneyInput(draft.amount) : "")}
          calculatorValue={draft.amount}
          onCalculatorApply={(amount) => updateAmount(formatMoneyInput(amount))}
          hint={t("Moves money between your own accounts. Not counted as income or expense.")}
        />
        {accountOptions.length > 0 ? (
          <SelectButton title={t("From account")} value={draft.fromAccount} {...look.picker(accountOptions, (fromAccount) => onChange({ ...draft, fromAccount }))} />
        ) : (
          <Field label={t("From account")} value={draft.fromAccount} onChangeText={(fromAccount) => onChange({ ...draft, fromAccount })} />
        )}
        <View style={styles.swapRow}>
          <Pressable
            accessibilityLabel={t("Swap accounts")}
            style={styles.swapButton}
            onPress={() => onChange({ ...draft, fromAccount: draft.toAccount, toAccount: draft.fromAccount })}
          >
            <Icon name="swap" size={18} color={colors.accent} />
          </Pressable>
        </View>
        {accountOptions.length > 0 ? (
          <SelectButton title={t("To account")} value={draft.toAccount} {...look.picker(accountOptions, (toAccount) => onChange({ ...draft, toAccount }))} />
        ) : (
          <Field label={t("To account")} value={draft.toAccount} onChangeText={(toAccount) => onChange({ ...draft, toAccount })} />
        )}
        {suggested ? (
          <View style={styles.suggested}>
            <Text style={common.hint}>{suggested.side === "to" ? t("To a linked account:") : t("From a linked account:")}</Text>
            <SuggestionChips items={suggestedLabels} onPick={pickSuggested} icon="swap" />
          </View>
        ) : null}
        {sameAccount ? <Text style={[common.hint, { color: colors.expense }]}>{t("Choose two different accounts.")}</Text> : null}
      </Card>
      <Card>
        <Field label={t("Note")} value={draft.note} onChangeText={(note) => onChange({ ...draft, note })} placeholder={t("Optional")} />
        <DateField label={t("Date")} value={draft.date} onChange={(date) => onChange({ ...draft, date })} />
      </Card>
    </PageModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, radius, space } = t;
  return {
    suggested: { gap: space.xs },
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
