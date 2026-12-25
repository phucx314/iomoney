import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { ComponentType, memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, BackHandler, Linking, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { parseIOMoneyCsv, parseMoneyLoverCsv, toMoneyLoverCsv } from "../data/csv";
import { buildNativeCsv } from "../data/nativeBackup";
import {
  allTransactionsForExport,
  clearDebtData,
  clearTransactions,
  createDebt,
  createDebtGroup,
  loadSplitEdit,
  updateDebtGroup,
  createTransfer,
  deleteTransfer,
  getExcludedReportSummary,
  getLegacyReviewState,
  getTransferDraft,
  MIGRATION_REPORT_SETTING,
  MigrationReport,
  updateTransfer,
  deleteDebt,
  deleteDebtPayments,
  deleteTransactions,
  getSetting,
  hasUserRecords,
  loadCategoryIndex,
  getTransactionById,
  hardDeleteSmartNote,
  importNativeCounterparties,
  importNativeDebtPayments,
  importNativeDebts,
  importNativeTransactions,
  importTransactions,
  ignoreSmartNote,
  ignoreSmartNoteDraft,
  listSmartNotes,
  listCleanupItems,
  listUndoItems,
  markSmartNoteDraftConverted,
  OverpaymentError,
  addLegacyPaymentToLedger,
  recordDebtPayment,
  markTransactionsImportant,
  moveTransactionsToCategory,
  purgeCleanupItems,
  deleteAccount,
  deleteBudgetLimit,
  deleteRecurringRule,
  runDueRecurringRules,
  saveAccount,
  listAccountBalances,
  saveBudgetLimit,
  saveSmartNoteParse,
  setSetting,
  setRecurringRuleActive,
  softDeleteSmartNote,
  todayCsvDate,
  undoItem as undoMaintenanceItem,
  updateDebt,
  updateSmartNoteParse,
  upsertCategoryMetadata,
  upsertTransaction
} from "../data/db";
import { AppIcon, categoryLabel, normalizeAppIcon } from "../domain/category";
import { APP_ENTRY_DEFAULTS, ENTRY_DEFAULTS_SETTING, EntryDefaults, newEntryAccount, newTransactionCategory, parseEntryDefaults, TRANSACTION_ACCOUNT_FALLBACK } from "../domain/entryDefaults";
import {
  AppNotification,
  AccountBalance,
  BudgetStatus,
  CleanupItem,
  Counterparty,
  DebtDirection,
  DebtDraft,
  DebtPaymentDraft,
  DebtPaymentHistory,
  DebtSummary,
  MyAccount,
  PaymentQrCode,
  PaymentQrUsage,
  OverpaymentChoice,
  PeriodFilter,
  ReportGroup,
  RecurringRule,
  SmartNote,
  SmartNoteDraft,
  SmartParserSettings,
  Tab,
  Transaction,
  TransactionInput,
  TransferDraft,
  UndoItem
} from "../domain/types";
import {
  CategoriesScreen,
  CashflowTrendScreen,
  CleanupScreen,
  DashboardScreen,
  DebtEditorModal,
  DebtsScreen,
  EditorModal,
  NotificationScreen,
  PlanningScreen,
  ReportsScreen,
  SettingsScreen,
  SmartNotesScreen,
  SyncScreen,
  TransactionDetailsModal,
  TransactionsScreen,
  UndoScreen
} from "../features/ledger/screens";
import { LegacyReviewScreen } from "../features/ledger/screens/LegacyReviewScreen";
import { BackupScreen } from "../features/ledger/screens/BackupScreen";
import { QuickSettleSheet, QuickSettleTarget } from "../features/ledger/screens/QuickSettleSheet";
import { QuickPaySheet, QuickPayTarget } from "../features/ledger/components/QuickPaySheet";
import { RequestQrSheet, RequestQrTarget } from "../features/ledger/components/RequestQrSheet";
import { AccountSheet, AccountsScreen } from "../features/ledger/screens/AccountsScreen";
import { listMyAccounts } from "../data/myAccountsRepository";
import { importOldReceivingAccounts, takeMergeSummary } from "../data/receivingMerge";
import type { ReceivingMergeSummary } from "../domain/receiving";
import { debtRequestAmount, repaymentParts, requestNote } from "../domain/requestQr";
import { RequestPaidPrompt, RequestPaidSheet } from "../features/ledger/components/RequestPaidSheet";
import { dropRequestCode, listPayCodesInUse, listRequestMatches, listWaitingRequestCodes, RequestMatch, saveRequestCode, takeRequestMatch } from "../data/requestCodeRepository";
import { newUniquePayCode, parseNotificationAmount } from "../domain/payCode";
import { dateOf, isDue, matchMerchantText, waitingKeywords, myFixedCosts, Rates, Subscription, SubscriptionMember, SubscriptionPayment } from "../domain/subscriptions";
import { memberStatuses, SubscriptionMemberRows, SubscriptionMembersSheet } from "../features/ledger/components/SubscriptionSharing";
import {
  cancelSubscription,
  createSubscription,
  deleteSubscription,
  endAtRenewal,
  importSubscriptions,
  getSubscriptionRates,
  listShareDebts,
  listSubscriptionMembers,
  saveSubscriptionRate,
  listSubscriptionPayments,
  listSubscriptions,
  MemberDraft,
  saveSubscriptionMembers,
  ShareDebt,
  notifySubscriptions,
  pauseSubscription,
  recordRenewal,
  restoreSubscription,
  restoreSubscriptionState,
  resumeSubscription,
  runSubscriptionUpkeep,
  confirmBillPayment,
  dismissBillConfirm,
  skipRenewal,
  SubscriptionDraft,
  SubscriptionState,
  undoRenewal,
  updateSubscription
} from "../data/subscriptionRepository";
import { SubscriptionsScreen } from "../features/ledger/screens/SubscriptionsScreen";
import { SubscriptionsCard } from "../features/ledger/components/SubscriptionsCard";
import { ChallengesCard } from "../features/ledger/components/ChallengesCard";
import { ChallengeCreateSheet } from "../features/ledger/components/ChallengeCreateSheet";
import { RewardCelebration } from "../features/ledger/components/RewardCelebration";
import { BadgesScreen } from "../features/ledger/screens/BadgesScreen";
import { ChallengesScreen } from "../features/ledger/screens/ChallengesScreen";
import { ChallengeBoard, createChallenge, evaluateChallenges, giveUpChallenge, importChallenges, readSpendingBefore } from "../data/challengeRepository";
import { Challenge, ChallengeDraft, ChallengeProgress } from "../domain/challenges";
import { BADGES, ThemeAccess, themeToUse } from "../domain/rewards";
import { keepKind } from "../features/ledger/components/challengeText";
import { ThemeFallbackSheet } from "../features/ledger/components/ThemeFallbackSheet";

import { SubscriptionCancelSheet, SubscriptionDetailSheet, SubscriptionDueSheet, SubscriptionEditorSheet } from "../features/ledger/components/SubscriptionSheets";
import { debtToPay, quickPayRecording, quickPayWantsPayCode, settlePayAmount } from "../domain/quickPay";
import { BankApp } from "../domain/bankApps";
import { newPayCode } from "../domain/payCode";
import { applyPayCodeMatch, claimPayCode, isPayCodeUsed, listPendingPayCodes, PayCodeMatch, releasePayCode, savePayCode } from "../data/payCodeRepository";
import {
  NOTIFY_PAY_SETTING,
  notifyPayAvailable,
  notifyPayHasAccess,
  onNotifyPayMatch,
  postNotifyPayNotice,
  setNotifyPayCodes,
  setNotifyPayKeywords,
  takeNotifyPayMatches,
  onBillAction
} from "./notifyPay";
import { UndoToast, UndoToastState } from "../shared/ui/undoToast";
import { makeShowUndo } from "./undoNotice";
import { ContactsScreen, ImportChoice, PEOPLE_BATCH } from "../features/ledger/screens/ContactsScreen";
import { PeopleTab } from "../features/ledger/screens/PeopleTab";
import { PeopleView, peopleRoute } from "../domain/peopleTab";
import { navBack, navReset, NavState, navTo, START } from "../domain/navigation";
import { ContactDetailScreen } from "../features/ledger/screens/ContactDetailScreen";
import { ReminderSheet } from "../features/ledger/screens/ReminderSheet";
import {
  clearContactData,
  ContactLinkedElsewhereError,
  ContactSnapshot,
  createPersonFromContact,
  linkContact,
  listLinkedPeople,
  markReminded,
  matchContact,
  mergePeople,
  refreshFromContact,
  listAvatarUrisInUse,
  nameDisambiguators,
  personLabel,
  createPerson,
  deletePerson as removePerson,
  PersonDetails,
  setPersonPhone,
  unlinkContact,
  updatePerson
} from "../data/contactsRepository";
import {
  addPaymentQrCode,
  deletePaymentQrCode,
  importPaymentQr,
  listPaymentQrCodes,
  movePaymentQrCode,
  PaymentQrDraft,
  PaymentQrExistsError,
  PaymentQrTypedExistsError,
  replaceTypedPaymentQr,
  restorePaymentQrCode,
  setPaymentQrUsage,
  undoPaymentQrUsage,
  undoReplaceTypedPaymentQr,
  updatePaymentQrCode
} from "../data/paymentQrRepository";
import { hasPaymentQr } from "../domain/vietqr";
import type { SaveQrResult } from "../features/ledger/components/PaymentQrSheet";
import { contactsAccess, deletePhoto, listAllContacts, pickContact, pruneContactPhotos, readContact, requestContactsAccess } from "./contacts";
import { convertOldPaymentQrImages, readOldPaymentQrImage, tidyOldPaymentQrImages } from "./paymentQr";
import { getAutoBackupState, runAutoBackupIfDue } from "../data/autoBackup";
import { syncBackgroundBackup, syncBackgroundWork } from "./backgroundBackup";
import { settleBillActions, syncBillReminders } from "./billReminders";
import { isBill } from "../domain/bills";
import { BillsDueCard } from "../features/ledger/components/BillsDueCard";
import { askToShowNotices } from "./noticePermission";
import { setSubscriptionReminders, subscriptionRemindersOn } from "./subscriptionReminders";
import { RATES_BYTES, refreshExchangeRates, refreshExchangeRatesNow } from "./exchangeRateSync";
import { DownloadQuestion, gateTappedDownload, mayDownloadAutomatically } from "./downloadGate";
import { configureNetInfo, getNetworkState } from "./networkState";
import { checkIconPack, packCheckDue, PackMeta } from "./iconPackSync";
import { getDownloadSettings, saveDownloadSettings } from "../data/downloadSettingsRepository";
import { getPackMeta, loadStoredPack, packDeps } from "../data/iconPackStore";
import { DEFAULT_DOWNLOAD_SETTINGS, DownloadSettings, sizeText } from "../domain/downloadPolicy";
import { setPackIcons } from "../features/ledger/components/brandIconLook";
import { BUNDLED_BRAND_ICONS } from "../features/ledger/components/brandIconsBundled";
import { DownloadConfirmSheet } from "../features/ledger/components/DownloadConfirmSheet";
import { finishAddAccount, setAccountDirectory, useAddAccountOpen } from "../features/ledger/components/accountLook";
import { cardWarningPlans, cardWarningTitle } from "../features/ledger/components/accountText";
import { accountUsage, AccountChange, deleteUnusedAccount, importAccountDetails, notifyCardWarnings, ReceivingDraft, saveAccountDetails, setAccountStatus, undoAccountChange } from "../data/accountRepository";
import { autoRatesOn, getFetchedRates, setAutoRates } from "../data/exchangeRateRepository";
import { effectiveRates, fetchedAtText, FetchedRates } from "../domain/exchangeRates";
import { AccountDetails, cardWarnings } from "../domain/accounts";
import { TransferModal } from "../features/ledger/screens/TransferModal";
import { WhatsNewSheet } from "../features/ledger/screens/WhatsNewSheet";
import { ChangelogEntry, changelogUpTo, LAST_SEEN_CHANGELOG_SETTING, planWhatsNew } from "../domain/changelog";
import { APP_VERSION } from "./appVersion";
import { formatVnd } from "../shared/format";
import { IconName } from "../shared/icons/Icon";
import { ActionOption } from "../features/ledger/components/BulkActionsToolbar";

type ChoiceSheetState = {
  title: string;
  message: string;
  options: Array<{ label: string; icon: IconName; destructive?: boolean; onPress: () => void }>;
};
import { localDateKey } from "../shared/date";
import { AppHeader, BottomSheetModal, ConfirmDialog, isMainTab, MemoAddMenu, PrimaryButton, TabBar } from "../shared/components";
import { discardAvatarFile, ProfileForm } from "../shared/ui/avatar";
import { ADD_URI, refreshWidgets } from "../widgets";
import { BackdropBlurLayer } from "../shared/ui/frosted";
import { KeptScreen } from "../shared/ui/keepAlive";
import { FrameMeter } from "../shared/ui/frameMeter";
import { PullRefreshProvider } from "../shared/ui/pullRefresh";
import { dayRolledOver, settleAll } from "../domain/refreshAll";
import { AmbienceShown, makeStyles, ThemeModePreference, useTheme, useThemeController } from "../theme";
import { ConfirmDialogState } from "./confirmDialog";
import { useLedgerData } from "./hooks/useLedgerData";
import { useNotifications } from "./hooks/useNotifications";
import { useTransactionEditor } from "./hooks/useTransactionEditor";
import { DEFAULT_SMART_PARSER_SETTINGS, parseSmartNote } from "./smartParser";
import { Language, setLanguage, t, useI18n } from "../i18n";
import { useStableHandlers } from "../shared/stableHandlers";
import { splitDraftForEdit } from "../domain/debtSplit";
import { CalendarFlow, calendarToday, DashboardHeroMode } from "../domain/monthCalendar";

// Memoized here so a change in the app shell (a sheet opening, a keystroke in an editor) only
// re-renders what that change touches. Their function props come from useStableHandlers below.
// Text is translated at render time, so the ones that stay mounted get key={language}: a
// language change then redraws them (and everything memoized inside them) as before.
const MemoAppHeader = memo(AppHeader);
const MemoTabBar = memo(TabBar);
// Home's saved scroll offset changes on any scroll, and Home (kept mounted, with its own scroll)
// only reads it when built: compared, a scrolled Home re-rendered in full each time it showed
// again, every Svg in it included (on Android a full software redraw, in the tab bar's slide).
const MemoDashboardScreen = memo(DashboardScreen, (prev, next) => {
  const keys = Object.keys(next) as (keyof typeof next)[];
  if (keys.length !== Object.keys(prev).length) return false;
  for (const key of keys) {
    if (key !== "scrollOffset" && prev[key] !== next[key]) return false;
  }
  return true;
});
const MemoTransactionsScreen = memo(TransactionsScreen);
const MemoDebtsScreen = memo(DebtsScreen);

/** The end of a dd/MM/yyyy day on the phone's clock, in ms. */
function endOfDay(date: string) {
  const [day, month, year] = date.split("/").map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
}
const MemoTransactionDetailsModal = memo(TransactionDetailsModal);
const MemoEditorModal = memo(EditorModal);
const MemoTransferModal = memo(TransferModal);
const MemoDebtEditorModal = memo(DebtEditorModal);
const MemoQuickSettleSheet = memo(QuickSettleSheet);
const MemoReminderSheet = memo(ReminderSheet);

/** The theme's full-screen art: a large SVG, drawn again only when the theme or window size changes. */
const ThemeBackdrop = memo(function ThemeBackdrop({ Art, width, height }: { Art: ComponentType<{ width: number; height: number }>; width: number; height: number }) {
  return <Art width={width} height={height} />;
});

/** Ledger is built this long after start-up, out of sight, so even the first tap on its tab is instant. */
const LEDGER_PREWARM_DELAY_MS = 1500;

/** Settings key: "0" hides the debt money in / out blocks on Home and Reports; anything else shows them. */
const SHOW_DEBT_CASHFLOW_SETTING = "showDebtCashflow";
/** Settings key: "calendar" opens the Dashboard's hero card as the month calendar; anything else as its totals. */
const DASHBOARD_HERO_MODE_SETTING = "dashboardHeroMode";
/**
 * "1" while the totals are hidden (the eye button in the header of Home, Ledger and Debts, one
 * switch for all three); shown by default.
 */
const TOTALS_HIDDEN_SETTING = "totalsHidden";
/** The tab-switch frame meter, a diagnostic: off unless turned on (long press "What's new"). */
const FRAME_METER_SETTING = "frameMeter";
/** The main tabs with totals at the top, where the header shows the eye button. */
const TABS_WITH_TOTALS: Tab[] = ["dashboard", "transactions", "debts"];
/** Before the challenges are first read: nothing, not "no challenge" (the Home card waits). */
const NO_PROGRESS: Record<number, ChallengeProgress> = {};
const NO_REWARDS: string[] = [];


// Before any network check: NetInfo never pings Google to test reachability (netInfoConfig.ts).
configureNetInfo();

export function IOMoneyApp() {
  const insets = useSafeAreaInsets();
  // Which page is open, and the pages Back returns through (domain/navigation.ts).
  const [nav, setNav] = useState<NavState>(START);
  const tab = nav.tab;
  /** Opens a page; Back comes back to the one it was opened from. */
  const navigate = useCallback((to: Tab) => setNav((current) => navTo(current, to)), []);
  /** The bottom tab bar: a main tab, with a fresh history. */
  const switchMainTab = useCallback((to: Tab) => setNav(navReset(to)), []);
  /** Back: the page this one was opened from, else its usual parent. False on Home with no history. */
  const goBack = () => {
    const next = navBack(nav);
    if (!next) return false;
    setNav(next);
    return true;
  };
  const [busy, setBusy] = useState(false);
  const [selectedTransactionIds, setSelectedTransactionIds] = useState<number[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [displayName, setDisplayName] = useState("");
  // Settings > Show debt cashflow. On unless the user turned it off.
  const [showDebtCashflow, setShowDebtCashflow] = useState(true);
  const [totalsHidden, setTotalsHidden] = useState(false);
  const [frameMeterShown, setFrameMeterShown] = useState(false);
  // What the Dashboard's hero card shows (its button next to the period). Totals unless chosen.
  const [dashboardHeroMode, setDashboardHeroMode] = useState<DashboardHeroMode>("numbers");
  // The hero calendar's own month: this month at start, kept while the app runs. Not the Dashboard's period.
  const [dashboardCalendarMonth, setDashboardCalendarMonth] = useState(() => calendarToday().month);
  // What the hero calendar shows (its Net / Income / Expense chips): Net at start, kept while the app runs
  // (also across the hero's Totals view and the calendar's months). Not saved; not the Ledger's filter.
  const [dashboardCalendarFlow, setDashboardCalendarFlow] = useState<CalendarFlow>("all");
  const [entryDefaults, setEntryDefaults] = useState<EntryDefaults>(APP_ENTRY_DEFAULTS);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState("");
  const [avatarDraft, setAvatarDraft] = useState("");
  const [addChooserOpen, setAddChooserOpen] = useState(false);
  const [debtDraft, setDebtDraft] = useState<DebtDraft | null>(null);
  const [editingDebt, setEditingDebt] = useState<DebtSummary | null>(null);
  const [debtPaymentDraft, setDebtPaymentDraft] = useState<DebtPaymentDraft | null>(null);
  const [debtPaymentBaseline, setDebtPaymentBaseline] = useState<DebtPaymentDraft | null>(null);
  const [cleanupItems, setCleanupItems] = useState<CleanupItem[]>([]);
  const [undoItems, setUndoItems] = useState<UndoItem[]>([]);
  const [debtDirectionFilter, setDebtDirectionFilter] = useState<"all" | DebtDirection>("all");
  const [smartNotes, setSmartNotes] = useState<SmartNote[]>([]);
  const [smartNoteText, setSmartNoteText] = useState("");
  const [editingSmartNoteId, setEditingSmartNoteId] = useState<number | null>(null);
  const [smartParserSettings, setSmartParserSettings] = useState<SmartParserSettings>(DEFAULT_SMART_PARSER_SETTINGS);
  const [smartParserBusy, setSmartParserBusy] = useState(false);
  const [pendingSmartDraftId, setPendingSmartDraftId] = useState<number | null>(null);
  const [transferDraft, setTransferDraft] = useState<TransferDraft | null>(null);
  // A question with more than two answers (shown as a bottom sheet of choices).
  const [choiceSheet, setChoiceSheet] = useState<ChoiceSheetState | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [backupUnhealthy, setBackupUnhealthy] = useState(false);
  const [quickSettle, setQuickSettle] = useState<QuickSettleTarget | null>(null);
  const [quickPay, setQuickPay] = useState<QuickPayTarget | null>(null);
  // Experimental: record a quick pay when the bank's notification shows its code (Settings).
  const [notifyPayEnabled, setNotifyPayEnabled] = useState(false);
  const notifyPayEnabledRef = useRef(false);
  notifyPayEnabledRef.current = notifyPayEnabled;
  const notifyPayActive = notifyPayAvailable && notifyPayEnabled;
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);
  const [debtFormKey, setDebtFormKey] = useState(0);
  const [debtFormFocusAmount, setDebtFormFocusAmount] = useState(false);
  // The person whose contact page is open (Back returns to where it was opened from).
  const [personSheetId, setPersonSheetId] = useState<number | null>(null);
  // The People tab's view (Debts or Contacts), kept while the user is on other tabs.
  const [peopleView, setPeopleView] = useState<PeopleView>("debts");
  const [personContact, setPersonContact] = useState<ContactSnapshot | null>(null);
  // Payment QR codes of every person (images in the app's folder; keyed by person uid).
  const [paymentQrCodes, setPaymentQrCodes] = useState<PaymentQrCode[]>([]);
  // My own receiving accounts, and the request QR sheet. A request opened before any account was
  // added waits in `pendingRequest` while the account is added, then opens back where it was asked.
  const [myAccounts, setMyAccounts] = useState<MyAccount[]>([]);
  const [requestQr, setRequestQr] = useState<RequestQrTarget | null>(null);
  const [pendingRequest, setPendingRequest] = useState<RequestQrTarget | null>(null);
  // Money a bank notification showed for a request, waiting for the user to record or skip it.
  const [requestMatches, setRequestMatches] = useState<RequestMatch[]>([]);
  // Subscriptions, their settled renewals, and the sheets open for them (by id, so they follow refreshes).
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const subscriptionsRef = useRef<Subscription[]>([]);
  subscriptionsRef.current = subscriptions;
  const [subscriptionReminders, setSubscriptionRemindersState] = useState(false);
  const [remindersBlocked, setRemindersBlocked] = useState(false);
  const [subscriptionPayments, setSubscriptionPayments] = useState<SubscriptionPayment[]>([]);
  const [subscriptionMembers, setSubscriptionMembers] = useState<SubscriptionMember[]>([]);
  const [shareDebts, setShareDebts] = useState<ShareDebt[]>([]);
  const [sharingSubscriptionId, setSharingSubscriptionId] = useState<number | null>(null);
  /** Estimated VND per unit of other currencies (Settings-free: set in the subscription form). */
  const [subscriptionRates, setSubscriptionRates] = useState<Rates>({});
  /** Rates fetched from Vietcombank (estimates only); the user's own rates win over them. */
  const [fetchedRates, setFetchedRates] = useState<FetchedRates | null>(null);
  const [autoRates, setAutoRatesState] = useState(true);
  /** Downloads on mobile data (Settings > Downloads, and the confirm sheet's "Don't ask again"). */
  const [downloadSettings, setDownloadSettingsState] = useState<DownloadSettings>(DEFAULT_DOWNLOAD_SETTINGS);
  /** The icon pack kept on the phone (null: none yet). */
  const [packMeta, setPackMetaState] = useState<PackMeta | null>(null);
  /** A tapped download waiting for the user's yes or no. */
  const [downloadAsk, setDownloadAsk] = useState<{ question: DownloadQuestion; what: string; resolve: (yes: boolean) => void } | null>(null);
  const estimateRates = useMemo(() => effectiveRates(subscriptionRates, fetchedRates), [subscriptionRates, fetchedRates]);
  /** undefined: closed; null: a new one. */
  const [editingSubscriptionId, setEditingSubscriptionId] = useState<number | null | undefined>(undefined);
  const [detailSubscriptionId, setDetailSubscriptionId] = useState<number | null>(null);
  const [dueSubscriptionId, setDueSubscriptionId] = useState<number | null>(null);
  // A bill closed from its reminder whose amount Home asks for.
  const [confirmBillId, setConfirmBillId] = useState<number | null>(null);
  /** The amount a bank notification showed for the renewal asked about (null: none). */
  const [dueCharged, setDueCharged] = useState<number | null>(null);
  const [cancelSubscriptionId, setCancelSubscriptionId] = useState<number | null>(null);
  const upkeepQueue = useRef<Promise<void>>(Promise.resolve());
  /** Set once the start-up recurring check is over: subscription upkeep waits for it. */
  const subscriptionsStarted = useRef(false);
  const [reminderPersonId, setReminderPersonId] = useState<number | null>(null);
  // "What's new": the versions to show after an update (waiting until nothing else is on screen),
  // and the sheet itself (after an update, or the whole history from Settings).
  const [pendingWhatsNew, setPendingWhatsNew] = useState<ChangelogEntry[] | null>(null);
  const [whatsNew, setWhatsNew] = useState<{ entries: ChangelogEntry[]; afterUpdate: boolean } | null>(null);
  // The one-time "Data updated" report goes first; set once its check is done.
  const [migrationChecked, setMigrationChecked] = useState(false);
  /** What moving the receiving accounts into Accounts & cards did, shown once when the screen is clear. */
  const [mergeSummary, setMergeSummary] = useState<ReceivingMergeSummary | null>(null);
  /** Accounts & cards opens on the accounts to check (from that summary). */
  const [accountsReviewFirst, setAccountsReviewFirst] = useState(false);
  const choiceResolver = useRef<((key: string | null) => void) | null>(null);
  const {
    notifications,
    unreadCount,
    notify,
    refreshNotifications,
    markAllRead,
    clearNotifications: clearNotificationsNow
  } = useNotifications();
  // Every Undo toast also goes to the bell (useNotifications), so the action stays in its history.
  const showUndo = makeShowUndo(setUndoToast, notify);
  const {
    ready,
    transactions,
    recent,
    months,
    categories,
    categoryMetadata,
    counterparties,
    debts,
    debtPayments,
    dashboardPeriod,
    setDashboardPeriod,
    categoryPeriod,
    setCategoryPeriod,
    filter,
    setFilter,
    summary,
    fullCategorySummary,
    categoryDetailsSummary,
    reportCategorySummary,
    cashflowTrend,
    ledgerSummary,
    budgetStatuses,
    accountBalances,
    recurringRules,
    upcomingRecurring,
    debtReminders,
    reportOverview,
    monthOptions,
    categoryOptions,
    loadMoreTransactions,
    refresh,
    redrawRowsNext
  } = useLedgerData(notify);
  const scrollOffsets = useRef<Record<Tab, number>>({
    dashboard: 0,
    transactions: 0,
    debts: 0,
    sync: 0,
    settings: 0,
    notifications: 0,
    categories: 0,
    cashflow: 0,
    planning: 0,
    reports: 0,
    smartNotes: 0,
    cleanup: 0,
    undo: 0,
    review: 0,
    backup: 0,
    contact: 0,
    myAccounts: 0,
    accounts: 0,
    subscriptions: 0,
    challenges: 0,
    badges: 0
  });
  // The People tab's Contacts view keeps its own place (the "debts" entry above is its Debts view).
  const contactsScroll = useRef(0);
  // Kept with the scroll offset: people shown in Contacts ("show more").
  const contactsShown = useRef(PEOPLE_BATCH);
  const themeController = useThemeController();
  // Re-renders the whole app when the language changes (Settings > Language).
  const { language } = useI18n();
  const { loadPreferences } = themeController;
  const theme = useTheme();
  const styles = useStyles();
  const window = useWindowDimensions();

  // Ledger stays mounted once built (see KeptScreen): its list of up to hundreds of rows is
  // the slowest page to build, and the tab is opened often. Built ahead shortly after start-up,
  // as a low-priority render, or right away when the tab is opened first.
  const [ledgerKept, setLedgerKept] = useState(false);
  useEffect(() => {
    if (ledgerKept || !ready) return;
    if (tab === "transactions") {
      setLedgerKept(true);
      return;
    }
    const timer = setTimeout(() => startTransition(() => setLedgerKept(true)), LEDGER_PREWARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ledgerKept, ready, tab]);

  // Home stays mounted too once opened (it is usually the first tab): rebuilding its cards,
  // charts and art on every switch to it was the switch's stutter. Its art's animations stop
  // while it is hidden (AmbienceShown).
  const [homeKept, setHomeKept] = useState(false);
  useEffect(() => {
    if (tab === "dashboard") setHomeKept(true);
  }, [tab]);

  // Debts and Notes stay mounted too once opened: built fresh on every visit, they were most of a
  // switch's work (Debts: its rows a frame after its first eight, thousands of views with many
  // debts), right while the tab bar slides. Like Ledger, they keep their search, filters and
  // scroll while another tab shows. They are built again on a new day (dates such as "3 days
  // overdue" are worked out when a row draws) and, as before, when the language changes.
  const [debtsKept, setDebtsKept] = useState(false);
  const [notesKept, setNotesKept] = useState(false);
  useEffect(() => {
    if (tab === "debts") setDebtsKept(true);
    if (tab === "smartNotes") setNotesKept(true);
  }, [tab]);

  const saveScrollOffset = useCallback((targetTab: Tab, offset: number) => {
    scrollOffsets.current[targetTab] = offset;
  }, []);

  const openCategoriesForPeriod = useCallback(
    (period: PeriodFilter) => {
      setCategoryPeriod(period);
      scrollOffsets.current.categories = 0;
      navigate("categories");
    },
    [setCategoryPeriod, navigate]
  );

  const requestConfirmation = useCallback((dialog: ConfirmDialogState) => {
    setConfirmDialog(dialog);
  }, []);

  const refreshSmartNotes = useCallback(async () => {
    setSmartNotes(await listSmartNotes());
  }, []);

  const refreshMaintenance = useCallback(async () => {
    try {
      const [deletedRows, undoRows] = await Promise.all([listCleanupItems(), listUndoItems()]);
      setCleanupItems(deletedRows);
      setUndoItems(undoRows);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Maintenance refresh failed"));
    }
  }, [notify]);
  const {
    selectedTransaction,
    setSelectedTransaction,
    draft,
    setDraft,
    recurrence,
    setRecurrence,
    editing,
    openCreate,
    openCreateFromDraft,
    openEdit,
    requestCloseEditor,
    saveDraft,
    removeTransaction
  } = useTransactionEditor({
    refresh,
    notify,
    requestConfirmation,
    setBusy,
    onTransactionSaved: async (transactionId, editingTransaction) => {
      if (editingTransaction || !pendingSmartDraftId) return;
      await markSmartNoteDraftConverted(pendingSmartDraftId, transactionId);
      setPendingSmartDraftId(null);
      await refreshSmartNotes();
    },
    onEditorClosed: () => setPendingSmartDraftId(null)
  });

  useEffect(() => {
    if (!ready) return;
    refreshNotifications().catch((error) => notify(error instanceof Error ? error.message : t("Cannot load notifications")));
    refreshSmartNotes().catch((error) => notify(error instanceof Error ? error.message : t("Cannot load smart notes")));
    loadPreferences().catch((error) => notify(error instanceof Error ? error.message : t("Cannot load theme")));
    Promise.all([getSetting("displayName"), getSetting("smartParserSettings"), getSetting(SHOW_DEBT_CASHFLOW_SETTING), getSetting(ENTRY_DEFAULTS_SETTING), getSetting(DASHBOARD_HERO_MODE_SETTING), getSetting(TOTALS_HIDDEN_SETTING), getSetting(FRAME_METER_SETTING)])
      .then(([savedDisplayName, savedSmartParserSettings, savedShowDebtCashflow, savedEntryDefaults, savedHeroMode, savedTotalsHidden, savedFrameMeter]) => {
        setDisplayName(savedDisplayName ?? "");
        setShowDebtCashflow(savedShowDebtCashflow !== "0");
        setDashboardHeroMode(savedHeroMode === "calendar" ? "calendar" : "numbers");
        setTotalsHidden(savedTotalsHidden === "1");
        setFrameMeterShown(savedFrameMeter === "1");
        setEntryDefaults(parseEntryDefaults(savedEntryDefaults));
        setSmartParserSettings(parseSmartParserSettings(savedSmartParserSettings));
      })
      .catch((error) => {
        notify(error instanceof Error ? error.message : t("Cannot load settings"));
      });
    if (notifyPayAvailable) {
      getSetting(NOTIFY_PAY_SETTING)
        .then((saved) => {
          notifyPayEnabledRef.current = saved === "1";
          setNotifyPayEnabled(saved === "1");
          return h.syncPayCodes();
        })
        // Matches found while the app was closed are applied now.
        .then(() => h.processPayMatches())
        .catch(() => undefined);
    }
  }, [loadPreferences, notify, ready, refreshNotifications, refreshSmartNotes]);

  /** Adds the rows of recurring rules that came due, once per local day. Returns how many it added. */
  const runRecurringIfDue = useCallback(async () => {
    const today = localDateKey();
    if ((await getSetting("recurring_last_run")) === today) return 0;
    const created = await runDueRecurringRules();
    await setSetting("recurring_last_run", today);
    return created;
  }, []);

  useEffect(() => {
    if (!ready) return;
    runRecurringIfDue()
      .then(async (created) => {
        if (created > 0) {
          await refresh();
          notify(t("Generated {{count}} recurring transactions.", { count: created }));
        }
      })
      .catch((error) => notify(error instanceof Error ? error.message : t("Recurring check failed")))
      // Subscriptions after the recurring rules: two write transactions at once on one connection fail.
      .finally(() => {
        subscriptionsStarted.current = true;
        void h.subscriptionUpkeep().catch(() => undefined);
      });
  }, [notify, ready, refresh, runRecurringIfDue]);

  const refreshReviewCount = useCallback(async () => {
    try {
      setReviewCount((await getLegacyReviewState()).total);
    } catch {
      setReviewCount(0);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    refreshReviewCount();
  }, [ready, refreshReviewCount]);

  const refreshBackupHealth = useCallback(async () => {
    try {
      const state = await getAutoBackupState();
      setBackupUnhealthy(state.unhealthy);
      await syncBackgroundBackup(state.enabled);
    } catch {
      setBackupUnhealthy(false);
    }
  }, []);

  // Daily backup: shortly after the app opens or comes back to the foreground (once per
  // local day; the background task is only a fallback). Delayed so it never blocks the UI.
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        runAutoBackupIfDue()
          .catch(() => undefined)
          .finally(() => refreshBackupHealth());
      }, 3000);
    };
    schedule();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") schedule();
    });
    return () => {
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [ready, refreshBackupHealth]);

  // Once, right after a data migration: what changed, and the backup taken before it.
  useEffect(() => {
    if (!ready) return;
    getSetting(MIGRATION_REPORT_SETTING)
      .then(async (raw) => {
        if (!raw) return;
        await setSetting(MIGRATION_REPORT_SETTING, "");
        const report = JSON.parse(raw) as MigrationReport;
        const lines = [
          t("Your data was updated for this version. A full CSV backup was saved first."),
          ...report.lines
        ];
        requestConfirmation({
          title: t("Data updated"),
          message: lines.join("\n\n"),
          confirmText: t("Share backup"),
          confirmIcon: "share",
          cancelText: t("Done"),
          onConfirm: async () => {
            if (report.backupUri && (await Sharing.isAvailableAsync())) {
              await Sharing.shareAsync(report.backupUri, { mimeType: "text/csv", dialogTitle: t("Backup before update") });
            }
          }
        });
        if (report.lines.length > 0) notify(report.lines[0]);
      })
      .catch((error) => notify(error instanceof Error ? error.message : t("Cannot read update report")))
      .finally(() => setMigrationChecked(true));
  }, [notify, ready, requestConfirmation]);

  // Once per update: what changed since the version the user last saw. A new install shows nothing.
  useEffect(() => {
    if (!ready) return;
    Promise.all([getSetting(LAST_SEEN_CHANGELOG_SETTING), hasUserRecords()])
      .then(async ([lastSeen, hasData]) => {
        const plan = planWhatsNew(APP_VERSION, lastSeen, hasData);
        if (plan.saveNow) await setSetting(LAST_SEEN_CHANGELOG_SETTING, plan.saveNow);
        if (plan.show.length > 0) setPendingWhatsNew(plan.show);
      })
      .catch(() => undefined);
  }, [ready]);

  // Never on top of another sheet, dialog or form opened at start-up (the update report, a shared
  // link...): it waits until the screen is clear, then a moment longer.
  const startupBusy = Boolean(
    !migrationChecked ||
      busy ||
      confirmDialog ||
      choiceSheet ||
      profileOpen ||
      addChooserOpen ||
      draft ||
      debtDraft ||
      debtPaymentDraft ||
      transferDraft ||
      selectedTransaction ||
      quickSettle ||
      quickPay ||
      reminderPersonId !== null ||
      whatsNew
  );
  useEffect(() => {
    if (!pendingWhatsNew || startupBusy) return;
    const timer = setTimeout(() => {
      setWhatsNew({ entries: pendingWhatsNew, afterUpdate: true });
      setPendingWhatsNew(null);
    }, 800);
    return () => clearTimeout(timer);
  }, [pendingWhatsNew, startupBusy]);

  // Once, after the receiving accounts moved into Accounts & cards (on update, or from an older backup):
  // what was merged, added and is to be checked, with a way to the accounts to check.
  const loadMergeSummary = useCallback(() => {
    takeMergeSummary()
      .then((summary) => {
        if (summary) setMergeSummary(summary);
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (ready) loadMergeSummary();
  }, [ready, loadMergeSummary]);
  useEffect(() => {
    if (!mergeSummary || startupBusy || pendingWhatsNew) return;
    const timer = setTimeout(() => {
      const summary = mergeSummary;
      setMergeSummary(null);
      requestConfirmation({
        title: t("Receiving accounts are now in Accounts & cards"),
        // Old accounts that could not be moved are named, never dropped quietly (they stay in the backup).
        message:
          summary.skipped > 0
            ? t("Merged {{merged}}, added {{added}} new, {{review}} to check, {{skipped}} could not be moved (still in the backup).", { ...summary })
            : t("Merged {{merged}}, added {{added}} new, {{review}} to check.", { merged: summary.merged, added: summary.added, review: summary.review }),
        confirmText: summary.review > 0 ? t("Check now") : t("Show"),
        cancelText: t("Done"),
        onConfirm: () => {
          if (summary.review > 0) {
            setAccountsReviewFirst(true);
            navigate("accounts");
          } else {
            setPendingRequest(null);
            navigate("myAccounts");
          }
        }
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [mergeSummary, startupBusy, pendingWhatsNew, requestConfirmation, navigate]);

  const closeWhatsNew = useCallback(() => {
    setWhatsNew(null);
    setPendingWhatsNew(null);
    setSetting(LAST_SEEN_CHANGELOG_SETTING, APP_VERSION).catch(() => undefined);
  }, []);

  // Once: tell the user how many rows are left out of reports, so hidden totals are never a surprise.
  useEffect(() => {
    if (!ready) return;
    getSetting("exclude_report_notice_shown")
      .then(async (shown) => {
        if (shown) return;
        const excluded = await getExcludedReportSummary();
        await setSetting("exclude_report_notice_shown", localDateKey());
        if (excluded.count > 0) {
          notify(t("{{count}} transactions are not counted in reports (total {{total}}).", { count: excluded.count, total: formatVnd(excluded.total) }));
        }
      })
      .catch(() => undefined);
  }, [notify, ready]);

  useEffect(() => {
    if (!ready || debtReminders.length === 0) return;
    const today = localDateKey();
    getSetting("debt_reminder_last_run")
      .then(async (lastRun) => {
        if (lastRun === today) return;
        const overdue = debtReminders.filter((reminder) => reminder.daysUntilDue < 0).length;
        const upcoming = debtReminders.length - overdue;
        notify(t("{{overdue}} overdue and {{upcoming}} upcoming debt reminders.", { overdue, upcoming }));
        await setSetting("debt_reminder_last_run", today);
      })
      .catch((error) => notify(error instanceof Error ? error.message : t("Debt reminder check failed")));
  }, [debtReminders, notify, ready]);

  useEffect(() => {
    if (!ready || budgetStatuses.length === 0) return;
    const riskyBudgets = budgetStatuses.filter((budget) => budget.usageRatio >= 0.8);
    if (riskyBudgets.length === 0) return;
    const today = localDateKey();
    getSetting("budget_warning_last_run")
      .then(async (lastRun) => {
        if (lastRun === today) return;
        const over = riskyBudgets.filter((budget) => budget.usageRatio >= 1).length;
        notify(t("{{over}} over budget and {{near}} near budget limit.", { over, near: riskyBudgets.length - over }));
        await setSetting("budget_warning_last_run", today);
      })
      .catch((error) => notify(error instanceof Error ? error.message : t("Budget warning check failed")));
  }, [budgetStatuses, notify, ready]);

  const openProfile = () => {
    setProfileDraft(displayName);
    setAvatarDraft(themeController.avatar);
    setProfileOpen(true);
  };

  const changeAvatarDraft = (next: string) => {
    // A photo picked earlier in this session but replaced before saving is never used.
    if (avatarDraft !== themeController.avatar) discardAvatarFile(avatarDraft);
    setAvatarDraft(next);
  };

  const closeProfile = () => {
    if (avatarDraft !== themeController.avatar) discardAvatarFile(avatarDraft);
    setProfileOpen(false);
  };

  const saveProfile = async () => {
    const normalized = profileDraft.trim();
    setBusy(true);
    try {
      await setSetting("displayName", normalized);
      setDisplayName(normalized);
      if (avatarDraft !== themeController.avatar) {
        const previous = themeController.avatar;
        await themeController.setAvatar(avatarDraft);
        discardAvatarFile(previous);
      }
      setProfileOpen(false);
      notify(t("Profile updated."));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Profile save failed"));
    } finally {
      setBusy(false);
    }
  };

  const updateThemeMode = async (mode: ThemeModePreference) => {
    try {
      await themeController.setMode(mode);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Theme save failed"));
    }
  };

  const updateLanguage = async (next: Language) => {
    try {
      await setLanguage(next);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Language save failed"));
    }
  };

  const updateShowDebtCashflow = async (show: boolean) => {
    setShowDebtCashflow(show);
    try {
      await setSetting(SHOW_DEBT_CASHFLOW_SETTING, show ? "1" : "0");
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Change failed"));
    }
  };

  const updateEntryDefaults = async (next: EntryDefaults) => {
    setEntryDefaults(next);
    try {
      await setSetting(ENTRY_DEFAULTS_SETTING, JSON.stringify(next));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Change failed"));
    }
  };

  const updateThemeId = async (id: string) => {
    try {
      await themeController.setThemeId(id);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Theme save failed"));
    }
  };

  const createCategory = async (name: string, icon: AppIcon, defaultReportGroup: ReportGroup) => {
    await upsertCategoryMetadata(name, icon, defaultReportGroup);
    await refresh();
  };

  const toggleAddChooser = () => setAddChooserOpen((open) => !open);

  const parseSmartNoteNow = async () => {
    setSmartParserBusy(true);
    try {
      await setSetting("smartParserSettings", JSON.stringify(smartParserSettings));
      const result = await parseSmartNote(smartNoteText, smartParserSettings, {
        categories,
        accounts: accountBalances.map((account) => account.name),
        defaultAccount: smartParserSettings.defaultAccount,
        // Without its history the parser still works (keywords, then the default).
        history: await loadCategoryIndex().catch(() => undefined),
        defaultCategory: newTransactionCategory(entryDefaults, categories, recent)
      });
      const saved = editingSmartNoteId
        ? null
        : await saveSmartNoteParse(smartNoteText, smartParserSettings, result);
      if (editingSmartNoteId) await updateSmartNoteParse(editingSmartNoteId, smartNoteText, smartParserSettings, result);
      await refreshSmartNotes();
      setSmartNoteText("");
      setEditingSmartNoteId(null);
      const source = result[0]?.source ?? smartParserSettings.provider;
      notify(
        `${t(
          editingSmartNoteId
            ? source === "online" ? "{{count}} smart drafts updated online." : "{{count}} smart drafts updated locally."
            : source === "online" ? "{{count}} smart drafts parsed online." : "{{count}} smart drafts parsed locally.",
          { count: result.length }
        )}${saved && saved.duplicateCount > 0 ? ` ${t("Similar note exists.")}` : ""}`
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Smart note parse failed"));
    } finally {
      setSmartParserBusy(false);
    }
  };

  const useSmartParseDraft = (smartDraft: SmartNoteDraft) => {
    setPendingSmartDraftId(smartDraft.id);
    openCreateFromDraft(transactionInputFromSmartDraft(smartDraft));
  };

  const acceptSmartDraftNow = async (smartDraft: SmartNoteDraft) => {
    setBusy(true);
    try {
      const transactionId = await upsertTransaction(transactionInputFromSmartDraft(smartDraft));
      if (!transactionId) throw new Error(t("Transaction was not created."));
      await markSmartNoteDraftConverted(smartDraft.id, transactionId);
      await Promise.all([refresh(), refreshSmartNotes()]);
      notify(t("Smart draft accepted."), { targetType: "transaction", targetId: transactionId });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot accept smart draft"));
    } finally {
      setBusy(false);
    }
  };

  const acceptSmartDraft = (smartDraft: SmartNoteDraft) => {
    if (smartDraft.duplicateCount === 0) {
      acceptSmartDraftNow(smartDraft);
      return;
    }
    requestConfirmation({
      title: t("Potential duplicate"),
      message: t("{{note}} looks similar to {{count}} existing records. Accept anyway?", { note: smartDraft.payload.note, count: smartDraft.duplicateCount }),
      confirmText: t("Accept"),
      confirmIcon: "check",
      onConfirm: () => acceptSmartDraftNow(smartDraft)
    });
  };

  const requestIgnoreSmartDraft = (smartDraft: SmartNoteDraft) => {
    requestConfirmation({
      title: t("Ignore smart draft?"),
      message: smartDraft.payload.note,
      confirmText: t("Ignore"),
      confirmIcon: "minus-circle",
      onConfirm: async () => {
        try {
          await ignoreSmartNoteDraft(smartDraft.id);
          await refreshSmartNotes();
          notify(t("Smart draft ignored."));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Cannot ignore smart draft"));
        }
      }
    });
  };

  const requestIgnoreSmartNote = (smartNote: SmartNote) => {
    requestConfirmation({
      title: t("Ignore remaining drafts?"),
      message: smartNote.content,
      confirmText: t("Ignore"),
      confirmIcon: "check-done",
      onConfirm: async () => {
        try {
          await ignoreSmartNote(smartNote.id);
          await refreshSmartNotes();
          notify(t("Smart note closed."));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Cannot close smart note"));
        }
      }
    });
  };

  const editSmartNote = (smartNote: SmartNote) => {
    if (smartNote.convertedCount > 0) {
      notify(t("Cannot edit a smart note after drafts were converted."));
      return;
    }
    setEditingSmartNoteId(smartNote.id);
    setSmartNoteText(smartNote.content);
  };

  const cancelSmartNoteEdit = () => {
    setEditingSmartNoteId(null);
    setSmartNoteText("");
  };

  const requestSoftDeleteSmartNote = (smartNote: SmartNote) => {
    requestConfirmation({
      title: t("Delete smart note?"),
      message: t("This only removes the raw note and draft records from the inbox. Converted transactions stay untouched."),
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        try {
          await softDeleteSmartNote(smartNote.id);
          if (editingSmartNoteId === smartNote.id) cancelSmartNoteEdit();
          await refreshSmartNotes();
          notify(t("Smart note deleted."));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Cannot delete smart note"));
        }
      }
    });
  };

  const requestHardDeleteSmartNote = (smartNote: SmartNote) => {
    requestConfirmation({
      title: t("Permanently delete smart note?"),
      message: t("This removes the smart note history permanently. Converted transactions stay untouched."),
      confirmText: t("Delete forever"),
      confirmIcon: "trash-forever",
      destructive: true,
      onConfirm: async () => {
        try {
          await hardDeleteSmartNote(smartNote.id);
          if (editingSmartNoteId === smartNote.id) cancelSmartNoteEdit();
          await refreshSmartNotes();
          notify(t("Smart note permanently deleted."));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Cannot permanently delete smart note"));
        }
      }
    });
  };

  const openTransactionCreate = () => {
    setAddChooserOpen(false);
    setPendingSmartDraftId(null);
    // A new row starts as an expense, with the category and account chosen in Settings.
    const category = newTransactionCategory(entryDefaults, categories, recent);
    openCreate({
      ...(category ? { category } : {}),
      account: newEntryAccount(entryDefaults.transactionAccount, accountNames, TRANSACTION_ACCOUNT_FALLBACK)
    });
  };

  // The widgets' + button opens iomoney://add: start a new transaction.
  const openTransactionCreateRef = useRef(openTransactionCreate);
  openTransactionCreateRef.current = openTransactionCreate;
  useEffect(() => {
    if (!ready) return;
    const handle = (url: string | null) => {
      if (url && url.startsWith(ADD_URI)) openTransactionCreateRef.current();
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const subscription = Linking.addEventListener("url", (event) => handle(event.url));
    return () => subscription.remove();
  }, [ready]);

  // Widgets use the theme's colors and the app's language: redraw them when either changes.
  useEffect(() => {
    if (ready) refreshWidgets();
  }, [ready, themeController.themeId, themeController.mode, language]);

  /** Asks a question with several answers in a bottom sheet; resolves with the chosen key (null = dismissed). */
  const askChoice = (title: string, message: string, options: Array<{ key: string; label: string; icon: IconName; destructive?: boolean }>) =>
    new Promise<string | null>((resolve) => {
      choiceResolver.current?.(null);
      choiceResolver.current = resolve;
      setChoiceSheet({
        title,
        message,
        options: options.map((option) => ({
          ...option,
          onPress: () => {
            choiceResolver.current = null;
            setChoiceSheet(null);
            resolve(option.key);
          }
        }))
      });
    });

  /**
   * Contacts are asked for only when the user taps something that needs them, after our
   * own explanation. When blocked for good, Settings is offered; typing a number by hand
   * always works.
   */
  const ensureContactsAccess = async () => {
    let access = await contactsAccess();
    if (access === "granted") return true;
    if (access === "ask") {
      const answer = await askChoice(
        t("Use your contacts?"),
        t("IOMoney reads the name, phone number, email and photo of the person you pick, to attach them to debts. It stays on this phone and is never sent anywhere."),
        [
          { key: "continue", label: t("Continue"), icon: "check" },
          { key: "no", label: t("Not now"), icon: "close" }
        ]
      );
      if (answer !== "continue") return false;
      access = await requestContactsAccess();
      if (access === "granted") return true;
    }
    if (access === "blocked") {
      const answer = await askChoice(t("Contacts are turned off"), t("Allow Contacts for IOMoney in the phone's Settings. You can still type phone numbers by hand."), [
        { key: "settings", label: t("Open Settings"), icon: "settings" }
      ]);
      if (answer === "settings") Linking.openSettings();
      return false;
    }
    notify(t("You can still type phone numbers by hand."));
    return false;
  };

  /** Every read of a contact saves a fresh photo copy: drop the ones nobody uses any more. */
  const tidyContactPhotos = () => {
    listAvatarUrisInUse()
      .then(pruneContactPhotos)
      .catch(() => undefined);
  };

  /** Links a picked contact to a person, offering a merge when the contact belongs to someone else. */
  const linkContactTo = async (personId: number, contact: ContactSnapshot): Promise<number> => {
    try {
      await linkContact(personId, contact);
      return personId;
    } catch (error) {
      if (!(error instanceof ContactLinkedElsewhereError)) throw error;
      const person = counterparties.find((item) => item.id === personId);
      const answer = await askChoice(
        t("Already linked to {{name}}", { name: error.other.name }),
        t("This contact is already linked to {{other}}. Merge {{person}} into {{other}}?", { other: error.other.name, person: person?.name ?? t("this person") }),
        [{ key: "merge", label: t("Merge into {{name}}", { name: error.other.name }), icon: "swap" }]
      );
      if (answer !== "merge") return personId;
      await mergePeople(personId, error.other.id);
      return error.other.id;
    }
  };

  /** Opens a person's contact page (from Contacts, a Debts person row or a debt's details). */
  const openPerson = async (personId: number) => {
    setPersonSheetId(personId);
    scrollOffsets.current.contact = 0;
    navigate("contact");
    setPersonContact(null);
    const person = counterparties.find((item) => item.id === personId);
    if (!person?.contactId || (await contactsAccess()) !== "granted") return;
    // Latest phone / email / photo from the address book (never the name).
    const contact = await readContact(person.contactId).catch(() => null);
    const stillThere = await refreshFromContact(personId, contact, person.phone);
    if (!stillThere) notify(t("This contact is no longer in your address book. Saved details are kept."));
    setPersonContact(contact);
    await refresh();
    tidyContactPhotos();
  };

  const linkPersonContact = async (person: Counterparty) => {
    if (!(await ensureContactsAccess())) return;
    const contact = await pickContact();
    if (!contact) return;
    const id = await linkContactTo(person.id, contact);
    await refresh();
    setPersonContact(contact);
    if (id !== person.id) setPersonSheetId(id);
    tidyContactPhotos();
    notify(t("Contact linked."));
  };

  const openReminder = async (personId: number) => {
    const person = counterparties.find((item) => item.id === personId);
    if (person?.contactId && (await contactsAccess()) === "granted") {
      const contact = await readContact(person.contactId).catch(() => null);
      await refreshFromContact(personId, contact, person.phone);
      await refresh();
      tidyContactPhotos();
    }
    setReminderPersonId(personId);
  };

  const mergePerson = async (from: Counterparty, into: Counterparty) => {
    try {
      await mergePeople(from.id, into.id);
      // The merged person is gone: show the one they were merged into.
      setPersonSheetId(into.id);
      await refresh();
      const undo = (await listUndoItems())[0];
      showUndo({
        id: Date.now(),
        message: t("Merged {{from}} into {{into}}.", { from: from.name, into: into.name }),
        onUndo: async () => {
          if (undo) await undoMaintenanceItem(undo.id);
          await refresh();
        }
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Merge failed"));
    }
  };

  /** Undo for closing or deleting an account: it comes back as it was, with its wallet links. */
  const showAccountUndo = (account: AccountBalance, change: AccountChange, message: string) =>
    showUndo({
      id: Date.now(),
      message,
      onUndo: async () => {
        await undoAccountChange(account.id, change);
        await refresh();
      }
    });

  /** "From contacts" in the debt form: the person is matched or created, then chosen. */
  const pickDebtPersonFromContacts = async () => {
    if (!(await ensureContactsAccess())) return;
    const contact = await pickContact();
    if (!contact) return;
    const match = matchContact(contact, counterparties);
    const personId = match.status === "sure" ? await linkContactTo(match.counterparty.id, contact) : await createPersonFromContact(contact);
    await refresh();
    tidyContactPhotos();
    setDebtDraft((current) => (current ? { ...current, counterpartyId: personId, newCounterpartyName: "" } : current));
  };

  const importContacts = async (choices: ImportChoice[]) => {
    setBusy(true);
    let linked = 0;
    let created = 0;
    try {
      for (const choice of choices) {
        const full = (await readContact(choice.contact.id).catch(() => null)) ?? choice.contact;
        if (choice.targetId) {
          try {
            await linkContact(choice.targetId, full);
            linked += 1;
          } catch {
            // Already linked elsewhere: leave it for the person sheet's merge.
          }
        } else {
          await createPersonFromContact(full);
          created += 1;
        }
      }
      await refresh();
      tidyContactPhotos();
      notify(t("Linked {{linked}}, added {{count}} people.", { linked, count: created }));
    } finally {
      setBusy(false);
    }
  };

  const refreshAllContacts = async () => {
    if (!(await ensureContactsAccess())) return;
    setBusy(true);
    try {
      const people = await listLinkedPeople();
      let gone = 0;
      for (const person of people) {
        const contact = await readContact(person.contactId!).catch(() => null);
        if (!(await refreshFromContact(person.id, contact, person.phone))) gone += 1;
      }
      await refresh();
      tidyContactPhotos();
      notify(gone > 0 ? t("Refreshed {{count}} people, {{gone}} no longer in contacts.", { count: people.length - gone, gone }) : t("Refreshed {{count}} people.", { count: people.length - gone }));
    } finally {
      setBusy(false);
    }
  };

  const requestClearContactData = () => {
    requestConfirmation({
      title: t("Clear contact data?"),
      message: t("Phone numbers, emails, photos and contact links of every person are removed. People and debts stay."),
      confirmText: t("Clear"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        const photos = await clearContactData();
        photos.forEach(deletePhoto);
        await refresh();
        notify(t("Contact data cleared."));
      }
    });
  };

  const openDebtCreate = (prefill: Partial<DebtDraft> = {}, focusAmount = false) => {
    const today = todayCsvDate();
    setAddChooserOpen(false);
    setEditingDebt(null);
    setDebtFormFocusAmount(focusAmount);
    setDebtFormKey((key) => key + 1);
    setDebtDraft({
      counterpartyId: null,
      newCounterpartyName: "",
      newCounterpartyType: "person",
      // Which way, money moved or not, and the account: as chosen in Settings.
      direction: entryDefaults.debtDirection,
      kind: entryDefaults.debtKind,
      amount: 0,
      category: "",
      account: newEntryAccount(entryDefaults.debtAccount, accountNames, accountNames[0] ?? "Cash"),
      date: today,
      dueDate: "",
      note: "",
      ...prefill
    });
  };

  /** "+" on a person: only who is filled in; the rest are the defaults chosen in Settings. */
  const openDebtCreateForPerson = (counterpartyId: number) => {
    const person = counterparties.find((item) => item.id === counterpartyId);
    openDebtCreate({ counterpartyId, newCounterpartyType: person?.type ?? "person" }, true);
  };

  const duplicateDebt = (debt: DebtSummary) => {
    openDebtCreate(
      {
        counterpartyId: debt.counterpartyId,
        newCounterpartyType: debt.counterpartyType,
        direction: debt.direction,
        kind: debt.kind,
        amount: debt.principal,
        category: debt.category ?? "",
        account: debt.account ?? accountBalances[0]?.name ?? "Cash",
        note: debt.note,
        amountUncertain: Boolean(debt.amountUncertain)
      },
      false
    );
  };

  const saveDebtDraftAndAddAnother = async () => {
    if (!debtDraft || editingDebt || debtDraft.split) return;
    setBusy(true);
    try {
      await createDebt(debtDraft);
      await refresh();
      notify(t("Debt added."));
      // Same person, same way, same kind: only the amount and note are new.
      setDebtDraft({ ...debtDraft, amount: 0, note: "", dueDate: "", date: todayCsvDate() });
      setDebtFormFocusAmount(true);
      setDebtFormKey((key) => key + 1);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Debt save failed"));
    } finally {
      setBusy(false);
    }
  };

  /** Pays what is left of the given debts (one payment each), then offers Undo for a few seconds. */
  const confirmQuickSettle = async (date: string, account: string) => {
    if (quickSettle) await settleDebts(quickSettle, date, account);
  };

  // The open settle, for a "Transferred?" answered later: it settles only if this settle is still open.
  const quickSettleNow = useRef<QuickSettleTarget | null>(null);
  quickSettleNow.current = quickSettle;

  const settleDebts = async (target: QuickSettleTarget, date: string, account: string) => {
    setBusy(true);
    const paymentIds: number[] = [];
    try {
      for (const debt of target.debts) {
        if (debt.remainingAmount <= 0) continue;
        paymentIds.push(await recordDebtPayment({ debtId: debt.id, amount: debt.remainingAmount, date, note: "", account }));
      }
      setQuickSettle(null);
      await refresh();
      const total = target.debts.reduce((sum, debt) => sum + debt.remainingAmount, 0);
      showUndo({
        id: Date.now(),
        message: target.debts.length === 1 ? t("Settled {{amount}} with {{name}}.", { amount: formatVnd(total), name: target.personName }) : t("Settled {{count}} debts with {{name}}.", { count: target.debts.length, name: target.personName }),
        onUndo: async () => {
          await deleteDebtPayments(paymentIds);
          await refresh();
          notify(t("Settlement undone."));
        }
      }, target.debts.length === 1 ? { targetType: "debt", targetId: target.debts[0].id } : undefined);
    } catch (error) {
      // Some payments may have gone through: show them as they are now.
      await refresh();
      notify(error instanceof Error ? error.message : t("Settle failed"));
    } finally {
      setBusy(false);
    }
  };

  const saveDebtDraft = async () => {
    if (!debtDraft) return;
    setBusy(true);
    try {
      // "Edit group": every debt of the split at once.
      const groupEdited = !editingDebt && debtDraft.split?.edit ? (await updateDebtGroup(debtDraft)).debtIds.length : 0;
      const splitCount = !editingDebt && !groupEdited && debtDraft.split ? (await createDebtGroup(debtDraft)).debtIds.length : 0;
      if (editingDebt) await updateDebt(editingDebt.id, debtDraft);
      else if (!splitCount && !groupEdited) await createDebt(debtDraft);
      setDebtDraft(null);
      setEditingDebt(null);
      await refresh();
      notify(
        editingDebt ? t("Debt updated.") : groupEdited ? t("Split updated.") : splitCount ? t("Split between {{count}} people.", { count: splitCount }) : t("Debt added."),
        editingDebt ? { targetType: "debt", targetId: editingDebt.id } : undefined
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Debt save failed"));
    } finally {
      setBusy(false);
    }
  };

  const openDebtEdit = (debt: DebtSummary) => {
    setEditingDebt(debt);
    setDebtDraft({
      counterpartyId: debt.counterpartyId,
      newCounterpartyName: "",
      newCounterpartyType: debt.counterpartyType,
      direction: debt.direction,
      kind: debt.kind,
      amount: debt.principal,
      category: debt.category ?? "",
      account: debt.account ?? accountBalances[0]?.name ?? "Cash",
      date: debt.date,
      dueDate: debt.dueDate,
      note: debt.note,
      amountUncertain: Boolean(debt.amountUncertain)
    });
  };

  /** "Edit group" on a split: its people, parts, total and details in the editor, saved together. */
  const openDebtGroupEdit = async (groupDebts: DebtSummary[]) => {
    const first = groupDebts[0];
    if (!first?.groupId) return;
    try {
      const loaded = await loadSplitEdit(first.groupId);
      if (!loaded) return notify(t("Debt not found."));
      const { split, total } = splitDraftForEdit(loaded.edit, first.direction, loaded.myCategory);
      setEditingDebt(null);
      setDebtFormFocusAmount(false);
      setDebtFormKey((key) => key + 1);
      setDebtDraft({
        counterpartyId: null,
        newCounterpartyName: "",
        newCounterpartyType: "person",
        direction: first.direction,
        kind: first.kind,
        amount: total,
        category: first.category ?? "",
        account: first.account ?? accountBalances[0]?.name ?? "Cash",
        date: first.date,
        dueDate: first.dueDate,
        note: first.note,
        split
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Debt not found."));
    }
  };

  const requestDeleteDebts = (targetDebts: DebtSummary[]) => {
    if (targetDebts.length === 0) return;
    const ids = targetDebts.map((debt) => debt.id);
    // Says what goes: how many debts (whose, for one) and that their payments go with them.
    const title =
      targetDebts.length === 1
        ? t("Delete the debt with {{name}}?", { name: targetDebts[0].counterpartyName })
        : t("Delete {{count}} debts?", { count: targetDebts.length });
    const paymentCount = targetDebts.reduce((sum, debt) => sum + debt.paymentCount, 0);
    const paymentsGo = paymentCount > 0 ? t("Their payments ({{count}}) are deleted too.", { count: paymentCount }) : "";
    const run = async (deleteLedgerRows: boolean) => {
      setChoiceSheet(null);
      setBusy(true);
      try {
        for (const id of ids) await deleteDebt(id, deleteLedgerRows);
        await refresh();
        await refreshMaintenance();
        notify(t("{{count}} debts deleted.", { count: targetDebts.length }));
      } catch (error) {
        notify(error instanceof Error ? error.message : t("Debt delete failed"));
      } finally {
        setBusy(false);
      }
    };
    const hasLedgerRows = targetDebts.some((debt) => debt.kind === "cash" || debt.paymentCount > 0);
    if (!hasLedgerRows) {
      requestConfirmation({
        title,
        message: [paymentsGo, t("Everything goes to Trash, where you can restore it.")].filter(Boolean).join(" "),
        confirmText: t("Delete {{count}} debts", { count: targetDebts.length }),
        confirmIcon: "trash",
        destructive: true,
        onConfirm: () => run(false)
      });
      return;
    }
    setChoiceSheet({
      title,
      message: [paymentsGo, t("The money is already in your ledger. Keep those rows (your balances stay as they are), or delete them too?")].filter(Boolean).join(" "),
      options: [
        { label: t("Delete debt, keep ledger rows"), icon: "trash", onPress: () => run(false) },
        { label: t("Delete debt and its ledger rows"), icon: "trash-forever", destructive: true, onPress: () => run(true) }
      ]
    });
  };

  const openDebtPayment = (debt: DebtSummary) => {
    const nextDraft = {
      debtId: debt.id,
      amount: 0,
      date: todayCsvDate(),
      note: "",
      account: lastPaymentAccount(debt) ?? debt.account ?? accountBalances[0]?.name ?? "Cash"
    };
    setDebtPaymentDraft(nextDraft);
    setDebtPaymentBaseline(nextDraft);
  };

  const openDebtPaymentEdit = (payment: DebtPaymentDraft) => {
    const nextDraft = { ...payment };
    setDebtPaymentDraft(nextDraft);
    setDebtPaymentBaseline(nextDraft);
  };

  /** Opens the People tab on Debts or Contacts. Debt sheets live in the Debts view, so flows that open one use "debts". */
  const showPeople = (view: PeopleView) => {
    const route = peopleRoute(view);
    setPeopleView(route.view);
    navigate(route.tab);
  };

  const openLedgerEntry = (transaction: Transaction) => {
    if (transaction.debtId) {
      const debt = debts.find((item) => item.id === transaction.debtId);
      if (debt) {
        showPeople("debts");
        openDebtPayment(debt);
        setUndoToast(null);
        notify(t("Edit this in Debts; the opening row follows the debt."));
        return;
      }
    }
    if (transaction.debtPaymentId) {
      const payment = debtPayments.find((item) => item.id === transaction.debtPaymentId);
      if (payment) {
        showPeople("debts");
        openDebtPaymentEdit(payment);
        return;
      }
    }
    setSelectedTransaction(transaction);
  };

  const openTransactionEdit = (transaction: Transaction) => {
    setPendingSmartDraftId(null);
    if (transaction.debtPaymentId) {
      const payment = debtPayments.find((item) => item.id === transaction.debtPaymentId);
      setSelectedTransaction(null);
      if (payment) {
        showPeople("debts");
        openDebtPaymentEdit(payment);
      } else notify(t("This row is a debt payment. Edit it from Debts."));
      return;
    }
    if (transaction.debtId) {
      const debt = debts.find((item) => item.id === transaction.debtId);
      setSelectedTransaction(null);
      if (debt) {
        showPeople("debts");
        openDebtEdit(debt);
      } else notify(t("This row opened a debt. Edit it from Debts."));
      return;
    }
    if (transaction.transferId) {
      openTransferEdit(transaction.transferId);
      return;
    }
    openEdit(transaction);
  };

  const openTransferCreate = () => {
    setAddChooserOpen(false);
    const names = accountBalances.map((account) => account.name);
    setTransferDraft({
      transferId: null,
      fromAccount: names[0] ?? "Cash",
      toAccount: names[1] ?? "",
      amount: 0,
      date: todayCsvDate(),
      note: ""
    });
  };

  const openTransferEdit = (transferId: string) => {
    setSelectedTransaction(null);
    getTransferDraft(transferId)
      .then((loaded) => {
        if (!loaded) {
          notify(t("This transfer is missing one of its two rows."));
          return;
        }
        setTransferDraft(loaded);
      })
      .catch((error) => notify(error instanceof Error ? error.message : t("Cannot open transfer")));
  };

  const saveTransferDraft = async () => {
    if (!transferDraft) return;
    setBusy(true);
    try {
      if (transferDraft.transferId) await updateTransfer(transferDraft);
      else await createTransfer(transferDraft);
      setTransferDraft(null);
      await refresh();
      notify(transferDraft.transferId ? t("Transfer updated.") : t("Transfer saved."));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Transfer save failed"));
    } finally {
      setBusy(false);
    }
  };

  const deleteTransferDraft = () => {
    if (!transferDraft?.transferId) return;
    const transferId = transferDraft.transferId;
    requestConfirmation({
      title: t("Delete transfer"),
      message: t("Both rows of this transfer go to Trash."),
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        setTransferDraft(null);
        await deleteTransfer(transferId);
        await refresh();
        notify(t("Transfer deleted."));
      }
    });
  };

  const closeDebtPayment = () => {
    setDebtPaymentDraft(null);
    setDebtPaymentBaseline(null);
  };

  const requestCloseDebtPayment = () => {
    if (!debtPaymentDraft || !isDebtPaymentDirty(debtPaymentDraft, debtPaymentBaseline)) {
      closeDebtPayment();
      return;
    }
    requestConfirmation({
      title: t("Discard payment changes?"),
      message: t("This debt payment has unsaved changes."),
      confirmText: t("Discard"),
      cancelText: t("Keep editing"),
      destructive: true,
      onConfirm: closeDebtPayment
    });
  };

  const saveDebtPayment = async (overpayment?: OverpaymentChoice) => {
    if (!debtPaymentDraft) return;
    setBusy(true);
    try {
      const editingPayment = Boolean(debtPaymentDraft.id);
      await recordDebtPayment(debtPaymentDraft, overpayment);
      setChoiceSheet(null);
      closeDebtPayment();
      await refresh();
      notify(editingPayment ? t("Debt payment updated.") : t("Debt payment recorded."), { targetType: "debt", targetId: debtPaymentDraft.debtId });
    } catch (error) {
      if (error instanceof OverpaymentError) {
        const debt = debts.find((item) => item.id === debtPaymentDraft.debtId);
        const theyOwe = debt?.direction === "they_owe_me";
        setChoiceSheet({
          title: t("That is {{amount}} more than what is left", { amount: formatVnd(error.extra) }),
          message: t("Only {{remaining}} is still owed. What is the extra {{extra}}?", { remaining: formatVnd(error.remaining), extra: formatVnd(error.extra) }),
          options: [
            {
              label: theyOwe ? t("A new debt: now I owe them the extra") : t("A new loan: now they owe me the extra"),
              icon: "debt",
              onPress: () => saveDebtPayment("new_debt")
            },
            {
              label: theyOwe ? t("Extra income on top") : t("Extra spending on top"),
              icon: theyOwe ? "arrow-down-circle" : "arrow-up-circle",
              onPress: () => saveDebtPayment("extra_flow")
            },
            { label: t("Only record {{amount}}", { amount: formatVnd(error.remaining) }), icon: "check", onPress: () => saveDebtPayment("drop") }
          ]
        });
        return;
      }
      notify(error instanceof Error ? error.message : t("Payment save failed"));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Pay by QR with an amount and note. `debt` null: the person's oldest open debt to them, if any.
   * `amount`: a part payment instead of what is left; `launch`: open this banking app at once;
   * `settle`: paying the open settle (see quickPayRecording).
   */
  const openQuickPay = (
    code: PaymentQrCode,
    counterpartyId: number,
    debt: DebtSummary | null = debtToPay(debts, counterpartyId),
    options: { amount?: number; launch?: BankApp; settle?: QuickPayTarget["settle"] } = {}
  ) => {
    const person = counterparties.find((item) => item.id === counterpartyId);
    const personName = person ? personLabel(person, nameDisambiguators(counterparties)) : debt?.counterpartyName ?? "";
    // Experimental: a code the bank's notification can be recognised by (only with access to read it).
    const payCode = quickPayWantsPayCode({ debt, settle: options.settle }) && notifyPayActive && notifyPayHasAccess() ? newPayCode() : null;
    setQuickPay({ code, personName, toName: person?.name ?? debt?.counterpartyName ?? "", debt, payCode, amount: options.amount, launch: options.launch, settle: options.settle });
  };

  /**
   * Ask to be paid back with a QR for one of my accounts. Without any account yet, My receiving
   * accounts opens to add one first; the request then opens where it was asked from.
   */
  const openRequest = async (base: Omit<RequestQrTarget, "payCode">) => {
    if (base.owed <= 0) return;
    // With notification reading on and allowed: a code in the transfer note, so the money coming in can be noticed.
    const payCode = notifyPayActive && notifyPayHasAccess() ? await newRequestCode(base).catch(() => null) : null;
    const target: RequestQrTarget = { ...base, payCode };
    if (myAccounts.length > 0) {
      setRequestQr(target);
      return;
    }
    setPendingRequest(target);
    navigate("myAccounts");
  };

  /** A code for a request, none of the codes kept now, saved with what is asked; the listener then looks for it. */
  const newRequestCode = async (base: Omit<RequestQrTarget, "payCode">) => {
    const code = newUniquePayCode(await listPayCodesInUse());
    await saveRequestCode({ code, debtId: base.debtId, counterpartyId: base.counterpartyId, amount: base.owed, note: requestNote(base.toName) });
    await syncPayCodes();
    return code;
  };

  /** The open request's code now stands for this amount and note. */
  const saveRequestCodeFor = async (amount: number, note: string) => {
    const target = requestQr;
    if (!target?.payCode) return;
    try {
      await saveRequestCode({ code: target.payCode, debtId: target.debtId, counterpartyId: target.counterpartyId, amount, note });
    } catch {
      // Without its record the code is only ignored when the money comes in.
    }
  };

  const refreshRequestMatches = async () => setRequestMatches(await listRequestMatches());

  /** The first money that came in for a request, as the prompt shows it. */
  const requestPrompt = useMemo<RequestPaidPrompt | null>(() => {
    const match = requestMatches[0];
    if (!match) return null;
    const person = counterparties.find((item) => item.id === match.counterpartyId);
    return {
      code: match.code,
      personName: person ? personLabel(person, nameDisambiguators(counterparties)) : "",
      amount: match.amount,
      expected: match.expected,
      owed: repaymentParts(debts, match.counterpartyId, match.debtId, 0).owed,
      matchedAt: match.matchedAt
    };
  }, [requestMatches, counterparties, debts]);

  /** Records the money that came in as payments back (oldest debt first for a request over everything owed), with Undo. */
  const recordRequestPaid = async (amount: number) => {
    const match = requestMatches[0];
    const prompt = requestPrompt;
    if (!match || !prompt) return;
    const { parts, left } = repaymentParts(debts, match.counterpartyId, match.debtId, amount);
    if (left > 0 || parts.length === 0) return;
    setBusy(true);
    const recorded: number[] = [];
    try {
      for (const part of parts) {
        const debt = debts.find((item) => item.id === part.debtId);
        if (!debt) throw new Error("debt not found");
        recorded.push(await recordDebtPayment({ debtId: part.debtId, amount: part.amount, date: todayCsvDate(), note: match.note, account: paymentAccountFor(debt) }));
      }
    } catch (error) {
      // All or nothing: what was recorded before the error is taken back.
      if (recorded.length) await deleteDebtPayments(recorded).catch(() => undefined);
      setBusy(false);
      notify(error instanceof Error ? error.message : t("Payment save failed"));
      return;
    }
    await dropRequestCode(match.code).catch(() => undefined);
    await refreshRequestMatches().catch(() => undefined);
    await refresh();
    setBusy(false);
    showUndo({
      id: Date.now(),
      message: t("Recorded {{amount}} from {{name}}.", { amount: formatVnd(amount), name: prompt.personName }),
      onUndo: async () => {
        await deleteDebtPayments(recorded);
        await refresh();
        notify(t("Payment undone."));
      }
    }, { targetType: "debt", targetId: parts[0].debtId });
  };

  const skipRequestPaid = async () => {
    const match = requestMatches[0];
    if (!match) return;
    await dropRequestCode(match.code).catch(() => undefined);
    await refreshRequestMatches().catch(() => undefined);
  };

  // -------------------------------------------------------------------------
  // Subscriptions
  // -------------------------------------------------------------------------

  const refreshSubscriptions = async () => {
    const [items, payments, members, links, rates] = await Promise.all([listSubscriptions(), listSubscriptionPayments(), listSubscriptionMembers(), listShareDebts(), getSubscriptionRates()]);
    setSubscriptionRates(rates);
    setSubscriptions(items);
    subscriptionsRef.current = items;
    setSubscriptionPayments(payments);
    setSubscriptionMembers(members);
    setShareDebts(links);
  };

  /**
   * Brings subscriptions up to today: statuses as dates pass, renewals found in the ledger linked,
   * then one bell notification per renewal to answer or trial about to end. Never adds a ledger row.
   */
  const subscriptionUpkeep = () => {
    // One run at a time: each is a write transaction.
    // (Transactions themselves are queued in data/database.ts: no retry is needed here.)
    const run = upkeepQueue.current.then(subscriptionUpkeepNow, subscriptionUpkeepNow);
    upkeepQueue.current = run.catch(() => undefined);
    return run;
  };
  const subscriptionUpkeepNow = async () => {
    try {
      // "Paid" pressed on bill notices first: those due dates are settled before anything else looks.
      const billsPaid = await settleBillActions().catch(() => 0);
      if (billsPaid > 0) await refresh();
      const result = await runSubscriptionUpkeep();
      await notifySubscriptions();
      // Cards that expire or were closed while plans are still charged to them: once each, in the bell.
      await Promise.all([listAccountBalances(), listSubscriptions()])
        .then(([accounts, plans]) => notifyCardWarnings(cardWarnings(accounts, plans, dateOf(new Date())), (warning) => `${cardWarningTitle(warning)}: ${cardWarningPlans(warning)}`))
        .catch(() => undefined);
      await refreshNotifications();
      // Members' parts of renewals found in the ledger are new debts.
      if (result.debts > 0) await refresh();
      if (result.linked.length === 1) notify(t("{{name}}'s renewal was found in your ledger and linked.", { name: result.linked[0].name }));
      else if (result.linked.length > 1) notify(t("{{count}} renewals were found in your ledger and linked.", { count: result.linked.length }));
    } finally {
      // The list is shown even when upkeep could not run (it runs again on the next change or return).
      await refreshSubscriptions();
      // The listener's merchant words follow the renewals.
      await syncPayCodes().catch(() => undefined);
      // Bills' next reminders, to the phone's alarms.
      await syncBillReminders().catch(() => undefined);
    }
  };

  const openSubscriptions = () => navigate("subscriptions");

  const saveSubscriptionDraft = async (draft: SubscriptionDraft): Promise<string | null> => {
    setBusy(true);
    try {
      if (editingSubscriptionId) await updateSubscription(editingSubscriptionId, draft);
      else await createSubscription(draft);
      setEditingSubscriptionId(undefined);
      await subscriptionUpkeep();
      if (draft.kind === "bill") {
        // A bill reminds on the phone: the permission is asked here (never when the app opens), and
        // the background task keeps its reminders up to date.
        void askToShowNotices().catch(() => undefined);
        void syncBackgroundWork();
      }
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : t("Could not save.");
    } finally {
      setBusy(false);
    }
  };

  /** Runs a change that returns the state before, then offers Undo. */
  const changeSubscription = async (run: () => Promise<SubscriptionState>, message: string) => {
    setBusy(true);
    try {
      const before = await run();
      await subscriptionUpkeep();
      showUndo({
        id: Date.now(),
        message,
        onUndo: async () => {
          await restoreSubscriptionState(before);
          await refreshSubscriptions();
        }
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Could not save."));
    } finally {
      setBusy(false);
    }
  };

  const recordDueRenewal = async (item: Subscription, amount: number, account: string) => {
    setBusy(true);
    try {
      const record = await recordRenewal(item.id, { amount, account });
      setDueSubscriptionId(null);
      await refresh();
      await refreshSubscriptions();
      showUndo({
        id: Date.now(),
        message: t("Recorded {{amount}} for {{name}}.", { amount: formatVnd(amount), name: item.name }),
        onUndo: async () => {
          await undoRenewal(record);
          await refresh();
          await refreshSubscriptions();
        }
      }, { targetType: "subscription", targetId: item.id });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Payment save failed"));
    } finally {
      setBusy(false);
    }
  };

  /** The amount of a bill closed from its reminder: recorded on its due date, or not recorded at all. */
  const answerBillConfirm = async (amount: number | null, account: string, billId = confirmBillId) => {
    const item = findSubscription(billId);
    setConfirmBillId(null);
    if (!item) return;
    setBusy(true);
    try {
      if (amount === null) await dismissBillConfirm(item.id);
      else await confirmBillPayment(item.id, { amount, account });
      await refresh();
      await refreshSubscriptions();
      if (amount !== null) notify(t("Recorded {{amount}} for {{name}}.", { amount: formatVnd(amount), name: item.name }));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Payment save failed"));
    } finally {
      setBusy(false);
    }
  };

  const saveMembers = async (members: MemberDraft[], autoDebts: boolean): Promise<string | null> => {
    const item = findSubscription(sharingSubscriptionId);
    if (!item) return null;
    setBusy(true);
    try {
      await saveSubscriptionMembers(item.id, members, autoDebts);
      setSharingSubscriptionId(null);
      await refreshSubscriptions();
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : t("Could not save.");
    } finally {
      setBusy(false);
    }
  };

  /** A request QR for a member's part: what is left of its debt, or their part when no debt was made. */
  const requestShare = (row: ReturnType<typeof memberStatuses>[number]) => {
    if (row.status.kind === "owes") {
      h.requestForDebt(row.status.debt);
      return;
    }
    const person = counterparties.find((item) => item.uid === row.member.counterpartyUid);
    if (person) h.requestForPerson(person, row.share);
  };

  /** Turning reminders on asks to show notifications; refused, the switch stays off and Settings says where to allow them. */
  const changeSubscriptionReminders = async (on: boolean) => {
    if (on) {
      const answer = await askToShowNotices().catch(() => "denied" as const);
      if (answer !== "granted") {
        setSubscriptionRemindersState(false);
        setRemindersBlocked(true);
        return;
      }
    }
    setRemindersBlocked(false);
    setSubscriptionRemindersState(on);
    await setSubscriptionReminders(on).catch(() => undefined);
    await syncBackgroundWork();
  };

  /** Asks before a tapped download (DownloadConfirmSheet); "Don't ask again" is saved like the Settings switch. */
  const askDownload = (question: DownloadQuestion, what: string) => new Promise<boolean>((resolve) => setDownloadAsk({ question, what, resolve }));
  const answerDownload = (download: boolean, dontAskAgain: boolean) => {
    const asked = downloadAsk;
    setDownloadAsk(null);
    if (dontAskAgain) {
      const next = { ...downloadSettings, askOnMobile: false };
      setDownloadSettingsState(next);
      void saveDownloadSettings(next).catch(() => undefined);
    }
    asked?.resolve(download);
  };
  /** A pack check's result on screen: new icons, and what Settings says about the pack. */
  const applyPackCheck = (result: Awaited<ReturnType<typeof checkIconPack>>) => {
    if (result.kind === "updated") setPackIcons(result.pack.icons);
    if (result.meta) setPackMetaState(result.meta);
  };

  /** Off: no network call for rates at all; the last fetched rates stay as they are. */
  const changeAutoRates = async (on: boolean) => {
    setAutoRatesState(on);
    await setAutoRates(on).catch(() => undefined);
    if (on) setFetchedRates(await refreshExchangeRates(undefined, () => mayDownloadAutomatically(RATES_BYTES)).catch(() => null));
  };

  /** From the quick pay notice setting: asks to show notifications, or opens the phone's settings when it no longer asks. */
  const allowNotices = async () => {
    const answer = await askToShowNotices().catch(() => "blocked" as const);
    if (answer === "blocked") await Linking.openSettings().catch(() => undefined);
  };

  const deleteSubscriptionAsked = (item: Subscription) =>
    requestConfirmation({
      title: t("Delete {{name}}?", { name: item.name }),
      message: t("It goes to Trash, with its payment history. Ledger entries stay. You can undo it."),
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        await deleteSubscription(item.id);
        await refreshSubscriptions();
        showUndo({
          id: Date.now(),
          message: t("Deleted {{name}}", { name: item.name }),
          onUndo: async () => {
            await restoreSubscription(item.id);
            await refreshSubscriptions();
          }
        });
      }
    });

  /** Back from My receiving accounts: to where it was opened from (a waiting request is dropped). */
  const leaveMyAccounts = () => {
    if (pendingRequest) setPendingRequest(null);
    goBack();
  };

  /** From the settle sheet: pay what the settle pays, by QR or in a banking app; "Transferred" then settles. */
  const openSettlePay = (code: PaymentQrCode, options: { launch?: BankApp; date: string; account: string }) => {
    const target = quickSettle;
    const amount = target ? settlePayAmount(target.debts) : 0;
    const counterpartyId = target?.debts[0]?.counterpartyId;
    if (!target || amount <= 0 || counterpartyId === undefined) return;
    openQuickPay(code, counterpartyId, debtToPay(target.debts, counterpartyId), { amount, launch: options.launch, settle: { amount, date: options.date, account: options.account } });
  };

  /** The open quick pay's code now stands for this amount and note. */
  const savePayCodeFor = async (amount: number, note: string) => {
    const target = quickPay;
    if (!target?.payCode || !target.debt) return;
    try {
      await savePayCode({ code: target.payCode, debtId: target.debt.id, counterpartyId: target.debt.counterpartyId, amount, note, account: paymentAccountFor(target.debt) });
      await syncPayCodes();
    } catch {
      // Without its record the code is only ignored; the "Transferred?" question still works.
    }
  };

  /** The listener looks only for codes still waiting, and for none while the feature is off. */
  const syncPayCodes = async () => {
    if (!notifyPayAvailable) return;
    // Quick pays' codes (money going out) and requests' (money coming in): the listener looks for both alike.
    setNotifyPayCodes(notifyPayEnabledRef.current ? [...(await listPendingPayCodes()), ...(await listWaitingRequestCodes())] : []);
    // Subscriptions' merchant words, only around their renewals (until the end of the last day).
    setNotifyPayKeywords(
      notifyPayEnabledRef.current
        ? waitingKeywords(subscriptionsRef.current, dateOf(new Date())).map((item) => ({ keyword: item.keyword, until: endOfDay(item.until) }))
        : []
    );
  };

  const payMatchQueue = useRef<Promise<void>>(Promise.resolve());
  /** Applies bank notifications that held a waiting code, one at a time. */
  const processPayMatches = () => {
    payMatchQueue.current = payMatchQueue.current
      .then(async () => {
        const matches = takeNotifyPayMatches();
        for (const match of matches) {
          // Money coming in for a request: only remembered, the user is asked (never recorded here).
          const incoming = await takeRequestMatch(match.text).catch(() => null);
          if (incoming) {
            showRequestMatch(incoming);
            continue;
          }
          const result = await applyPayCodeMatch(match.text).catch(() => null);
          if (result) {
            await showPayMatch(result);
            continue;
          }
          // A subscription's charge (a merchant word near its renewal): asked about, never recorded here.
          const charged = matchMerchantText(match.text, subscriptions, dateOf(new Date()));
          if (charged) showMerchantMatch(charged, parseNotificationAmount(match.text));
        }
        if (matches.length) await syncPayCodes();
        // Also matches from earlier, not answered yet (the app was closed, or the notice was tapped).
        await refreshRequestMatches();
      })
      .catch(() => undefined);
    return payMatchQueue.current;
  };

  /** A bank notification looks like a subscription's charge: its renewal is asked about with that amount. */
  const showMerchantMatch = (item: Subscription, amount: number | null) => {
    setDueCharged(amount);
    setDueSubscriptionId(item.id);
    if (AppState.currentState === "active") return;
    postNotifyPayNotice("IOMoney", t("{{name}} may have been charged. Open IOMoney to record it.", { name: item.name }));
  };

  /** A request's money came in: the request sheet closes, and outside the app a notice says so. */
  const showRequestMatch = (match: RequestMatch) => {
    setRequestQr((open) => (open?.payCode === match.code ? null : open));
    if (AppState.currentState === "active") return;
    const person = counterparties.find((item) => item.id === match.counterpartyId);
    const name = person ? personLabel(person, nameDisambiguators(counterparties)) : "";
    postNotifyPayNotice("IOMoney", t("{{name}} may have paid you {{amount}}. Open IOMoney to record it.", { name, amount: formatVnd(match.amount) }));
  };

  /** The "Transferred?" question shown for this code, closed when its notification records it first. */
  const promptPayCode = useRef<string | null>(null);

  const showPayMatch = async (result: PayCodeMatch) => {
    const person = counterparties.find((item) => item.id === result.counterpartyId);
    const name = person ? personLabel(person, nameDisambiguators(counterparties)) : "";
    if (promptPayCode.current === result.code) {
      promptPayCode.current = null;
      setConfirmDialog(null);
    }
    setQuickPay((open) => (open?.payCode === result.code ? null : open));
    const background = AppState.currentState !== "active";
    if (result.kind === "overpaid") {
      const payment = { debtId: result.debtId, amount: result.amount, date: todayCsvDate(), note: result.note, account: result.account };
      showPeople("debts");
      setDebtPaymentDraft(payment);
      setDebtPaymentBaseline(payment);
      const message = t("Your bank shows {{amount}} sent to {{name}}, more than what is left. Check the payment, then save it.", { amount: formatVnd(result.amount), name });
      notify(message);
      if (background) postNotifyPayNotice("IOMoney", message);
      return;
    }
    await refresh();
    const message =
      result.amount === result.expected
        ? t("Recorded {{amount}} paid to {{name}}.", { amount: formatVnd(result.amount), name })
        : t("Recorded {{amount}} paid to {{name}}: the amount your bank shows, not {{expected}}.", { amount: formatVnd(result.amount), name, expected: formatVnd(result.expected) });
    showUndo({
      id: Date.now(),
      message,
      onUndo: async () => {
        await deleteDebtPayments([result.paymentId]);
        await refresh();
        notify(t("Payment undone."));
      }
    }, { targetType: "debt", targetId: result.debtId });
    if (background) postNotifyPayNotice("IOMoney", message);
  };

  /** "Did you transfer?" after coming back from the bank app; Transferred records the payment, with Undo. */
  const askQuickPayTransferred = async (debt: DebtSummary, amount: number, note: string) => {
    const name = quickPay?.personName || debt.counterpartyName;
    const recording = quickPayRecording(quickPay ?? {}, amount);
    if (recording === "none") return;
    const settle = quickPay?.settle;
    const settleTarget = quickSettleNow.current;
    if (recording === "settle" && settle) {
      // The transfer is the settle: recorded only as the settle, never also as a payment.
      if (!settleTarget) return;
      setConfirmDialog({
        title: t("Transferred {{amount}} to {{name}}?", { amount: formatVnd(amount), name }),
        message: t("Tap Transferred to settle these debts. Nothing is recorded otherwise."),
        confirmText: t("Transferred"),
        cancelText: t("Not yet"),
        confirmIcon: "check",
        onConfirm: () => {
          setQuickPay(null);
          // Already settled (or closed) in the meantime: nothing more.
          if (quickSettleNow.current === settleTarget) void settleDebts(settleTarget, settle.date, settle.account);
        }
      });
      return;
    }
    const payCode = quickPay?.payCode ?? null;
    if (payCode) {
      // The bank's notification may have recorded it already: then there is nothing to ask.
      await processPayMatches();
      if (await isPayCodeUsed(payCode).catch(() => false)) return;
      promptPayCode.current = payCode;
    }
    setConfirmDialog({
      title: t("Transferred {{amount}} to {{name}}?", { amount: formatVnd(amount), name }),
      message: t("Tap Transferred to record it as a payment on this debt. Nothing is recorded otherwise."),
      confirmText: t("Transferred"),
      cancelText: t("Not yet"),
      confirmIcon: "check",
      onConfirm: () => {
        promptPayCode.current = null;
        void recordQuickPay(debt, amount, note, name, payCode);
      }
    });
  };

  const paymentAccountFor = (debt: DebtSummary) => lastPaymentAccount(debt) ?? debt.account ?? accountBalances[0]?.name ?? "Cash";

  const recordQuickPay = async (debt: DebtSummary, amount: number, note: string, name: string, payCode: string | null = null) => {
    const payment = { debtId: debt.id, amount, date: todayCsvDate(), note, account: paymentAccountFor(debt) };
    setBusy(true);
    // Taken first, so a notification arriving now does not record it a second time.
    if (payCode && !(await claimPayCode(payCode).catch(() => true))) {
      setBusy(false);
      setQuickPay(null);
      return;
    }
    try {
      const paymentId = await recordDebtPayment(payment);
      setQuickPay(null);
      // A new payment being typed for this debt (quick pay opened from it) is now recorded: close it, so it is not saved twice.
      const typedHere = (draft: DebtPaymentDraft | null) => Boolean(draft && !draft.id && draft.debtId === debt.id);
      setDebtPaymentDraft((draft) => (typedHere(draft) ? null : draft));
      setDebtPaymentBaseline((draft) => (typedHere(draft) ? null : draft));
      await refresh();
      showUndo({
        id: Date.now(),
        message: t("Recorded {{amount}} paid to {{name}}.", { amount: formatVnd(amount), name }),
        onUndo: async () => {
          await deleteDebtPayments([paymentId]);
          await refresh();
          notify(t("Payment undone."));
        }
      }, { targetType: "debt", targetId: debt.id });
      if (payCode) await syncPayCodes().catch(() => undefined);
    } catch (error) {
      if (payCode) await releasePayCode(payCode).catch(() => undefined);
      if (error instanceof OverpaymentError) {
        // More than what is left: the payment form asks what the extra is, as for any payment.
        setQuickPay(null);
        showPeople("debts");
        setDebtPaymentDraft(payment);
        setDebtPaymentBaseline(payment);
        notify(t("That is more than what is left. Check the payment, then save it."));
        return;
      }
      notify(error instanceof Error ? error.message : t("Payment save failed"));
    } finally {
      setBusy(false);
    }
  };

  /** The account last used for a payment with this person, so it is the default next time. */
  const lastPaymentAccount = (debt: DebtSummary) => {
    const debtIdsWithPerson = new Set(debts.filter((item) => item.counterpartyId === debt.counterpartyId).map((item) => item.id));
    return debtPayments.find((payment) => debtIdsWithPerson.has(payment.debtId))?.account ?? null;
  };

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (addChooserOpen) {
        setAddChooserOpen(false);
        return true;
      }
      if (debtPaymentDraft) {
        requestCloseDebtPayment();
        return true;
      }
      if (debtDraft) {
        setDebtDraft(null);
        setEditingDebt(null);
        return true;
      }
      if (quickSettle) {
        setQuickSettle(null);
        return true;
      }
      if (reminderPersonId !== null) {
        setReminderPersonId(null);
        return true;
      }
      if (transferDraft) {
        setTransferDraft(null);
        return true;
      }
      if (draft) {
        requestCloseEditor();
        return true;
      }
      if (selectedTransaction) {
        setSelectedTransaction(null);
        return true;
      }
      // My receiving accounts drops a request that was waiting for an account, then goes back.
      if (tab === "myAccounts") {
        leaveMyAccounts();
        return true;
      }
      // Then the page this one was opened from (or its usual parent, or Home from a main tab).
      if (goBack()) return true;

      requestConfirmation({
        title: t("Exit IOMoney?"),
        message: t("Close the app now?"),
        confirmText: t("Exit"),
        destructive: true,
        onConfirm: () => BackHandler.exitApp()
      });
      return true;
    });

    return () => subscription.remove();
  }, [addChooserOpen, debtDraft, debtPaymentDraft, draft, requestCloseEditor, requestConfirmation, selectedTransaction, nav, transferDraft, quickSettle, reminderPersonId, personSheetId, pendingRequest]);

  const toggleTransactionSelection = useCallback((id: number) => {
    setSelectedTransactionIds((selected) =>
      selected.includes(id) ? selected.filter((selectedId) => selectedId !== id) : [...selected, id]
    );
  }, []);

  const moveSelectedTransactions = async (category: string) => {
    const transactionIds = selectedTransactionIds.filter(isPersistedTransactionId);
    if (transactionIds.length === 0 || !category) return;
    setBusy(true);
    try {
      await moveTransactionsToCategory(transactionIds, category);
      const moved = transactionIds.length;
      setSelectedTransactionIds([]);
      await refresh();
      notify(t("Moved {{count}} transactions to {{category}}.", { count: moved, category: categoryLabel(category) }));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Move failed"));
    } finally {
      setBusy(false);
    }
  };

  const setSelectedTransactionsImportant = async (important: boolean) => {
    const transactionIds = selectedTransactionIds.filter(isPersistedTransactionId);
    if (transactionIds.length === 0) return;
    setBusy(true);
    try {
      await markTransactionsImportant(transactionIds, important);
      const changed = transactionIds.length;
      setSelectedTransactionIds([]);
      await refresh();
      notify(important ? t("Marked {{count}} transactions as important.", { count: changed }) : t("Removed important from {{count}} transactions.", { count: changed }));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Update important failed"));
    } finally {
      setBusy(false);
    }
  };

  const deleteSelectedTransactions = () => {
    if (selectedTransactionIds.length === 0) return;
    const transactionIds = selectedTransactionIds.filter(isPersistedTransactionId);
    const debtPaymentIds = selectedTransactionIds.filter(isDebtOnlyLedgerId).map((id) => -id);
    const selectedCount = transactionIds.length + debtPaymentIds.length;
    requestConfirmation({
      title: t("Delete selected records"),
      message: t("Delete {{count}} selected ledger records?", { count: selectedCount }),
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
          setBusy(true);
          try {
            await deleteTransactions(transactionIds);
            await deleteDebtPayments(debtPaymentIds);
            setSelectedTransactionIds([]);
            await refresh();
            await refreshMaintenance();
            notify(t("Deleted {{count}} selected records.", { count: selectedCount }));
          } catch (error) {
            notify(error instanceof Error ? error.message : t("Delete failed"));
          } finally {
            setBusy(false);
          }
      }
    });
  };

  const importMoneyLoverCsv = async () => {
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "text/plain"],
        copyToCacheDirectory: true
      });
      if (picked.canceled) return;
      const file = picked.assets[0];
      const text = await new File(file.uri).text();
      const parsed = parseMoneyLoverCsv(text);
      if (parsed.invalidRows.length > 0 && parsed.rows.length === 0) {
        notify(t("Import blocked: {{reason}}", { reason: parsed.invalidRows[0].reason }));
        return;
      }
      const result = await importTransactions(parsed.rows);
      await refresh();
      notify(
        t("Money Lover import: {{inserted}}. Skipped duplicates {{skipped}}. Invalid rows {{invalid}}.", {
          inserted: result.inserted,
          skipped: result.skippedDuplicates,
          invalid: parsed.invalidRows.length + result.invalidRows.length
        })
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Import failed"));
    } finally {
      setBusy(false);
    }
  };

  const importIOMoneyCsv = async () => {
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "text/plain"],
        copyToCacheDirectory: true
      });
      if (picked.canceled) return;
      const file = picked.assets[0];
      const text = await new File(file.uri).text();
      const parsed = parseIOMoneyCsv(text);
      if (parsed.invalidRows.length > 0 && parsed.rows.length === 0) {
        notify(t("IOMoney import blocked: {{reason}}", { reason: parsed.invalidRows[0].reason }));
        return;
      }
      await importNativeCounterparties(parsed.counterparties);
      await importPaymentQr(parsed.paymentQr);
      await importSubscriptions(parsed.subscriptions, parsed.subscriptionPayments, parsed.subscriptionMembers, parsed.subscriptionShares);
      await importNativeDebts(parsed.debts);
      const result = await importNativeTransactions(parsed.rows);
      await importNativeDebtPayments(parsed.debtPayments);
      await importAccountDetails(parsed.accountDetails);
      // Spending challenges and the rewards they unlocked (newer copies win; rewards are only added).
      await importChallenges(parsed.challenges, parsed.rewards);
      // An older file's receiving accounts move onto the accounts, as on update (the summary follows).
      await importOldReceivingAccounts(parsed.myAccounts);
      loadMergeSummary();
      for (const category of parsed.categoryMetadata) {
        await upsertCategoryMetadata(category.name, normalizeAppIcon(category.icon), category.defaultReportGroup);
      }
      await refresh();
      notify(
        `IOMoney import: ${result.inserted}. Categories ${parsed.categoryMetadata.length}. Debts ${parsed.debts.length}. Payments ${parsed.debtPayments.length}. Skipped older ${result.skippedDuplicates}. Invalid rows ${
          parsed.invalidRows.length + result.invalidRows.length
        }.`
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : t("IOMoney import failed"));
    } finally {
      setBusy(false);
    }
  };

  const exportMoneyLoverCsv = async () => {
    setBusy(true);
    try {
      const rows = await allTransactionsForExport();
      const csv = toMoneyLoverCsv(rows);
      const filename = `iomoney-moneylover-${new Date().toISOString().slice(0, 10)}.csv`;
      const output = new File(Paths.document, filename);
      output.write(csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(output.uri, { mimeType: "text/csv", dialogTitle: t("Export CSV") });
      }
      notify(t("Exported {{count}} records to {{file}}.", { count: rows.length, file: filename }));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Export failed"));
    } finally {
      setBusy(false);
    }
  };

  const clearAll = async () => {
    requestConfirmation({
      title: t("Clear local database"),
      message: t("This only deletes local app data, not your CSV files."),
      confirmText: t("Clear"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
          await clearTransactions();
          await clearDebtData();
          await refresh();
          notify(t("Local database cleared."));
      }
    });
  };

  const exportIOMoneyCsv = async () => {
    setBusy(true);
    try {
      const { csv, recordCount } = await buildNativeCsv();
      const filename = `iomoney-native-${new Date().toISOString().slice(0, 10)}.csv`;
      const output = new File(Paths.document, filename);
      output.write(csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(output.uri, { mimeType: "text/csv", dialogTitle: t("Export IOMoney CSV") });
      }
      notify(t("Exported {{count}} native records to {{file}}.", { count: recordCount, file: filename }));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("IOMoney export failed"));
    } finally {
      setBusy(false);
    }
  };

  const savePlanningBudget = async (category: string, month: string, limitAmount: number) => {
    setBusy(true);
    try {
      await saveBudgetLimit(category, month, limitAmount);
      await refresh();
      notify(t("Budget saved."));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot save budget"));
    } finally {
      setBusy(false);
    }
  };

  const requestDeleteBudget = (budget: BudgetStatus) => {
    requestConfirmation({
      title: t("Delete budget?"),
      message: `${categoryLabel(budget.category)} / ${budget.month}`,
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        await deleteBudgetLimit(budget.id);
        await refresh();
        notify(t("Budget deleted."));
      }
    });
  };

  const toggleRecurringRule = async (rule: RecurringRule) => {
    await setRecurringRuleActive(rule.id, !rule.active);
    await refresh();
    notify(rule.active ? t("Recurring rule paused.") : t("Recurring rule resumed."));
  };

  const requestDeleteRecurringRule = (rule: RecurringRule) => {
    requestConfirmation({
      title: t("Delete recurring rule?"),
      message: rule.note,
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        await deleteRecurringRule(rule.id);
        await refresh();
        notify(t("Recurring rule deleted."));
      }
    });
  };

  const generateDebtReminderNotifications = async () => {
    if (debtReminders.length === 0) {
      notify(t("No due debt reminders."));
      return;
    }
    for (const reminder of debtReminders) {
      notify(
        `${reminder.counterpartyName}: ${reminder.daysUntilDue < 0 ? t("{{count}} days overdue", { count: Math.abs(reminder.daysUntilDue) }) : t("due in {{count}} days", { count: reminder.daysUntilDue })}.`,
        { targetType: "debt", targetId: reminder.debtId }
      );
    }
  };

  const clearNotifications = () => {
    if (notifications.length === 0) return;
    requestConfirmation({
      title: t("Clear notifications"),
      message: t("Clear {{count}} notifications?", { count: notifications.length }),
      confirmText: t("Clear"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: () => {
        clearNotificationsNow().catch((error) => notify(error instanceof Error ? error.message : t("Clear notifications failed")));
      }
    });
  };

  const openNotifications = () => {
    navigate("notifications");
    markAllRead().catch((error) => notify(error instanceof Error ? error.message : t("Cannot mark notifications read")));
  };

  const openNotificationTarget = async (notification: AppNotification) => {
    try {
      if (!notification.targetType || !notification.targetId) return;
      if (notification.targetType === "transaction") {
        const tx =
          transactions.find((item) => item.id === notification.targetId) ??
          recent.find((item) => item.id === notification.targetId) ??
          (await getTransactionById(notification.targetId));
        if (!tx) {
          notify(t("Notification target is no longer available"));
          return;
        }
        setSelectedTransaction(tx);
        return;
      }
      if (notification.targetType === "subscription") {
        const item = subscriptions.find((entry) => entry.id === notification.targetId);
        if (!item) {
          notify(t("Notification target is no longer available"));
          return;
        }
        openSubscriptions();
        if (isDue(item, dateOf(new Date()))) setDueSubscriptionId(item.id);
        else setDetailSubscriptionId(item.id);
        return;
      }
      if (notification.targetType === "debt") {
        const debt = debts.find((item) => item.id === notification.targetId);
        if (!debt) {
          notify(t("Notification target is no longer available"));
          return;
        }
        showPeople("debts");
        openDebtPayment(debt);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot open notification target"));
    }
  };

  /** The Ledger with the Dashboard's view: its period (or `period`), one flow, other filters cleared. */
  const openLedgerWithFlow = (flow: "all" | "expense" | "income", period: PeriodFilter = dashboardPeriod) => {
    setSelectedTransactionIds([]);
    setFilter({
      query: "",
      period,
      categories: [],
      flow,
      scope: "operating",
      sort: "dateDesc"
    });
    navigate("transactions");
  };

  const openDebtsWithDirection = (direction: "all" | DebtDirection = "all") => {
    setDebtDirectionFilter(direction);
    showPeople("debts");
  };

  const requestPurgeCleanupItems = (items: CleanupItem[]) => {
    if (items.length === 0) return;
    requestConfirmation({
      title: t("Permanently delete items?"),
      message: t("Purge {{count}} selected deleted items? This also clears undo history.", { count: items.length }),
      confirmText: t("Purge"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          await purgeCleanupItems(items.map((item) => ({ type: item.type, id: item.id })));
          await refresh();
          await refreshMaintenance();
          notify(t("Purged {{count}} deleted items.", { count: items.length }));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Purge failed"));
        } finally {
          setBusy(false);
        }
      }
    });
  };

  const requestUndoItem = (item: UndoItem) => {
    requestConfirmation({
      title: t("Undo this action?"),
      message: item.label,
      confirmText: t("Undo"),
      confirmIcon: "undo",
      onConfirm: async () => {
        setBusy(true);
        try {
          await undoMaintenanceItem(item.id);
          await refresh();
          await refreshMaintenance();
          notify(t("Undo applied."));
        } catch (error) {
          notify(error instanceof Error ? error.message : t("Undo failed"));
        } finally {
          setBusy(false);
        }
      }
    });
  };

  // Derived lists handed to memoized children: recomputed only when their source changes.
  const accountNames = useMemo(() => accountBalances.map((account) => account.name), [accountBalances]);
  // What a new entry may pick: closed accounts are left out (they still show on old records).
  const addAccountOpen = useAddAccountOpen();
  const accountWarnings = useMemo(() => cardWarnings(accountBalances, subscriptions, dateOf(new Date())), [accountBalances, subscriptions]);
  const pickableAccountNames = useMemo(() => accountBalances.filter((account) => account.status !== "closed").map((account) => account.name), [accountBalances]);
  // Every account picker shows the same icon and label (accountLook).
  useEffect(() => setAccountDirectory(accountBalances), [accountBalances]);
  const pickableCategories = useMemo(() => categories.filter((category) => category !== "Debt" && category !== "Transfer"), [categories]);
  const reminderDebts = useMemo(() => debts.filter((debt) => debt.counterpartyId === reminderPersonId), [debts, reminderPersonId]);

  // Same identity on every render, always the latest logic: memoized screens, rows and sheets
  // then skip the renders a new arrow function would otherwise force on them.
  // Re-read with people: merges, undo and restores move or re-attach QR codes.
  const refreshPaymentQr = useCallback(async () => {
    setPaymentQrCodes(await listPaymentQrCodes());
  }, []);
  const refreshMyAccounts = useCallback(async () => {
    const accounts = await listMyAccounts();
    setMyAccounts(accounts);
    return accounts;
  }, []);
  useEffect(() => {
    if (!ready) return;
    refreshPaymentQr().catch(() => undefined);
    // Also after a restore or an import, which come with new people.
    refreshMyAccounts().catch(() => undefined);
    // Money that came in for a request while the app was closed, still to be recorded or skipped.
    listRequestMatches().then(setRequestMatches).catch(() => undefined);
    subscriptionRemindersOn().then(setSubscriptionRemindersState).catch(() => undefined);
  }, [ready, counterparties, refreshPaymentQr, refreshMyAccounts]);
  // My receiving accounts are accounts: re-read whenever they change (a delete, a status, an undo, a restore).
  useEffect(() => {
    if (ready) refreshMyAccounts().catch(() => undefined);
  }, [ready, accountBalances, refreshMyAccounts]);
  // Downloads: the settings, the kept icon pack at once, then a check of the pack once a day (policy permitting).
  useEffect(() => {
    if (!ready) return;
    getDownloadSettings().then(setDownloadSettingsState).catch(() => undefined);
    void (async () => {
      const [pack, meta] = await Promise.all([loadStoredPack(), getPackMeta()]);
      if (pack) setPackIcons(pack.icons);
      setPackMetaState(meta);
      if (!packCheckDue(meta, new Date())) return;
      const result = await checkIconPack(packDeps, {
        manifest: () => mayDownloadAutomatically(null),
        pack: (bytes) => mayDownloadAutomatically(bytes)
      });
      applyPackCheck(result);
    })().catch(() => undefined);
  }, [ready]);
  // Exchange rates for estimates: the last good ones at once, then fetched again when old (on start and on coming back).
  useEffect(() => {
    if (!ready) return;
    const refreshRates = () => void refreshExchangeRates(undefined, () => mayDownloadAutomatically(RATES_BYTES)).then(setFetchedRates).catch(() => undefined);
    autoRatesOn().then(setAutoRatesState).catch(() => undefined);
    getFetchedRates()
      .then(setFetchedRates)
      .catch(() => undefined)
      .finally(refreshRates);
    const state = AppState.addEventListener("change", (next) => {
      if (next === "active") refreshRates();
    });
    return () => state.remove();
  }, [ready]);
  // Screenshots saved before 2.9 become real codes, a moment after start-up.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      convertOldPaymentQrImages()
        .then((converted) => (converted > 0 ? refreshPaymentQr() : undefined))
        .catch(() => undefined);
    }, 4000);
    return () => clearTimeout(timer);
  }, [ready, refreshPaymentQr]);
  // Stable arrays per sheet, so the memoized sheets only re-render when their own codes change.
  const personSheetUid = counterparties.find((item) => item.id === personSheetId)?.uid ?? null;
  const personSheetQr = useMemo(() => paymentQrCodes.filter((code) => code.counterpartyUid === personSheetUid), [paymentQrCodes, personSheetUid]);
  const quickSettleUid = quickSettle ? counterparties.find((item) => item.id === quickSettle.debts[0]?.counterpartyId)?.uid ?? null : null;
  const quickSettleQr = useMemo(() => paymentQrCodes.filter((code) => code.counterpartyUid === quickSettleUid), [paymentQrCodes, quickSettleUid]);

  // Subscriptions follow the ledger (a new expense may be a renewal) and the date (on coming back).
  // The first run comes after the start-up recurring check (see there).
  useEffect(() => {
    if (ready && subscriptionsStarted.current) void h.subscriptionUpkeep().catch(() => undefined);
  }, [ready, recent]);
  useEffect(() => {
    const state = AppState.addEventListener("change", (next) => {
      if (next === "active") void h.subscriptionUpkeep().catch(() => undefined);
    });
    // "Paid" on a bill notice while the app is open (the notification shade does not leave the app).
    const billPaid = onBillAction(() => {
      if (subscriptionsStarted.current) void h.subscriptionUpkeep().catch(() => undefined);
    });
    return () => {
      state.remove();
      billPaid.remove();
    };
  }, []);
  const today = dateOf(new Date());
  const subscriptionsCard = useMemo(
    // Only state setters inside (stable), so the memoized Home screen redraws only when this changes.
    () => (
      <>
        {/* Bills near or past their due date first; the subscriptions card is about the others. */}
        <BillsDueCard
          subscriptions={subscriptions}
          today={today}
          masked={totalsHidden}
          onOpen={() => openSubscriptions()}
          onPaid={(item) => setDueSubscriptionId(item.id)}
          onConfirm={(item) => setConfirmBillId(item.id)}
          onDismiss={(item) => void h.answerBillConfirm(null, "", item.id)}
        />
        <SubscriptionsCard
          subscriptions={subscriptions.filter((item) => !isBill(item))}
          members={subscriptionMembers}
          rates={estimateRates}
          today={today}
          masked={totalsHidden}
          onOpen={() => openSubscriptions()}
          onAdd={() => setEditingSubscriptionId(null)}
          onSettle={(item) => setDueSubscriptionId(item.id)}
        />
      </>
    ),
    // totalsHidden: the eye button hides the card's monthly total too.
    [subscriptions, subscriptionMembers, estimateRates, today, totalsHidden]
  );
  const subscriptionsSummary = useMemo(() => {
    const count = subscriptions.filter((item) => item.status === "active" || item.status === "trial").length;
    return subscriptions.length
      ? t("{{count}} subscriptions · {{amount}}/month", { count, amount: formatVnd(myFixedCosts(subscriptions, subscriptionMembers, estimateRates).monthly) })
      : t("Track what you pay again and again");
  }, [subscriptions, subscriptionMembers, estimateRates]);
  const findSubscription = (id: number | null | undefined) => (id ? subscriptions.find((item) => item.id === id) ?? null : null);

  // Spending challenges (domain/challenges.ts): worked out again from the ledger after every refresh
  // (each one reads the summary again) and on a new day. Null until first read.
  const [challengeBoard, setChallengeBoard] = useState<ChallengeBoard | null>(null);
  const [challengeCreateOpen, setChallengeCreateOpen] = useState(false);
  // What a run just completed or unlocked: the small celebration, once.
  const [celebration, setCelebration] = useState<{ completed: Challenge[]; rewards: string[]; reopened: string[] } | null>(null);
  // The theme in use could not be kept (locked again, or a reward theme now): back to the default, said once.
  const [themeFallback, setThemeFallback] = useState<{ themeId: string; access: ThemeAccess } | null>(null);
  const rewardThemes = themeController.themes;
  const challengeKey = useRef("");
  const refreshChallenges = useCallback(async () => {
    const board = await evaluateChallenges(rewardThemes);
    // The same as last time: no new state, so Home and the pages do not redraw.
    const key = JSON.stringify([board.challenges, board.progress, board.unlocked]);
    if (key !== challengeKey.current) {
      challengeKey.current = key;
      setChallengeBoard(board);
    }
    if (board.justCompleted.length > 0 || board.justUnlocked.length > 0 || board.justReopened.length > 0) {
      setCelebration((shown) => ({
        completed: [...(shown?.completed ?? []), ...board.justCompleted],
        rewards: [...(shown?.rewards ?? []), ...board.justUnlocked],
        reopened: [...(shown?.reopened ?? []), ...board.justReopened]
      }));
    }
  }, [rewardThemes]);
  useEffect(() => {
    if (!ready) return;
    refreshChallenges().catch(() => undefined);
  }, [ready, summary, today, refreshChallenges]);
  // The theme in use can no longer be picked (not kept up, or locked by this version): the default
  // instead, and a sheet that says why and how to get it back. Checked on every read of the board.
  useEffect(() => {
    const next = themeToUse(themeController.themeId, challengeBoard?.access);
    const access = challengeBoard?.access[themeController.themeId];
    if (next === themeController.themeId || !access) return;
    setThemeFallback({ themeId: themeController.themeId, access });
    void updateThemeId(next);
  }, [challengeBoard, themeController.themeId]);
  // The theme in use locks again within a week: one line on Home.
  const themeWarning = useMemo(() => {
    const access = challengeBoard?.access[themeController.themeId];
    const current = themeController.themes.find((item) => item.id === themeController.themeId);
    if (!access || access.state !== "unlocked" || !access.atRisk || !current?.unlockedBy) return "";
    return t("Your {{theme}} theme locks in {{count}} days: complete {{what}} to keep it.", { theme: t(current.name), count: access.daysLeft, what: keepKind(current.unlockedBy) });
  }, [challengeBoard, themeController.themeId, themeController.themes]);
  const activeChallenges = useMemo(() => (challengeBoard?.challenges ?? []).filter((item) => item.status === "active"), [challengeBoard]);
  const challengesCard = useMemo(
    () =>
      challengeBoard ? (
        <ChallengesCard
          challenges={activeChallenges}
          progress={challengeBoard.progress}
          masked={totalsHidden}
          themeWarning={themeWarning}
          onOpen={() => navigate("challenges")}
          onStart={() => setChallengeCreateOpen(true)}
        />
      ) : null,
    // totalsHidden: the eye button hides the card's amounts too.
    [activeChallenges, challengeBoard, totalsHidden, navigate, themeWarning]
  );
  const challengesSummary = useMemo(() => {
    const earned = BADGES.filter((badge) => challengeBoard?.unlocked.includes(badge.id)).length;
    return activeChallenges.length || earned
      ? t("{{count}} running · {{earned}} of {{total}} badges", { count: activeChallenges.length, earned, total: BADGES.length })
      : t("Set a spending goal and earn badges");
  }, [activeChallenges, challengeBoard]);
  const startChallenge = async (draft: ChallengeDraft) => {
    setBusy(true);
    try {
      await createChallenge(draft);
      setChallengeCreateOpen(false);
      await refreshChallenges();
      notify(t("Challenge started."));
    } catch {
      notify(t("Could not start the challenge."));
    } finally {
      setBusy(false);
    }
  };
  const requestGiveUpChallenge = (challenge: Challenge) =>
    requestConfirmation({
      title: t("Stop this challenge?"),
      message: t("It moves to Not completed; badges you already earned stay."),
      confirmText: t("Stop"),
      confirmIcon: "close",
      destructive: true,
      onConfirm: async () => {
        await giveUpChallenge(challenge.id);
        await refreshChallenges();
      }
    });

  // Experimental: bank notifications that held a waiting pay code (modules/notify-pay).
  useEffect(() => {
    if (!notifyPayAvailable) return;
    const match = onNotifyPayMatch(() => void h.processPayMatches());
    const state = AppState.addEventListener("change", (next) => {
      if (next === "active") void h.processPayMatches();
    });
    return () => {
      match.remove();
      state.remove();
    };
  }, []);

  // Pull to refresh on the main tabs: everything the app reads from the database at start, again.
  // Local only (no download). Rows that did not change keep their objects, so only what changed redraws.
  const loadedDay = useRef(localDateKey());
  const refreshAll = async () => {
    const today = localDateKey();
    if (dayRolledOver(loadedDay.current, today)) {
      // A new day: what the date drives first (writes, one at a time), and every row redrawn ("Upcoming").
      const created = await runRecurringIfDue().catch(() => 0);
      if (created > 0) notify(t("Generated {{count}} recurring transactions.", { count: created }));
      await h.subscriptionUpkeep().catch(() => undefined);
      redrawRowsNext();
    }
    const errors = await settleAll([
      refresh,
      refreshSmartNotes,
      refreshSubscriptions,
      refreshReviewCount,
      refreshMyAccounts,
      refreshPaymentQr,
      refreshNotifications,
      refreshChallenges,
      async () => setRequestMatches(await listRequestMatches())
    ]);
    if (errors.length === 0) loadedDay.current = today;
    else notify(errors[0] instanceof Error ? errors[0].message : t("Refresh failed"));
  };

  const h = useStableHandlers({
    openProfile,
    openNotifications,
    openSettingsTab: () => navigate("settings"),
    toggleAddChooser,
    closeAddChooser: () => setAddChooserOpen(false),
    openTransactionCreate,
    openTransferCreate,
    openDebtCreateBlank: () => openDebtCreate(),
    openLedgerEntry,
    openTransactionsTab: () => navigate("transactions"),
    openIncome: () => openLedgerWithFlow("income"),
    openExpense: () => openLedgerWithFlow("expense"),
    openNet: () => openLedgerWithFlow("all"),
    // A day on the Dashboard's calendar: that day's rows of the calendar's flow, the period chip shows it (and clears it).
    openDay: (date: string, flow: CalendarFlow) => openLedgerWithFlow(flow, { mode: "range", startDate: date, endDate: date }),
    // The calendar's chips held down: the Ledger on that month (the Ledger's filter only; the Dashboard's period is left alone).
    openMonth: (flow: CalendarFlow, month: string) => openLedgerWithFlow(flow, { mode: "month", month }),
    // Only the hero's look: the Dashboard's period is left as it is.
    changeDashboardHeroMode: (mode: DashboardHeroMode) => {
      setDashboardHeroMode(mode);
      setSetting(DASHBOARD_HERO_MODE_SETTING, mode).catch(() => undefined);
    },
    // The totals of Home, Ledger and Debts, together; single records keep their amounts.
    toggleTotalsHidden: () => {
      const hidden = !totalsHidden;
      setTotalsHidden(hidden);
      setSetting(TOTALS_HIDDEN_SETTING, hidden ? "1" : "0").catch(() => undefined);
    },
    openDebtsWithDirection,
    openCashflowTab: () => navigate("cashflow"),
    openDashboardCategories: () => openCategoriesForPeriod(dashboardPeriod),
    openReviewTab: () => navigate("review"),
    openBackupTab: () => navigate("backup"),
    saveDashboardScroll: (offset: number) => saveScrollOffset("dashboard", offset),
    saveTransactionsScroll: (offset: number) => saveScrollOffset("transactions", offset),
    saveDebtsScroll: (offset: number) => saveScrollOffset("debts", offset),
    clearTransactionSelection: () => setSelectedTransactionIds([]),
    moveSelectedTransactions,
    markSelectedImportant: () => setSelectedTransactionsImportant(true),
    unmarkSelectedImportant: () => setSelectedTransactionsImportant(false),
    deleteSelectedTransactions,
    answerBillConfirm,
    openDebtEdit,
    openDebtGroupEdit,
    quickSettleDebts: (targetDebts: DebtSummary[], personName: string) => setQuickSettle({ debts: targetDebts, personName }),
    openQuickPay,
    openQuickPayForContact: (code: PaymentQrCode) => {
      if (personSheetId !== null) openQuickPay(code, personSheetId);
    },
    closeQuickPay: () => setQuickPay(null),
    requestForDebt: (debt: DebtSummary) => {
      const person = counterparties.find((item) => item.id === debt.counterpartyId);
      const personName = person ? personLabel(person, nameDisambiguators(counterparties)) : debt.counterpartyName;
      void openRequest({ personName, toName: person?.name ?? debt.counterpartyName, owed: debtRequestAmount(debt), counterpartyId: debt.counterpartyId, debtId: debt.id });
    },
    requestForPerson: (person: Counterparty, amount: number) =>
      void openRequest({ personName: personLabel(person, nameDisambiguators(counterparties)), toName: person.name, owed: amount, counterpartyId: person.id, debtId: null }),
    saveRequestCodeFor,
    recordRequestPaid,
    skipRequestPaid,
    subscriptionUpkeep,
    openSubscriptionsFromHome: () => openSubscriptions(),
    openSubscriptionsFromPlanning: () => openSubscriptions(),
    settleSubscription: (item: Subscription) => {
      setDueCharged(null);
      setDueSubscriptionId(item.id);
    },
    openSubscription: (item: Subscription) => setDetailSubscriptionId(item.id),
    addSubscription: () => setEditingSubscriptionId(null),
    addSubscriptionFromMenu: () => {
      setAddChooserOpen(false);
      setEditingSubscriptionId(null);
    },
    addNoteFromMenu: () => {
      setAddChooserOpen(false);
      // The note box sits at the top of Smart Notes, so open the tab there.
      scrollOffsets.current.smartNotes = 0;
      navigate("smartNotes");
    },
    editSubscription: (item: Subscription) => setEditingSubscriptionId(item.id),
    closeSubscriptionEditor: () => setEditingSubscriptionId(undefined),
    saveSubscriptionDraft,
    askCancelSubscription: (item: Subscription) => setCancelSubscriptionId(item.id),
    confirmCancelSubscription: (endDate: string) => {
      const item = findSubscription(cancelSubscriptionId);
      setCancelSubscriptionId(null);
      if (item) void changeSubscription(() => cancelSubscription(item.id, endDate), t("{{name}} will not renew.", { name: item.name }));
    },
    pauseSubscription: (item: Subscription) => void changeSubscription(() => pauseSubscription(item.id), t("Paused {{name}}", { name: item.name })),
    resumeSubscription: (item: Subscription) => void changeSubscription(() => resumeSubscription(item.id), t("Resumed {{name}}", { name: item.name })),
    deleteSubscription: deleteSubscriptionAsked,
    shareSubscription: (item: Subscription) => setSharingSubscriptionId(item.id),
    changeSubscriptionReminders,
    changeAutoRates,
    changeDownloadSettings: (settings: DownloadSettings) => {
      setDownloadSettingsState(settings);
      void saveDownloadSettings(settings).catch(() => undefined);
    },
    updateIconPack: async () => {
      const network = await getNetworkState();
      if (!network.connected) return "failed" as const;
      const result = await checkIconPack(packDeps, {
        // The manifest is a few hundred bytes: it says how big the pack is before anything big is asked.
        manifest: async () => true,
        pack: async (bytes) => (await gateTappedDownload(bytes, (question) => askDownload(question, t("Icon pack")))) === "go"
      });
      applyPackCheck(result);
      if (result.kind === "skipped") return "cancelled" as const;
      return result.kind;
    },
    updateRatesNow: async () => {
      const gate = await gateTappedDownload(RATES_BYTES, (question) => askDownload(question, t("Exchange rates")));
      if (gate === "cancelled") return "cancelled" as const;
      if (gate === "offline") return "failed" as const;
      const result = await refreshExchangeRatesNow();
      if (result.fetched) setFetchedRates(result.fetched);
      return result.kind;
    },
    allowNotices,
    changeSubscriptionRate: (currency: string, rate: number) => {
      void saveSubscriptionRate(currency, rate)
        .then(setSubscriptionRates)
        .catch(() => undefined);
    },
    saveMembers,
    requestShare,
    recordDueRenewal: (amount: number, account: string) => {
      const item = findSubscription(dueSubscriptionId);
      if (item) void recordDueRenewal(item, amount, account);
    },
    skipDueRenewal: () => {
      const item = findSubscription(dueSubscriptionId);
      setDueSubscriptionId(null);
      if (item) void changeSubscription(() => skipRenewal(item.id), isBill(item) ? t("{{name}} marked paid", { name: item.name }) : t("Skipped this {{name}} renewal", { name: item.name }));
    },
    endDueSubscription: () => {
      const item = findSubscription(dueSubscriptionId);
      setDueSubscriptionId(null);
      if (item) void changeSubscription(() => endAtRenewal(item.id), t("{{name}} marked as ended", { name: item.name }));
    },
    closeRequestQr: () => setRequestQr(null),
    openMyAccounts: () => {
      setPendingRequest(null);
      navigate("myAccounts");
    },
    openAccounts: () => {
      setAccountsReviewFirst(false);
      navigate("accounts");
    },
    leaveMyAccounts,
    saveAccountDetails: async (id: number | null, details: AccountDetails, openingBalance?: number, receiving?: ReceivingDraft, links?: number[]): Promise<string | null> => {
      try {
        await saveAccountDetails(id, details, openingBalance, receiving, links);
        await refresh();
        await refreshSubscriptions();
        const mine = await refreshMyAccounts();
        notify(t("Account saved."));
        // The request that was waiting for an account to be paid into opens now, where it was asked from.
        if (pendingRequest && mine.length > 0) {
          const waiting = pendingRequest;
          setPendingRequest(null);
          goBack();
          setRequestQr(waiting);
        }
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : t("Cannot save account");
      }
    },
    deleteAccountAsked: (account: AccountBalance) => {
      void accountUsage(account.name).then((used) => {
        if (used > 0) {
          requestConfirmation({
            title: t("Mark {{name}} closed?", { name: account.name }),
            message: t("{{count}} records use this account, so it cannot be deleted. Closed accounts stay on old records and are hidden from pickers.", { count: used }),
            confirmText: t("Mark closed"),
            onConfirm: () => {
              void setAccountStatus(account.id, "closed")
                .then(async (change) => {
                  await refresh();
                  showAccountUndo(account, change, t("{{name}} marked closed.", { name: account.name }));
                })
                .catch(() => notify(t("Cannot save account")));
            }
          });
          return;
        }
        requestConfirmation({
          title: t("Delete {{name}}?", { name: account.name }),
          message: t("No record uses this account."),
          confirmText: t("Delete"),
          destructive: true,
          onConfirm: () => {
            void deleteUnusedAccount(account.id)
              .then(async (change) => {
                await refresh();
                showAccountUndo(account, change, t("Account deleted."));
              })
              .catch((error) => notify(error instanceof Error ? error.message : t("Cannot save account")));
          }
        });
      });
    },
    savePayCodeFor,
    changeBankApps: (ids: string[]) => void updateEntryDefaults({ ...entryDefaults, bankApps: ids }),
    syncPayCodes,
    processPayMatches,
    changeNotifyPay: async (enabled: boolean) => {
      notifyPayEnabledRef.current = enabled;
      setNotifyPayEnabled(enabled);
      await setSetting(NOTIFY_PAY_SETTING, enabled ? "1" : "0").catch(() => undefined);
      await syncPayCodes().catch(() => undefined);
    },
    askQuickPayTransferred,
    openDebtCreateForPerson,
    duplicateDebt,
    openPerson,
    openReminder,
    addLegacyPaymentToLedger: (payment: DebtPaymentHistory) => {
      const debt = debts.find((item) => item.id === payment.debtId);
      requestConfirmation({
        title: t("Add to ledger?"),
        message:
          debt?.kind === "deferred"
            ? t(debt.direction === "they_owe_me" ? "Saves {{amount}} on {{date}} as income in {{category}}." : "Saves {{amount}} on {{date}} as an expense in {{category}}.", { amount: formatVnd(payment.amount), date: payment.date, category: categoryLabel(debt.category ?? "Other") })
            : t("Saves {{amount}} on {{date}} as debt money in {{account}}. Not counted as income or expense.", { amount: formatVnd(payment.amount), date: payment.date, account: payment.account }),
        confirmText: t("Add"),
        confirmIcon: "add",
        onConfirm: async () => {
          try {
            await addLegacyPaymentToLedger(payment.id);
            await refresh();
            notify(t("Old payment added to the ledger."));
          } catch (error) {
            notify(error instanceof Error ? error.message : t("Could not add the payment"));
          }
        }
      });
    },
    requestDeleteDebts,
    openDebtPayment,
    openDebtPaymentEdit,
    requestCloseDebtPayment,
    saveDebtPayment,
    closeTransactionDetails: () => setSelectedTransaction(null),
    openTransactionEdit,
    deleteFromDetails: (tx: Transaction) => {
      setSelectedTransaction(null);
      removeTransaction(tx);
    },
    createCategory,
    requestCloseEditor,
    saveDraft,
    closeTransfer: () => setTransferDraft(null),
    saveTransferDraft,
    deleteTransferDraft,
    saveDebtDraftAndAddAnother,
    pickDebtPersonFromContacts,
    closeDebtEditor: () => {
      setDebtDraft(null);
      setEditingDebt(null);
    },
    saveDebtDraft,
    closeQuickSettle: () => setQuickSettle(null),
    openSettlePay,
    confirmQuickSettle,
    linkPersonContact,
    unlinkPersonContact: async (person: Counterparty) => {
      deletePhoto(await unlinkContact(person.id));
      setPersonContact(null);
      await refresh();
    },
    savePersonPhone: async (person: Counterparty, phone: string) => {
      await setPersonPhone(person.id, phone);
      await refresh();
    },
    remindFromPersonSheet: (person: Counterparty) => {
      openReminder(person.id);
    },
    savePerson: async (person: Counterparty, details: PersonDetails) => {
      try {
        await updatePerson(person.id, details);
        await refresh();
        notify(t("Contact saved."));
        return true;
      } catch (error) {
        notify(error instanceof Error ? error.message : t("Save failed"));
        return false;
      }
    },
    addPerson: async (details: PersonDetails) => {
      try {
        const id = await createPerson(details);
        await refresh();
        notify(t("Contact added."));
        return id;
      } catch (error) {
        notify(error instanceof Error ? error.message : t("Save failed"));
        return null;
      }
    },
    deletePerson: (person: Counterparty) =>
      requestConfirmation({
        title: t("Delete contact?"),
        message: t("{{name}} goes to Trash. You can undo it.", { name: person.name }),
        confirmText: t("Delete"),
        confirmIcon: "trash",
        destructive: true,
        onConfirm: async () => {
          try {
            await removePerson(person.id);
            goBack();
            await refresh();
            const undo = (await listUndoItems())[0];
            showUndo({
              id: Date.now(),
              message: t("Deleted contact {{name}}", { name: person.name }),
              onUndo: async () => {
                if (undo) await undoMaintenanceItem(undo.id);
                await refresh();
              }
            });
          } catch (error) {
            notify(error instanceof Error ? error.message : t("Delete failed"));
          }
        }
      }),
    refreshPersonFromPhone: async (person: Counterparty) => {
      if (!person.contactId || !(await ensureContactsAccess())) return;
      const contact = await readContact(person.contactId).catch(() => null);
      const stillThere = await refreshFromContact(person.id, contact, person.phone);
      setPersonContact(contact);
      await refresh();
      tidyContactPhotos();
      notify(stillThere ? t("Updated from your phone contacts.") : t("This contact is no longer in your address book. Saved details are kept."));
    },
    openDebtFromContact: (debt: DebtSummary) => {
      showPeople("debts");
      openDebtPayment(debt);
    },
    closeContactPage: () => goBack(),
    mergePerson,
    /** Adds a code or typed account (a scan can take the place of a typed one), or edits a saved one. */
    savePaymentQr: async (person: Counterparty, draft: PaymentQrDraft, code: PaymentQrCode | null, replaceTyped = false): Promise<SaveQrResult> => {
      try {
        if (code) await updatePaymentQrCode(code.id, draft);
        else if (replaceTyped) {
          const replaced = await replaceTypedPaymentQr(person.uid, draft);
          showUndo({
            id: Date.now(),
            message: t("Replaced the typed account"),
            onUndo: async () => {
              await undoReplaceTypedPaymentQr(replaced);
              await refreshPaymentQr();
            }
          });
        } else await addPaymentQrCode(person.uid, draft);
        await refreshPaymentQr();
        return "ok";
      } catch (error) {
        return error instanceof PaymentQrTypedExistsError ? "typed" : error instanceof PaymentQrExistsError ? "exists" : "error";
      }
    },
    readPaymentQrAgain: async (code: PaymentQrCode) => {
      const read = await readOldPaymentQrImage(code.id, code.imageUri).catch(() => false);
      if (read) {
        await refreshPaymentQr();
        await tidyOldPaymentQrImages();
      }
      return read;
    },
    movePaymentQr: async (code: PaymentQrCode, step: -1 | 1) => {
      await movePaymentQrCode(code.id, step);
      await refreshPaymentQr();
    },
    setPaymentQrUsageFor: async (code: PaymentQrCode, usage: PaymentQrUsage) => {
      const before = await setPaymentQrUsage(code.id, usage);
      await refreshPaymentQr();
      if (!before) return;
      showUndo({
        id: Date.now(),
        message:
          usage === "favourite"
            ? t("Marked as often used")
            : usage === "unused"
              ? t("Marked as no longer used")
              : code.usage === "unused"
                ? t("Account in use again")
                : t("Removed from often used"),
        onUndo: async () => {
          await undoPaymentQrUsage(code.id, before);
          await refreshPaymentQr();
        }
      });
    },
    deletePaymentQr: (code: PaymentQrCode) =>
      requestConfirmation({
        title: hasPaymentQr(code) ? t("Delete this QR code?") : t("Delete this account?"),
        message: t("It is removed from this person. You can undo it."),
        confirmText: t("Delete"),
        confirmIcon: "trash",
        destructive: true,
        onConfirm: async () => {
          await deletePaymentQrCode(code.id);
          await refreshPaymentQr();
          showUndo({
            id: Date.now(),
            message: hasPaymentQr(code) ? t("Deleted QR code") : t("Deleted account"),
            onUndo: async () => {
              await restorePaymentQrCode(code.id);
              await refreshPaymentQr();
            }
          });
        }
      }),
    closeReminder: () => setReminderPersonId(null),
    markPersonReminded: async (person: Counterparty) => {
      await markReminded(person.id);
      await refresh();
    }
  });

  if (!ready) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={styles.shell}>
        <StatusBar style={theme.dark ? "light" : "dark"} backgroundColor="transparent" translucent />
        <View style={styles.loading}>
          <theme.artwork.EmptyArt size={132} variant="generic" />
          <ActivityIndicator size="small" color={theme.colors.accent} />
          <Text style={styles.loadingText}>{t("Loading local database")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <PullRefreshProvider refresh={refreshAll}>
    <SafeAreaView edges={["top", "left", "right"]} style={styles.shell}>
      <StatusBar style={theme.dark ? "light" : "dark"} backgroundColor="transparent" translucent />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ThemeBackdrop Art={theme.artwork.BackdropArt} width={window.width} height={window.height} />
      </View>
      {/* Only the four main tabs show the app header; sub-pages have their own back header. */}
      {isMainTab(tab) ? (
        <MemoAppHeader
          key={`header-${language}`}
          displayName={displayName}
          unreadCount={unreadCount}
          onProfile={h.openProfile}
          onNotifications={h.openNotifications}
          onSettings={h.openSettingsTab}
          amountsHidden={TABS_WITH_TOTALS.includes(tab) ? totalsHidden : undefined}
          onToggleAmounts={TABS_WITH_TOTALS.includes(tab) ? h.toggleTotalsHidden : undefined}
        />
      ) : null}

      {homeKept || tab === "dashboard" ? (
        <AmbienceShown value={tab === "dashboard"}>
          <KeptScreen active={tab === "dashboard"} stayAttached>
            <MemoDashboardScreen
              key={`dashboard-${language}`}
              period={dashboardPeriod}
              setPeriod={setDashboardPeriod}
              monthOptions={monthOptions}
              summary={summary}
              debts={debts}
              fullCategorySummary={fullCategorySummary}
              cashflowTrend={cashflowTrend}
              recent={recent}
              onOpenTransaction={h.openLedgerEntry}
              onOpenTransactions={h.openTransactionsTab}
              onOpenIncome={h.openIncome}
              onOpenExpense={h.openExpense}
              onOpenNet={h.openNet}
              onOpenDay={h.openDay}
              heroMode={dashboardHeroMode}
              onHeroModeChange={h.changeDashboardHeroMode}
              calendarMonth={dashboardCalendarMonth}
              onCalendarMonthChange={setDashboardCalendarMonth}
              calendarFlow={dashboardCalendarFlow}
              onCalendarFlowChange={setDashboardCalendarFlow}
              onOpenMonth={h.openMonth}
              onOpenDebts={h.openDebtsWithDirection}
              onOpenCashflow={h.openCashflowTab}
              onOpenCategories={h.openDashboardCategories}
              reviewCount={reviewCount}
              onOpenReview={h.openReviewTab}
              showDebtCashflow={showDebtCashflow}
              backupUnhealthy={backupUnhealthy}
              onOpenBackup={h.openBackupTab}
              subscriptionsCard={subscriptionsCard}
              challengesCard={challengesCard}
              scrollOffset={scrollOffsets.current.dashboard}
              onScrollOffsetChange={h.saveDashboardScroll}
              amountsHidden={totalsHidden}
              today={today}
            />
          </KeptScreen>
        </AmbienceShown>
      ) : null}

      {tab === "categories" ? (
        <CategoriesScreen
          period={categoryPeriod}
          categories={categoryDetailsSummary}
          onBack={goBack}
          scrollOffset={scrollOffsets.current.categories}
          onScrollOffsetChange={(offset) => saveScrollOffset("categories", offset)}
        />
      ) : null}

      {tab === "cashflow" ? (
        <CashflowTrendScreen
          trend={cashflowTrend}
          onBack={goBack}
          onOpenMonthCategories={(month) => openCategoriesForPeriod({ mode: "month", month })}
          scrollOffset={scrollOffsets.current.cashflow}
          onScrollOffsetChange={(offset) => saveScrollOffset("cashflow", offset)}
        />
      ) : null}

      {tab === "planning" ? (
        <PlanningScreen
          budgets={budgetStatuses}
          accounts={accountBalances}
          recurringRules={recurringRules}
          upcomingRecurring={upcomingRecurring}
          reminders={debtReminders}
          monthOptions={monthOptions}
          categoryOptions={categoryOptions}
          busy={busy}
          onBack={goBack}
          onSaveBudget={savePlanningBudget}
          onDeleteBudget={requestDeleteBudget}
          onOpenAccounts={h.openAccounts}
          accountsSummary={t("{{count}} accounts", { count: accountBalances.length })}
          onToggleRecurring={toggleRecurringRule}
          onDeleteRecurring={requestDeleteRecurringRule}
          onGenerateDebtReminders={generateDebtReminderNotifications}
          subscriptionsSummary={subscriptionsSummary}
          onOpenSubscriptions={h.openSubscriptionsFromPlanning}
          challengesSummary={challengesSummary}
          onOpenChallenges={() => navigate("challenges")}
          scrollOffset={scrollOffsets.current.planning}
          onScrollOffsetChange={(offset) => saveScrollOffset("planning", offset)}
        />
      ) : null}

      {tab === "reports" ? (
        <ReportsScreen
          overview={reportOverview}
          trend={cashflowTrend}
          categories={reportCategorySummary}
          onBack={goBack}
          onOpenCashflow={() => navigate("cashflow")}
          onOpenCategories={() => openCategoriesForPeriod({ mode: "month", month: "all" })}
          showDebtCashflow={showDebtCashflow}
          scrollOffset={scrollOffsets.current.reports}
          onScrollOffsetChange={(offset) => saveScrollOffset("reports", offset)}
        />
      ) : null}

      {notesKept || tab === "smartNotes" ? (
        <KeptScreen active={tab === "smartNotes"}>
        <SmartNotesScreen
          key={`notes-${language}-${today}`}
          notes={smartNotes}
          text={smartNoteText}
          settings={smartParserSettings}
          accounts={pickableAccountNames}
          editingNoteId={editingSmartNoteId}
          busy={smartParserBusy || busy}
          onBack={goBack}
          onTextChange={setSmartNoteText}
          onSettingsChange={setSmartParserSettings}
          onParse={parseSmartNoteNow}
          onReviewDraft={useSmartParseDraft}
          onAcceptDraft={acceptSmartDraft}
          onIgnoreDraft={requestIgnoreSmartDraft}
          onIgnoreNote={requestIgnoreSmartNote}
          onEditNote={editSmartNote}
          onCancelEdit={cancelSmartNoteEdit}
          onSoftDeleteNote={requestSoftDeleteSmartNote}
          onHardDeleteNote={requestHardDeleteSmartNote}
          showBack={false}
          scrollOffset={scrollOffsets.current.smartNotes}
          onScrollOffsetChange={(offset) => saveScrollOffset("smartNotes", offset)}
        />
        </KeptScreen>
      ) : null}

      {ledgerKept || tab === "transactions" ? (
        <KeptScreen active={tab === "transactions"}>
          <MemoTransactionsScreen
            key={`transactions-${language}`}
            totalsHidden={totalsHidden}
            filter={filter}
            setFilter={setFilter}
            monthOptions={monthOptions}
            categoryOptions={categoryOptions}
            transactions={transactions}
            ledgerSummary={ledgerSummary}
            onLoadMore={loadMoreTransactions}
            onOpenTransaction={h.openLedgerEntry}
            selectedIds={selectedTransactionIds}
            onToggleSelection={toggleTransactionSelection}
            onClearSelection={h.clearTransactionSelection}
            onMoveSelected={h.moveSelectedTransactions}
            onMarkSelectedImportant={h.markSelectedImportant}
            onUnmarkSelectedImportant={h.unmarkSelectedImportant}
            onDeleteSelected={h.deleteSelectedTransactions}
            busy={busy}
            scrollOffset={scrollOffsets.current.transactions}
            onScrollOffsetChange={h.saveTransactionsScroll}
          />
        </KeptScreen>
      ) : null}

      {tab === "sync" ? (
        <SyncScreen
          busy={busy}
          total={summary?.count ?? 0}
          onImportMoneyLover={importMoneyLoverCsv}
          onExportMoneyLover={exportMoneyLoverCsv}
          onImportIOMoney={importIOMoneyCsv}
          onExportIOMoney={exportIOMoneyCsv}
          onClear={clearAll}
          onBack={goBack}
          categories={categories.length}
          months={months.length}
          scrollOffset={scrollOffsets.current.sync}
          onScrollOffsetChange={(offset) => saveScrollOffset("sync", offset)}
        />
      ) : null}

      {tab === "cleanup" ? (
        <CleanupScreen
          items={cleanupItems}
          busy={busy}
          onBack={goBack}
          onRefresh={refreshMaintenance}
          onPurge={requestPurgeCleanupItems}
          scrollOffset={scrollOffsets.current.cleanup}
          onScrollOffsetChange={(offset) => saveScrollOffset("cleanup", offset)}
        />
      ) : null}

      {tab === "undo" ? (
        <UndoScreen
          items={undoItems}
          busy={busy}
          onBack={goBack}
          onRefresh={refreshMaintenance}
          onUndo={requestUndoItem}
          scrollOffset={scrollOffsets.current.undo}
          onScrollOffsetChange={(offset) => saveScrollOffset("undo", offset)}
        />
      ) : null}

      {debtsKept || tab === "debts" ? (
        <KeptScreen active={tab === "debts"}>
        <PeopleTab key={`people-${language}-${today}`} view={peopleView} onViewChange={setPeopleView}>
        {peopleView === "contacts" ? (
          <ContactsScreen
            onOpenPerson={h.openPerson}
            onAddPerson={h.addPerson}
            people={counterparties}
            debts={debts}
            busy={busy}
            onLoadContacts={async () => ((await ensureContactsAccess()) ? listAllContacts() : null)}
            onImport={importContacts}
            onRefreshAll={refreshAllContacts}
            onClearContactData={requestClearContactData}
            notify={notify}
            initialShown={contactsShown.current}
            onShownChange={(count) => {
              contactsShown.current = count;
            }}
            scrollOffset={contactsScroll.current}
            onScrollOffsetChange={(offset) => {
              contactsScroll.current = offset;
            }}
          />
        ) : (
        <MemoDebtsScreen
          key={`debts-${language}`}
          totalsHidden={totalsHidden}
          accounts={pickableAccountNames}
          debts={debts}
          debtPayments={debtPayments}
          busy={busy}
          paymentDraft={debtPaymentDraft}
          onEditDebt={h.openDebtEdit}
          onQuickSettle={h.quickSettleDebts}
          onAddDebtForPerson={h.openDebtCreateForPerson}
          onDuplicateDebt={h.duplicateDebt}
          counterparties={counterparties}
          paymentQrCodes={paymentQrCodes}
          onOpenPerson={h.openPerson}
          onRemindPerson={h.openReminder}
          onQuickPay={h.openQuickPay}
          onRequestQr={h.requestForDebt}
          bankApps={entryDefaults.bankApps}
          onBankAppsChange={h.changeBankApps}
          onAddLegacyToLedger={h.addLegacyPaymentToLedger}
          onDeleteDebts={h.requestDeleteDebts}
          onEditGroup={h.openDebtGroupEdit}
          onOpenPayment={h.openDebtPayment}
          onOpenPaymentEdit={h.openDebtPaymentEdit}
          onPaymentChange={setDebtPaymentDraft}
          onClosePayment={h.requestCloseDebtPayment}
          onSavePayment={h.saveDebtPayment}
          directionFilter={debtDirectionFilter}
          onDirectionFilterChange={setDebtDirectionFilter}
          scrollOffset={scrollOffsets.current.debts}
          onScrollOffsetChange={h.saveDebtsScroll}
        />
        )}
        </PeopleTab>
        </KeptScreen>
      ) : null}

      {tab === "settings" ? (
        <SettingsScreen
          onBack={goBack}
          displayName={displayName}
          total={summary?.count ?? 0}
          categories={categories.length}
          months={months.length}
          themeMode={themeController.mode}
          themeId={themeController.themeId}
          themes={themeController.themes}
          unlockedRewards={challengeBoard?.unlocked ?? NO_REWARDS}
          themeAccess={challengeBoard?.access}
          onEditProfile={openProfile}
          onThemeModeChange={updateThemeMode}
          onThemeChange={updateThemeId}
          onLanguageChange={updateLanguage}
          showDebtCashflow={showDebtCashflow}
          onShowDebtCashflowChange={updateShowDebtCashflow}
          entryDefaults={entryDefaults}
          onEntryDefaultsChange={updateEntryDefaults}
          notifyPayEnabled={notifyPayEnabled}
          onNotifyPayChange={h.changeNotifyPay}
          categoryNames={pickableCategories}
          accountNames={pickableAccountNames}
          onOpenPlanning={() => navigate("planning")}
          onOpenReports={() => navigate("reports")}
          onOpenSync={() => navigate("sync")}
          onOpenCleanup={() => {
            refreshMaintenance();
            navigate("cleanup");
          }}
          onOpenUndo={() => {
            refreshMaintenance();
            navigate("undo");
          }}
          reviewCount={reviewCount}
          onOpenReview={() => navigate("review")}
          onOpenBackup={() => navigate("backup")}
          myAccounts={myAccounts}
          onOpenMyAccounts={h.openMyAccounts}
          onOpenAccounts={h.openAccounts}
          accountsSummary={t("{{count}} accounts", { count: accountBalances.length })}
          subscriptionReminders={subscriptionReminders}
          remindersBlocked={remindersBlocked}
          onSubscriptionRemindersChange={h.changeSubscriptionReminders}
          exchangeRatesAuto={autoRates}
          exchangeRatesStatus={
            fetchedRates
              ? t("Vietcombank sell rate · updated {{time}}", { time: fetchedAtText(fetchedRates.fetchedAt) })
              : autoRates
                ? t("Not updated yet: needs a network connection.")
                : t("No rates are fetched. Only the rates you type are used.")
          }
          onExchangeRatesAutoChange={h.changeAutoRates}
          onUpdateRatesNow={h.updateRatesNow}
          downloadSettings={downloadSettings}
          onDownloadSettingsChange={h.changeDownloadSettings}
          iconPackStatus={
            packMeta && packMeta.version > 0
              ? t("Version {{date}} · {{size}} · checked {{time}}", {
                  date: new Date(packMeta.version * 1000).toLocaleDateString("vi-VN"),
                  size: sizeText(packMeta.bytes),
                  time: fetchedAtText(packMeta.checkedAt)
                })
              : t("{{count}} icons built in; the full pack is not downloaded yet.", { count: BUNDLED_BRAND_ICONS.length })
          }
          onUpdateIconPack={h.updateIconPack}
          onAllowNotices={h.allowNotices}
          appVersion={APP_VERSION}
          onOpenWhatsNew={() => setWhatsNew({ entries: changelogUpTo(APP_VERSION), afterUpdate: false })}
          onToggleFrameMeter={() => {
            const shown = !frameMeterShown;
            setFrameMeterShown(shown);
            setSetting(FRAME_METER_SETTING, shown ? "1" : "0").catch(() => undefined);
          }}
          scrollOffset={scrollOffsets.current.settings}
          onScrollOffsetChange={(offset) => saveScrollOffset("settings", offset)}
        />
      ) : null}

      {tab === "review" ? (
        <LegacyReviewScreen
          requestConfirmation={requestConfirmation}
          categories={categories.filter((category) => category !== "Debt" && category !== "Transfer")}
          onBack={() => {
            refreshReviewCount();
            goBack();
          }}
          onChanged={async () => {
            await refresh();
            await refreshReviewCount();
          }}
          notify={notify}
          ownRates={subscriptionRates}
          fetchedRates={fetchedRates}
          scrollOffset={scrollOffsets.current.review}
          onScrollOffsetChange={(offset) => saveScrollOffset("review", offset)}
        />
      ) : null}

      {tab === "backup" ? (
        <BackupScreen
          onBack={goBack}
          onChanged={async () => {
            await refresh();
            await refreshBackupHealth();
            await refreshReviewCount();
            // A restored file from before 2.36 moves its receiving accounts: say what it did.
            loadMergeSummary();
          }}
          notify={notify}
          requestConfirmation={requestConfirmation}
          scrollOffset={scrollOffsets.current.backup}
          onScrollOffsetChange={(offset) => saveScrollOffset("backup", offset)}
        />
      ) : null}

      {tab === "subscriptions" ? (
        <SubscriptionsScreen
          subscriptions={subscriptions}
          members={subscriptionMembers}
          rates={estimateRates}
          today={today}
          onBack={goBack}
          onAdd={h.addSubscription}
          onOpen={h.openSubscription}
          onSettle={h.settleSubscription}
          cardWarnings={accountWarnings}
          onOpenAccounts={h.openAccounts}
          scrollOffset={scrollOffsets.current.subscriptions}
          onScrollOffsetChange={(offset) => saveScrollOffset("subscriptions", offset)}
        />
      ) : null}

      {tab === "challenges" ? (
        <ChallengesScreen
          challenges={challengeBoard?.challenges ?? []}
          progress={challengeBoard?.progress ?? NO_PROGRESS}
          unlocked={challengeBoard?.unlocked ?? NO_REWARDS}
          onBack={goBack}
          onNew={() => setChallengeCreateOpen(true)}
          onGiveUp={requestGiveUpChallenge}
          onOpenBadges={() => navigate("badges")}
          scrollOffset={scrollOffsets.current.challenges}
          onScrollOffsetChange={(offset) => saveScrollOffset("challenges", offset)}
        />
      ) : null}

      {tab === "badges" ? (
        <BadgesScreen
          unlocked={challengeBoard?.unlocked ?? NO_REWARDS}
          completed={challengeBoard?.completed ?? {}}
          rewardThemes={rewardThemes.filter((item) => item.unlockedBy)}
          access={challengeBoard?.access}
          onBack={goBack}
          scrollOffset={scrollOffsets.current.badges}
          onScrollOffsetChange={(offset) => saveScrollOffset("badges", offset)}
        />
      ) : null}

      <ChallengeCreateSheet
        visible={challengeCreateOpen}
        categories={pickableCategories}
        activeCount={activeChallenges.length}
        today={localDateKey()}
        readBefore={readSpendingBefore}
        busy={busy}
        onClose={() => setChallengeCreateOpen(false)}
        onStart={(draft) => void startChallenge(draft)}
      />
      {themeFallback ? (
        <ThemeFallbackSheet
          theme={themeController.themes.find((item) => item.id === themeFallback.themeId) ?? null}
          access={themeFallback.access}
          onClose={() => setThemeFallback(null)}
          onOpenChallenges={() => {
            setThemeFallback(null);
            navigate("challenges");
          }}
        />
      ) : null}
      {celebration ? (
        <RewardCelebration
          completed={celebration.completed}
          rewards={celebration.rewards}
          reopened={celebration.reopened}
          themes={rewardThemes}
          onClose={() => setCelebration(null)}
          onOpenBadges={() => {
            setCelebration(null);
            navigate("badges");
          }}
        />
      ) : null}

      {tab === "accounts" ? (
        <AccountsScreen
          accounts={accountBalances}
          subscriptions={subscriptions}
          today={today}
          reviewFirst={accountsReviewFirst}
          holderSuggestion={displayName}
          onBack={goBack}
          onSave={h.saveAccountDetails}
          onDelete={h.deleteAccountAsked}
          scrollOffset={scrollOffsets.current.accounts}
          onScrollOffsetChange={(offset) => saveScrollOffset("accounts", offset)}
        />
      ) : null}

      {/* Settings > My receiving accounts: the same accounts, on those people pay into. */}
      {tab === "myAccounts" ? (
        <AccountsScreen
          mode="receiving"
          accounts={accountBalances}
          subscriptions={subscriptions}
          today={today}
          requestFor={pendingRequest?.personName ?? null}
          holderSuggestion={displayName}
          onBack={h.leaveMyAccounts}
          onSave={h.saveAccountDetails}
          onDelete={h.deleteAccountAsked}
          scrollOffset={scrollOffsets.current.myAccounts}
          onScrollOffsetChange={(offset) => saveScrollOffset("myAccounts", offset)}
        />
      ) : null}

      {tab === "contact" ? (
        <ContactDetailScreen
          person={counterparties.find((item) => item.id === personSheetId) ?? null}
          people={counterparties}
          debts={debts}
          contact={personContact}
          qrCodes={personSheetQr}
          busy={busy}
          onBack={h.closeContactPage}
          onSave={h.savePerson}
          onDelete={h.deletePerson}
          onRefreshFromPhone={h.refreshPersonFromPhone}
          onLinkContact={h.linkPersonContact}
          onUnlinkContact={h.unlinkPersonContact}
          onChoosePhone={h.savePersonPhone}
          onRemind={h.remindFromPersonSheet}
          onMerge={h.mergePerson}
          onOpenDebt={h.openDebtFromContact}
          onNewDebt={h.openDebtCreateForPerson}
          onSaveQr={h.savePaymentQr}
          onReadQrAgain={h.readPaymentQrAgain}
          onMoveQr={h.movePaymentQr}
          onQrUsage={h.setPaymentQrUsageFor}
          onDeleteQr={h.deletePaymentQr}
          onQuickPay={h.openQuickPayForContact}
          onRequestQr={h.requestForPerson}
          scrollOffset={scrollOffsets.current.contact}
          onScrollOffsetChange={(offset) => saveScrollOffset("contact", offset)}
        />
      ) : null}


      {tab === "notifications" ? (
        <NotificationScreen
          onBack={goBack}
          notifications={notifications}
          onClear={clearNotifications}
          onOpenNotification={openNotificationTarget}
          scrollOffset={scrollOffsets.current.notifications}
          onScrollOffsetChange={(offset) => saveScrollOffset("notifications", offset)}
        />
      ) : null}

      <MemoTabBar key={`tabbar-${language}`} tab={tab} setTab={switchMainTab} bottomInset={insets.bottom} onAdd={h.toggleAddChooser} addOpen={addChooserOpen} />
      <BackdropBlurLayer />
      {frameMeterShown ? <FrameMeter tab={tab} /> : null}
      <MemoTransactionDetailsModal
        transaction={selectedTransaction}
        onClose={h.closeTransactionDetails}
        onEdit={h.openTransactionEdit}
        onDelete={h.deleteFromDetails}
      />
      <MemoEditorModal
        visible={Boolean(draft)}
        draft={draft}
        accounts={pickableAccountNames}
        categories={categories}
        categoryMetadata={categoryMetadata}
        busy={busy}
        editing={Boolean(editing)}
        recurrence={recurrence}
        onRecurrenceChange={setRecurrence}
        onChange={setDraft}
        onCreateCategory={h.createCategory}
        onClose={h.requestCloseEditor}
        onSave={h.saveDraft}
      />
      <MemoTransferModal
        visible={Boolean(transferDraft)}
        draft={transferDraft}
        accounts={pickableAccountNames}
        busy={busy}
        onChange={setTransferDraft}
        onClose={h.closeTransfer}
        onSave={h.saveTransferDraft}
        onDelete={h.deleteTransferDraft}
      />
      <MemoDebtEditorModal
        visible={Boolean(debtDraft)}
        draft={debtDraft}
        counterparties={counterparties}
        categories={pickableCategories}
        accounts={pickableAccountNames}
        locked={Boolean(editingDebt && editingDebt.paymentCount > 0) || Boolean(debtDraft?.split?.edit?.members.some((member) => member.paid > 0))}
        debts={debts}
        focusAmount={debtFormFocusAmount}
        resetKey={debtFormKey}
        onSaveAndAddAnother={h.saveDebtDraftAndAddAnother}
        onPickFromContacts={h.pickDebtPersonFromContacts}
        busy={busy}
        editing={Boolean(editingDebt)}
        onChange={setDebtDraft}
        onClose={h.closeDebtEditor}
        onSave={h.saveDebtDraft}
      />
      <MemoAddMenu
        open={addChooserOpen}
        tab={tab}
        bottomInset={insets.bottom}
        onClose={h.closeAddChooser}
        setTab={switchMainTab}
        onTransaction={h.openTransactionCreate}
        onTransfer={h.openTransferCreate}
        onDebt={h.openDebtCreateBlank}
        onSubscription={h.addSubscriptionFromMenu}
        onNote={h.addNoteFromMenu}
      />
      <BottomSheetModal
        visible={profileOpen}
        title={t("Profile")}
        onClose={closeProfile}
        footer={<PrimaryButton icon="save" text={t("Save profile")} onPress={saveProfile} disabled={busy} />}
      >
        <ProfileForm name={profileDraft} onNameChange={setProfileDraft} avatar={avatarDraft} onAvatarChange={changeAvatarDraft} />
      </BottomSheetModal>
      <MemoQuickSettleSheet
        target={quickSettle}
        accounts={pickableAccountNames}
        defaultAccount={(quickSettle && lastPaymentAccount(quickSettle.debts[0])) ?? quickSettle?.debts[0]?.account ?? accountBalances[0]?.name ?? "Cash"}
        busy={busy}
        onClose={h.closeQuickSettle}
        onConfirm={h.confirmQuickSettle}
        qrCodes={quickSettleQr}
        onPay={h.openSettlePay}
        bankApps={entryDefaults.bankApps}
        onBankAppsChange={h.changeBankApps}
      />
      <QuickPaySheet
        target={quickPay}
        template={entryDefaults.transferNote}
        myName={displayName}
        onClose={h.closeQuickPay}
        onAskTransferred={h.askQuickPayTransferred}
        onPayCodeChange={h.savePayCodeFor}
        bankApps={entryDefaults.bankApps}
        onBankAppsChange={h.changeBankApps}
      />
      <RequestQrSheet
        target={requestQr}
        accounts={myAccounts}
        myName={displayName}
        notifyHint={notifyPayAvailable && !(notifyPayEnabled && notifyPayHasAccess())}
        onClose={h.closeRequestQr}
        onPayCodeChange={h.saveRequestCodeFor}
      />
      <SubscriptionEditorSheet
        visible={editingSubscriptionId !== undefined}
        subscription={findSubscription(editingSubscriptionId)}
        accounts={pickableAccountNames}
        categories={pickableCategories}
        busy={busy}
        rates={estimateRates}
        ownRates={subscriptionRates}
        fetchedRates={fetchedRates}
        onRateChange={h.changeSubscriptionRate}
        onClose={h.closeSubscriptionEditor}
        onSave={h.saveSubscriptionDraft}
      />
      <SubscriptionDetailSheet
        subscription={findSubscription(detailSubscriptionId)}
        payments={subscriptionPayments}
        today={today}
        rates={estimateRates}
        onClose={() => setDetailSubscriptionId(null)}
        onEdit={h.editSubscription}
        onSettle={h.settleSubscription}
        onCancel={h.askCancelSubscription}
        onPause={h.pauseSubscription}
        onResume={h.resumeSubscription}
        onDelete={h.deleteSubscription}
        onShare={h.shareSubscription}
        sharing={(() => {
          const item = findSubscription(detailSubscriptionId);
          const rows = item ? memberStatuses(item, subscriptionMembers, subscriptionPayments, shareDebts, debts, estimateRates) : [];
          return rows.length ? <SubscriptionMemberRows rows={rows} people={counterparties} onRequest={h.requestShare} /> : null;
        })()}
      />
      <SubscriptionMembersSheet
        subscription={findSubscription(sharingSubscriptionId)}
        members={subscriptionMembers}
        people={counterparties}
        busy={busy}
        rates={estimateRates}
        onClose={() => setSharingSubscriptionId(null)}
        onSave={h.saveMembers}
      />
      <SubscriptionCancelSheet subscription={findSubscription(cancelSubscriptionId)} busy={busy} onConfirm={h.confirmCancelSubscription} onClose={() => setCancelSubscriptionId(null)} />
      <SubscriptionDueSheet
        subscription={findSubscription(confirmBillId)}
        confirming
        today={today}
        accounts={pickableAccountNames}
        busy={busy}
        rates={estimateRates}
        onRecord={(amount, account) => void h.answerBillConfirm(amount, account)}
        onSkip={() => void h.answerBillConfirm(null, "")}
        onEnded={() => setConfirmBillId(null)}
        onClose={() => setConfirmBillId(null)}
      />
      <SubscriptionDueSheet
        subscription={findSubscription(dueSubscriptionId)}
        today={today}
        accounts={pickableAccountNames}
        busy={busy}
        rates={estimateRates}
        charged={dueCharged}
        onRecord={h.recordDueRenewal}
        onSkip={h.skipDueRenewal}
        onEnded={h.endDueSubscription}
        onClose={() => {
          setDueSubscriptionId(null);
          setDueCharged(null);
        }}
      />
      <RequestPaidSheet prompt={requestPrompt} busy={busy} onRecord={h.recordRequestPaid} onSkip={h.skipRequestPaid} />
      <DownloadConfirmSheet question={downloadAsk?.question ?? null} what={downloadAsk?.what ?? ""} onAnswer={answerDownload} />
      {/* "+ Add account" in any account picker: the new account is picked once saved. */}
      <AccountSheet
        account={addAccountOpen ? null : undefined}
        subscriptions={subscriptions}
        accounts={accountBalances}
        onClose={() => finishAddAccount(null)}
        onSave={async (details, openingBalance, receiving, links) => {
          const error = await h.saveAccountDetails(null, details, openingBalance, receiving, links);
          if (!error) finishAddAccount(details.name.trim());
          return error;
        }}
      />
      <UndoToast toast={undoToast} bottom={insets.bottom + theme.sizing.tabBase + theme.space.xl} onDismiss={() => setUndoToast(null)} />
      <MemoReminderSheet
        person={counterparties.find((item) => item.id === reminderPersonId) ?? null}
        displayName={(() => {
          const person = counterparties.find((item) => item.id === reminderPersonId);
          return person ? personLabel(person, nameDisambiguators(counterparties)) : undefined;
        })()}
        debts={reminderDebts}
        onClose={h.closeReminder}
        onReminded={h.markPersonReminded}
        onPickPhoneFromContacts={h.linkPersonContact}
        onSavePhone={h.savePersonPhone}
        notify={notify}
      />
      <BottomSheetModal
        visible={Boolean(choiceSheet)}
        title={choiceSheet?.title ?? ""}
        onClose={() => {
          setChoiceSheet(null);
          choiceResolver.current?.(null);
          choiceResolver.current = null;
        }}
      >
        {choiceSheet?.message ? <Text style={styles.choiceMessage}>{choiceSheet.message}</Text> : null}
        {choiceSheet?.options.map((option) => (
          <ActionOption key={option.label} icon={option.icon} text={option.label} destructive={option.destructive} onPress={option.onPress} />
        ))}
      </BottomSheetModal>
      <WhatsNewSheet entries={whatsNew?.entries ?? null} afterUpdate={whatsNew?.afterUpdate ?? false} onClose={closeWhatsNew} />
      <ConfirmDialog
        visible={Boolean(confirmDialog)}
        title={confirmDialog?.title ?? ""}
        message={confirmDialog?.message ?? ""}
        confirmText={confirmDialog?.confirmText ?? t("Confirm")}
        cancelText={confirmDialog?.cancelText}
        confirmIcon={confirmDialog?.confirmIcon}
        destructive={confirmDialog?.destructive}
        onCancel={() => setConfirmDialog(null)}
        onConfirm={() => {
          const action = confirmDialog?.onConfirm;
          setConfirmDialog(null);
          action?.();
        }}
      />
    </SafeAreaView>
    </PullRefreshProvider>
  );
}

