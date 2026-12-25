import { File, Paths } from "expo-file-system";
import type { PackDeps, PackMeta } from "../application/iconPackSync";
import { parsePack } from "../domain/brandIcons";
import { getSetting, setSetting } from "./settingsRepository";

/** The downloaded icon pack, as a file in the app's own storage, and what is known about it. */

const PACK_FILE = "icon-pack.json";
export const ICON_PACK_META_SETTING = "iconPackMeta";

export async function getPackMeta(): Promise<PackMeta | null> {
  const raw = await getSetting(ICON_PACK_META_SETTING);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as PackMeta;
    return typeof value.version === "number" && typeof value.checkedAt === "string" ? value : null;
  } catch {
    return null;
  }
}

export async function setPackMeta(meta: PackMeta) {
  await setSetting(ICON_PACK_META_SETTING, JSON.stringify(meta));
}

/** The kept pack, checked again; null when there is none or it no longer reads. */
export async function loadStoredPack() {
  try {
    const file = new File(Paths.document, PACK_FILE);
    if (!file.exists) return null;
    return parsePack(await file.text());
  } catch {
    return null;
  }
}

/** Written beside the old one first, so a failure halfway keeps the old pack. */
async function savePack(text: string) {
  const temp = new File(Paths.document, `${PACK_FILE}.new`);
  if (temp.exists) temp.delete();
  temp.create();
  temp.write(text);
  const target = new File(Paths.document, PACK_FILE);
  if (target.exists) target.delete();
  temp.move(target);
}

/**
 * Asks for a fresh copy every time. On Android, RN's fetch goes through OkHttp with a 10 MB disk
 * cache, and a CDN may allow up to 7 days (jsDelivr: max-age=604800), so a plain GET could keep
 * returning an old manifest. A no-cache request header makes OkHttp skip its cache and go to the network. The
 * `cache` fetch option is not used: RN's whatwg-fetch turns it into an `?_=<time>` URL param.
 */
export const FRESH_GET: RequestInit = { headers: { "Cache-Control": "no-cache" } };

/** The real ones: plain GETs (only a no-cache header, nothing about the user), the file, the settings. */
export const packDeps: PackDeps = {
  get: async (url) => {
    const response = await fetch(url, FRESH_GET);
    return { status: response.status, text: response.status === 200 ? await response.text() : "" };
  },
  savePack,
  getMeta: getPackMeta,
  setMeta: setPackMeta
};
