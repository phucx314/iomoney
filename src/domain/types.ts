import type { DebtSplitDraft } from "./debtSplit";
import type { AccountKind, AccountStatus } from "./accounts";
import type { ReceivingInfo } from "./receiving";
export type Transaction = {
  id: number;
  uid: string;
  externalId: string | null;
  note: string;
  amount: number;
  category: string;
  reportGroup: ReportGroup;
  debtId: number | null;
  debtUid?: string | null;
  /** Set on every row a debt payment made (cash or pay-later). */
  debtPaymentId?: number | null;
  debtPaymentUid?: string | null;
  /** Who the linked debt is with, for the "Debt payment · X" label. */
  debtCounterpartyName?: string | null;
  /** What the linked debt was for (its note), the title of a payment row without a note of its own. */
  debtNote?: string | null;
  debtDirection?: DebtDirection | null;
  debtKind?: DebtKind | null;
  /** Shared by both legs of a transfer between accounts. */
  transferId?: string | null;
  /** The recurring rule that made this row, if any. */
  recurringRuleId?: number | null;
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: boolean;
  important: boolean;
  /** "Not sure of the amount": an estimate, or 0 when not known yet. Totals count it as entered. */
  amountUncertain?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type TransactionInput = Omit<Transaction, "id" | "uid" | "createdAt" | "updatedAt" | "deletedAt"> & {
  uid?: string;
  deletedAt?: string | null;
};

export type ReportGroup = "income" | "gift" | "refund" | "transfer" | "expense" | "debt";

export type RecurrenceFrequency = "weekly" | "monthly" | "yearly";

export type RecurrenceDraft = {
  enabled: boolean;
  frequency: RecurrenceFrequency;
};

/** A row a recurring rule will add on a future date. Computed for display, never stored. */
export type UpcomingRecurringRow = {
  ruleId: number;
  note: string;
  amount: number;
  category: string;
  reportGroup: ReportGroup;
  account: string;
  date: string;
  frequency: RecurrenceFrequency;
};

export type TransferDraft = {
  transferId: string | null;
  fromAccount: string;
  toAccount: string;
  amount: number;
  date: string;
  note: string;
};

export type CsvTransaction = {
  externalId: string;
  note: string;
  amount: number;
  category: string;
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: boolean;
};

export type NativeCsvTransaction = {
  uid: string;
  externalId: string | null;
  note: string;
  amount: number;
  category: string;
  reportGroup: ReportGroup;
  debtUid?: string | null;
  debtPaymentUid?: string | null;
  transferId?: string | null;
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: boolean;
  important: boolean;
  amountUncertain?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type MonthlySummary = {
  month: string;
  income: number;
  gift: number;
  refund: number;
  /** Old rows marked "transfer" that were never paired; they still count as income until reviewed. */
  transfer: number;
  /** Income total. Debt money and paired transfers are not in it. */
  totalInflow: number;
  expense: number;
  /** Income minus expense. */
  net: number;
  /** Debt money in (borrowed, repayments received). Reported apart from income. */
  debtCashIn: number;
  /** Debt money out (lent, repayments made). Reported apart from expense. */
  debtCashOut: number;
  count: number;
  /** Rows in this summary whose amount is "not sure" (the totals are then approximate). */
  uncertainCount?: number;
};

export type CategorySummary = {
  category: string;
  amount: number;
  count: number;
  flow: "income" | "expense";
};

export type CashflowTrendPoint = {
  month: string;
  cashIn: number;
  cashOut: number;
  net: number;
  count: number;
};

export type CategoryMetadata = {
  name: string;
  icon: string;
  defaultReportGroup: ReportGroup;
  createdAt?: string;
  updatedAt?: string;
};

export type CounterpartyType = "person" | "organization";

export type Counterparty = {
  id: number;
  uid: string;
  name: string;
  type: CounterpartyType;
  /** The number reminders are sent to. */
  phone: string;
  /** The main email (from contacts: the one marked primary, else the first). */
  email: string;
  /** The contact's other emails. */
  otherEmails?: string[];
  /** Contact on this phone it is linked to (never exported). */
  contactId?: string | null;
  /** Photo copied into the app's storage. */
  avatarUri?: string | null;
  contactSyncedAt?: string | null;
  lastRemindedAt?: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/** they_owe_me: the other person owes the user. i_owe_them: the user owes the other person. */
export type DebtDirection = "they_owe_me" | "i_owe_them";
/**
 * cash: money really changed hands when the debt was made (a "debt" row moves the account).
 * deferred: "note it now, pay later" (nothing moves until a payment; each payment is a real
 * income or expense row in the debt's category).
 */
export type DebtKind = "cash" | "deferred";
/** Worked out from what is paid, never stored. */
export type DebtStatus = "open" | "partial" | "settled";

export type Debt = {
  id: number;
  uid: string;
  counterpartyId: number;
  counterpartyUid?: string;
  direction: DebtDirection;
  kind: DebtKind;
  principal: number;
  /** Category of the payments of a deferred debt. Null for cash debts. */
  category: string | null;
  /** Account the cash changed hands in. Null for deferred debts. */
  account: string | null;
  date: string;
  dueDate: string;
  note: string;
  /** "Not sure of the amount": principal is an estimate, or 0 when not known yet. */
  amountUncertain?: boolean;
  /** Debts made together by splitting one amount share this id; "" for a debt on its own. */
  groupId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

/**
 * A person's payment QR (VietQR, bank, wallet). What the code says is stored (`payload`) and the
 * QR is drawn from it. Codes added before 2.9 that could not be read keep their image instead
 * (`payload` empty, `imageUri` set).
 */
/** "favourite": used often (starred); "unused": kept but no longer used (dimmed, last). */
export type PaymentQrUsage = "favourite" | "normal" | "unused";

export type PaymentQrCode = {
  id: number;
  uid: string;
  counterpartyUid: string;
  /** Optional, e.g. "Vietcombank", "MoMo". */
  label: string;
  /**
   * Text inside the QR. Empty for an old image that could not be read, and for a typed account
   * that only can be copied (wallets, other banks).
   */
  payload: string;
  /** "typed": the user typed the account; its QR, if any, is made from it and changes with it. */
  source: "scan" | "typed";
  /** Id in domain/banks.ts, or null (unknown bank, "other"). */
  bankId: string | null;
  accountNumber: string;
  accountName: string;
  /** Old image (copy in the app's own folder); empty once the payload is known. */
  imageUri: string;
  /** Old image that was scanned and has no readable QR: the user may add it again. */
  unreadable: boolean;
  /** Favourites first, accounts no longer used last (domain/paymentQrUsage.ts). */
  usage: PaymentQrUsage;
  /** The user's order inside the account's usage group. */
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

/**
 * One of the user's own accounts, to be paid back into (Settings > My receiving accounts). Kept apart
 * from the people's codes (PaymentQrCode): it belongs to nobody in the contact book.
 */
export type MyAccount = {
  id: number;
  uid: string;
  label: string;
  /** Text inside the QR it was read from, or made from a typed account ("" when none can be made). */
  payload: string;
  source: "scan" | "typed";
  bankId: string | null;
  accountNumber: string;
  accountName: string;
  /** The account a request QR starts with (domain/requestQr.ts defaultMyAccount). */
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type DebtSummary = Debt & {
  counterpartyName: string;
  counterpartyType: CounterpartyType;
  paidAmount: number;
  remainingAmount: number;
  status: DebtStatus;
  paymentCount: number;
  /** Payments from older versions that never had a ledger row. */
  legacyPaymentCount: number;
};

export type DebtPayment = {
  id: number;
  uid: string;
  debtId: number;
  debtUid?: string;
  amount: number;
  date: string;
  note: string;
  account: string;
  /** Saved by an older version without a ledger row. New payments always have exactly one. */
  legacy: boolean;
  /** The one ledger row of this payment (null only for legacy payments). */
  transactionId: number | null;
  transactionUid?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DebtPaymentHistory = DebtPayment;

export type CleanupRecordType = "transaction" | "debt" | "counterparty";

export type CleanupItem = {
  key: string;
  type: CleanupRecordType;
  id: number;
  title: string;
  subtitle: string;
  deletedAt: string;
};

export type UndoItem = {
  id: number;
  action: "create" | "update" | "delete";
  targetType: "transaction" | "debt" | "debt_payment" | "transaction_batch" | "debt_batch" | "counterparty_merge" | "counterparty";
  targetId: number | null;
  label: string;
  createdAt: string;
  undoneAt: string | null;
};

export type DebtDraft = {
  counterpartyId: number | null;
  newCounterpartyName: string;
  newCounterpartyType: CounterpartyType;
  direction: DebtDirection;
  kind: DebtKind;
  amount: number;
  /** Required for deferred debts. */
  category: string;
  /** Used for cash debts. */
  account: string;
  date: string;
  dueDate: string;
  note: string;
  /** "Not sure of the amount": allows 0 (not known yet) or an estimate. */
  amountUncertain?: boolean;
  /** Two or more people: the amount is split, one debt each (domain/debtSplit.ts). New debts only. */
  split?: DebtSplitDraft | null;
};

export type DebtPaymentDraft = {
  id?: number;
  debtId: number;
  amount: number;
  date: string;
  note: string;
  account: string;
};

/** What to do with the part of a payment above what is still owed. */
export type OverpaymentChoice = "new_debt" | "extra_flow" | "drop";

export type LedgerFilterSummary = {
  earned: number;
  spent: number;
  count: number;
};

export type BudgetLimit = {
  id: number;
  category: string;
  month: string;
  limitAmount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type BudgetStatus = BudgetLimit & {
  spentAmount: number;
  remainingAmount: number;
  usageRatio: number;
};

export type AccountBalance = {
  id: number;
  name: string;
  openingBalance: number;
  /** Balance from rows dated today or earlier. */
  currentBalance: number;
  /** Sum of rows dated after today (not in the balance yet). */
  upcomingAmount: number;
  upcomingCount: number;
  transactionCount: number;
  /** What the account is (domain/accounts.ts): kind, issuer, a card's last 4 and expiry, status. */
  kind: AccountKind;
  issuer: string;
  /** The known bank or wallet (domain/banks.ts), stored or matched from the issuer; "" when unknown. */
  bankId: string;
  /** Full number of a bank account or e-wallet; "" for cards and older rows. */
  accountNumber: string;
  /** A wallet's linked bank accounts and cards, by name (domain/walletLinks.ts). */
  linkedTo: string[];
  /** The wallets linked to this bank account or card, by name. */
  linkedBy: string[];
  last4: string;
  expiry: string;
  status: AccountStatus;
  /** Whether people pay into it (bank accounts and e-wallets only), with its QR and holder name (domain/receiving.ts). */
  receiving: ReceivingInfo;
  /** Added when the old receiving accounts moved here and it might be the same as another account: the user checks it. */
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type RecurringRule = {
  id: number;
  uid: string;
  note: string;
  amount: number;
  category: string;
  reportGroup: ReportGroup;
  account: string;
  currency: string;
  startDate: string;
  nextDate: string;
  frequency: RecurrenceFrequency;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type BackupSnapshot = {
  id: number;
  filename: string;
  uri: string;
  recordCount: number;
  createdAt: string;
  deletedAt: string | null;
};

export type DebtReminder = {
  debtId: number;
  counterpartyName: string;
  direction: DebtDirection;
  kind: DebtKind;
  remainingAmount: number;
  dueDate: string;
  daysUntilDue: number;
};

export type ReportOverview = {
  records: number;
  months: number;
  totalCashIn: number;
  totalCashOut: number;
  /** Debt money in and out over all time, kept apart from cash in / out. */
  debtCashIn: number;
  debtCashOut: number;
  net: number;
  averageMonthlyNet: number;
  bestMonth: CashflowTrendPoint | null;
  weakestMonth: CashflowTrendPoint | null;
};

export type SmartParserSettings = {
  provider: "local" | "online";
  endpoint: string;
  apiKey: string;
  model: string;
  defaultAccount: string;
};

export type SmartParseResult = {
  note: string;
  amount: number;
  category: string;
  reportGroup: ReportGroup;
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: boolean;
  important: boolean;
  confidence: number;
  source: "local" | "online";
  warnings: string[];
};

export type SmartNoteStatus = "parsed" | "converted" | "ignored";
export type SmartNoteDraftStatus = "pending" | "converted" | "ignored";

export type SmartNoteDraft = {
  id: number;
  uid: string;
  noteId: number;
  draftIndex: number;
  payload: SmartParseResult;
  status: SmartNoteDraftStatus;
  duplicateCount: number;
  transactionId: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type SmartNote = {
  id: number;
  uid: string;
  content: string;
  contentHash: string;
  parserProvider: SmartParserSettings["provider"];
  parserModel: string;
  status: SmartNoteStatus;
  parsedCount: number;
  convertedCount: number;
  duplicateCount: number;
  ignoredAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  drafts: SmartNoteDraft[];
};

export type ImportResult = {
  inserted: number;
  skippedDuplicates: number;
  invalidRows: Array<{ row: number; reason: string }>;
};

export type AppNotificationType = "success" | "warning" | "danger" | "sync" | "system";
export type AppNotificationTargetType = "transaction" | "debt" | "subscription";

export type AppNotification = {
  id: number;
  type: AppNotificationType;
  message: string;
  targetType: AppNotificationTargetType | null;
  targetId: number | null;
  readAt: string | null;
  createdAt: string;
  deletedAt: string | null;
};

export type TransactionFilter = {
  query: string;
  period: PeriodFilter;
  categories: string[];
  flow: "all" | "expense" | "income";
  scope: "all" | "operating" | "debt";
  sort: TransactionSort;
  /** Only rows whose amount is marked "not sure" (to find and fix them later). */
  uncertainOnly?: boolean;
};

export type TransactionSort = "dateDesc" | "createdDesc" | "updatedDesc" | "amountDesc" | "amountAsc";

export type PeriodFilter =
  | {
      mode: "month";
      month: string;
    }
  | {
      mode: "range";
      startDate: string;
      endDate: string;
    };

export type Tab =
  | "dashboard"
  | "transactions"
  /** The People tab: Debts and Contacts (see domain/peopleTab). */
  | "debts"
  | "sync"
  | "settings"
  | "notifications"
  | "categories"
  | "cashflow"
  | "planning"
  | "reports"
  | "smartNotes"
  | "cleanup"
  | "undo"
  | "review"
  | "backup"
  /** One person's page in the contact book. */
  | "contact"
  /** Settings > My receiving accounts. */
  | "myAccounts"
  /** Settings > Accounts & cards. */
  | "accounts"
  /** Subscriptions, from the Home card or Planning. */
  | "subscriptions"
  /** Spending challenges, from the Home card or Planning; and their badges. */
  | "challenges"
  | "badges";
