import { isReportGroup, normalizeReportGroup } from "../domain/reportGroup";
import { readPaymentQrUsage } from "../domain/paymentQrUsage";
import type { MyAccountRecord } from "./myAccountsRepository";
import type { ShareDebtRecord, SubscriptionMemberRecord, SubscriptionPaymentRecord, SubscriptionRecord } from "./subscriptionRepository";
import type { AccountDetailRecord } from "./accountRepository";
import type { ChallengeRecord, RewardRecord } from "./challengeRepository";
import type { PaymentQrRecord } from "./paymentQrRepository";
import { CategoryMetadata, Counterparty, CounterpartyType, CsvTransaction, Debt, DebtDirection, DebtKind, DebtPayment, NativeCsvTransaction, Transaction } from "../domain/types";

const HEADER = [
  "ID",
  "Note",
  "Amount",
  "Category",
  "Account",
  "Currency",
  "Date",
  "Event",
  "Exclude Report"
];

/**
 * Native CSV versions: 1 transactions only; 2 + categories; 3 + counterparties and debts;
 * 4 + debt payments; 5 = debt rework (debt kind / category / account, payment legacy flag,
 * transfer id); 6 + "amount not sure" flag on transactions and debts; 7 + a person's other
 * emails; 8 + payment QR codes (their text, bank and account); 9 + accounts typed by hand (which may have no
 * QR); 10 + an account's usage (favourite / no longer used; older files import as normal). Older
 * versions still import. Since 2.28 a version 10 file may also have "my_payment_qr" rows: the user's
 * own receiving accounts, in the payment QR columns (no person; usage "default" marks the default).
 * Versions before 2.28 leave those rows out as unreadable and restore the rest.
 * Since 2.29 also "subscription" and "subscription_payment" rows: the uid in the uid column and the
 * whole record as JSON in the note column, so no column is added; older versions leave them out.
 * Since 2.31 also "account_detail" rows the same way: an account's kind, issuer, a card's last 4
 * digits and expiry, and its status, keyed by the account's name (never a full card number).
 * Since 2.35 a bank account's or e-wallet's full `accountNumber` is in that JSON too; files without
 * it still import (the number already on the phone stays), so the version stays 10.
 * Since 2.45 also "challenge" and "reward_unlocked" rows the same way: spending challenges and the
 * rewards they unlocked (older versions leave them out).
 * Photos are not in the CSV.
 */
const IOMONEY_SCHEMA_VERSION = "11";

/** True when a native CSV version string is `min` or newer ("6" >= 5). */
const atLeast = (version: string, min: number) => Number(version) >= min;

const IOMONEY_V1_HEADER = [
  "schema_version",
  "uid",
  "external_id",
  "note",
  "amount",
  "category",
  "report_group",
  "account",
  "currency",
  "date",
  "event",
  "exclude_report",
  "important",
  "created_at",
  "updated_at",
  "deleted_at"
];

const IOMONEY_V2_HEADER = [
  "schema_version",
  "record_type",
  "uid",
  "external_id",
  "note",
  "amount",
  "category",
  "report_group",
  "account",
  "currency",
  "date",
  "event",
  "exclude_report",
  "important",
  "created_at",
  "updated_at",
  "deleted_at",
  "category_name",
  "category_icon",
  "category_default_report_group",
  "category_created_at",
  "category_updated_at"
];

const IOMONEY_V3_HEADER = [
  ...IOMONEY_V2_HEADER,
  "transaction_debt_uid",
  "counterparty_uid",
  "counterparty_name",
  "counterparty_type",
  "counterparty_phone",
  "counterparty_note",
  "counterparty_created_at",
  "counterparty_updated_at",
  "counterparty_deleted_at",
  "debt_uid",
  "debt_counterparty_uid",
  "debt_direction",
  "debt_principal_amount",
  "debt_currency",
  "debt_start_date",
  "debt_due_date",
  "debt_note",
  "debt_status",
  "debt_created_at",
  "debt_updated_at",
  "debt_deleted_at"
];

const IOMONEY_V4_HEADER = [
  ...IOMONEY_V3_HEADER,
  "debt_payment_uid",
  "debt_payment_debt_uid",
  "debt_payment_amount",
  "debt_payment_date",
  "debt_payment_note",
  "debt_payment_account",
  "debt_payment_record_cash_flow",
  "debt_payment_transaction_uid",
  "debt_payment_created_at",
  "debt_payment_updated_at",
  "debt_payment_deleted_at"
];

const IOMONEY_V5_HEADER = [
  ...IOMONEY_V4_HEADER,
  "transaction_transfer_id",
  "debt_kind",
  "debt_category",
  "debt_account",
  "debt_payment_legacy",
  "counterparty_email"
];

const IOMONEY_V6_HEADER = [...IOMONEY_V5_HEADER, "transaction_amount_uncertain", "debt_amount_uncertain"];

const IOMONEY_V7_HEADER = [...IOMONEY_V6_HEADER, "counterparty_other_emails"];

const IOMONEY_V8_HEADER = [
  ...IOMONEY_V7_HEADER,
  "payment_qr_uid",
  "payment_qr_counterparty_uid",
  "payment_qr_label",
  "payment_qr_payload",
  "payment_qr_bank_id",
  "payment_qr_account_number",
  "payment_qr_account_name",
  "payment_qr_sort_order",
  "payment_qr_created_at",
  "payment_qr_updated_at"
];

const IOMONEY_V9_HEADER = [...IOMONEY_V8_HEADER, "payment_qr_source"];

const IOMONEY_V10_HEADER = [...IOMONEY_V9_HEADER, "payment_qr_usage"];

