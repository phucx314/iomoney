import { Text, View } from "react-native";
import { transactionFlowTone } from "../../../domain/category";
import { REPORT_GROUP_LABEL } from "../../../domain/reportGroup";
import { Transaction } from "../../../domain/types";
import { BottomSheetModal, CategoryIcon, DangerButton, DetailRow, Pill, PrimaryButton, useAmountStyle, useCommonStyles } from "../../../shared/components";
import { formatSignedVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";

type TransactionDetailsModalProps = {
  transaction: Transaction | null;
  onClose: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
};

const useStyles = makeStyles((t) => ({
  hero: { flexDirection: "row", alignItems: "center", gap: t.space.md, paddingVertical: t.space.xs },
  title: { color: t.colors.text, fontSize: t.typography.size.title + 1, includeFontPadding: false, fontFamily: t.typography.fontFamily.extraBold },
  amount: { fontSize: t.typography.size.heading + 2, marginTop: 2 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: t.space.xs, marginTop: t.space.xs }
}));

export function TransactionDetailsModal({ transaction, onClose, onEdit, onDelete }: TransactionDetailsModalProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const amountStyle = useAmountStyle();
  const { colors } = useTheme();
  if (!transaction) return null;
  const amountTone = transactionFlowTone(transaction);

  return (
    <BottomSheetModal
      visible={Boolean(transaction)}
      title="Transaction details"
      onClose={onClose}
      footer={
        <>
          <DangerButton icon="trash" text="Delete" onPress={() => onDelete(transaction)} />
          <PrimaryButton icon="edit" text="Edit" onPress={() => onEdit(transaction)} />
        </>
      }
    >
      <View style={styles.hero}>
        <CategoryIcon category={transaction.category} flow={transaction.amount > 0 ? "income" : "expense"} flowTone={amountTone} size={56} />
        <View style={common.flex}>
          <Text style={styles.title}>{transaction.note}</Text>
          <Text style={[amountStyle(amountTone), styles.amount]}>{formatSignedVnd(transaction.amount)}</Text>
          <View style={styles.pills}>
            {transaction.important ? <Pill text="Important" icon="star-filled" color={colors.warning} background={colors.warningSoft} /> : null}
            {transaction.excludeReport ? <Pill text="Excluded" icon="minus-circle" color={colors.subtle} background={colors.neutralSoft} /> : null}
          </View>
        </View>
      </View>
      <View>
        <DetailRow label="Date" value={transaction.date} />
        <DetailRow label="Category" value={transaction.category} />
        <DetailRow label="Report group" value={REPORT_GROUP_LABEL[transaction.reportGroup]} />
        <DetailRow label="Account" value={transaction.account} />
        <DetailRow label="Currency" value={transaction.currency} />
        <DetailRow label="Event" value={transaction.event || "-"} />
        <DetailRow label="Exclude report" value={transaction.excludeReport ? "Yes" : "No"} />
        <DetailRow label="Important" value={transaction.important ? "Yes" : "No"} />
      </View>
    </BottomSheetModal>
  );
}
