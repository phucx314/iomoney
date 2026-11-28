import { LinearGradient } from "expo-linear-gradient";
import { Pressable, Text, View } from "react-native";
import { Card, Icon, IconName, NavRow, ScrollScreen, SecondaryButton, SectionHeader, StatRow, StatTile, useCommonStyles } from "../../../shared/components";
import { makeStyles, ThemeDefinition, ThemeModePreference, useTheme, withAlpha } from "../../../theme";

const MODE_OPTIONS: { mode: ThemeModePreference; label: string; icon: IconName }[] = [
  { mode: "system", label: "System", icon: "contrast" },
  { mode: "light", label: "Light", icon: "sun" },
  { mode: "dark", label: "Dark", icon: "moon" }
];

type SettingsScreenProps = {
  displayName: string;
  total: number;
  categories: number;
  months: number;
  themeMode: ThemeModePreference;
  themeId: string;
  themes: ThemeDefinition[];
  onEditProfile: () => void;
  onThemeModeChange: (mode: ThemeModePreference) => void;
  onThemeChange: (id: string) => void;
  onOpenPlanning: () => void;
  onOpenReports: () => void;
  onOpenSmartNotes: () => void;
  onOpenSync: () => void;
  onOpenCleanup: () => void;
  onOpenUndo: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    profileRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    profileName: { color: c.text, fontSize: type.size.title + 1, fontFamily: f.extraBold },
    themeList: { gap: space.md },
    themeCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: space.md,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface
    },
    themeCardActive: { borderColor: c.accent, backgroundColor: c.selection },
    swatch: { width: 64, height: 56, borderRadius: radius.md, overflow: "hidden", justifyContent: "flex-end", padding: 6 },
    swatchDots: { flexDirection: "row", gap: 4 },
    swatchDot: { width: 10, height: 10, borderRadius: radius.round, borderWidth: 1.5 },
    themeName: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    themeDescription: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, marginTop: 2 },
    check: { width: 26, height: 26, borderRadius: radius.round, alignItems: "center", justifyContent: "center", backgroundColor: c.accent },
    modeRow: { flexDirection: "row", gap: space.sm },
    modeTile: {
      flex: 1,
      minHeight: 76,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
      gap: space.xs + 2
    },
    modeTileActive: { borderColor: c.accent, backgroundColor: c.selection },
    modeLabel: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.bold },
    modeLabelActive: { color: c.accent }
  };
});

export function SettingsScreen({
  displayName,
  total,
  categories,
  months,
  themeMode,
  themeId,
  themes,
  onEditProfile,
  onThemeModeChange,
  onThemeChange,
  onOpenPlanning,
  onOpenReports,
  onOpenSmartNotes,
  onOpenSync,
  onOpenCleanup,
  onOpenUndo,
  scrollOffset,
  onScrollOffsetChange
}: SettingsScreenProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors, artwork: art } = theme;

  return (
    <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
      <SectionHeader title="Settings" first />
      <Card>
        <View style={styles.profileRow}>
          <art.Avatar size={52} />
          <View style={common.flex}>
            <Text style={styles.profileName}>{displayName.trim() || "No name set"}</Text>
            <Text style={common.rowMeta}>Personal profile</Text>
          </View>
          <SecondaryButton icon="edit" text="Edit" onPress={onEditProfile} compact />
        </View>
      </Card>

      <SectionHeader title="Appearance" subtitle="Pick a theme, then light, dark, or follow the system" />
      <Card>
        <Text style={common.fieldLabel}>Theme</Text>
        <View style={styles.themeList}>
          {themes.map((item) => {
            const active = item.id === themeId;
            const palette = item.palettes[theme.scheme];
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.themeCard, active && styles.themeCardActive]}
                onPress={() => onThemeChange(item.id)}
              >
                <LinearGradient colors={[palette.colors.heroStart, palette.colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.swatch}>
                  <View style={styles.swatchDots}>
                    {[palette.colors.accent, palette.art.flower, palette.colors.highlight].map((color, index) => (
                      <View key={index} style={[styles.swatchDot, { backgroundColor: color, borderColor: withAlpha(palette.colors.onHero, 0.7) }]} />
                    ))}
                  </View>
                </LinearGradient>
                <View style={common.flex}>
                  <Text style={styles.themeName}>{item.name}</Text>
                  <Text style={styles.themeDescription}>{item.description}</Text>
                </View>
                {active ? (
                  <View style={styles.check}>
                    <Icon name="check" size={16} strokeWidth={2.6} color={colors.onAccent} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <Text style={[common.fieldLabel, common.spaced]}>Mode</Text>
        <View style={styles.modeRow}>
          {MODE_OPTIONS.map((option) => {
            const active = option.mode === themeMode;
            return (
              <Pressable
                key={option.mode}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.modeTile, active && styles.modeTileActive]}
                onPress={() => onThemeModeChange(option.mode)}
              >
                <Icon name={option.icon} size={22} color={active ? colors.accent : colors.subtle} />
                <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionHeader title="Money tools" />
      <Card>
        <NavRow icon="calendar" title="Planning" subtitle="Budgets, accounts, recurring rules, reminders, backups" onPress={onOpenPlanning} />
        <NavRow icon="chart-bar" title="Reports" subtitle="Cashflow, categories, best and weakest months" onPress={onOpenReports} tint={colors.sync} />
        <NavRow icon="sprout" title="Smart Notes" subtitle="Natural language capture, parsed drafts, duplicate checks" onPress={onOpenSmartNotes} tint={colors.highlight} last />
      </Card>

      <SectionHeader title="Local data" />
      <Card>
        <NavRow icon="swap" title="CSV sync" subtitle="Import, export, backup, clear local data" onPress={onOpenSync} />
        <NavRow icon="undo" title="Undo history" subtitle="Restore up to 10 recent create, edit, or delete actions" onPress={onOpenUndo} tint={colors.debtPayable} />
        <NavRow icon="trash-forever" title="Deleted items" subtitle="Preview and permanently purge soft-deleted records" onPress={onOpenCleanup} tint={colors.danger} last />
        <StatRow>
          <StatTile label="Records" value={String(total)} />
          <StatTile label="Categories" value={String(categories)} />
          <StatTile label="Months" value={String(months)} />
        </StatRow>
      </Card>
    </ScrollScreen>
  );
}
