import { useEffect } from "react";
import { Text, View } from "react-native";
import { UndoItem } from "../../../domain/types";
import { EmptyState, Icon, IconButton, IconName, ListCard, ScreenHeader, ScrollScreen, SecondaryButton, SectionHeader, useCommonStyles } from "../../../shared/components";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { useMaintenanceStyles } from "./CleanupScreen";
import { t } from "../../../i18n";

type UndoScreenProps = {
  items: UndoItem[];
  busy: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onUndo: (item: UndoItem) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => ({
  icon: { width: 38, height: 38, borderRadius: t.radius.md, alignItems: "center", justifyContent: "center" }
}));

export function UndoScreen({ items, busy, onBack, onRefresh, onUndo, scrollOffset, onScrollOffsetChange }: UndoScreenProps) {
  const common = useCommonStyles();
  const rowStyles = useMaintenanceStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Undo history")} subtitle={t("Restore recent changes")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader title={t("Recent reversible actions")} first />
        <ListCard>
          {items.length === 0 ? <EmptyState variant="generic" title={t("No undo items")} text={t("Create, edit, or delete something and it can be restored here.")} /> : null}
          {items.map((item, index) => {
            const tone = item.action === "delete" ? colors.danger : item.action === "create" ? colors.income : colors.sync;
            return (
              <View key={item.id} style={[rowStyles.row, index < items.length - 1 && rowStyles.rowDivider]}>
                <View style={[styles.icon, { backgroundColor: softTint(theme, tone) }]}>
                  <Icon name={undoIcon(item.action)} size={18} color={tone} />
                </View>
                <View style={common.flex}>
                  <Text style={common.rowTitle} numberOfLines={2}>
                    {item.label}
                  </Text>
                  <Text style={common.rowMeta} numberOfLines={2}>
                    {actionLabel(item.action)} / {targetLabel(item.targetType)} / {formatWhen(item.createdAt)}
                  </Text>
                </View>
                {/* Round button: the labelled one left the action name only a few letters on 360dp phones. */}
                <IconButton icon="undo" bordered label={`${t("Undo")}: ${item.label}`} color={colors.accent} onPress={busy ? () => undefined : () => onUndo(item)} style={rowStyles.trailingCenter} />
              </View>
            );
          })}
        </ListCard>
        <View style={[common.buttonStack, common.spacedLarge]}>
          <SecondaryButton icon="refresh" text={t("Refresh history")} onPress={onRefresh} disabled={busy} />
        </View>
      </ScrollScreen>
    </View>
  );
}

/** "30/11/2026 11:37" in local time; the stored value is an ISO timestamp. */
function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 16);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function undoIcon(action: UndoItem["action"]): IconName {
  if (action === "delete") return "trash";
  if (action === "create") return "add-circle";
  return "edit";
}

function actionLabel(action: UndoItem["action"]) {
  if (action === "delete") return t("Delete");
  if (action === "create") return t("Create");
  return t("Update");
}

function targetLabel(targetType: UndoItem["targetType"]) {
  if (targetType === "debt") return t("Debt");
  if (targetType === "debt_payment") return t("Debt payment");
  if (targetType === "transaction_batch") return t("Transactions");
  if (targetType === "debt_batch") return t("Debts");
  if (targetType === "counterparty" || targetType === "counterparty_merge") return t("Contact");
  return t("Transaction");
}
