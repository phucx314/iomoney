import { requireOptionalNativeModule } from "expo";
import { Linking, Platform } from "react-native";
import { getSetting, setSetting } from "../data/db";
import { BankApp, installedBankApps, storeLinks } from "../domain/bankApps";

/**
 * Opens banking apps for quick pay (modules/app-launcher). Android only: null on iOS and the web,
 * where the feature is hidden.
 */
type AppLauncher = {
  isInstalled(androidPackage: string): boolean;
  launch(androidPackage: string): boolean;
  /** Builds from 2.23 on. */
  probe?(androidPackage: string): AppProbe;
  shareImage?(androidPackage: string, uri: string): boolean;
};

/**
 * What a banking app accepts, as Android reports it: for each kind of intent, the screen (activity
 * class) that takes it, or null. `main`: its start screen.
 */
export type AppProbe = { main: string | null; sendImage: string | null; sendText: string | null; viewImage: string | null };

const native = Platform.OS === "android" ? requireOptionalNativeModule<AppLauncher>("AppLauncher") : null;

export const canOpenBankApps = native !== null;

export function isAppInstalled(androidPackage: string) {
  try {
    return native?.isInstalled(androidPackage) ?? false;
  } catch {
    return false;
  }
}

export function launchApp(androidPackage: string) {
  try {
    return native?.launch(androidPackage) ?? false;
  } catch {
    return false;
  }
}

/** The known banking apps on this phone; [] where apps cannot be opened. */
export function installedApps(): BankApp[] {
  return canOpenBankApps ? installedBankApps(isAppInstalled) : [];
}

/** The app's Play Store page: the store app, or the web page when there is none. */
export async function openStorePage(androidPackage: string) {
  const links = storeLinks(androidPackage);
  try {
    await Linking.openURL(links.market);
  } catch {
    await Linking.openURL(links.web).catch(() => undefined);
  }
}

/** What the app accepts; null where this build cannot ask (before 2.23, iOS, the web). */
export function probeApp(androidPackage: string): AppProbe | null {
  try {
    return native?.probe ? native.probe(androidPackage) : null;
  } catch {
    return null;
  }
}

/**
 * Apps the QR picture is sent to (its share screen) instead of only being opened: turned on per app
 * in the check sheet (long press on "Other…"), after trying it. Off by default: Android only tells
 * that an app takes a picture, not whether it then scans it for a transfer.
 */
const SHARE_QR_SETTING = "bankAppsShareQr";
let shareQr: Set<string> | null = null;

export async function shareQrApps(): Promise<Set<string>> {
  if (shareQr) return shareQr;
  let ids: unknown = [];
  try {
    ids = JSON.parse((await getSetting(SHARE_QR_SETTING)) ?? "[]");
  } catch {
    ids = [];
  }
  shareQr = new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
  return shareQr;
}

export async function setShareQrApp(id: string, on: boolean) {
  const ids = new Set(await shareQrApps());
  if (on) ids.add(id);
  else ids.delete(id);
  shareQr = ids;
  await setSetting(SHARE_QR_SETTING, JSON.stringify([...ids])).catch(() => undefined);
}

/**
 * Sends the saved QR picture (`uri`, a content:// uri from the gallery) to the app, when it was
 * turned on for it and the app takes a picture. False otherwise, or when it could not be started:
 * the app is then opened as usual.
 */
export async function shareQrToApp(app: BankApp, uri: string): Promise<boolean> {
  if (!uri.startsWith("content://") || !native?.shareImage) return false;
  if (!(await shareQrApps()).has(app.id)) return false;
  try {
    return native.shareImage(app.androidPackage, uri);
  } catch {
    return false;
  }
}