const IOMONEY_HEADER = [...IOMONEY_V10_HEADER, "debt_group_id"];

const IOMONEY_COLUMN = IOMONEY_HEADER.reduce<Record<string, number>>((acc, name, index) => {
  acc[name] = index;
  return acc;
}, {});

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    if (row.some((value) => value !== "")) rows.push(row);
  }

  return rows;
}

export function parseMoneyLoverCsv(text: string): {
  rows: CsvTransaction[];
  invalidRows: Array<{ row: number; reason: string }>;
} {
  const rows = parseCsv(text);
  const invalidRows: Array<{ row: number; reason: string }> = [];
  if (rows.length === 0) return { rows: [], invalidRows: [{ row: 1, reason: "empty csv" }] };

  const header = rows[0].map((cell) => cell.trim());
  const validHeader = HEADER.every((name, index) => header[index] === name);
  if (!validHeader) {
    return {
      rows: [],
      invalidRows: [{ row: 1, reason: `expected header: ${HEADER.join(",")}` }]
    };
  }

  const parsed: CsvTransaction[] = [];
  rows.slice(1).forEach((cells, index) => {
    const rowNo = index + 2;
    if (cells.length !== HEADER.length) {
      invalidRows.push({ row: rowNo, reason: `expected ${HEADER.length} columns, got ${cells.length}` });
      return;
    }

    const amount = Number(cells[2]);
    if (!Number.isFinite(amount)) {
      invalidRows.push({ row: rowNo, reason: "amount must be a valid number" });
      return;
    }
    if (!isDdMmYyyy(cells[6])) {
      invalidRows.push({ row: rowNo, reason: "date must be dd/MM/yyyy" });
      return;
    }

    parsed.push({
      externalId: cells[0],
      note: cells[1],
      amount,
      category: cells[3] || "Other Expense",
      account: cells[4] || "Cash",
      currency: cells[5] || "VND",
      date: cells[6],
      event: cells[7] || "",
      excludeReport: /^true$/i.test(cells[8])
    });
  });

  return { rows: parsed, invalidRows };
}

