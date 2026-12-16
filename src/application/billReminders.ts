import { applyBillPaidActions, listSubscriptions, runSubscriptionUpkeep } from "../data/subscriptionRepository";
import { isBill } from "../domain/bills";
import { dateOf } from "../domain/subscriptions";
import { t } from "../i18n";
import { billAlarmItems } from "./billNotices";
import { setBillAlarms, takeBillActions } from "./notifyPay";

/**
 * Bill reminders on the phone (domain/bills.ts for when, modules/notify-pay BillAlarms.kt for the
 * alarms). The app works out the reminders of the next weeks and hands them over whenever bills may
 * have changed: on start and return, after an edit, and in the background task. A notice holds only
 * the bill's name, its amount and the date.
 */

/** Hands the reminders to come to the phone (replacing the ones before). */
export async function syncBillReminders(now = new Date()) {
  const items = billAlarmItems(await listSubscriptions(), dateOf(now), now.getTime());
  return setBillAlarms(items, { paid: t("Mark paid"), later: t("Remind me later"), channel: t("Reminders") });
}

/** "Paid" pressed on notices since the app last ran: each settles its due date. Returns how many did. */
export async function settleBillActions() {
  const actions = takeBillActions();
  return actions.length ? applyBillPaidActions(actions) : 0;
}

/**
 * The background run for bills: "Mark paid" from notices first, then upkeep (a payment found in the
 * ledger closes its due date, which stops its reminders), then the reminders to come.
 */
export async function runBillUpkeep() {
  await settleBillActions();
  await runSubscriptionUpkeep();
  await syncBillReminders();
}

/** Whether there is any bill (the background task then has work to do). */
export async function hasBills() {
  return (await listSubscriptions()).some(isBill);
}
