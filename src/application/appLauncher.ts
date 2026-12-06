import { requireOptionalNativeModule } from "expo";
import { Linking, Platform } from "react-native";
import { BankApp, installedBankApps, storeLinks } from "../domain/bankApps";

/**
 * Opens banking apps for quick pay (modules/app-launcher). Android only: null on iOS and the web,
 * where the feature is hidden.
 */
type AppLauncher = { isInstalled(androidPackage: string): boolean; launch(androidPackage: string): boolean };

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
