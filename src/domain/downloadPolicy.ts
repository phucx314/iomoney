/**
 * When the app may download something (exchange rates, the icon pack) without costing the user
 * mobile data they did not agree to. Automatic downloads only on an unmetered network unless the
 * user allows them on mobile data; a download the user asked for asks first on a costly network
 * (unless they said not to ask again); anything large always asks. Pure functions.
 */

export type NetworkKind = "wifi" | "cellular" | "ethernet" | "other" | "unknown";

/** What the phone says about its connection right now. */
export type NetworkState = { connected: boolean; kind: NetworkKind; metered: boolean };

export type DownloadSettings = {
  /** "Allow automatic downloads on mobile data" (off by default). */
  autoOnMobile: boolean;
  /** "Ask before downloading on mobile data" (on by default; the dialog's "Don't ask again" turns it off). */
  askOnMobile: boolean;
};

export const DEFAULT_DOWNLOAD_SETTINGS: DownloadSettings = { autoOnMobile: false, askOnMobile: true };

/** Above this, a download always asks first, even on Wi-Fi and even after "Don't ask again". */
export const LARGE_DOWNLOAD_BYTES = 5 * 1024 * 1024;

/** A network that may cost money: mobile data, one the phone marks as metered, or one it cannot tell. */
export function isCostly(network: NetworkState) {
  if (network.metered) return true;
  return !(network.kind === "wifi" || network.kind === "ethernet");
}

/** An automatic download (on start, once a day): runs or waits for a better moment, never asks. */
export function autoDownload(network: NetworkState, settings: DownloadSettings, bytes: number | null): "go" | "skip" {
  if (!network.connected) return "skip";
  if (bytes !== null && bytes > LARGE_DOWNLOAD_BYTES) return "skip";
  if (isCostly(network) && !settings.autoOnMobile) return "skip";
  return "go";
}

/**
 * A download the user tapped for: "offline" (say so), "confirm" (ask first, with its size), or "go".
 * Large ones always confirm; on a costly network it confirms unless the user said not to ask again.
 */
export function manualDownload(network: NetworkState, settings: DownloadSettings, bytes: number | null): "go" | "confirm" | "offline" {
  if (!network.connected) return "offline";
  if (bytes !== null && bytes > LARGE_DOWNLOAD_BYTES) return "confirm";
  if (isCostly(network) && settings.askOnMobile) return "confirm";
  return "go";
}

/** "2.4 MB", "36 KB", "820 B" for the confirm dialog. */
export function sizeText(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
