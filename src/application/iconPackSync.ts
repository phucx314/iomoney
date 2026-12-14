import { ICON_PACK_CHECK_MS, ICON_PACK_MANIFEST_URL, IconPack, packMatches, packUrl, parseManifest, parsePack } from "../domain/brandIcons";

/**
 * Keeping the subscription icon pack up to date: read the small manifest, and only when it names a
 * newer version, download the whole pack (never one icon at a time), check its size and SHA-256,
 * and keep it. The pack comes from the commit the manifest names, when it names one, so the two
 * always belong together. Plain GETs with nothing about the user. A pack that is not published yet
 * (404) is "none", quietly; a broken or failed download keeps the pack there was.
 */

/** What was kept of the last pack, and when the manifest was last read. */
export type PackMeta = { version: number; bytes: number; checkedAt: string };

export type PackDeps = {
  /** A plain GET; status and text. Throws when offline. */
  get: (url: string) => Promise<{ status: number; text: string }>;
  savePack: (text: string) => Promise<void>;
  getMeta: () => Promise<PackMeta | null>;
  setMeta: (meta: PackMeta) => Promise<void>;
};

export type PackGate = {
  /** May the manifest (a few hundred bytes) be read now? */
  manifest: () => Promise<boolean>;
  /** May a pack of this size be downloaded now (may ask the user)? */
  pack: (bytes: number) => Promise<boolean>;
};

export type PackCheck =
  | { kind: "updated"; pack: IconPack; meta: PackMeta }
  | { kind: "current" | "none"; meta: PackMeta | null }
  | { kind: "skipped" | "failed"; meta: PackMeta | null };

/** An automatic check is due once a day; a tapped one always runs. */
export function packCheckDue(meta: PackMeta | null, now: Date) {
  if (!meta?.checkedAt) return true;
  const age = now.getTime() - Date.parse(meta.checkedAt);
  return !(age >= 0 && age < ICON_PACK_CHECK_MS);
}

export async function checkIconPack(deps: PackDeps, gate: PackGate, now = new Date()): Promise<PackCheck> {
  const meta = await deps.getMeta();
  const checked = (base: PackMeta | null): PackMeta => ({ version: base?.version ?? 0, bytes: base?.bytes ?? 0, checkedAt: now.toISOString() });
  if (!(await gate.manifest())) return { kind: "skipped", meta };
  let manifestText: { status: number; text: string };
  try {
    manifestText = await deps.get(ICON_PACK_MANIFEST_URL);
  } catch {
    return { kind: "failed", meta };
  }
  // Not published yet: no pack, nothing to say.
  if (manifestText.status === 404) {
    await deps.setMeta(checked(meta));
    return { kind: "none", meta: checked(meta) };
  }
  const manifest = manifestText.status === 200 ? parseManifest(manifestText.text) : null;
  if (!manifest) return { kind: "failed", meta };
  if (meta && manifest.version <= meta.version) {
    await deps.setMeta(checked(meta));
    return { kind: "current", meta: checked(meta) };
  }
  if (!(await gate.pack(manifest.bytes))) return { kind: "skipped", meta };
  try {
    const packText = await deps.get(packUrl(manifest));
    if (packText.status !== 200 || !packMatches(packText.text, manifest)) return { kind: "failed", meta };
    const pack = parsePack(packText.text);
    if (!pack) return { kind: "failed", meta };
    await deps.savePack(packText.text);
    const saved: PackMeta = { version: manifest.version, bytes: manifest.bytes, checkedAt: now.toISOString() };
    await deps.setMeta(saved);
    return { kind: "updated", pack, meta: saved };
  } catch {
    return { kind: "failed", meta };
  }
}
