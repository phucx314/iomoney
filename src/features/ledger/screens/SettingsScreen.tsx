import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Pressable, StyleProp, StyleSheet, Switch, Text, View, ViewStyle } from "react-native";
import { Card, Icon, IconName, NavRow, ScrollScreen, SecondaryButton, SectionHeader, StatRow, StatTile, useCommonStyles } from "../../../shared/components";
import { UserAvatar } from "../../../shared/ui/avatar";
import { makeStyles, ThemeDefinition, ThemeModePreference, useTheme, useThemeController, withAlpha } from "../../../theme";

/** Small preview of a theme: its hero gradient with three of its colors. */
function ThemeSwatch({ definition, style }: { definition: ThemeDefinition; style: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { scheme } = useThemeController();
  const palette = definition.palettes[scheme];
  return (
    <LinearGradient colors={[palette.colors.heroStart, palette.colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={style}>
      <View style={styles.swatchDots}>
        {[palette.colors.accent, palette.art.flower, palette.colors.highlight].map((color, index) => (
          <View key={index} style={[styles.swatchDot, { backgroundColor: color, borderColor: withAlpha(palette.colors.onHero, 0.7) }]} />
        ))}
      </View>
    </LinearGradient>
  );
}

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
  reviewCount: number;
  onOpenReview: () => void;
  onOpenBackup: () => void;
  onOpenContacts: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    profileRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    profileName: { color: c.text, fontSize: type.size.title + 1, fontFamily: f.extraBold },
    themeList: { gap: space.sm, marginTop: space.sm },
    appearanceRow: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md },
    appearanceDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.divider, paddingBottom: space.md, marginBottom: space.md },
    rowLabel: { color: c.muted, fontSize: type.size.caption, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    rowValue: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold, marginTop: 1 },
    smallSwatch: { width: 44, height: 40, borderRadius: radius.md, overflow: "hidden", justifyContent: "flex-end", padding: 5 },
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
    modeRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
    modeTile: {
      flex: 1,
      minHeight: 42,
      borderRadius: radius.round,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface,
      flexDirection: "row",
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
  reviewCount,
  onOpenReview,
  onOpenBackup,
  onOpenContacts,
  scrollOffset,
  onScrollOffsetChange
}: SettingsScreenProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const { blurEnabled, setBlurEnabled } = useThemeController();
  const [themesOpen, setThemesOpen] = useState(false);
  const currentTheme = themes.find((item) => item.id === themeId) ?? themes[0];

  return (
    <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
      <SectionHeader title="Settings" first />
      <Card>
        <View style={styles.profileRow}>
          <UserAvatar size={52} />
          <View style={common.flex}>
            <Text style={styles.profileName}>{displayName.trim() || "No name set"}</Text>
            <Text style={common.rowMeta}>Personal profile</Text>
          </View>
          <SecondaryButton icon="edit" text="Edit" onPress={onEditProfile} compact />
        </View>
      </Card>

      <SectionHeader title="Appearance" />
      <Card>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: themesOpen }}
          style={[styles.appearanceRow, styles.appearanceDivider]}
          onPress={() => setThemesOpen((open) => !open)}
        >
          <ThemeSwatch definition={currentTheme} style={styles.smallSwatch} />
          <View style={common.flex}>
            <Text style={styles.rowLabel}>Theme</Text>
            <Text style={styles.rowValue} numberOfLines={1}>
              {currentTheme.name}
            </Text>
          </View>
          <Icon name={themesOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
        </Pressable>
        {themesOpen ? (
          <View style={[styles.themeList, styles.appearanceDivider]}>
            {themes.map((item) => {
              const active = item.id === themeId;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[styles.themeCard, active && styles.themeCardActive]}
                  onPress={() => {
                    onThemeChange(item.id);
                    setThemesOpen(false);
                  }}
                >
                  <ThemeSwatch definition={item} style={styles.swatch} />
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
        ) : null}
        <Text style={styles.rowLabel}>Mode</Text>
        <View style={[styles.modeRow, styles.appearanceDivider]}>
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
                <Icon name={option.icon} size={18} color={active ? colors.accent : colors.subtle} />
                <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.appearanceRow}>
          <View style={common.flex}>
            <Text style={styles.rowValue}>Frosted blur</Text>
            <Text style={common.rowMeta}>{blurEnabled ? "Glass effect on bars, chips and dialogs" : "Off: solid surfaces, lighter on slow phones"}</Text>
          </View>
          <Switch
            value={blurEnabled}
            onValueChange={(enabled) => {
              setBlurEnabled(enabled).catch(() => undefined);
            }}
            trackColor={{ false: colors.controlStrong, true: colors.accent }}
            thumbColor={colors.surfaceRaised}
            ios_backgroundColor={colors.controlStrong}
          />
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
        <NavRow icon="people" title="Contacts" subtitle="Import people, reminder message, contact data" onPress={onOpenContacts} tint={colors.debtReceivable} />
        <NavRow icon="save" title="Backup" subtitle="Daily CSV backup to a folder you choose, and restore" onPress={onOpenBackup} tint={colors.sync} />
        <NavRow icon="swap" title="CSV sync" subtitle="Import, export, backup, clear local data" onPress={onOpenSync} />
        <NavRow
          icon="warning"
          title="Review old data"
          subtitle={reviewCount > 0 ? `${reviewCount} item${reviewCount === 1 ? "" : "s"} need your decision` : "Transfers, duplicates and currencies from older versions"}
          onPress={onOpenReview}
          tint={colors.warning}
        />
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
