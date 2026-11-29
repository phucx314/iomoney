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
  debtPaymentId?: number | null;
  debtPaymentUid?: string | null;
  debtPaymentRecordCashFlow?: boolean | null;
  ledgerRecordType?: "transaction" | "debt_payment";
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
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type TransactionInput = Omit<Transaction, "id" | "uid" | "createdAt" | "updatedAt" | "deletedAt"> & {
  uid?: string;
  deletedAt?: string | null;
};

export type ReportGroup = "income" | "gift" | "refund" | "transfer" | "expense" | "loan_out" | "loan_repayment" | "borrowed" | "debt_payment";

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
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: boolean;
  important: boolean;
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
  phone: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DebtDirection = "lent" | "borrowed";
export type DebtStatus = "open" | "partial" | "settled";

export type Debt = {
  id: number;
  uid: string;
  counterpartyId: number;
  counterpartyUid?: string;
  direction: DebtDirection;
  principalAmount: number;
  currency: string;
  startDate: string;
  dueDate: string;
  note: string;
  status: DebtStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type DebtSummary = Debt & {
  counterpartyName: string;
  counterpartyType: CounterpartyType;
  paidAmount: number;
  remainingAmount: number;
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
  recordCashFlow: boolean;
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
  targetType: "transaction" | "debt" | "debt_payment" | "transaction_batch";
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
  amount: number;
  currency: string;
  date: string;
  dueDate: string;
  note: string;
  account: string;
};

export type DebtPaymentDraft = {
  id?: number;
  debtId: number;
  amount: number;
  date: string;
  note: string;
  account: string;
  recordCashFlow: boolean;
};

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
export type AppNotificationTargetType = "transaction" | "debt";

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
  | "review";
