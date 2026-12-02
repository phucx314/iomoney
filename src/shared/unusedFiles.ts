/**
 * Which files in one of the app's own folders nothing refers to any more. Files are compared by
 * name: the same file can be spelled in several ways (file:/ or file:///, /data/user/0 or
 * /data/data, percent-encoded, a path from another install), and a spelling difference must never
 * delete a picture that is still in use.
 */

/** The file's name at the end of a uri or path; "" when there is none. */
export function fileBaseName(uri: string) {
  const path = uri.split(/[?#]/)[0];
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    // Not percent-encoded: used as it is.
  }
  return decoded.split(/[/\\]/).pop() ?? "";
}

/** Files this new may belong to something being saved right now. */
const NEW_FILE_MS = 60 * 60 * 1000;

/** The time the app put in the name ("cp-12-1764600000000.jpg"), or null. */
function nameTime(name: string) {
  const stamps = name.match(/\d{13}/g);
  return stamps ? Number(stamps[stamps.length - 1]) : null;
}

/**
 * Names that may be deleted: made by the app (`prefix`), named by none of `inUse`, and not just
 * written. Nothing when an entry of `inUse` has no readable name (it could be any file).
 */
export function unusedFileNames(names: string[], inUse: string[], prefix: string, now = Date.now()) {
  const keep = new Set(inUse.map(fileBaseName));
  if (keep.has("")) return [];
  return names.filter((name) => {
    if (!name.startsWith(prefix) || keep.has(name) || keep.has(fileBaseName(name))) return false;
    const time = nameTime(name);
    return time !== null && now - time > NEW_FILE_MS;
  });
}