export function toMoneyLoverCsv(transactions: Transaction[]): string {
  const rows = [
    HEADER,
    ...transactions.map((tx, index) => [
      tx.externalId || String(index + 1),
      tx.note,
      String(tx.amount),
      tx.category,
      tx.account,
      tx.currency,
      tx.date,
      tx.event,
      tx.excludeReport ? "True" : "False"
    ])
  ];
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(",")).join("\r\n")}\r\n`;
}

/** Which native CSV version a file is ("1".."11"), or null when it is not an IOMoney native CSV. */
export function iomoneyCsvVersion(text: string): string | null {
  const firstLine = (parseCsv(text)[0] ?? []).map((cell) => cell.trim());
  const same = (header: string[]) => firstLine.length === header.length && header.every((name, index) => firstLine[index] === name);
  if (same(IOMONEY_HEADER)) return "11";
  if (same(IOMONEY_V10_HEADER)) return "10";
  if (same(IOMONEY_V9_HEADER)) return "9";
  if (same(IOMONEY_V8_HEADER)) return "8";
  if (same(IOMONEY_V7_HEADER)) return "7";
  if (same(IOMONEY_V6_HEADER)) return "6";
  if (same(IOMONEY_V5_HEADER)) return "5";
  if (same(IOMONEY_V4_HEADER)) return "4";
  if (same(IOMONEY_V3_HEADER)) return "3";
  if (same(IOMONEY_V2_HEADER)) return "2";
  if (same(IOMONEY_V1_HEADER)) return "1";
  return null;
}

export function parseIOMoneyCsv(text: string): {
  rows: NativeCsvTransaction[];
  categoryMetadata: CategoryMetadata[];
  counterparties: Array<Omit<Counterparty, "id">>;
  debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>;
  debtPayments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }>;
  paymentQr: PaymentQrRecord[];
  myAccounts: MyAccountRecord[];
  subscriptions: SubscriptionRecord[];
  subscriptionPayments: SubscriptionPaymentRecord[];
  subscriptionMembers: SubscriptionMemberRecord[];
  subscriptionShares: ShareDebtRecord[];
  accountDetails: AccountDetailRecord[];
  challenges: ChallengeRecord[];
  rewards: RewardRecord[];
  invalidRows: Array<{ row: number; reason: string }>;
} {
  const rows = parseCsv(text);
  const invalidRows: Array<{ row: number; reason: string }> = [];
  if (rows.length === 0) return { rows: [], categoryMetadata: [], counterparties: [], debts: [], debtPayments: [], paymentQr: [], myAccounts: [], subscriptions: [], subscriptionPayments: [], subscriptionMembers: [], subscriptionShares: [], accountDetails: [], challenges: [], rewards: [], invalidRows: [{ row: 1, reason: "empty csv" }] };

  const header = rows[0].map((cell) => cell.trim());
  const validV11Header = header.length === IOMONEY_HEADER.length && IOMONEY_HEADER.every((name, index) => header[index] === name);
  const validV10Header = header.length === IOMONEY_V10_HEADER.length && IOMONEY_V10_HEADER.every((name, index) => header[index] === name);
  // Account details, subscriptions and my payment codes came with version 10.
  const recordVersion = validV11Header ? "11" : validV10Header ? "10" : null;
  const recordLength = validV11Header ? IOMONEY_HEADER.length : IOMONEY_V10_HEADER.length;
  const isRecordRow = (cells: string[]) => recordVersion !== null && cells.length === recordLength && cells[0] === recordVersion;
  const validV9Header = header.length === IOMONEY_V9_HEADER.length && IOMONEY_V9_HEADER.every((name, index) => header[index] === name);
  const validV8Header = header.length === IOMONEY_V8_HEADER.length && IOMONEY_V8_HEADER.every((name, index) => header[index] === name);
  const validV7Header = header.length === IOMONEY_V7_HEADER.length && IOMONEY_V7_HEADER.every((name, index) => header[index] === name);
  const validV6Header = header.length === IOMONEY_V6_HEADER.length && IOMONEY_V6_HEADER.every((name, index) => header[index] === name);
  const validV5Header = header.length === IOMONEY_V5_HEADER.length && IOMONEY_V5_HEADER.every((name, index) => header[index] === name);
  const validV4Header = header.length === IOMONEY_V4_HEADER.length && IOMONEY_V4_HEADER.every((name, index) => header[index] === name);
  const validV3Header = header.length === IOMONEY_V3_HEADER.length && IOMONEY_V3_HEADER.every((name, index) => header[index] === name);
  const validV2Header = header.length === IOMONEY_V2_HEADER.length && IOMONEY_V2_HEADER.every((name, index) => header[index] === name);
  const validV1Header = header.length === IOMONEY_V1_HEADER.length && IOMONEY_V1_HEADER.every((name, index) => header[index] === name);
  if (!validV11Header && !validV10Header && !validV9Header && !validV8Header && !validV7Header && !validV6Header && !validV5Header && !validV4Header && !validV3Header && !validV2Header && !validV1Header) {
    return {
      rows: [],
      categoryMetadata: [],
      counterparties: [],
      debts: [],
      debtPayments: [],
      paymentQr: [],
      myAccounts: [],
      subscriptions: [],
      subscriptionPayments: [],
      subscriptionMembers: [],
      subscriptionShares: [],
      accountDetails: [],
      challenges: [],
      rewards: [],
      invalidRows: [{ row: 1, reason: `expected IOMoney header: ${IOMONEY_HEADER.join(",")}` }]
    };
  }

  const parsed: NativeCsvTransaction[] = [];
  const categoryMetadata: CategoryMetadata[] = [];
  const counterparties: Array<Omit<Counterparty, "id">> = [];
  const debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }> = [];
  const debtPayments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }> = [];
  const paymentQr: PaymentQrRecord[] = [];
  const myAccounts: MyAccountRecord[] = [];
  const subscriptions: SubscriptionRecord[] = [];
  const subscriptionPayments: SubscriptionPaymentRecord[] = [];
  const subscriptionMembers: SubscriptionMemberRecord[] = [];
  const subscriptionShares: ShareDebtRecord[] = [];
  const accountDetails: AccountDetailRecord[] = [];
  const challenges: ChallengeRecord[] = [];
  const rewards: RewardRecord[] = [];
  rows.slice(1).forEach((cells, index) => {
    const rowNo = index + 2;
    if (cells[1] === "account_detail" && isRecordRow(cells)) {
      parseJsonRecordRow(cells, rowNo, accountDetails, invalidRows);
      return;
    }
    if ((cells[1] === "challenge" || cells[1] === "reward_unlocked") && isRecordRow(cells)) {
      if (cells[1] === "challenge") parseJsonRecordRow(cells, rowNo, challenges, invalidRows);
      else parseJsonRecordRow(cells, rowNo, rewards, invalidRows);
      return;
    }
    if (cells[1].startsWith("subscription") && isRecordRow(cells)) {
      if (cells[1] === "subscription") parseJsonRecordRow(cells, rowNo, subscriptions, invalidRows);
      else if (cells[1] === "subscription_payment") parseJsonRecordRow(cells, rowNo, subscriptionPayments, invalidRows);
      else if (cells[1] === "subscription_member") parseJsonRecordRow(cells, rowNo, subscriptionMembers, invalidRows);
      else if (cells[1] === "subscription_share") parseJsonRecordRow(cells, rowNo, subscriptionShares, invalidRows);
      else invalidRows.push({ row: rowNo, reason: `unsupported record_type ${cells[1]}` });
      return;
    }
    if (cells[1] === "my_payment_qr" && isRecordRow(cells)) parseMyAccountRow(cells, rowNo, myAccounts, invalidRows);
    else if (cells[1] === "payment_qr" && isRecordRow(cells)) parseIOMoneyPaymentQrRow(cells, rowNo, paymentQr, invalidRows);
    else if (validV9Header && cells[1] === "payment_qr" && cells.length === IOMONEY_V9_HEADER.length && cells[0] === "9") parseIOMoneyPaymentQrRow(cells, rowNo, paymentQr, invalidRows);
    else if (validV8Header && cells[1] === "payment_qr" && cells.length === IOMONEY_V8_HEADER.length && cells[0] === "8") parseIOMoneyPaymentQrRow(cells, rowNo, paymentQr, invalidRows);
    else if (validV11Header) parseIOMoneyV4Row(cells, rowNo, "11", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV10Header) parseIOMoneyV4Row(cells, rowNo, "10", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV9Header) parseIOMoneyV4Row(cells, rowNo, "9", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV8Header) parseIOMoneyV4Row(cells, rowNo, "8", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV7Header) parseIOMoneyV4Row(cells, rowNo, "7", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV6Header) parseIOMoneyV4Row(cells, rowNo, "6", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV5Header) parseIOMoneyV4Row(cells, rowNo, "5", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV4Header) parseIOMoneyV4Row(cells, rowNo, "4", parsed, categoryMetadata, counterparties, debts, debtPayments, invalidRows);
    else if (validV3Header) parseIOMoneyV3Row(cells, rowNo, parsed, categoryMetadata, counterparties, debts, invalidRows);
    else if (validV2Header) parseIOMoneyV2Row(cells, rowNo, parsed, categoryMetadata, invalidRows);
    else parseIOMoneyTransactionRow(cells, rowNo, 0, "1", parsed, invalidRows);
  });

  return { rows: parsed, categoryMetadata, counterparties, debts, debtPayments, paymentQr, myAccounts, subscriptions, subscriptionPayments, subscriptionMembers, subscriptionShares, accountDetails, challenges, rewards, invalidRows };
}

export function toIOMoneyCsv(
  transactions: Transaction[],
  categoryMetadata: CategoryMetadata[] = [],
  counterparties: Counterparty[] = [],
  debts: Debt[] = [],
  debtPayments: DebtPayment[] = [],
  paymentQr: PaymentQrRecord[] = [],
  myAccounts: MyAccountRecord[] = [],
  subscriptionData: { subscriptions: SubscriptionRecord[]; payments: SubscriptionPaymentRecord[]; members?: SubscriptionMemberRecord[]; shares?: ShareDebtRecord[] } = { subscriptions: [], payments: [] },
  accountDetails: AccountDetailRecord[] = [],
  challengeData: { challenges: ChallengeRecord[]; rewards: RewardRecord[] } = { challenges: [], rewards: [] }
): string {
  const rows: string[][] = [
    IOMONEY_HEADER,
    ...transactions.map((tx) => [
      IOMONEY_SCHEMA_VERSION,
      "transaction",
      tx.uid,
      tx.externalId ?? "",
      tx.note,
      String(tx.amount),
      tx.category,
      tx.reportGroup,
      tx.account,
      tx.currency,
      tx.date,
      tx.event,
      tx.excludeReport ? "True" : "False",
      tx.important ? "True" : "False",
      tx.createdAt,
      tx.updatedAt,
      tx.deletedAt ?? "",
      "",
      "",
      "",
      "",
      "",
      tx.debtUid ?? "",
      ...emptyCells(31),
      tx.transferId ?? "",
      ...emptyCells(5),
      tx.amountUncertain ? "True" : "False",
      "",
      ""
    ]),
    ...categoryMetadata.map((category) => [
      IOMONEY_SCHEMA_VERSION,
      "category",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      category.name,
      category.icon,
      category.defaultReportGroup,
      category.createdAt ?? "",
      category.updatedAt ?? "",
      ...emptyCells(32),
      ...emptyCells(6),
      "",
      "",
      ""
    ]),
    ...counterparties.map((counterparty) => [
      IOMONEY_SCHEMA_VERSION,
      "counterparty",
      ...emptyCells(21),
      counterparty.uid,
      counterparty.name,
      counterparty.type,
      counterparty.phone,
      counterparty.note,
      counterparty.createdAt,
      counterparty.updatedAt,
      counterparty.deletedAt ?? "",
      ...emptyCells(23),
      ...emptyCells(5),
      counterparty.email ?? "",
      "",
      "",
      (counterparty.otherEmails ?? []).join("; ")
    ]),
    ...debts.map((debt) => [
      IOMONEY_SCHEMA_VERSION,
      "debt",
      ...emptyCells(29),
      debt.uid,
      debt.counterpartyUid ?? "",
      debt.direction,
      String(debt.principal),
      "VND",
      debt.date,
      debt.dueDate,
      debt.note,
      "",
      debt.createdAt,
      debt.updatedAt,
      debt.deletedAt ?? "",
      ...emptyCells(11),
      "",
      debt.kind,
      debt.category ?? "",
      debt.account ?? "",
      "",
      "",
      "",
      debt.amountUncertain ? "True" : "False",
      "",
      ...emptyCells(IOMONEY_COLUMN.debt_group_id - IOMONEY_V7_HEADER.length),
      debt.groupId ?? ""
    ]),
    ...debtPayments.map((payment) => [
      IOMONEY_SCHEMA_VERSION,
      "debt_payment",
      ...emptyCells(41),
      payment.uid,
      payment.debtUid ?? "",
      String(payment.amount),
      payment.date,
      payment.note,
      payment.account,
      payment.legacy ? "False" : "True",
      payment.transactionUid ?? "",
      payment.createdAt,
      payment.updatedAt,
      payment.deletedAt ?? "",
      ...emptyCells(4),
      payment.legacy ? "True" : "False",
      "",
      "",
      "",
      ""
    ]),
    ...paymentQr.map((code) => [
      IOMONEY_SCHEMA_VERSION,
      "payment_qr",
      ...emptyCells(IOMONEY_V7_HEADER.length - 2),
      code.uid,
      code.counterpartyUid,
      code.label,
      code.payload,
      code.bankId ?? "",
      code.accountNumber,
      code.accountName,
      String(code.sortOrder),
      code.createdAt,
      code.updatedAt,
      code.source,
      code.usage
    ]),
    ...myAccounts.map((account) => [
      IOMONEY_SCHEMA_VERSION,
      "my_payment_qr",
      ...emptyCells(IOMONEY_V7_HEADER.length - 2),
      account.uid,
      "",
      account.label,
      account.payload,
      account.bankId ?? "",
      account.accountNumber,
      account.accountName,
      String(account.sortOrder),
      account.createdAt,
      account.updatedAt,
      account.source,
      account.isDefault ? MY_DEFAULT_USAGE : "normal"
    ]),
    ...subscriptionData.subscriptions.map((item) => jsonRecordRow("subscription", item.uid, item)),
    ...subscriptionData.payments.map((item) => jsonRecordRow("subscription_payment", item.uid, item)),
    ...(subscriptionData.members ?? []).map((item) => jsonRecordRow("subscription_member", item.uid, item)),
    ...(subscriptionData.shares ?? []).map((item) => jsonRecordRow("subscription_share", item.uid, item)),
    ...accountDetails.map((item) => jsonRecordRow("account_detail", item.uid, item)),
    ...challengeData.challenges.map((item) => jsonRecordRow("challenge", item.uid, item)),
    ...challengeData.rewards.map((item) => jsonRecordRow("reward_unlocked", item.uid, item))
    // Every record row has as many cells as the header.
  ].map((row) => [...row, ...emptyCells(IOMONEY_HEADER.length - row.length)]);
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(",")).join("\r\n")}\r\n`;
}

