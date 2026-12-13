import { DEFAULT_DOWNLOAD_SETTINGS, DownloadSettings } from "../domain/downloadPolicy";
import { getSetting, setSetting } from "./settingsRepository";

/** "1": automatic downloads may use mobile data (off by default). */
export const AUTO_ON_MOBILE_SETTING = "downloadAutoOnMobile";
/** "0": do not ask before a download on mobile data (the dialog's "Don't ask again"); asks by default. */
export const ASK_ON_MOBILE_SETTING = "downloadAskOnMobile";

export async function getDownloadSettings(): Promise<DownloadSettings> {
  const [auto, ask] = await Promise.all([getSetting(AUTO_ON_MOBILE_SETTING), getSetting(ASK_ON_MOBILE_SETTING)]);
  return {
    autoOnMobile: auto === null ? DEFAULT_DOWNLOAD_SETTINGS.autoOnMobile : auto === "1",
    askOnMobile: ask === null ? DEFAULT_DOWNLOAD_SETTINGS.askOnMobile : ask !== "0"
  };
}

export async function saveDownloadSettings(settings: DownloadSettings) {
  await setSetting(AUTO_ON_MOBILE_SETTING, settings.autoOnMobile ? "1" : "0");
  await setSetting(ASK_ON_MOBILE_SETTING, settings.askOnMobile ? "1" : "0");
}
