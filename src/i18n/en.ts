/**
 * English uses the keys as written (keys are the English text). Only text that differs from
 * its key lives here: the singular form ("_one") of "{{count}} …" keys, used when count is 1.
 */
export const en: Record<string, string> = {
  "Generated {{count}} recurring transactions._one": "Generated {{count}} recurring transaction.",
  "{{count}} transactions are not counted in reports (total {{total}})._one": "{{count}} transaction is not counted in reports (total {{total}}).",
  "{{note}} looks similar to {{count}} existing records. Accept anyway?_one": "{{note}} looks similar to {{count}} existing record. Accept anyway?",
  "Linked {{linked}}, added {{count}} people._one": "Linked {{linked}}, added {{count}} person.",
  "Refreshed {{count}} people, {{gone}} no longer in contacts._one": "Refreshed {{count}} person, {{gone}} no longer in contacts.",
  "Refreshed {{count}} people._one": "Refreshed {{count}} person.",
  "{{count}} debts_one": "{{count}} debt",
  "{{count}} debts deleted._one": "Debt deleted.",
  "Moved {{count}} transactions to {{category}}._one": "Moved {{count}} transaction to {{category}}.",
  "Marked {{count}} transactions as important._one": "Marked {{count}} transaction as important.",
  "Removed important from {{count}} transactions._one": "Removed important from {{count}} transaction.",
  "Delete {{count}} selected ledger records?_one": "Delete {{count}} selected ledger record?",
  "Deleted {{count}} selected records._one": "Deleted {{count}} selected record.",
  "Exported {{count}} records to {{file}}._one": "Exported {{count}} record to {{file}}.",
  "Exported {{count}} native records to {{file}}._one": "Exported {{count}} native record to {{file}}.",
  "{{count}} days overdue_one": "{{count}} day overdue",
  "due in {{count}} days_one": "due in {{count}} day",
  "Due in {{count}} days_one": "Due in {{count}} day",
  "Clear {{count}} notifications?_one": "Clear {{count}} notification?",
  "Purge {{count}} selected deleted items? This also clears undo history._one": "Purge {{count}} selected deleted item? This also clears undo history.",
  "Purged {{count}} deleted items._one": "Purged {{count}} deleted item.",
  "{{count}} rows cannot be read. Confirm to restore without them._one": "{{count}} row cannot be read. Confirm to restore without it.",
  "Moved {{count}} duplicate recurring rows to Trash (total {{total}})._one": "Moved {{count}} duplicate recurring row to Trash (total {{total}}).",
  "Kept both copies of {{count}} repeated rows you had edited. Choose which to keep in Review old data._one":
    "Kept both copies of {{count}} repeated row you had edited. Choose which to keep in Review old data.",
  "{{count}} debt rows in the ledger now show under Debt cashflow, not income or expense._one":
    "{{count}} debt row in the ledger now shows under Debt cashflow, not income or expense.",
  'Debts now have two kinds: "cash" (money changed hands) and "pay later" (each payment is a real expense or income). {{count}} old debts were kept as cash: confirm each one in Review old data._one':
    'Debts now have two kinds: "cash" (money changed hands) and "pay later" (each payment is a real expense or income). {{count}} old debt was kept as cash: confirm it in Review old data.',
  '{{count}} old debt payments had no ledger row. They are kept and marked "legacy"._one': '{{count}} old debt payment had no ledger row. It is kept and marked "legacy".',
  "Added {{count}} recurring transactions_one": "Added {{count}} recurring transaction",
  "{{count}} backups are stored inside the app, where uninstalling deletes them. Move them to the new folder?_one":
    "{{count}} backup is stored inside the app, where uninstalling deletes it. Move it to the new folder?",
  "Moved {{count}} old backups._one": "Moved {{count}} old backup.",
  "Backed up {{count}} records._one": "Backed up {{count}} record.",
  "{{count}} rows in the file cannot be read and will be left out._one": "{{count}} row in the file cannot be read and will be left out.",
  "{{count}} records_one": "{{count}} record",
  "{{count}} smart drafts parsed locally._one": "{{count}} smart draft parsed locally.",
  "{{count}} smart drafts parsed online._one": "{{count}} smart draft parsed online.",
  "{{count}} smart drafts updated locally._one": "{{count}} smart draft updated locally.",
  "{{count}} smart drafts updated online._one": "{{count}} smart draft updated online.",
  "{{count}} months_one": "{{count}} month",
  "{{count}} unreadable rows_one": "{{count}} unreadable row",
  "{{count}} categories_one": "{{count}} category",
  "{{count}} items / {{selected}} selected_one": "{{count}} item / {{selected}} selected",
  "{{count}} people are linked. Only people you tick are saved._one": "{{count}} person is linked. Only people you tick are saved.",
  "Matches {{name}} ({{count}} debts)_one": "Matches {{name}} ({{count}} debt)",
  "{{count}} items from older versions need your decision. Tap to review._one": "{{count}} item from older versions needs your decision. Tap to review.",
  "{{count}} old payments not in the ledger_one": "{{count}} old payment not in the ledger",
  "{{count}} open debts_one": "{{count}} open debt",
  "Reminded {{count}} days ago_one": "Reminded {{count}} day ago",
  "{{count}} items need your decision_one": "{{count}} item needs your decision",
  "{{count}} drafts waiting for review_one": "{{count}} draft waiting for review",
  "Answered {{count}} old debts_one": "Answered {{count}} old debt",
  "Kept {{count}} old debts as before_one": "Kept {{count}} old debt as before",
  "Keep all {{count}} old debts as before?_one": "Keep {{count}} old debt as before?",
  "Keep all {{count}} old debts ({{total}}) counted the way the old version counted them?_one": "Keep {{count}} old debt ({{total}}) counted the way the old version counted it?",
  "{{count}} debts you owed have repayments you marked as transactions ({{total}}). Those repayments count as spending again, as in the old version, and the opening rows of these debts go to Trash._one":
    "{{count}} debt you owed has repayments you marked as transactions ({{total}}). Those repayments count as spending again, as in the old version, and the opening row of this debt goes to Trash.",
  "{{count}} records in this period_one": "{{count}} record in this period",
  "≈ {{count}} amounts not sure_one": "≈ {{count}} amount not sure",
  "Kept {{count}} old debts as before._one": "Kept {{count}} old debt as before.",
  "{{count}} old debts, {{total}} in total._one": "{{count}} old debt, {{total}} in total.",
  "Answer {{count}} old debts?_one": "Answer {{count}} old debt?",
  "{{count}} fully paid debts ({{total}}) become pay later in {{category}}. Their opening rows go to Trash._one":
    "{{count}} fully paid debt ({{total}}) becomes pay later in {{category}}. Its opening row goes to Trash.",
  "{{count}} fully paid debts ({{total}}) stay as money that moved; their opening rows stay as debt money._one":
    "{{count}} fully paid debt ({{total}}) stays as money that moved; its opening row stays as debt money.",
  "{{count}} old payments ({{total}}) are added to the ledger as expense (debts you owed) or income (debts owed to you)._one":
    "{{count}} old payment ({{total}}) is added to the ledger as expense (a debt you owed) or income (a debt owed to you).",
  "{{count}} old payments ({{total}}) are added to the ledger as debt repayments._one": "{{count}} old payment ({{total}}) is added to the ledger as a debt repayment.",
  "{{count}} old payments ({{total}}) stay out of the ledger._one": "{{count}} old payment ({{total}}) stays out of the ledger.",
  "Answered {{count}} old debts._one": "Answered {{count}} old debt.",
  "{{count}} payments already in the ledger become income in {{category}} on their own dates._one":
    "{{count}} payment already in the ledger becomes income in {{category}} on its own date.",
  "{{count}} payments already in the ledger become expense in {{category}} on their own dates._one":
    "{{count}} payment already in the ledger becomes expense in {{category}} on its own date.",
  "{{count}} fully paid debts, {{total}} in total._one": "{{count}} fully paid debt, {{total}} in total.",
  "Add their {{count}} old payments to the ledger_one": "Add their {{count}} old payment to the ledger",
  "{{count}} rows in {{currency}}_one": "{{count}} row in {{currency}}",
  "Opening {{amount}} / {{count}} records_one": "Opening {{amount}} / {{count}} record",
  "Upcoming {{amount}} in {{count}} dated rows (not in balance yet)_one": "Upcoming {{amount}} in {{count}} dated row (not in balance yet)",
  "Similar raw note exists {{count}} times._one": "Similar raw note exists {{count}} time."
};
