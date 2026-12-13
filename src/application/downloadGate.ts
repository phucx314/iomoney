import { getDownloadSettings } from "../data/downloadSettingsRepository";
import { autoDownload, isCostly, LARGE_DOWNLOAD_BYTES, manualDownload } from "../domain/downloadPolicy";
import { getNetworkState } from "./networkState";

/**
 * The download policy applied: every download the app makes goes through one of these.
 * Automatic ones only check; tapped ones may ask the user first (the app's confirm sheet).
 */

/** Whether an automatic download of about `bytes` may run now. */
export async function mayDownloadAutomatically(bytes: number | null) {
  const [network, settings] = await Promise.all([getNetworkState(), getDownloadSettings()]);
  return autoDownload(network, settings, bytes) === "go";
}

/** What the confirm sheet is told: the size, and whether "Don't ask again" may be offered (not for large ones). */
export type DownloadQuestion = { bytes: number | null; mobile: boolean; large: boolean };

/**
 * A tapped download of about `bytes`: "offline", "cancelled" (the user said no), or "go". `ask`
 * shows the confirm sheet; when the user ticks "Don't ask again" there, the app saves it.
 */
export async function gateTappedDownload(bytes: number | null, ask: (question: DownloadQuestion) => Promise<boolean>): Promise<"go" | "cancelled" | "offline"> {
  const [network, settings] = await Promise.all([getNetworkState(), getDownloadSettings()]);
  const decision = manualDownload(network, settings, bytes);
  if (decision === "offline") return "offline";
  if (decision === "go") return "go";
  const large = bytes !== null && bytes > LARGE_DOWNLOAD_BYTES;
  return (await ask({ bytes, mobile: isCostly(network), large })) ? "go" : "cancelled";
}
