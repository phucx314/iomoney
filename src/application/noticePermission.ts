import { useEffect, useState } from "react";
import { AppState, PermissionsAndroid, Platform } from "react-native";
import { canPostNotices } from "./notifyPay";

/**
 * Showing notifications from IOMoney (reminders, and notices of matched transfers). From Android 13
 * this needs POST_NOTIFICATIONS, asked only when the user turns on something that sends them, never
 * when the app opens.
 */

/** Android 13 (API 33): notifications need the user's permission from here on. */
const PERMISSION_FROM = 33;

const needsPermission = () => Platform.OS === "android" && Number(Platform.Version) >= PERMISSION_FROM;

/** Whether notices can be shown now: the permission (Android 13+) and the app's notification switch. */
export async function noticesAllowed() {
  if (needsPermission() && !(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS))) return false;
  return canPostNotices() ?? true;
}

/**
 * Asks for the permission when it is missing. "blocked": the phone no longer asks (denied for
 * good, or the app's notifications are off in its settings): only the phone's settings can change it.
 */
export async function askToShowNotices(): Promise<"granted" | "denied" | "blocked"> {
  if (needsPermission()) {
    const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return "blocked";
    if (answer !== PermissionsAndroid.RESULTS.GRANTED) return "denied";
  }
  return canPostNotices() === false ? "blocked" : "granted";
}

/** noticesAllowed, checked again whenever the app comes back (from the phone's settings). */
export function useNoticesAllowed() {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const check = () => void noticesAllowed().then(setAllowed).catch(() => undefined);
    check();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => subscription.remove();
  }, []);
  return allowed;
}
