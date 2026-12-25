import { Text, View } from "react-native";
import { categoryLabel, transactionFlowTone } from "../../../domain/category";
import { ledgerRowTitle } from "../../../domain/ledgerRowTitle";
import { REPORT_GROUP_LABEL } from "../../../domain/reportGroup";
import { Transaction } from "../../../domain/types";
import { BottomSheetModal, CategoryIcon, DangerButton, DetailRow, Pill, PrimaryButton, useAmountStyle, useCommonStyles } from "../../../shared/components";
import { formatSignedVnd, formatVndMaybe } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { t } from "../../../i18n";

type TransactionDetailsModalProps = {
  transaction: Transaction | null;
  onClose: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
};

const useStyles = makeStyles((t) => ({
  hero: { flexDirection: "row", alignItems: "center", gap: t.space.md, paddingVertical: t.space.xs },
  title: { color: t.colors.text, fontSize: t.typography.size.title + 1, includeFontPadding: false, ...markRoom(t.typography.size.title + 1), fontFamily: t.typography.fontFamily.extraBold },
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
      title={t("Transaction details")}
      onClose={onClose}
      footer={
        <>
          <DangerButton icon="trash" text={t("Delete")} onPress={() => onDelete(transaction)} />
          <PrimaryButton icon="edit" text={t("Edit")} onPress={() => onEdit(transaction)} />
        </>
      }
    >
      <View style={styles.hero}>
        <CategoryIcon category={transaction.category} flow={transaction.amount > 0 ? "income" : "expense"} flowTone={amountTone} size={56} />
        <View style={common.flex}>
          <Text style={styles.title}>{ledgerRowTitle(transaction)}</Text>
          <Text style={[amountStyle(amountTone), styles.amount]}>{formatVndMaybe(transaction.amount, transaction.amountUncertain, formatSignedVnd)}</Text>
          <View style={styles.pills}>
            {transaction.amountUncertain ? <Pill text={t("Amount not sure")} icon="help" color={colors.warning} background={colors.warningSoft} /> : null}
            {transaction.important ? <Pill text={t("Important")} icon="star-filled" color={colors.warning} background={colors.warningSoft} /> : null}
            {transaction.excludeReport ? <Pill text={t("Excluded")} icon="minus-circle" color={colors.subtle} background={colors.neutralSoft} /> : null}
          </View>
        </View>
      </View>
      <View>
        <DetailRow label={t("Date")} value={transaction.date} />
        <DetailRow label={t("Category")} value={categoryLabel(transaction.category)} />
        <DetailRow label={t("Report group")} value={t(REPORT_GROUP_LABEL[transaction.reportGroup])} />
        <DetailRow label={t("Account")} value={transaction.account} />
        <DetailRow label={t("Currency")} value={transaction.currency} />
        <DetailRow label={t("Event")} value={transaction.event || "-"} />
        <DetailRow label={t("Exclude report")} value={transaction.excludeReport ? t("Yes") : t("No")} />
        <DetailRow label={t("Important")} value={transaction.important ? t("Yes") : t("No")} />
      </View>
    </BottomSheetModal>
  );
}
