import { getSetting, setSetting } from "../data/db";
import { addQrGallerySave, findQrGallerySave, forgetQrGallerySave, parseQrGallerySaves, QR_GALLERY_SAVES_SETTING, QrGallerySave } from "../domain/qrGallerySaves";
import { isInGallery, removeFromGallery } from "./gallery";

/**
 * The QR pictures already in the gallery (domain/qrGallerySaves.ts). One change at a time, so two
 * saves close together cannot drop each other's record.
 */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

const load = async () => parseQrGallerySaves(await getSetting(QR_GALLERY_SAVES_SETTING).catch(() => null));
const store = (saves: QrGallerySave[]) => setSetting(QR_GALLERY_SAVES_SETTING, JSON.stringify(saves)).catch(() => undefined);

/** Where the gallery still has the picture for `key`, or null (never saved, deleted, or this build cannot tell). */
export function savedQrPicture(key: string): Promise<string | null> {
  return serial(async () => {
    const saves = await load();
    const found = findQrGallerySave(saves, key);
    if (!found) return null;
    if (await isInGallery(found.uri)) return found.uri;
    await store(forgetQrGallerySave(saves, found.uri));
    return null;
  });
}

/**
 * Remembers a picture just saved. Quick pay's earlier picture of the same account (another amount
 * or note) is deleted when Android lets the app do that without asking; otherwise it stays.
 */
export function rememberQrPicture(save: QrGallerySave): Promise<void> {
  return serial(async () => {
    if (!save.uri) return;
    const { saves, replaced } = addQrGallerySave(await load(), save);
    await store(saves);
    for (const old of replaced) await removeFromGallery(old.uri);
  });
}