function parseIOMoneyV2Row(
  cells: string[],
  rowNo: number,
  parsed: NativeCsvTransaction[],
  categoryMetadata: CategoryMetadata[],
  invalidRows: Array<{ row: number; reason: string }>
) {
  if (cells.length !== IOMONEY_V2_HEADER.length) {
    invalidRows.push({ row: rowNo, reason: `expected ${IOMONEY_V2_HEADER.length} columns, got ${cells.length}` });
    return;
  }
  if (cells[0] !== "2") {
    invalidRows.push({ row: rowNo, reason: `unsupported schema version ${cells[0]}` });
    return;
  }
  if (cells[1] === "transaction") {
    parseIOMoneyTransactionRow(cells, rowNo, 1, "2", parsed, invalidRows);
    return;
  }
  if (cells[1] === "category") {
    if (!cells[17].trim()) {
      invalidRows.push({ row: rowNo, reason: "category_name is required" });
      return;
    }
    if (!isReportGroup(cells[19])) {
      invalidRows.push({ row: rowNo, reason: "invalid category_default_report_group" });
      return;
    }
    categoryMetadata.push({
      name: cells[17].trim(),
      icon: cells[18] || "pricetag",
      defaultReportGroup: cells[19],
      createdAt: cells[20] || undefined,
      updatedAt: cells[21] || undefined
    });
    return;
  }
  invalidRows.push({ row: rowNo, reason: `unsupported record_type ${cells[1]}` });
}

