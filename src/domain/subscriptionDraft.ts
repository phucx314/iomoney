import { t } from "../i18n";
import { normalizeManageUrl } from "./manageLinks";
import { isDate } from "./subscriptions";
import { MAX_REMIND_DAYS } from "./bills";

/** A form field that can stop a subscription from being saved. */
export type SubscriptionField = "name" | "amount" | "cycleCount" | "nextRenewal" | "trialEnd" | "manageUrl" | "dueDay" | "remindDays" | "remindTime";

/** What the checks read of a subscription draft. */
export type SubscriptionDraftFields = {
  name: string;
  amount: number;
  cycleCount: number;
  nextRenewal: string;
  trial: boolean;
  trialEnd: string;
  manageUrl?: string;
  /** "bill": its amount may be left at 0 (not known yet, e.g. electricity). */
  kind?: "subscription" | "bill";
  /** Bills, in the form: the due day as typed (a monthly bill), checked before the date it gives. */
  dueDay?: number;
  remindDays?: number;
  remindTime?: string;
};

/**
 * The first field that stops a subscription from being saved, with a one-sentence message to
 * show under it; null when the draft can be saved. The form shows it before saving, and the
 * repository refuses the same drafts.
 */
export function subscriptionDraftProblem(draft: SubscriptionDraftFields): { field: SubscriptionField; message: string } | null {
  if (!draft.name.trim()) return { field: "name", message: t("Enter a name.") };
  if (!(draft.amount > 0) && !(draft.kind === "bill" && draft.amount === 0)) return { field: "amount", message: t("Enter an amount above 0.") };
  if (!(draft.cycleCount >= 1)) return { field: "cycleCount", message: t("Enter how often it renews.") };
  if (draft.kind === "bill") {
    if (draft.dueDay !== undefined && !(Number.isInteger(draft.dueDay) && draft.dueDay >= 1 && draft.dueDay <= 31)) return { field: "dueDay", message: t("Enter a day from 1 to 31.") };
    if (draft.remindDays !== undefined && !(Number.isInteger(draft.remindDays) && draft.remindDays >= 0 && draft.remindDays <= MAX_REMIND_DAYS))
      return { field: "remindDays", message: t("Choose up to {{count}} days before.", { count: MAX_REMIND_DAYS }) };
    if (draft.remindTime !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.remindTime)) return { field: "remindTime", message: t("Choose a time of day.") };
  }
  // During a trial its end is the next renewal, and only that date is in the form.
  if (draft.trial && !(isDate(draft.trialEnd) && isDate(draft.nextRenewal))) return { field: "trialEnd", message: t("Choose when the trial ends.") };
  if (!isDate(draft.nextRenewal)) return { field: "nextRenewal", message: t("Choose the next renewal date.") };
  if (!normalizeManageUrl(draft.manageUrl ?? "").ok) return { field: "manageUrl", message: t("Enter a web link, e.g. https://netflix.com/account.") };
  return null;
}
