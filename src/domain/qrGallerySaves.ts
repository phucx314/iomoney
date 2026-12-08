import type { PaymentQrCode } from "./types";

/**
 * The QR pictures IOMoney put in the gallery, so the same picture is saved only once: opening a bank
 * app five times for one payment leaves one picture, not five. Kept as JSON in one setting, latest
 * first.
 */
export type QrGallerySave = {
  /** What the picture shows (qrSaveKey). */
  key: string;
  /** Quick pay's picture of one account (qrSaveSlot); null for a saved code's own picture. */
  slot: string | null;
  /** Where the gallery has it (a content:// uri, or file:// on Android 9 and older). */
  uri: string;
};

export const QR_GALLERY_SAVES_SETTING = "qrGallerySaves";
/** Older pictures are forgotten (not deleted): saving one of them again makes a new picture. */
export const QR_GALLERY_SAVES_LIMIT = 40;

type Shown = Pick<PaymentQrCode, "bankId" | "accountNumber" | "accountName" | "payload" | "label" | "imageUri">;

/** cyrb53: a short hash with few collisions; not for security, only to keep the setting small. */
function hash(text: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Everything the picture shows: the QR (with its amount and note), the account, the name, and the
 * label under the code (amount · note). Any change makes another picture. A code without a QR
 * (an old screenshot) is its picture.
 */
export function qrSaveKey(code: Shown): string {
  const parts = [code.bankId ?? "", code.accountNumber ?? "", code.accountName ?? "", code.payload ?? "", code.label ?? "", code.payload ? "" : code.imageUri ?? ""];
  return hash(parts.join("\u0000"));
}

/** Quick pay's pictures of one account: a new amount or note replaces the one before. */
export function qrSaveSlot(code: Pick<PaymentQrCode, "bankId" | "accountNumber">): string {
  return hash(`${code.bankId ?? ""}\u0000${code.accountNumber ?? ""}`);
}

/** The stored list; anything unreadable is dropped. */
export function parseQrGallerySaves(raw: string | null | undefined): QrGallerySave[] {
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch {
    value = null;
  }
  if (!Array.isArray(value)) return [];
  return value.filter(
    (save): save is QrGallerySave =>
      Boolean(save) && typeof save.key === "string" && typeof save.uri === "string" && save.uri !== "" && (save.slot === null || typeof save.slot === "string")
  );
}

export function findQrGallerySave(saves: QrGallerySave[], key: string): QrGallerySave | null {
  return saves.find((save) => save.key === key) ?? null;
}

/** Without the picture at `uri` (deleted from the gallery). */
export function forgetQrGallerySave(saves: QrGallerySave[], uri: string): QrGallerySave[] {
  return saves.filter((save) => save.uri !== uri);
}

/**
 * After a picture was saved: it goes first. `replaced` are quick pay's earlier pictures of the same
 * account (another amount or note), which may be deleted from the gallery; pictures past the limit
 * are only forgotten.
 */
export function addQrGallerySave(saves: QrGallerySave[], save: QrGallerySave): { saves: QrGallerySave[]; replaced: QrGallerySave[] } {
  const others = saves.filter((old) => old.key !== save.key && old.uri !== save.uri);
  const replaced = save.slot ? others.filter((old) => old.slot === save.slot) : [];
  const kept = others.filter((old) => !replaced.includes(old));
  return { saves: [save, ...kept].slice(0, QR_GALLERY_SAVES_LIMIT), replaced };
}
