import type { DownloadSettings } from "../../../domain/downloadPolicy";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import {
  BottomSheetModal,
  Card,
  categoryLeading,
  CategoryIcon,
  Field,
  HintNote,
  Icon,
  MultiSelectButton,
  IconName,
  NavRow,
  PillButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectButton,
  StatRow,
  StatTile,
  ToggleSwitch,
  useCommonStyles
} from "../../../shared/components";
import { UserAvatar } from "../../../shared/ui/avatar";
import { makeStyles, softTint, ThemeDefinition, ThemeModePreference, useAmbienceRunning, useTheme, useThemeController, withAlpha } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { Language, LANGUAGES, t, tk, useI18n } from "../../../i18n";
import { categoryLabel, isBuiltInCategory, sortCategoriesByLabel } from "../../../domain/category";
import { EntryDefaults, FALLBACK_CATEGORY, LAST_USED_CATEGORY, TRANSACTION_ACCOUNT_FALLBACK } from "../../../domain/entryDefaults";
import { DEFAULT_TRANSFER_NOTE, fillTransferNote } from "../../../domain/quickPay";
import { notifyPayAvailable, openNotifyPayAccess, useNotifyPayAccess } from "../../../application/notifyPay";
import { useNoticesAllowed } from "../../../application/noticePermission";
import { canOpenBankApps, installedApps } from "../../../application/appLauncher";
import { BANK_APP_ROW_LIMIT, chooseBankApps, findBankApp } from "../../../domain/bankApps";
import { BankMark } from "../components/BankMark";
import { HelpButton, HelpNote } from "../components/HelpTip";
import { eventHelpLines, eventKeepText, eventLockedText, eventOpenText, keepText, relockedText, tierColor, unlockText } from "../components/challengeText";
import { canUseTheme, isThemeLocked, ThemeAccess } from "../../../domain/rewards";
import { DIMMED_OPACITY } from "../../../shared/ui/common";
import type { DebtDirection, DebtKind, MyAccount } from "../../../domain/types";
import { defaultMyAccount, myAccountAsCode } from "../../../domain/requestQr";
import { paymentQrTitle } from "../components/paymentQrInfo";
import { TRANSFER_NOTE_MAX } from "../../../domain/vietqr";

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
  { mode: "system", label: tk("System"), icon: "contrast" },
  { mode: "light", label: tk("Light"), icon: "sun" },
  { mode: "dark", label: tk("Dark"), icon: "moon" }
];

const DEBT_DIRECTIONS: DebtDirection[] = ["i_owe_them", "they_owe_me"];
const DEBT_KINDS: DebtKind[] = ["deferred", "cash"];

/** Category choices: "Use the last one" first, then every category (Food & Beverage always there). */
const categoryChoiceLabel = (value: string) => (value === LAST_USED_CATEGORY ? t("Use the last one") : categoryLabel(value));
const categoryChoiceLeading = (value: string, size: number) =>
  value === LAST_USED_CATEGORY ? <CategoryIcon category="" icon="repeat" size={size} /> : categoryLeading(value, size);

