import { requireOptionalNativeModule } from "expo";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import type { PendingPayCode } from "../domain/payCode";

/**
 * Experimental: noticing a quick pay's transfer in the bank's notification (modules/notify-pay).
 * Only in Android builds made with -PiomoneyNotifyPay=on, and only after the user turns it on in
 * Settings and allows notification access. The native side passes on a notification only when it
 * holds a waiting pay code; everything else is dropped there.
 */

type NotifyPayModule = {
  isAvailable(): boolean;
  hasAccess(): boolean;
  openAccessSettings(): void;
  setPendingCodes(codes: string[], expiresAt: number[]): void;
  setPendingKeywords(words: string[], until: number[]): void;
  canPostNotices(): boolean;
  postReminder(id: number, title: string, body: string): boolean;
  takeMatches(): { code: string; text: string; at: number }[];
  postNotice(title: string, body: string): boolean;
  addListener(event: "onMatch", listener: () => void): { remove(): void };
};

/** Settings key: "1" when the user turned the feature on. */
export const NOTIFY_PAY_SETTING = "notifyPayEnabled";

const native = requireOptionalNativeModule<NotifyPayModule>("NotifyPay");
const call = <T,>(run: (module: NotifyPayModule) => T, fallback: T): T => {
  if (!native) return fallback;
  try {
    return run(native);
  } catch {
    return fallback;
  }
};

/** This build can read notifications (the listener is in its manifest). */
export const notifyPayAvailable: boolean = call((module) => module.isAvailable(), false);

export function notifyPayHasAccess() {
  return call((module) => module.hasAccess(), false);
}

export function openNotifyPayAccess() {
  call((module) => module.openAccessSettings(), undefined);
}

/** The codes the listener looks for; [] when the feature is off. */
export function setNotifyPayCodes(codes: PendingPayCode[]) {
  call((module) => module.setPendingCodes(codes.map((item) => item.code), codes.map((item) => Date.parse(item.expiresAt))), undefined);
}

/** Merchant words of subscriptions near their renewal, each until a time (ms); [] when the feature is off. */
export function setNotifyPayKeywords(words: { keyword: string; until: number }[]) {
  call((module) => module.setPendingKeywords(words.map((item) => item.keyword), words.map((item) => item.until)), undefined);
}

/** Whether IOMoney may show notifications (null: this build cannot tell, e.g. on the web). */
export function canPostNotices(): boolean | null {
  return call((module) => module.canPostNotices(), null);
}

/** A reminder notice of its own (one per `id`), on the reminders channel. False when not shown. */
export function postReminderNotice(id: number, title: string, body: string) {
  return call((module) => module.postReminder(id, title, body), false);
}

/** Notification texts that held a waiting code, each handed over once. */
export function takeNotifyPayMatches() {
  return call((module) => module.takeMatches(), []);
}

export function postNotifyPayNotice(title: string, body: string) {
  return call((module) => module.postNotice(title, body), false);
}

export function onNotifyPayMatch(listener: () => void) {
  return call((module) => module.addListener("onMatch", listener), { remove() {} });
}

/** Notification access, checked again whenever the app comes back (from the phone's settings). */
export function useNotifyPayAccess() {
  const [access, setAccess] = useState(notifyPayHasAccess);
  useEffect(() => {
    if (!notifyPayAvailable) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setAccess(notifyPayHasAccess());
    });
    return () => subscription.remove();
  }, []);
  return access;
}
