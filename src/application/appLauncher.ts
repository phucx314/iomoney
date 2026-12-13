import { requireOptionalNativeModule } from "expo";
import { Linking, Platform } from "react-native";
import { getSetting, setSetting } from "../data/db";
import { BankApp, canShareQr, installedBankApps, parseShareQrChoices, qrSuitsApp, ShareQrChoices, sharesQr, storeLinks } from "../domain/bankApps";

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
 * Sending the QR picture to an app (its share screen) instead of only starting it: on by default for
 * the apps marked shareQrByDefault, turned on or off per app in the check sheet (long press on
 * "Other…"). Android only tells that an app takes a picture, not whether it then fills in a transfer,
 * so other apps stay off until tried.
 */
const SHARE_QR_SETTING = "bankAppsShareQr";
let shareQr: ShareQrChoices | null = null;

export async function shareQrChoices(): Promise<ShareQrChoices> {
  if (shareQr) return shareQr;
  let raw: string | null = null;
  try {
    raw = await getSetting(SHARE_QR_SETTING);
  } catch {
    raw = null;
  }
  shareQr = parseShareQrChoices(raw);
  return shareQr;
}

/** Keeps the choice, off as well as on, so turning off an app that sends by default sticks. */
export async function setShareQrApp(id: string, on: boolean) {
  const choices = { ...(await shareQrChoices()), [id]: on };
  shareQr = choices;
  await setSetting(SHARE_QR_SETTING, JSON.stringify(choices)).catch(() => undefined);
}

/**
 * Sends the saved QR picture (`uri`, a content:// uri from the gallery) to the app, when that is on
 * for it and Android says the app takes a picture (canShareQr). False otherwise, or when it could not
 * be started, or when the app is the payee's own wallet and refuses that QR (`payeeBankId`, see
 * qrSuitsApp): the app is then started as usual.
 */
export async function shareQrToApp(app: BankApp, uri: string, payeeBankId: string | null): Promise<boolean> {
  if (!native?.shareImage || !qrSuitsApp(app, payeeBankId)) return false;
  const wanted = sharesQr(app, await shareQrChoices());
  if (!canShareQr(wanted, uri, wanted ? probeApp(app.androidPackage)?.sendImage : null)) return false;
  try {
    return native.shareImage(app.androidPackage, uri);
  } catch {
    return false;
  }
}
