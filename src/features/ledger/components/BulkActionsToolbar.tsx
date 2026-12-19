import { ReactNode, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BottomSheetModal, categoryLeading, Icon, IconButton, IconName, SelectButton } from "../../../shared/components";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { categoryLabel, sortCategoriesByLabel } from "../../../domain/category";
import { i18n, t } from "../../../i18n";
import { useRecentCategories } from "./useRecentCategories";

const moveLabel = (category: string) => (category ? categoryLabel(category) : t("Choose category"));
const moveLeading = (category: string, size: number) => (category ? categoryLeading(category, size) : null);

type BulkActionsToolbarProps = {
  selectedCount: number;
  selectedTransactionCount?: number;
  categoryOptions: string[];
  onClearSelection: () => void;
  onMoveSelected: (category: string) => void;
  onMarkSelectedImportant: () => void;
  onUnmarkSelectedImportant: () => void;
  onDeleteSelected: () => void;
};

export const useSelectionStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    toolbar: {
      minHeight: 52,
      borderRadius: radius.round,
      backgroundColor: c.accentSoft,
      paddingLeft: space.xs,
      paddingRight: space.xs,
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm
    },
    title: { flex: 1, minWidth: 0, color: c.accent, fontSize: type.size.body, includeFontPadding: false, ...markRoom(type.size.body), fontFamily: f.extraBold },
    // "×" at the start ends the selection: an icon, so it is never read as a delete.
    clear: { width: 40, height: 40, backgroundColor: "transparent" },
    spacer: { flex: 1 },
    toolbarButton: { backgroundColor: c.surface },
    option: {
      minHeight: 56,
      borderRadius: radius.lg,
      paddingHorizontal: space.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.md,
      backgroundColor: c.surfaceSoft
    },
    optionDanger: { backgroundColor: c.dangerSoft },
    optionLabel: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md },
    optionIcon: { width: 36, height: 36, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    optionText: { flex: 1, color: c.text, fontSize: type.size.body, fontFamily: f.bold },
    optionTextDanger: { color: c.dangerText },
    disabled: { opacity: 0.45 }
  };
});

/**
 * Pill bar shown while list items are selected: "×" ends the selection, then the count and the actions.
 * `showCount` false: the actions need the room and one of them already says how many ("Delete 1 debt").
 */
export function SelectionToolbar({ count, onClear, showCount = true, children }: { count: number; onClear: () => void; showCount?: boolean; children?: ReactNode }) {
  const styles = useSelectionStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.toolbar}>
      <IconButton icon="close" label={t("Clear selection")} color={colors.accent} size={18} style={styles.clear} onPress={onClear} />
      {showCount ? (
        <Text style={styles.title} numberOfLines={1}>
          {t("{{count}} selected", { count })}
        </Text>
      ) : (
        <View style={styles.spacer} />
      )}
      {children}
    </View>
  );
}

export function BulkActionsToolbar({
  selectedCount,
  selectedTransactionCount = selectedCount,
  categoryOptions,
  onClearSelection,
  onMoveSelected,
  onMarkSelectedImportant,
  onUnmarkSelectedImportant,
  onDeleteSelected
}: BulkActionsToolbarProps) {
  const styles = useSelectionStyles();
  const { colors } = useTheme();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const active = selectedCount > 0;
  const moveCategories = useMemo(
    () => (active ? sortCategoriesByLabel(categoryOptions.filter((category) => category !== "all")) : []),
    // The language too: the order follows the shown labels.
    [active, categoryOptions, i18n.language]
  );
  // The selection may hold expenses and income: recent ones from both.
  const recentCategories = useRecentCategories(moveOpen, moveCategories);
  const hasSelectedTransactions = selectedTransactionCount > 0;

  if (!active) return null;

  return (
    <>
      <SelectionToolbar count={selectedCount} onClear={onClearSelection}>
        <IconButton icon="more" onPress={() => setActionsOpen(true)} label={t("Bulk actions")} style={styles.toolbarButton} />
      </SelectionToolbar>
      <BottomSheetModal visible={actionsOpen} title={t("Bulk actions")} onClose={() => setActionsOpen(false)}>
        <ActionOption
          icon="folder"
          text={t("Move transaction category")}
          trailing
          disabled={!hasSelectedTransactions}
          onPress={() => {
            setActionsOpen(false);
            setMoveOpen(true);
          }}
        />
        <ActionOption
          icon="star-filled"
          text={t("Mark important")}
          iconColor={colors.warning}
          disabled={!hasSelectedTransactions}
          onPress={() => {
            setActionsOpen(false);
            onMarkSelectedImportant();
          }}
        />
        <ActionOption
          icon="star"
          text={t("Remove important")}
          iconColor={colors.muted}
          disabled={!hasSelectedTransactions}
          onPress={() => {
            setActionsOpen(false);
            onUnmarkSelectedImportant();
          }}
        />
        <ActionOption
          icon="trash"
          text={t("Delete selected records")}
          iconColor={colors.danger}
          destructive
          onPress={() => {
            setActionsOpen(false);
            onDeleteSelected();
          }}
        />
      </BottomSheetModal>
      <BottomSheetModal visible={moveOpen} title={t("Move selected")} onClose={() => setMoveOpen(false)}>
        <SelectButton
          title={t("Category")}
          options={moveCategories}
          value={moveCategories[0] ?? ""}
          onChange={(category) => {
            onMoveSelected(category);
            setMoveOpen(false);
          }}
          label={moveLabel}
          leading={moveLeading}
          recent={recentCategories}
          searchable
        />
      </BottomSheetModal>
    </>
  );
}

export function ActionOption({
  icon,
  text,
  iconColor,
  trailing,
  destructive,
  disabled,
  active,
  leading,
  onPress
}: {
  icon?: IconName;
  text: string;
  iconColor?: string;
  trailing?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  active?: boolean;
  leading?: ReactNode;
  onPress: () => void;
}) {
  const styles = useSelectionStyles();
  const theme = useTheme();
  const { colors } = theme;
  const tint = iconColor ?? (destructive ? colors.danger : colors.accent);
  // The circle is tinted over the row's own fill: a destructive row is dangerSoft, and a tint
  // mixed over the plain surface looked brown on it.
  const circleBase = active ? colors.selection : destructive ? colors.dangerSoft : colors.surface;
  return (
    <Pressable
      style={[styles.option, destructive && styles.optionDanger, active && { backgroundColor: colors.selection }, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <View style={styles.optionLabel}>
        {leading ??
          (icon ? (
            <View style={[styles.optionIcon, { backgroundColor: softTint(theme, tint, circleBase) }]}>
              <Icon name={icon} size={19} color={tint} />
            </View>
          ) : null)}
        <Text style={[styles.optionText, destructive && styles.optionTextDanger]} numberOfLines={2}>
          {text}
        </Text>
      </View>
      {trailing ? <Icon name="chevron-right" size={18} color={colors.muted} /> : null}
      {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
    </Pressable>
  );
}