function parseIOMoneyV3Row(
  cells: string[],
  rowNo: number,
  parsed: NativeCsvTransaction[],
  categoryMetadata: CategoryMetadata[],
  counterparties: Array<Omit<Counterparty, "id">>,
  debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>,
  invalidRows: Array<{ row: number; reason: string }>
) {
  if (cells.length !== IOMONEY_V3_HEADER.length) {
    invalidRows.push({ row: rowNo, reason: `expected ${IOMONEY_V3_HEADER.length} columns, got ${cells.length}` });
    return;
  }
  if (cells[0] !== "3") {
    invalidRows.push({ row: rowNo, reason: `unsupported schema version ${cells[0]}` });
    return;
  }
  if (cells[1] === "transaction") {
    parseIOMoneyTransactionRow(cells, rowNo, 1, "3", parsed, invalidRows);
    return;
  }
  if (cells[1] === "category") {
    parseIOMoneyCategoryRow(cells, rowNo, categoryMetadata, invalidRows);
    return;
  }
  if (cells[1] === "counterparty") {
    parseIOMoneyCounterpartyRow(cells, rowNo, counterparties, invalidRows);
    return;
  }
  if (cells[1] === "debt") {
    parseIOMoneyDebtRow(cells, rowNo, "3", debts, invalidRows);
    return;
  }
  invalidRows.push({ row: rowNo, reason: `unsupported record_type ${cells[1]}` });
}

function parseIOMoneyV4Row(
  cells: string[],
  rowNo: number,
  version: "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11",
  parsed: NativeCsvTransaction[],
  categoryMetadata: CategoryMetadata[],
  counterparties: Array<Omit<Counterparty, "id">>,
  debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>,
  debtPayments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }>,
  invalidRows: Array<{ row: number; reason: string }>
) {
  const expected =
    version === "11" ? IOMONEY_HEADER.length : version === "10" ? IOMONEY_V10_HEADER.length : version === "9" ? IOMONEY_V9_HEADER.length : version === "8" ? IOMONEY_V8_HEADER.length : version === "7" ? IOMONEY_V7_HEADER.length : version === "6" ? IOMONEY_V6_HEADER.length : version === "5" ? IOMONEY_V5_HEADER.length : IOMONEY_V4_HEADER.length;
  if (cells.length !== expected) {
    invalidRows.push({ row: rowNo, reason: `expected ${expected} columns, got ${cells.length}` });
    return;
  }
  if (cells[0] !== version) {
    invalidRows.push({ row: rowNo, reason: `unsupported schema version ${cells[0]}` });
    return;
  }
  if (cells[1] === "transaction") {
    parseIOMoneyTransactionRow(cells, rowNo, 1, version, parsed, invalidRows);
    return;
  }
  if (cells[1] === "category") {
    parseIOMoneyCategoryRow(cells, rowNo, categoryMetadata, invalidRows);
    return;
  }
  if (cells[1] === "counterparty") {
    parseIOMoneyCounterpartyRow(cells, rowNo, counterparties, invalidRows);
    return;
  }
  if (cells[1] === "debt") {
    parseIOMoneyDebtRow(cells, rowNo, version, debts, invalidRows);
    return;
  }
  if (cells[1] === "debt_payment") {
    parseIOMoneyDebtPaymentRow(cells, rowNo, version, debtPayments, invalidRows);
    return;
  }
  invalidRows.push({ row: rowNo, reason: `unsupported record_type ${cells[1]}` });
}