type SettingsScreenProps = {
  onBack: () => void;
  displayName: string;
  total: number;
  categories: number;
  months: number;
  themeMode: ThemeModePreference;
  themeId: string;
  themes: ThemeDefinition[];
  /** Rewards unlocked in Spending challenges: a reward theme stays locked until its badge is in here. */
  unlockedRewards: string[];
  /** Each theme's access today (domain/rewards.themeAccess); a theme left out is treated by its badge only. */
  themeAccess?: Record<string, ThemeAccess>;
  onEditProfile: () => void;
  onThemeModeChange: (mode: ThemeModePreference) => void;
  onThemeChange: (id: string) => void;
  onLanguageChange: (language: Language) => void;
  /** Debt money in / out blocks on Home and Reports. Who owes whom is always shown. */
  showDebtCashflow: boolean;
  onShowDebtCashflowChange: (show: boolean) => void;
  /** What a new transaction or debt starts with. */
  entryDefaults: EntryDefaults;
  onEntryDefaultsChange: (next: EntryDefaults) => void;
  /** Experimental: record a quick pay when the bank's notification shows its code (builds with the listener only). */
  notifyPayEnabled: boolean;
  onNotifyPayChange: (enabled: boolean) => void;
  categoryNames: string[];
  accountNames: string[];
  onOpenPlanning: () => void;
  onOpenReports: () => void;
  onOpenSync: () => void;
  onOpenCleanup: () => void;
  onOpenUndo: () => void;
  reviewCount: number;
  onOpenReview: () => void;
  onOpenBackup: () => void;
  /** My own receiving accounts (Settings > My receiving accounts). */
  myAccounts: MyAccount[];
  onOpenMyAccounts: () => void;
  /** Accounts & cards: what each account is; `accountsSummary` says how many there are. */
  onOpenAccounts: () => void;
  accountsSummary: string;
  /** Phone notices for subscriptions; `remindersBlocked`: notifications were refused, only the phone's settings can allow them. */
  subscriptionReminders: boolean;
  remindersBlocked: boolean;
  onSubscriptionRemindersChange: (on: boolean) => void;
  /** Fetching exchange rates for estimates (off: no network call for them); `exchangeRatesStatus`: the last update, or why there is none. */
  exchangeRatesAuto: boolean;
  exchangeRatesStatus: string;
  onExchangeRatesAutoChange: (on: boolean) => void;
  /** Fetches rates now, whatever their age or the switch; "recent" when a request went out a moment ago. */
  onUpdateRatesNow: () => Promise<"updated" | "recent" | "failed" | "cancelled">;
  /** Downloads on mobile data (domain/downloadPolicy.ts): both switches, kept in sync with the confirm sheet. */
  downloadSettings: DownloadSettings;
  onDownloadSettingsChange: (settings: DownloadSettings) => void;
  /** The icon pack: what is kept, and "Update icon pack". */
  iconPackStatus: string;
  onUpdateIconPack: () => Promise<"updated" | "current" | "none" | "failed" | "cancelled">;
  /** Asks to show notifications (quick pay notices need them too). */
  onAllowNotices: () => void;
  /** The installed version, shown under "What's new". */
  appVersion: string;
  onOpenWhatsNew: () => void;
  /** Long press on "What's new": shows or hides the frame meter (a diagnostic, see FrameMeter). */
  onToggleFrameMeter: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    profileRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    profileName: { color: c.text, fontSize: type.size.title + 1, includeFontPadding: false, ...markRoom(type.size.title + 1), fontFamily: f.extraBold },
    themeList: { gap: space.sm, paddingBottom: space.md },
    appearanceRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    // A labelled group (entry defaults, effects): the group's heading sits close to its fields, and the
    // fields keep the add forms' space.md (their Card gap) between one control and the next field's label.
    defaultsGroup: { gap: space.sm },
    defaultsFields: { gap: space.md },
    notifyPay: { gap: space.sm, marginTop: space.sm },
    // A rows-card row: its own padding, no extra margin; the hint and button under it space.sm apart.
    reminders: { gap: space.sm },
    blockedLine: { gap: space.sm },
    switchLine: { flexDirection: "row", alignItems: "center", gap: space.md },
    // Buttons flex in rows by default; in this column it sizes to its content.
    stackButton: { flex: 0, flexBasis: "auto" },
    // Tools: two Card tiles per row, as the Home metric grid (MetricGrid gap).
    toolGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
    toolTile: { flexGrow: 1, flexBasis: "40%", gap: space.md },
    // Same chip as NavRow's icon.
    toolIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    rowLabel: { color: c.muted, fontSize: type.size.caption, includeFontPadding: false, ...markRoom(type.size.caption), fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    rowValue: { color: c.text, fontSize: type.size.bodyLarge, lineHeight: Math.round(type.size.bodyLarge * 1.35), includeFontPadding: false, ...markRoom(type.size.bodyLarge, Math.round(type.size.bodyLarge * 1.35)), fontFamily: f.extraBold },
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
    // A locked reward's lock, on the swatch's corner (the swatch alone is dimmed; its words read in full).
    swatchLock: {
      position: "absolute",
      top: -5,
      right: -5,
      width: 22,
      height: 22,
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.borderStrong
    },
    swatchDots: { flexDirection: "row", gap: 4 },
    swatchDot: { width: 10, height: 10, borderRadius: radius.round, borderWidth: 1.5 },
    themeName: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    themeDescription: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, marginTop: 2 },
    themeLocked: { opacity: DIMMED_OPACITY },
    // The lock sits on the first line when the text wraps (the text keeps its own marginTop).
    lockedLine: { flexDirection: "row", alignItems: "flex-start", gap: space.xs },
    lockedIcon: { marginTop: 3 },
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
      gap: space.xs + 2,
      // Room inside the outline; the label wraps rather than running past it ("Theo hệ thống" on 360dp).
      paddingHorizontal: space.sm,
      paddingVertical: 4
    },
    modeTileActive: { borderColor: c.accent, backgroundColor: c.selection },
    modeLabel: { flexShrink: 1, textAlign: "center", color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.bold },
    modeLabelActive: { color: c.accent }
  };
});

