import { plainText } from "./subscriptions";

/**
 * Where a subscription is managed or cancelled: a web link the user keeps with the plan, opened from
 * its details. Only http(s) links are kept (no app or script schemes). Pure functions.
 */

export type ManageLinkResult = { ok: true; url: string } | { ok: false };

/** A host with at least one dot (netflix.com), an optional port and path; no spaces. */
const WEB_LINK = /^https?:\/\/([a-z0-9-]+\.)+[a-z]{2,}(:\d{1,5})?([/?#][^\s]*)?$/i;
/** Anything that starts with its own scheme: "https:", "intent:", "javascript:"... */
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const OTHER_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i;

/**
 * The link as kept: trimmed, https:// added to a bare domain ("netflix.com/account"). Empty stays
 * empty (no link). Not ok for any other scheme or something that is not a web address.
 */
export function normalizeManageUrl(text: string): ManageLinkResult {
  const value = text.trim();
  if (!value) return { ok: true, url: "" };
  let url = value;
  if (HAS_SCHEME.test(value)) {
    if (!/^https?:\/\//i.test(value)) return { ok: false };
  } else if (OTHER_SCHEME.test(value)) {
    return { ok: false };
  } else {
    url = `https://${value}`;
  }
  return WEB_LINK.test(url) ? { ok: true, url } : { ok: false };
}

/** Well-known places to manage a plan; `names` pick one as the suggestion for a plan's name. */
export type ManagePreset = { id: string; label: string; url: string; names: string[] };

export const MANAGE_PRESETS: ManagePreset[] = [
  { id: "google-play", label: "Google Play", url: "https://play.google.com/store/account/subscriptions", names: ["google play"] },
  { id: "app-store", label: "App Store", url: "https://apps.apple.com/account/subscriptions", names: ["icloud", "apple music", "apple tv", "apple one", "app store"] },
  { id: "netflix", label: "Netflix", url: "https://www.netflix.com/account", names: ["netflix"] },
  { id: "spotify", label: "Spotify", url: "https://www.spotify.com/account/subscription/", names: ["spotify"] },
  { id: "youtube", label: "YouTube Premium", url: "https://www.youtube.com/paid_memberships", names: ["youtube"] }
];

/** The preset a plan's name points to ("Netflix Premium" -> Netflix); null when none. */
export function suggestManagePreset(name: string) {
  const plain = plainText(name);
  if (!plain) return null;
  return MANAGE_PRESETS.find((preset) => preset.names.some((item) => plain.includes(item))) ?? null;
}

/** The presets in the order to show: the suggested one first. */
export function orderedPresets(name: string) {
  const suggested = suggestManagePreset(name);
  return suggested ? [suggested, ...MANAGE_PRESETS.filter((preset) => preset.id !== suggested.id)] : MANAGE_PRESETS;
}