function parseIOMoneyTransactionRow(
  cells: string[],
  rowNo: number,
  offset: number,
  schemaVersion: string,
  parsed: NativeCsvTransaction[],
  invalidRows: Array<{ row: number; reason: string }>
) {
  const expectedLength =
    offset === 0
      ? IOMONEY_V1_HEADER.length
      : schemaVersion === "2"
        ? IOMONEY_V2_HEADER.length
        : schemaVersion === "3"
          ? IOMONEY_V3_HEADER.length
          : schemaVersion === "4"
            ? IOMONEY_V4_HEADER.length
            : schemaVersion === "5"
              ? IOMONEY_V5_HEADER.length
              : schemaVersion === "6"
                ? IOMONEY_V6_HEADER.length
                : schemaVersion === "7"
                  ? IOMONEY_V7_HEADER.length
                  : schemaVersion === "8"
                    ? IOMONEY_V8_HEADER.length
                    : schemaVersion === "9"
                      ? IOMONEY_V9_HEADER.length
                      : schemaVersion === "10"
                        ? IOMONEY_V10_HEADER.length
                        : IOMONEY_HEADER.length;
  if (cells.length !== expectedLength) {
    invalidRows.push({ row: rowNo, reason: `expected ${expectedLength} columns, got ${cells.length}` });
    return;
  }
  if (cells[0] !== schemaVersion) {
    invalidRows.push({ row: rowNo, reason: `unsupported schema version ${cells[0]}` });
    return;
  }
  if (!cells[1 + offset]) {
    invalidRows.push({ row: rowNo, reason: "uid is required" });
    return;
  }
  const amount = Number(cells[4 + offset]);
  if (!Number.isFinite(amount)) {
    invalidRows.push({ row: rowNo, reason: "amount must be a valid number" });
    return;
  }
  if (!isDdMmYyyy(cells[9 + offset])) {
    invalidRows.push({ row: rowNo, reason: "date must be dd/MM/yyyy" });
    return;
  }
  const reportGroup = cells[6 + offset];
  if (!isReportGroup(reportGroup)) {
    invalidRows.push({ row: rowNo, reason: "invalid report_group" });
    return;
  }

  parsed.push({
    uid: cells[1 + offset],
    externalId: cells[2 + offset] || null,
    note: cells[3 + offset],
    amount,
    category: cells[5 + offset] || "Other",
    reportGroup: normalizeReportGroup(amount, cells[5 + offset] || "Other", reportGroup),
    debtUid: atLeast(schemaVersion, 3) ? cells[IOMONEY_COLUMN.transaction_debt_uid] || null : null,
    transferId: atLeast(schemaVersion, 5) ? cells[IOMONEY_COLUMN.transaction_transfer_id] || null : null,
    amountUncertain: atLeast(schemaVersion, 6) && /^true$/i.test(cells[IOMONEY_COLUMN.transaction_amount_uncertain]),
    debtPaymentUid: null,
    account: cells[7 + offset] || "Cash",
    currency: cells[8 + offset] || "VND",
    date: cells[9 + offset],
    event: cells[10 + offset] || "",
    excludeReport: /^true$/i.test(cells[11 + offset]),
    important: /^true$/i.test(cells[12 + offset]),
    createdAt: cells[13 + offset] || new Date().toISOString(),
    updatedAt: cells[14 + offset] || new Date().toISOString(),
    deletedAt: cells[15 + offset] || null
  });
}

function parseIOMoneyCategoryRow(
  cells: string[],
  rowNo: number,
  categoryMetadata: CategoryMetadata[],
  invalidRows: Array<{ row: number; reason: string }>
) {
  if (!cells[17].trim()) {
    invalidRows.push({ row: rowNo, reason: "category_name is required" });
    return;
  }
  if (!isReportGroup(cells[19])) {
    invalidRows.push({ row: rowNo, reason: "invalid category_default_report_group" });
    return;
  }
  categoryMetadata.push({
    name: cells[17].trim(),
    icon: cells[18] || "pricetag",
    defaultReportGroup: cells[19],
    createdAt: cells[20] || undefined,
    updatedAt: cells[21] || undefined
  });
}

function parseIOMoneyCounterpartyRow(
  cells: string[],
  rowNo: number,
  counterparties: Array<Omit<Counterparty, "id">>,
  invalidRows: Array<{ row: number; reason: string }>
) {
  const counterpartyType = cells[IOMONEY_COLUMN.counterparty_type];
  if (!cells[IOMONEY_COLUMN.counterparty_uid]) {
    invalidRows.push({ row: rowNo, reason: "counterparty_uid is required" });
    return;
  }
  if (!cells[IOMONEY_COLUMN.counterparty_name].trim()) {
    invalidRows.push({ row: rowNo, reason: "counterparty_name is required" });
    return;
  }
  if (!isCounterpartyType(counterpartyType)) {
    invalidRows.push({ row: rowNo, reason: "invalid counterparty_type" });
    return;
  }
  counterparties.push({
    uid: cells[IOMONEY_COLUMN.counterparty_uid],
    name: cells[IOMONEY_COLUMN.counterparty_name].trim(),
    type: counterpartyType,
    phone: cells[IOMONEY_COLUMN.counterparty_phone] || "",
    email: cells[IOMONEY_COLUMN.counterparty_email] || "",
    otherEmails: cells.length >= IOMONEY_V7_HEADER.length // the column exists from v7
      ? (cells[IOMONEY_COLUMN.counterparty_other_emails] || "").split(";").map((item) => item.trim()).filter(Boolean)
      : [],
    note: cells[IOMONEY_COLUMN.counterparty_note] || "",
    createdAt: cells[IOMONEY_COLUMN.counterparty_created_at] || new Date().toISOString(),
    updatedAt: cells[IOMONEY_COLUMN.counterparty_updated_at] || new Date().toISOString(),
    deletedAt: cells[IOMONEY_COLUMN.counterparty_deleted_at] || null
  });
}

