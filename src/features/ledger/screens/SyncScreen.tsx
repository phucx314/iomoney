import { ActivityIndicator, Text, View } from "react-native";
import { Card, DangerButton, Icon, IconName, PrimaryButton, ScreenHeader, ScrollScreen, SecondaryButton, SectionHeader, StatRow, StatTile, useCommonStyles } from "../../../shared/components";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { t } from "../../../i18n";

type SyncScreenProps = {
  busy: boolean;
  total: number;
  categories: number;
  months: number;
  onImportMoneyLover: () => void;
  onExportMoneyLover: () => void;
  onImportIOMoney: () => void;
  onExportIOMoney: () => void;
  onClear: () => void;
  onBack: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => ({
  header: { flexDirection: "row", alignItems: "center", gap: t.space.md },
  icon: { width: 44, height: 44, borderRadius: t.radius.md, alignItems: "center", justifyContent: "center" },
  title: { color: t.colors.text, fontSize: t.typography.size.bodyLarge + 1, includeFontPadding: false, ...markRoom(t.typography.size.bodyLarge + 1), fontFamily: t.typography.fontFamily.extraBold }
}));

export function SyncScreen({
  busy,
  total,
  categories,
  months,
  onImportMoneyLover,
  onExportMoneyLover,
  onImportIOMoney,
  onExportIOMoney,
  onClear,
  onBack,
  scrollOffset,
  onScrollOffsetChange
}: SyncScreenProps) {
  const common = useCommonStyles();
  const { colors } = useTheme();

  return (
    <View style={common.content}>
      <ScreenHeader title={t("CSV sync")} subtitle={t("Import, export and reset")} onBack={onBack} right={busy ? <ActivityIndicator color={colors.accent} /> : null} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader title={t("IOMoney native")} first />
        <Card>
          <SyncHeader icon="leaf" color={colors.accent} title={t("IOMoney native schema")} />
          <Text style={common.body}>{t("Ledger backup with uid, report group, category icons, debts, counterparties, timestamps, and deleted rows.")}</Text>
          <StatRow>
            <StatTile label={t("Records")} value={String(total)} />
            <StatTile label={t("Categories")} value={String(categories)} />
            <StatTile label={t("Months")} value={String(months)} />
          </StatRow>
          <View style={common.buttonStack}>
            <PrimaryButton icon="download" text={t("Import IOMoney CSV")} onPress={onImportIOMoney} disabled={busy} />
            <SecondaryButton icon="upload" text={t("Export IOMoney CSV")} onPress={onExportIOMoney} disabled={busy} />
          </View>
        </Card>

        <SectionHeader title={t("Money Lover")} />
        <Card>
          <SyncHeader icon="swap" color={colors.sync} title={t("Money Lover compatible schema")} />
          <Text style={common.body}>{t("ID, Note, Amount, Category, Account, Currency, Date, Event, Exclude Report")}</Text>
          <View style={common.buttonStack}>
            <PrimaryButton icon="download" text={t("Import Money Lover CSV")} onPress={onImportMoneyLover} disabled={busy} />
            <SecondaryButton icon="upload" text={t("Export Money Lover CSV")} onPress={onExportMoneyLover} disabled={busy} />
          </View>
        </Card>

        <SectionHeader title={t("Danger zone")} />
        <Card>
          <SyncHeader icon="trash-forever" color={colors.danger} title={t("Local database")} />
          <Text style={common.body}>{t("Clear app data stored on this device. Your exported CSV files are not touched.")}</Text>
          <DangerButton icon="trash" text={t("Clear local database")} onPress={onClear} disabled={busy} />
        </Card>
      </ScrollScreen>
    </View>
  );
}

function SyncHeader({ icon, color, title }: { icon: IconName; color: string; title: string }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <View style={[styles.icon, { backgroundColor: softTint(theme, color) }]}>
        <Icon name={icon} size={22} color={color} />
      </View>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}
