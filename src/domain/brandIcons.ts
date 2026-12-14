import { sha256Hex } from "./sha256";
import { plainText } from "./subscriptions";

/**
 * Subscription icons: brand glyphs (simple-icons, CC0) shipped in the app plus a downloadable pack
 * (icon-pack/pack.json, built by scripts/build-icon-pack.js). Parsing and checking a download, and
 * picking a plan's icon from its name or its manage link. Pure functions.
 */

/** One brand: a 24x24 SVG path in its brand colour. */
export type BrandIcon = { slug: string; title: string; hex: string; path: string; aliases: string[]; domains: string[] };
export type IconPack = { version: number; generatedAt: string; icons: BrandIcon[] };
/** `commit`, when there: the commit of the icon-pack branch that holds exactly this pack.json. */
export type PackManifest = { version: number; bytes: number; sha256: string; commit?: string };

/** A plan whose icon is set to letters: no brand, even when its name matches one. */
export const ICON_MONOGRAM = "monogram";

/** Where the pack is published: the icon-pack branch of the public app repository. */
export const ICON_PACK_REPO = "https://cdn.jsdelivr.net/gh/phucx314/iomoney";
export const ICON_PACK_BASE = `${ICON_PACK_REPO}@icon-pack`;
/**
 * The manifest straight from GitHub (cached 5 minutes), not through jsDelivr, whose copy of a
 * branch file can stay old for hours (s-maxage 12 hours, purges throttled). It names the commit
 * whose pack to download from jsDelivr, so the pack stays on the CDN.
 */
export const ICON_PACK_MANIFEST_URL = "https://raw.githubusercontent.com/phucx314/iomoney/icon-pack/manifest.json";
/** The pack on the branch: for manifests without a commit (and for app versions that do not read one). */
export const ICON_PACK_URL = `${ICON_PACK_BASE}/pack.json`;

/** A git commit hash as git writes it; nothing else can get into the pack's URL. */
const COMMIT = /^[0-9a-f]{7,40}$/;

/** Automatic checks at most this often. */
export const ICON_PACK_CHECK_MS = 24 * 60 * 60 * 1000;

const SLUG = /^[a-z0-9]+$/;
const HEX = /^[0-9A-Fa-f]{6}$/;
/** Only path commands and numbers: nothing else can get into an SVG this way. */
const PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+eE-]+$/;
const MAX_PATH = 20_000;
const MAX_ICONS = 2_000;

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** One icon as read from a file; null when anything about it is wrong. */
function readIcon(value: unknown): BrandIcon | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item.slug !== "string" || !SLUG.test(item.slug)) return null;
  if (typeof item.title !== "string" || !item.title.trim()) return null;
  if (typeof item.hex !== "string" || !HEX.test(item.hex)) return null;
  if (typeof item.path !== "string" || item.path.length > MAX_PATH || !PATH.test(item.path)) return null;
  return { slug: item.slug, title: item.title, hex: item.hex.toUpperCase(), path: item.path, aliases: strings(item.aliases), domains: strings(item.domains) };
}

/** A pack's text checked: null when it is not a pack. Icons that do not pass are left out. */
export function parsePack(text: string): IconPack | null {
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    if (!value || typeof value.version !== "number" || !Number.isFinite(value.version) || !Array.isArray(value.icons)) return null;
    const icons = value.icons.slice(0, MAX_ICONS).map(readIcon).filter((icon): icon is BrandIcon => icon !== null);
    if (icons.length === 0) return null;
    return { version: value.version, generatedAt: typeof value.generatedAt === "string" ? value.generatedAt : "", icons };
  } catch {
    return null;
  }
}

export function parseManifest(text: string): PackManifest | null {
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    if (typeof value.version !== "number" || typeof value.bytes !== "number" || value.bytes <= 0) return null;
    if (typeof value.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(value.sha256)) return null;
    const manifest: PackManifest = { version: value.version, bytes: value.bytes, sha256: value.sha256 };
    if (value.commit === undefined) return manifest;
    // A commit that is there but wrong means the publish went wrong: not read at all.
    if (typeof value.commit !== "string" || !COMMIT.test(value.commit)) return null;
    return { ...manifest, commit: value.commit };
  } catch {
    return null;
  }
}

/**
 * Where to download the pack the manifest describes. With a commit, that commit's pack.json: a fixed
 * URL, so the CDN cannot pair this manifest with another commit's pack, as a branch URL can while its
 * caches catch up. Without one, the branch's pack.json as before.
 */
export function packUrl(manifest: PackManifest) {
  return manifest.commit ? `${ICON_PACK_REPO}@${manifest.commit}/pack.json` : ICON_PACK_URL;
}

/** A downloaded pack is the one the manifest describes: the same size and the same SHA-256. */
export function packMatches(text: string, manifest: PackManifest) {
  return text.length === manifest.bytes && sha256Hex(text) === manifest.sha256;
}

/** The bundled icons with the pack's on top (the pack's version of a slug wins). */
export function mergeIcons(bundled: BrandIcon[], pack: BrandIcon[] | null) {
  if (!pack || pack.length === 0) return bundled;
  const slugs = new Set(pack.map((icon) => icon.slug));
  return [...pack, ...bundled.filter((icon) => !slugs.has(icon.slug))];
}

/** "netflix.com/account" from a link, without the scheme and "www.". */
function linkTarget(url: string) {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "");
}

/**
 * The icon a plan's name or manage link points to. The name first: the icon whose title or an alias
 * is in it as whole words, the longest wins ("YouTube Music" over "YouTube"); a one- or two-letter
 * title ("X") only when it is the whole name. Then the link: the longest domain it is on.
 */
export function matchBrandIcon(name: string, manageUrl: string, icons: BrandIcon[]): BrandIcon | null {
  const plain = ` ${plainText(name).replace(/[^a-z0-9+]+/g, " ").trim()} `;
  let best: { icon: BrandIcon; length: number } | null = null;
  if (plain.trim()) {
    for (const icon of icons) {
      for (const label of [icon.title, ...icon.aliases]) {
        const word = plainText(label).replace(/[^a-z0-9+]+/g, " ").trim();
        if (!word) continue;
        const hit = word.length < 3 ? plain.trim() === word : plain.includes(` ${word} `);
        if (hit && (!best || word.length > best.length)) best = { icon, length: word.length };
      }
    }
  }
  if (best) return best.icon;
  const target = linkTarget(manageUrl);
  if (!target) return null;
  const host = target.split(/[/?#]/)[0];
  let byDomain: { icon: BrandIcon; length: number } | null = null;
  for (const icon of icons) {
    for (const domain of icon.domains) {
      const hit = domain.includes("/") ? target.startsWith(domain) : host === domain || host.endsWith(`.${domain}`);
      if (hit && (!byDomain || domain.length > byDomain.length)) byDomain = { icon, length: domain.length };
    }
  }
  return byDomain?.icon ?? null;
}

/** A plan's icon: the one chosen, letters when set to them, else the one its name or link points to. */
export function iconForPlan(plan: { name: string; manageUrl?: string; iconSlug?: string }, icons: BrandIcon[]): BrandIcon | null {
  if (plan.iconSlug === ICON_MONOGRAM) return null;
  if (plan.iconSlug) return icons.find((icon) => icon.slug === plan.iconSlug) ?? matchBrandIcon(plan.name, plan.manageUrl ?? "", icons);
  return matchBrandIcon(plan.name, plan.manageUrl ?? "", icons);
}

/** Up to two letters for a plan without a brand icon ("Học tiếng Anh" -> "HT", "Gym" -> "GY"). */
export function monogramLetters(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toLocaleUpperCase("vi");
}