function parseIOMoneyDebtRow(
  cells: string[],
  rowNo: number,
  version: string,
  debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>,
  invalidRows: Array<{ row: number; reason: string }>
) {
  const debtDirection = toDebtDirection(cells[IOMONEY_COLUMN.debt_direction]);
  if (!cells[IOMONEY_COLUMN.debt_uid]) {
    invalidRows.push({ row: rowNo, reason: "debt_uid is required" });
    return;
  }
  if (!cells[IOMONEY_COLUMN.debt_counterparty_uid]) {
    invalidRows.push({ row: rowNo, reason: "debt_counterparty_uid is required" });
    return;
  }
  if (!debtDirection) {
    invalidRows.push({ row: rowNo, reason: "invalid debt_direction" });
    return;
  }
  const principalAmount = Number(cells[IOMONEY_COLUMN.debt_principal_amount]);
  const amountUncertain = atLeast(version, 6) && /^true$/i.test(cells[IOMONEY_COLUMN.debt_amount_uncertain]);
  // An amount marked "not sure" may be 0 (not known yet).
  if (!Number.isFinite(principalAmount) || principalAmount < 0 || (principalAmount === 0 && !amountUncertain)) {
    invalidRows.push({ row: rowNo, reason: "debt_principal_amount must be a positive number" });
    return;
  }
  if (!isDdMmYyyy(cells[IOMONEY_COLUMN.debt_start_date])) {
    invalidRows.push({ row: rowNo, reason: "debt_start_date must be dd/MM/yyyy" });
    return;
  }
  if (cells[IOMONEY_COLUMN.debt_due_date] && !isDdMmYyyy(cells[IOMONEY_COLUMN.debt_due_date])) {
    invalidRows.push({ row: rowNo, reason: "debt_due_date must be dd/MM/yyyy" });
    return;
  }
  // Before v5 every debt was "cash" (the debt row moved the account).
  const kind: DebtKind = atLeast(version, 5) && cells[IOMONEY_COLUMN.debt_kind] === "deferred" ? "deferred" : "cash";
  if (kind === "deferred" && !cells[IOMONEY_COLUMN.debt_category]) {
    invalidRows.push({ row: rowNo, reason: "debt_category is required for a deferred debt" });
    return;
  }
  debts.push({
    uid: cells[IOMONEY_COLUMN.debt_uid],
    counterpartyUid: cells[IOMONEY_COLUMN.debt_counterparty_uid],
    direction: debtDirection,
    kind,
    principal: principalAmount,
    category: kind === "deferred" ? cells[IOMONEY_COLUMN.debt_category] : null,
    account: kind === "cash" ? (atLeast(version, 5) ? cells[IOMONEY_COLUMN.debt_account] : "") || "Cash" : null,
    amountUncertain,
    groupId: atLeast(version, 11) ? cells[IOMONEY_COLUMN.debt_group_id] || "" : "",
    date: cells[IOMONEY_COLUMN.debt_start_date],
    dueDate: cells[IOMONEY_COLUMN.debt_due_date] || "",
    note: cells[IOMONEY_COLUMN.debt_note] || "",
    createdAt: cells[IOMONEY_COLUMN.debt_created_at] || new Date().toISOString(),
    updatedAt: cells[IOMONEY_COLUMN.debt_updated_at] || new Date().toISOString(),
    deletedAt: cells[IOMONEY_COLUMN.debt_deleted_at] || null
  });
}

function parseIOMoneyDebtPaymentRow(
  cells: string[],
  rowNo: number,
  version: string,
  debtPayments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }>,
  invalidRows: Array<{ row: number; reason: string }>
) {
  if (!cells[IOMONEY_COLUMN.debt_payment_uid]) {
    invalidRows.push({ row: rowNo, reason: "debt_payment_uid is required" });
    return;
  }
  if (!cells[IOMONEY_COLUMN.debt_payment_debt_uid]) {
    invalidRows.push({ row: rowNo, reason: "debt_payment_debt_uid is required" });
    return;
  }
  const amount = Number(cells[IOMONEY_COLUMN.debt_payment_amount]);
  if (!Number.isFinite(amount) || amount <= 0) {
    invalidRows.push({ row: rowNo, reason: "debt_payment_amount must be a positive number" });
    return;
  }
  if (!isDdMmYyyy(cells[IOMONEY_COLUMN.debt_payment_date])) {
    invalidRows.push({ row: rowNo, reason: "debt_payment_date must be dd/MM/yyyy" });
    return;
  }
  debtPayments.push({
    uid: cells[IOMONEY_COLUMN.debt_payment_uid],
    debtUid: cells[IOMONEY_COLUMN.debt_payment_debt_uid],
    amount,
    date: cells[IOMONEY_COLUMN.debt_payment_date],
    note: cells[IOMONEY_COLUMN.debt_payment_note] || "",
    account: cells[IOMONEY_COLUMN.debt_payment_account] || "Cash",
    // v4: a payment without "record cash flow" had no ledger row (legacy). v5 names its row.
    legacy: atLeast(version, 5) ? /^true$/i.test(cells[IOMONEY_COLUMN.debt_payment_legacy]) : !/^true$/i.test(cells[IOMONEY_COLUMN.debt_payment_record_cash_flow]),
    transactionUid:
      atLeast(version, 5) || /^true$/i.test(cells[IOMONEY_COLUMN.debt_payment_record_cash_flow])
        ? cells[IOMONEY_COLUMN.debt_payment_transaction_uid] || null
        : null,
    createdAt: cells[IOMONEY_COLUMN.debt_payment_created_at] || new Date().toISOString(),
    updatedAt: cells[IOMONEY_COLUMN.debt_payment_updated_at] || new Date().toISOString(),
    deletedAt: cells[IOMONEY_COLUMN.debt_payment_deleted_at] || null
  });
}