function parseSmartParserSettings(value: string | null): SmartParserSettings {
  if (!value) return DEFAULT_SMART_PARSER_SETTINGS;
  try {
    const parsed = JSON.parse(value) as Partial<SmartParserSettings>;
    return {
      provider: parsed.provider === "online" ? "online" : "local",
      endpoint: typeof parsed.endpoint === "string" ? parsed.endpoint : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: typeof parsed.model === "string" ? parsed.model : "",
      defaultAccount: typeof parsed.defaultAccount === "string" ? parsed.defaultAccount : ""
    };
  } catch {
    return DEFAULT_SMART_PARSER_SETTINGS;
  }
}

function transactionInputFromSmartDraft(smartDraft: SmartNoteDraft): TransactionInput {
  const result = smartDraft.payload;
  return {
    externalId: null,
    note: result.note,
    amount: result.amount,
    category: result.category,
    reportGroup: result.reportGroup,
    debtId: null,
    account: result.account,
    // The app is VND only.
    currency: "VND",
    date: result.date,
    event: result.event,
    excludeReport: result.excludeReport,
    important: result.important,
    // No amount found in the note: kept as "not sure" so it shows up in that filter.
    amountUncertain: result.amount === 0
  };
}

function isDebtPaymentDirty(draft: DebtPaymentDraft, baseline: DebtPaymentDraft | null) {
  if (!baseline) return true;
  return (
    draft.debtId !== baseline.debtId ||
    draft.amount !== baseline.amount ||
    draft.date !== baseline.date ||
    draft.note.trim() !== baseline.note.trim() ||
    draft.account.trim() !== baseline.account.trim()
  );
}

function isPersistedTransactionId(id: number) {
  return id > 0;
}

function isDebtOnlyLedgerId(id: number) {
  return id < 0;
}

const useStyles = makeStyles((t) => ({
  shell: { flex: 1, backgroundColor: t.colors.shell },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: t.space.md },
  loadingText: { color: t.colors.muted, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.semiBold },
  choiceMessage: { color: t.colors.subtle, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.medium, lineHeight: 20, marginBottom: t.space.sm }
}));
