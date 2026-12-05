# Copy and voice

Sources: `src/i18n/en.ts`, `src/i18n/vi.ts` (English keys are the English text; Vietnamese is a
full translation), strings in `src/features/**/screens/*` and `src/shared/ui/*`.

## Voice

Calm, plain and short, like a tidy friend keeping your books. No hype, no exclamation marks, no
jokes at the user's expense. Light theme-flavored warmth is allowed in empty states
("Nothing growing yet", "Drafts will sprout here for review").

## Rules

- **Plain words over finance jargon.** "Income", "Expense", "Net cashflow",
  "Debt / loan", "Between your own accounts". Explain a term the first time in a hint.
- **Sentence case** everywhere: "New transaction", "Back up now", "Exclude from reports".
  UPPERCASE only via styling on short caption labels.
- **Buttons are verbs**, one to three words, and say exactly what happens: "Save", "Cancel",
  "Add to ledger", "Apply filters", "Back up now". Put the amount in when money moves:
  "Pay {{amount}}", "Settle: collect {{amount}}".
- **Titles name the thing**: "Edit transaction", "Debt details", "Notifications".
- **Questions for confirmation**, then the consequence: "Delete smart note?" followed by what
  is lost and whether Undo can bring it back. Destructive buttons use the danger style and the
  same verb as the title ("Delete").
- **Errors say what failed, in the user's terms**: "Cannot load notifications",
  "Cannot read this file", "Choose two different accounts." No codes, no blame. Vietnamese
  uses "Không ... được" ("Không tải được thông báo").
- **Empty states**: a short title of what is missing ("Nothing recorded in this period.") plus
  one line on how to fill it ("Add or import records to compare months.").
- **Hints** go under the field, one sentence, and explain a rule or a side effect: "Use the sign
  button for outcome/income. Zero is allowed for notes."
- **Reassure about data**: say where data lives and what is not touched: "Clear app data stored
  on this device. Your exported CSV files are not touched." Warn about sensitive files:
  "Backup files include phone numbers and bank accounts. Keep them somewhere safe."
- **Counts use placeholders** with plural forms: "{{count}} records in this period"; English adds
  a `_one` variant ("1 record"), Vietnamese has none.
- **Middle dot** joins short facts on one line: "Food · 12/11/2026", "Debt payment · Lan".
- Dates are DD/MM/YYYY in data and fields; months read "Nov 2026" (English) / "Th11 2026"
  (Vietnamese).
- Accessibility labels for icon-only buttons are short verbs: "Back", "Close editor",
  "Clear search", "Show income breakdown".

## English / Vietnamese pairs (from the app)

| English | Vietnamese |
|---|---|
| Back up now | Sao lưu ngay |
| All clear | Đã ổn hết |
| Delete transaction | Xóa giao dịch |
| Nothing recorded in this period. | Kỳ này chưa ghi gì. |
| Nothing growing yet | Chưa có gì nảy mầm |
| No backups yet. | Chưa có bản sao lưu nào. |
| Cannot load notifications | Không tải được thông báo |

Write English first, keep it short enough that the Vietnamese (often longer) still fits at
360px, and never build a sentence by gluing translated fragments together.

## Example data

Use made-up, neutral data in samples and mockups: notes like "Lunch with team", "Taxi ride",
"Salary", "Electric bill"; people like "Lan", "Minh"; accounts like "Cash", "Main bank". Never
real names, phone numbers or account numbers.