function parseIOMoneyPaymentQrRow(cells: string[], rowNo: number, paymentQr: PaymentQrRecord[], invalidRows: Array<{ row: number; reason: string }>) {
  const uid = cells[IOMONEY_COLUMN.payment_qr_uid];
  const counterpartyUid = cells[IOMONEY_COLUMN.payment_qr_counterparty_uid];
  const payload = cells[IOMONEY_COLUMN.payment_qr_payload];
  const source = cells[IOMONEY_COLUMN.payment_qr_source] === "typed" ? "typed" : "scan";
  if (!uid || !counterpartyUid || !(source === "typed" ? cells[IOMONEY_COLUMN.payment_qr_account_number] : payload)) {
    invalidRows.push({ row: rowNo, reason: "payment_qr_uid, payment_qr_counterparty_uid and payment_qr_payload (or a typed account number) are required" });
    return;
  }
  paymentQr.push({
    uid,
    counterpartyUid,
    label: cells[IOMONEY_COLUMN.payment_qr_label] || "",
    payload,
    source,
    bankId: cells[IOMONEY_COLUMN.payment_qr_bank_id] || null,
    accountNumber: cells[IOMONEY_COLUMN.payment_qr_account_number] || "",
    accountName: cells[IOMONEY_COLUMN.payment_qr_account_name] || "",
    // Missing before version 10: a normal account.
    usage: readPaymentQrUsage(cells[IOMONEY_COLUMN.payment_qr_usage]),
    sortOrder: Number(cells[IOMONEY_COLUMN.payment_qr_sort_order]) || 0,
    createdAt: cells[IOMONEY_COLUMN.payment_qr_created_at] || new Date().toISOString(),
    updatedAt: cells[IOMONEY_COLUMN.payment_qr_updated_at] || new Date().toISOString()
  });
}

/** A record kept whole as JSON in the note column (its uid in the uid column), so no column is added for it. */
function jsonRecordRow(recordType: string, uid: string, record: object) {
  const row = [IOMONEY_SCHEMA_VERSION, recordType, ...emptyCells(IOMONEY_HEADER.length - 2)];
  row[IOMONEY_COLUMN.uid] = uid;
  row[IOMONEY_COLUMN.note] = JSON.stringify(record);
  return row;
}

function parseJsonRecordRow<T extends { uid: string }>(cells: string[], rowNo: number, into: T[], invalidRows: Array<{ row: number; reason: string }>) {
  try {
    const record = JSON.parse(cells[IOMONEY_COLUMN.note]) as T;
    if (record && typeof record === "object" && record.uid === cells[IOMONEY_COLUMN.uid]) {
      into.push(record);
      return;
    }
  } catch {
    // Reported below.
  }
  invalidRows.push({ row: rowNo, reason: `${cells[1]}: unreadable record` });
}

/** In a "my_payment_qr" row, the usage column says which account is the default. */
const MY_DEFAULT_USAGE = "default";

function parseMyAccountRow(cells: string[], rowNo: number, myAccounts: MyAccountRecord[], invalidRows: Array<{ row: number; reason: string }>) {
  const uid = cells[IOMONEY_COLUMN.payment_qr_uid];
  const payload = cells[IOMONEY_COLUMN.payment_qr_payload];
  const source = cells[IOMONEY_COLUMN.payment_qr_source] === "typed" ? "typed" : "scan";
  if (!uid || !(source === "typed" ? cells[IOMONEY_COLUMN.payment_qr_account_number] : payload)) {
    invalidRows.push({ row: rowNo, reason: "payment_qr_uid and payment_qr_payload (or a typed account number) are required" });
    return;
  }
  myAccounts.push({
    uid,
    label: cells[IOMONEY_COLUMN.payment_qr_label] || "",
    payload,
    source,
    bankId: cells[IOMONEY_COLUMN.payment_qr_bank_id] || null,
    accountNumber: cells[IOMONEY_COLUMN.payment_qr_account_number] || "",
    accountName: cells[IOMONEY_COLUMN.payment_qr_account_name] || "",
    isDefault: cells[IOMONEY_COLUMN.payment_qr_usage] === MY_DEFAULT_USAGE,
    sortOrder: Number(cells[IOMONEY_COLUMN.payment_qr_sort_order]) || 0,
    createdAt: cells[IOMONEY_COLUMN.payment_qr_created_at] || new Date().toISOString(),
    updatedAt: cells[IOMONEY_COLUMN.payment_qr_updated_at] || new Date().toISOString()
  });
}

function isCounterpartyType(value: string): value is CounterpartyType {
  return value === "person" || value === "organization";
}

/** Accepts today's values and the pre-v5 ones (lent / borrowed). */
function toDebtDirection(value: string): DebtDirection | null {
  if (value === "they_owe_me" || value === "lent") return "they_owe_me";
  if (value === "i_owe_them" || value === "borrowed") return "i_owe_them";
  return null;
}

function emptyCells(count: number) {
  return Array.from({ length: count }, () => "");
}

export function isDdMmYyyy(value: string): boolean {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function csvDateToKey(value: string): string {
  const [day, month, year] = value.split("/");
  return `${year}-${month}-${day}`;
}

export function monthKeyFromDate(value: string): string {
  const [, month, year] = value.split("/");
  return `${year}-${month}`;
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