export function SettingsScreen({
  onBack,
  displayName,
  total,
  categories,
  months,
  themeMode,
  themeId,
  themes,
  unlockedRewards,
  themeAccess,
  onEditProfile,
  onThemeModeChange,
  onThemeChange,
  onLanguageChange,
  showDebtCashflow,
  onShowDebtCashflowChange,
  entryDefaults,
  onEntryDefaultsChange,
  notifyPayEnabled,
  onNotifyPayChange,
  categoryNames,
  accountNames,
  onOpenPlanning,
  onOpenReports,
  onOpenSync,
  onOpenCleanup,
  onOpenUndo,
  reviewCount,
  onOpenReview,
  onOpenBackup,
  myAccounts,
  onOpenMyAccounts,
  onOpenAccounts,
  accountsSummary,
  subscriptionReminders,
  remindersBlocked,
  onSubscriptionRemindersChange,
  exchangeRatesAuto,
  exchangeRatesStatus,
  onExchangeRatesAutoChange,
  onUpdateRatesNow,
  downloadSettings,
  onDownloadSettingsChange,
  iconPackStatus,
  onUpdateIconPack,
  onAllowNotices,
  appVersion,
  onOpenWhatsNew,
  onToggleFrameMeter,
  scrollOffset,
  onScrollOffsetChange
}: SettingsScreenProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const { blurEnabled, setBlurEnabled, animationsEnabled, setAnimationsEnabled } = useThemeController();
  // On but not running here means the phone asks for less motion (Settings is in the foreground).
  const animationsRunning = useAmbienceRunning();
  const { language } = useI18n();
  const [themesOpen, setThemesOpen] = useState(false);
  // The locked theme whose "?" is open (what unlocks it).
  const [lockedHelp, setLockedHelp] = useState<ThemeDefinition | null>(null);
  const unlockedSet = useMemo(() => new Set(unlockedRewards), [unlockedRewards]);
  const [defaultsOpen, setDefaultsOpen] = useState(false);
  const [ratesBusy, setRatesBusy] = useState(false);
  const [ratesResult, setRatesResult] = useState<"updated" | "recent" | "failed" | "cancelled" | null>(null);
  const [packBusy, setPackBusy] = useState(false);
  const [packResult, setPackResult] = useState<"updated" | "current" | "none" | "failed" | "cancelled" | null>(null);
  const updateIconPack = async () => {
    setPackBusy(true);
    setPackResult(null);
    setPackResult(await onUpdateIconPack().catch(() => "failed" as const));
    setPackBusy(false);
  };
  const updateRatesNow = async () => {
    setRatesBusy(true);
    setRatesResult(null);
    setRatesResult(await onUpdateRatesNow().catch(() => "failed" as const));
    setRatesBusy(false);
  };
  const currentTheme = themes.find((item) => item.id === themeId) ?? themes[0];
  const chosenCategory = entryDefaults.transactionCategory;
  const categoryChoices = useMemo(() => {
    // A built-in category always exists, even before any row uses it.
    const names = [FALLBACK_CATEGORY, ...(isBuiltInCategory(chosenCategory) ? [chosenCategory] : []), ...categoryNames];
    return [LAST_USED_CATEGORY, ...sortCategoriesByLabel(Array.from(new Set(names)))];
    // Labels follow the language.
  }, [categoryNames, chosenCategory, language]);
  // What a new row really gets: a chosen category or account that is gone shows its fallback.
  const shownCategory = categoryChoices.includes(chosenCategory) ? chosenCategory : FALLBACK_CATEGORY;
  const transactionAccounts = Array.from(new Set([TRANSACTION_ACCOUNT_FALLBACK, ...accountNames]));
  const shownTransactionAccount = transactionAccounts.includes(entryDefaults.transactionAccount) ? entryDefaults.transactionAccount : TRANSACTION_ACCOUNT_FALLBACK;
  // "" = automatic: the first account, as before this setting existed.
  const debtAccounts = ["", ...accountNames];
  const firstAccount = accountNames[0] ?? TRANSACTION_ACCOUNT_FALLBACK;
  const theyOwe = entryDefaults.debtDirection === "they_owe_me";
  const changeDefaults = (patch: Partial<EntryDefaults>) => onEntryDefaultsChange({ ...entryDefaults, ...patch });
  const directionLabel = (direction: DebtDirection) => (direction === "i_owe_them" ? t("I owe them") : t("They owe me"));
  // One line on the row, so the current defaults show without opening the sheet.
  const notifyAccess = useNotifyPayAccess();
  const noticesAllowed = useNoticesAllowed();
  // Only the banking apps on this phone, looked up each time the sheet opens.
  const bankAppChoices = useMemo(() => (defaultsOpen && canOpenBankApps ? installedApps().map((app) => app.id) : []), [defaultsOpen]);
  const chosenBankAppIds = entryDefaults.bankApps.filter((id) => bankAppChoices.includes(id));
  const transferNotePreview = fillTransferNote(entryDefaults.transferNote, { name: displayName, to: "Minh" });
  const mainAccount = defaultMyAccount(myAccounts);
  const myAccountsSummary = mainAccount
    ? [[paymentQrTitle(myAccountAsCode(mainAccount)), mainAccount.accountNumber ? `…${mainAccount.accountNumber.slice(-4)}` : ""].filter(Boolean).join(" "), myAccounts.length > 1 ? t("{{count}} accounts", { count: myAccounts.length }) : ""]
        .filter(Boolean)
        .join(" · ")
    : t("Add the account people pay you back into");
  const defaultsSummary = [categoryChoiceLabel(shownCategory), shownTransactionAccount, directionLabel(entryDefaults.debtDirection)].join(" · ");

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Settings")} subtitle={t("Profile, look and your data")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
      <Card>
        <View style={styles.profileRow}>
          <UserAvatar size={52} />
          <View style={common.flex}>
            <Text style={styles.profileName}>{displayName.trim() || t("No name set")}</Text>
            <Text style={common.rowMeta}>{t("Personal profile")}</Text>
          </View>
          <SecondaryButton icon="edit" text={t("Edit")} onPress={onEditProfile} compact />
        </View>
      </Card>

      {/* Most used first: features reached only from here, as tiles (Contacts and Notes are in the tab bar). */}
      <SectionHeader title={t("Tools")} />
      <View style={styles.toolGrid}>
        <ToolTile icon="calendar" title={t("Planning")} subtitle={t("Budgets, accounts, reminders")} onPress={onOpenPlanning} />
        <ToolTile icon="chart-bar" title={t("Reports")} subtitle={t("Cashflow and categories")} onPress={onOpenReports} tint={colors.sync} />
      </View>

      <SectionHeader title={t("General")} />
      <Card style={common.rowsCard}>
        <View style={[common.rowsCardRow, common.rowDivider]}>
          <Text style={styles.rowLabel}>{t("Language")}</Text>
          <View style={styles.modeRow}>
            {LANGUAGES.map((option) => {
              const active = option.id === language;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[styles.modeTile, active && styles.modeTileActive]}
                  onPress={() => onLanguageChange(option.id)}
                >
                  <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={[common.rowsCardRow, styles.appearanceRow, common.rowDivider]}>
          <View style={common.flex}>
            <Text style={common.rowTitle}>{t("Show debt cashflow")}</Text>
            <Text style={common.rowMeta}>
              {showDebtCashflow ? t("Debt money in and out on Home and Reports") : t("Off: Home and Reports only show who owes whom")}
            </Text>
          </View>
          <ToggleSwitch value={showDebtCashflow} onValueChange={onShowDebtCashflowChange} />
        </View>
        <NavRow icon="card" title={t("Accounts & cards")} subtitle={accountsSummary} onPress={onOpenAccounts} />
        <NavRow icon="qr" title={t("My receiving accounts")} subtitle={myAccountsSummary} onPress={onOpenMyAccounts} tint={colors.debtReceivable} />
        <View style={[common.rowsCardRow, common.rowDivider, styles.reminders]}>
          <View style={styles.switchLine}>
            <View style={common.flex}>
              <Text style={common.rowTitle}>{t("Subscription reminders")}</Text>
              <Text style={common.rowMeta}>{t("A notice on the phone when a plan renews or a trial is about to end")}</Text>
            </View>
            <ToggleSwitch value={subscriptionReminders} onValueChange={onSubscriptionRemindersChange} accessibilityLabel={t("Subscription reminders")} />
          </View>
          {remindersBlocked ? (
            <>
              <HintNote
                icon="warning"
                iconSize={16}
                color={colors.warning}
                style={styles.blockedLine}
                text={t("IOMoney is not allowed to show notifications. Allow them in the phone's Settings, then turn this on again.")}
              />
              <SecondaryButton icon="settings" text={t("Open Settings")} style={styles.stackButton} onPress={() => void Linking.openSettings().catch(() => undefined)} />
            </>
          ) : null}
        </View>
        <View style={[common.rowsCardRow, common.rowDivider, styles.reminders]}>
          <View style={styles.switchLine}>
            <View style={common.flex}>
              <Text style={common.rowTitle}>{t("Update exchange rates automatically")}</Text>
              <Text style={common.rowMeta}>{t("For estimates in other currencies only. Amounts stay what your bank took.")}</Text>
            </View>
            <ToggleSwitch value={exchangeRatesAuto} onValueChange={onExchangeRatesAutoChange} accessibilityLabel={t("Update exchange rates automatically")} />
          </View>
          <View style={styles.switchLine}>
            <Text style={[common.hint, common.flex]}>{exchangeRatesStatus}</Text>
            {ratesBusy ? <ActivityIndicator size="small" color={colors.accent} accessibilityLabel={t("Updating rates")} /> : <PillButton icon="refresh" text={t("Update now")} onPress={() => void updateRatesNow()} />}
          </View>
          {ratesResult === "recent" ? <Text style={common.hint}>{t("Just updated. Try again in a few minutes.")}</Text> : null}
          {ratesResult === "failed" ? <Text style={[common.hint, { color: colors.dangerText }]}>{t("Could not update. Check the network.")}</Text> : null}
        </View>
        <NavRow icon="add-circle" title={t("Defaults for new entries")} subtitle={defaultsSummary} onPress={() => setDefaultsOpen(true)} last />
      </Card>

      <SectionHeader title={t("Downloads")} />
      <Card style={common.rowsCard}>
        <View style={[common.rowsCardRow, common.rowDivider, styles.switchLine]}>
          <View style={common.flex}>
            <Text style={common.rowTitle}>{t("Allow automatic downloads on mobile data")}</Text>
            <Text style={common.rowMeta}>{t("Otherwise rates and icons update on Wi-Fi only.")}</Text>
          </View>
          <ToggleSwitch
            value={downloadSettings.autoOnMobile}
            onValueChange={(autoOnMobile) => onDownloadSettingsChange({ ...downloadSettings, autoOnMobile })}
            accessibilityLabel={t("Allow automatic downloads on mobile data")}
          />
        </View>
        <View style={[common.rowsCardRow, common.rowDivider, styles.switchLine]}>
          <View style={common.flex}>
            <Text style={common.rowTitle}>{t("Ask before downloading on mobile data")}</Text>
            <Text style={common.rowMeta}>{t("Large downloads always ask.")}</Text>
          </View>
          <ToggleSwitch
            value={downloadSettings.askOnMobile}
            onValueChange={(askOnMobile) => onDownloadSettingsChange({ ...downloadSettings, askOnMobile })}
            accessibilityLabel={t("Ask before downloading on mobile data")}
          />
        </View>
        <View style={[common.rowsCardRow, styles.reminders]}>
          <Text style={common.rowTitle}>{t("Subscription icons")}</Text>
          <View style={styles.switchLine}>
            <Text style={[common.hint, common.flex]}>{iconPackStatus}</Text>
            {packBusy ? <ActivityIndicator size="small" color={colors.accent} accessibilityLabel={t("Updating icons")} /> : <PillButton icon="refresh" text={t("Update icon pack")} onPress={() => void updateIconPack()} />}
          </View>
          {packResult === "updated" ? <Text style={common.hint}>{t("Icon pack updated.")}</Text> : null}
          {packResult === "current" ? <Text style={common.hint}>{t("The icon pack is up to date.")}</Text> : null}
          {packResult === "none" ? <Text style={common.hint}>{t("No icon pack to download yet.")}</Text> : null}
          {packResult === "failed" ? <Text style={[common.hint, { color: colors.dangerText }]}>{t("Could not update. Check the network.")}</Text> : null}
        </View>
      </Card>

      <SectionHeader title={t("Appearance")} />
      <Card style={common.rowsCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: themesOpen }}
          style={[common.rowsCardRow, styles.appearanceRow, !themesOpen && common.rowDivider]}
          onPress={() => setThemesOpen((open) => !open)}
        >
          <ThemeSwatch definition={currentTheme} style={styles.smallSwatch} />
          <View style={common.flex}>
            <Text style={styles.rowLabel}>{t("Theme")}</Text>
            <Text style={styles.rowValue} numberOfLines={1}>
              {t(currentTheme.name)}
            </Text>
          </View>
          <Icon name={themesOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.muted} />
        </Pressable>
        {themesOpen ? (
          <View style={[styles.themeList, common.rowDivider]}>
            {themes.map((item) => {
              const active = item.id === themeId;
              // A reward theme not earned yet: greyed, says what unlocks it, and cannot be picked.
              const access = themeAccess?.[item.id] ?? (isThemeLocked(item, unlockedSet) ? ({ state: "locked" } as const) : ({ state: "open" } as const));
              const locked = !active && !canUseTheme(access);
              // Open now, but its challenge was not kept up lately: it locks again soon.
              const atRisk = access.state === "unlocked" && access.atRisk;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active, disabled: locked }}
                  style={[styles.themeCard, active && styles.themeCardActive]}
                  onPress={() => {
                    if (locked) {
                      setLockedHelp(item);
                      return;
                    }
                    onThemeChange(item.id);
                    setThemesOpen(false);
                  }}
                >
                  <View>
                    <ThemeSwatch definition={item} style={[styles.swatch, locked && styles.themeLocked]} />
                    {locked ? (
                      <View style={styles.swatchLock}>
                        <Icon name="lock" size={12} color={colors.subtle} />
                      </View>
                    ) : null}
                  </View>
                  <View style={common.flex}>
                    <Text style={styles.themeName}>{t(item.name)}</Text>
                    {access.state === "eventLocked" ? (
                      <View style={styles.lockedLine}>
                        <Icon name="calendar" size={14} color={colors.subtle} style={styles.lockedIcon} />
                        <Text style={[styles.themeDescription, common.flex]}>{eventLockedText(access)}</Text>
                      </View>
                    ) : access.state === "event" ? (
                      <>
                        <View style={styles.lockedLine}>
                          <Icon name="calendar" size={14} color={colors.accent} style={styles.lockedIcon} />
                          <Text style={[styles.themeDescription, common.flex, { color: colors.accent }]}>{eventOpenText(access)}</Text>
                        </View>
                        <Text style={styles.themeDescription}>{eventKeepText(access)}</Text>
                      </>
                    ) : locked && item.unlockedBy ? (
                      <View style={styles.lockedLine}>
                        {/* The badge it asks for, in that badge's metal. */}
                        <Icon name="award" size={14} color={tierColor(item.unlockedBy.tier, theme)} style={styles.lockedIcon} />
                        <Text style={[styles.themeDescription, common.flex]}>{access.state === "relocked" ? relockedText(item.unlockedBy) : unlockText(item.unlockedBy)}</Text>
                      </View>
                    ) : atRisk && item.unlockedBy && access.state === "unlocked" ? (
                      <View style={styles.lockedLine}>
                        <Icon name="clock" size={14} color={colors.warning} style={styles.lockedIcon} />
                        <Text style={[styles.themeDescription, common.flex, { color: colors.warning }]}>{keepText(item.unlockedBy, access.daysLeft)}</Text>
                      </View>
                    ) : (
                      <Text style={styles.themeDescription}>{t(item.description)}</Text>
                    )}
                  </View>
                  {locked || atRisk || access.state === "event" ? (
                    <HelpButton open={lockedHelp?.id === item.id} onPress={() => setLockedHelp((open) => (open?.id === item.id ? null : item))} label={t("How do I unlock this theme?")} />
                  ) : null}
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
        <View style={[common.rowsCardRow, common.rowDivider]}>
          <Text style={styles.rowLabel}>{t("Mode")}</Text>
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
                  <Icon name={option.icon} size={18} color={active ? colors.accent : colors.subtle} />
                  <Text style={[styles.modeLabel, active && styles.modeLabelActive]} numberOfLines={2}>
                    {t(option.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {/* Effects: one labelled group of switches, laid out like the entry defaults' groups. */}
        <View style={[common.rowsCardRow, styles.defaultsGroup]}>
          <Text style={styles.rowLabel}>{t("Effects")}</Text>
          <View style={styles.defaultsFields}>
            <View style={styles.appearanceRow}>
              <View style={common.flex}>
                <Text style={common.rowTitle}>{t("Frosted blur")}</Text>
                <Text style={common.rowMeta}>{blurEnabled ? t("Glass effect on bars, chips and dialogs") : t("Off: solid surfaces, lighter on slow phones")}</Text>
              </View>
              <ToggleSwitch
                value={blurEnabled}
                onValueChange={(enabled) => {
                  setBlurEnabled(enabled).catch(() => undefined);
                }}
              />
            </View>
            <View style={styles.appearanceRow}>
              <View style={common.flex}>
                <Text style={common.rowTitle}>{t("Theme animations")}</Text>
                <Text style={common.rowMeta}>
                  {!animationsEnabled
                    ? t("Off: the theme art stays still")
                    : animationsRunning
                      ? t("Snow, petals, sand or bubbles drift through the Home card")
                      : t("Paused while your phone's reduce motion setting is on")}
                </Text>
              </View>
              <ToggleSwitch
                value={animationsEnabled}
                onValueChange={(enabled) => {
                  setAnimationsEnabled(enabled).catch(() => undefined);
                }}
              />
            </View>
          </View>
        </View>
      </Card>

      <SectionHeader title={t("Data and backup")} />
      <Card style={common.rowsCard}>
        <NavRow icon="save" title={t("Backup")} subtitle={t("Daily CSV backup to a folder you choose, and restore")} onPress={onOpenBackup} tint={colors.sync} />
        <NavRow icon="swap" title={t("CSV sync")} subtitle={t("Import, export, backup, clear local data")} onPress={onOpenSync} last />
        <StatRow style={common.rowsCardFooter}>
          <StatTile label={t("Records")} value={String(total)} />
          <StatTile label={t("Categories")} value={String(categories)} />
          <StatTile label={t("Months")} value={String(months)} />
        </StatRow>
      </Card>

      <SectionHeader title={t("Maintenance")} subtitle={t("Rarely needed: undo, clean up, fix old data")} />
      <Card style={common.rowsCard}>
        <NavRow icon="undo" title={t("Undo history")} subtitle={t("Restore up to 10 recent create, edit, or delete actions")} onPress={onOpenUndo} tint={colors.debtPayable} />
        <NavRow icon="trash-forever" title={t("Deleted items")} subtitle={t("Preview and permanently purge soft-deleted records")} onPress={onOpenCleanup} tint={colors.danger} />
        <NavRow
          icon="warning"
          title={t("Review old data")}
          subtitle={reviewCount > 0 ? t("{{count}} items need your decision", { count: reviewCount }) : t("Transfers, duplicates and currencies from older versions")}
          onPress={onOpenReview}
          tint={colors.warning}
          last
        />
      </Card>

      <SectionHeader title={t("About")} />
      <Card style={common.rowsCard}>
        <NavRow icon="sparkles" title={t("What's new")} subtitle={t("Version {{version}}", { version: appVersion })} onPress={onOpenWhatsNew} onLongPress={onToggleFrameMeter} last />
      </Card>
      </ScrollScreen>

      <BottomSheetModal visible={defaultsOpen} title={t("Defaults for new entries")} onClose={() => setDefaultsOpen(false)}>
        <View style={styles.defaultsGroup}>
          <Text style={styles.rowLabel}>{t("New transaction")}</Text>
          <View style={styles.defaultsFields}>
            <SelectButton
              title={t("Category")}
              options={categoryChoices}
              value={shownCategory}
              onChange={(transactionCategory) => changeDefaults({ transactionCategory })}
              label={categoryChoiceLabel}
              leading={categoryChoiceLeading}
              searchable
              pinned={[LAST_USED_CATEGORY]}
            />
            <SelectButton
              title={t("Account")}
              options={transactionAccounts}
              value={shownTransactionAccount}
              onChange={(transactionAccount) => changeDefaults({ transactionAccount })}
            />
          </View>
        </View>
        <View style={styles.defaultsGroup}>
          <Text style={styles.rowLabel}>{t("New debt")}</Text>
          <View style={styles.defaultsFields}>
            <SegmentedControl
              title={t("Which way")}
              options={DEBT_DIRECTIONS}
              value={entryDefaults.debtDirection}
              onChange={(debtDirection) => changeDefaults({ debtDirection })}
              label={directionLabel}
            />
            <SegmentedControl
              title={t("Does money go through your account now?")}
              options={DEBT_KINDS}
              value={entryDefaults.debtKind}
              onChange={(debtKind) => changeDefaults({ debtKind })}
              label={(kind) =>
                kind === "cash"
                  ? theyOwe
                    ? t("Yes, I give them money")
                    : t("Yes, they give me money")
                  : theyOwe
                    ? t("No, record income when they pay")
                    : t("No, record expense when I pay")
              }
            />
            <SelectButton
              title={t("Account")}
              options={debtAccounts}
              value={accountNames.includes(entryDefaults.debtAccount) ? entryDefaults.debtAccount : ""}
              onChange={(debtAccount) => changeDefaults({ debtAccount })}
              label={(account) => account || t("Automatic ({{account}})", { account: firstAccount })}
            />
          </View>
          <Text style={common.hint}>{t("A person's + button fills in only the person. Duplicate debt still copies everything.")}</Text>
        </View>
        <View style={styles.defaultsGroup}>
          <Text style={styles.rowLabel}>{t("Paying back by QR")}</Text>
          <View style={styles.defaultsFields}>
            <Field
              label={t("Transfer note")}
              value={entryDefaults.transferNote}
              onChangeText={(transferNote) => changeDefaults({ transferNote })}
              placeholder={DEFAULT_TRANSFER_NOTE}
              hint={
                transferNotePreview
                  ? t("Paying Minh: {{note}} · {{count}}/{{max}}", { note: transferNotePreview, count: transferNotePreview.length, max: TRANSFER_NOTE_MAX })
                  : t("No transfer note")
              }
            />
          </View>
          <Text style={common.hint}>{t("{name} is your profile name, {to} the person you pay. Marks are removed and the note is cut to {{max}} characters, as banks need.", { max: TRANSFER_NOTE_MAX })}</Text>
          {canOpenBankApps ? (
            <View style={styles.notifyPay}>
              <MultiSelectButton
                title={t("Open with app")}
                options={bankAppChoices}
                values={chosenBankAppIds}
                onChange={(bankApps) => changeDefaults({ bankApps: chooseBankApps(chosenBankAppIds, bankApps) })}
                label={(id) => findBankApp(id)?.name ?? id}
                summary={chosenBankAppIds.length ? chosenBankAppIds.map((id) => findBankApp(id)?.short ?? id).join(", ") : t("Ask when paying")}
                leading={bankAppLeading}
                empty={t("No supported banking app found on this phone.")}
              />
              <Text style={common.hint}>
                {t("Quick pay shows a button for the {{count}} apps you opened last, and Other… for the rest. Pick the ones to start with. A button saves the QR to your gallery, copies the transfer note and opens the app.", { count: BANK_APP_ROW_LIMIT })}
              </Text>
            </View>
          ) : null}
          {notifyPayAvailable ? (
            <View style={styles.notifyPay}>
              <View style={styles.switchLine}>
                <View style={common.flex}>
                  <Text style={common.rowTitle}>{t("Notice when I have transferred (experimental)")}</Text>
                  <Text style={[common.rowMeta, notifyAccess && { color: colors.income }]}>
                    {notifyAccess ? t("Notification access: allowed") : t("Notification access: not allowed")}
                  </Text>
                </View>
                <ToggleSwitch value={notifyPayEnabled} onValueChange={onNotifyPayChange} />
              </View>
              <Text style={common.hint}>
                {t(
                  "A quick pay then adds a short code like IOM7K2Q to the transfer note. When your bank's notification shows that code, the payment is recorded for you, with Undo. IOMoney reads notifications only to look for that code: nothing is saved or sent anywhere. Needs notification access."
                )}
              </Text>
              <Text style={common.hint}>{t("A request QR gets a code too. When someone pays it back, IOMoney asks you before recording it.")}</Text>
              <SecondaryButton icon="settings" text={t("Open notification access")} style={styles.stackButton} onPress={openNotifyPayAccess} />
              {notifyPayEnabled && !noticesAllowed ? (
                <>
                  <Text style={common.hint}>{t("IOMoney cannot show notifications now, so a matched transfer is only shown when you open the app.")}</Text>
                  <SecondaryButton icon="bell" text={t("Allow notifications")} style={styles.stackButton} onPress={onAllowNotices} />
                </>
              ) : null}
              {!notifyAccess ? (
                <Text style={common.hint}>{t("Installed from an APK on Android 13 or later and IOMoney is greyed out there? Open App info > ⋮ > Allow restricted settings, then try again.")}</Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </BottomSheetModal>
      {lockedHelp && themeAccess?.[lockedHelp.id] && (themeAccess[lockedHelp.id].state === "event" || themeAccess[lockedHelp.id].state === "eventLocked") ? (
        <HelpNote lines={eventHelpLines()} />
      ) : lockedHelp?.unlockedBy ? (
        <HelpNote
          lines={[
            t("Reward themes unlock when you earn their badge in Spending challenges."),
            t("To keep one, complete a challenge of its kind at least every 30 days; if not, it locks again until the next one."),
            themeStateText(lockedHelp.unlockedBy, themeAccess?.[lockedHelp.id])
          ]}
        />
      ) : null}
    </View>
  );
}

/** What a reward theme needs now: its badge, one more challenge (locked again), or keeping it up. */
function themeStateText(unlock: NonNullable<ThemeDefinition["unlockedBy"]>, access: ThemeAccess | undefined) {
  if (access?.state === "relocked") return relockedText(unlock);
  if (access?.state === "unlocked") return keepText(unlock, access.daysLeft);
  return unlockText(unlock);
}

/** A banking app's logo in the "Open with app" list (module level, so the rows stay memoized). */
const bankAppLeading = (id: string, size: number) => <BankMark bankId={findBankApp(id)?.bankId ?? null} height={Math.round(size * 0.7)} />;

/** A feature reached from Settings: a Card-styled tile, two per row, with the NavRow's tinted icon. */
function ToolTile({ icon, title, subtitle, onPress, tint }: { icon: IconName; title: string; subtitle: string; onPress: () => void; tint?: string }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const color = tint ?? theme.colors.accent;
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [common.card, styles.toolTile, pressed && { opacity: 0.7 }]} onPress={onPress}>
      <View style={[styles.toolIcon, { backgroundColor: softTint(theme, color) }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View>
        <Text style={common.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={common.rowMeta} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}
