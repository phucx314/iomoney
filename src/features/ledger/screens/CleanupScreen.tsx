import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CleanupItem } from "../../../domain/types";
import { DangerButton, EmptyState, ListCard, ScreenHeader, ScrollScreen, SecondaryButton, SectionHeader, SelectionMark, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";
import { t } from "../../../i18n";

type CleanupScreenProps = {
  items: CleanupItem[];
  busy: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onPurge: (items: CleanupItem[]) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

export const useMaintenanceStyles = makeStyles((t) => ({
  // Leading mark or icon at the top, level with the title; a trailing button is centred on its own (trailingCenter).
  row: { padding: t.space.lg, flexDirection: "row", alignItems: "flex-start", gap: t.space.md },
  trailingCenter: { alignSelf: "center" },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  selected: { backgroundColor: t.colors.selection },
  time: { color: t.colors.muted, fontSize: t.typography.size.label, fontFamily: t.typography.fontFamily.semiBold }
}));

export function CleanupScreen({ items, busy, onBack, onRefresh, onPurge, scrollOffset, onScrollOffsetChange }: CleanupScreenProps) {
  const common = useCommonStyles();
  const styles = useMaintenanceStyles();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const selectedItems = useMemo(() => items.filter((item) => selectedKeys.includes(item.key)), [items, selectedKeys]);

  useEffect(() => {
    onRefresh();
  }, [onRefresh]);

  const toggle = (key: string) => {
    setSelectedKeys((selected) => (selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]));
  };

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Deleted items")} subtitle={t("Soft-deleted records you can purge")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader title={t("Soft-deleted records")} subtitle={t("{{count}} items / {{selected}} selected", { count: items.length, selected: selectedItems.length })} first />
        <ListCard>
          {items.length === 0 ? <EmptyState variant="generic" title={t("Nothing to clean up")} text={t("Deleted records show up here before they are purged.")} /> : null}
          {items.map((item, index) => {
            const selected = selectedKeys.includes(item.key);
            return (
              <Pressable key={item.key} style={[styles.row, index < items.length - 1 && styles.rowDivider, selected && styles.selected]} onPress={() => toggle(item.key)}>
                <SelectionMark selected={selected} />
                <View style={common.flex}>
                  <Text style={common.rowTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={common.rowMeta} numberOfLines={1}>
                    {recordTypeLabel(item.type)} / {item.subtitle}
                  </Text>
                </View>
                <Text style={styles.time}>{shortTime(item.deletedAt)}</Text>
              </Pressable>
            );
          })}
        </ListCard>
        <View style={[common.buttonStack, common.spacedLarge]}>
          <SecondaryButton icon="refresh" text={t("Refresh preview")} onPress={onRefresh} disabled={busy} />
          <DangerButton icon="trash-forever" text={t("Purge selected ({{count}})", { count: selectedItems.length })} onPress={() => onPurge(selectedItems)} disabled={busy || selectedItems.length === 0} />
        </View>
      </ScrollScreen>
    </View>
  );
}

function recordTypeLabel(type: CleanupItem["type"]) {
  if (type === "debt") return t("Debt");
  if (type === "counterparty") return t("Counterparty");
  return t("Transaction");
}

function shortTime(value: string) {
  return value ? value.slice(0, 10) : "";
}
