import { allBillReminders, billNoticeId, BillReminder, isBill } from "../domain/bills";
import { Subscription } from "../domain/subscriptions";
import { formatVnd } from "../shared/format";
import { t } from "../i18n";

/** What a bill's phone notice says (billReminders.ts hands them over): its name, amount and date, nothing more. */

/** The notice's text for one reminder. */
export function billNoticeText(bill: Pick<Subscription, "name" | "amount" | "currency">, reminder: Pick<BillReminder, "kind" | "days" | "dueDate">) {
  const amount = bill.amount > 0 ? (bill.currency === "VND" ? formatVnd(bill.amount) : `${bill.amount} ${bill.currency}`) : "";
  const date = reminder.dueDate.slice(0, 5);
  if (reminder.kind === "before") {
    return amount ? t("Due in {{count}} days ({{date}}): {{amount}}.", { count: reminder.days, date, amount }) : t("Due in {{count}} days ({{date}}).", { count: reminder.days, date });
  }
  if (reminder.kind === "due") return amount ? t("Due today: {{amount}}.", { amount }) : t("Due today.");
  return amount ? t("{{count}} days overdue (due {{date}}): {{amount}}.", { count: reminder.days, date, amount }) : t("{{count}} days overdue (due {{date}}).", { count: reminder.days, date });
}

/** The reminders of every bill after `now`, as the phone's alarms take them. */
export function billAlarmItems(subscriptions: Subscription[], today: string, now: number) {
  const bills = subscriptions.filter(isBill);
  return allBillReminders(bills, today, now).map((reminder) => {
    const bill = bills.find((item) => item.id === reminder.billId)!;
    return { id: billNoticeId(bill.id), billId: bill.id, dueDate: reminder.dueDate, at: reminder.at, title: bill.name, body: billNoticeText(bill, reminder) };
  });
}
