import { getSetting, setSetting } from "../data/db";
import { notifySubscriptions, runSubscriptionUpkeep } from "../data/subscriptionRepository";
import { postReminderNotice } from "./notifyPay";

/**
 * Phone notices for subscriptions (a renewal to check, a trial about to end), sent by the background
 * task (backgroundBackup.ts) on days the app is not opened. Off unless the user turns it on in
 * Settings, which also asks for the permission to show notifications.
 */
export const SUBSCRIPTION_REMINDERS_SETTING = "subscriptionReminders";

export async function subscriptionRemindersOn() {
  return (await getSetting(SUBSCRIPTION_REMINDERS_SETTING)) === "1";
}

export async function setSubscriptionReminders(on: boolean) {
  await setSetting(SUBSCRIPTION_REMINDERS_SETTING, on ? "1" : "0");
}

/** One notice per subscription and kind: renewals and trial warnings do not replace each other. */
export function reminderNoticeId(subscriptionId: number, kind: "due" | "trial") {
  return subscriptionId * 2 + (kind === "trial" ? 1 : 0);
}

/**
 * Brings subscriptions up to today (as the app does when it opens) and shows a notice for each new
 * reminder. Each reminder is made once (the bell has it too), so the app opened later does not
 * repeat it. Returns how many notices were made.
 */
export async function runSubscriptionReminders() {
  if (!(await subscriptionRemindersOn())) return 0;
  await runSubscriptionUpkeep();
  const notices = await notifySubscriptions();
  for (const notice of notices) postReminderNotice(reminderNoticeId(notice.subscriptionId, notice.kind), "IOMoney", notice.message);
  return notices.length;
}
