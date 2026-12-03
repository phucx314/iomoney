import { requireOptionalNativeModule } from "expo";
import { PermissionsAndroid, Platform } from "react-native";

/**
 * Saves a picture straight into the phone's gallery (modules/gallery-saver). Nothing is ever read
 * from the gallery: Android 10 and later need no permission, Android 7 to 9 ask for storage, iOS
 * asks to add only.
 */

type GallerySaver = { saveImage(uri: string, name: string, album: string): Promise<void> };

const ALBUM = "IOMoney";
/** Null on the web and in builds made before the module existed. */
const saver = requireOptionalNativeModule<GallerySaver>("GallerySaver");

export const canSaveToGallery = saver !== null;

/** `blocked`: only the phone's Settings can allow it again. */
export type GalleryProblem = "permission" | "blocked" | "space" | "failed";

export class GalleryError extends Error {
  constructor(readonly problem: GalleryProblem) {
    super(problem);
  }
}

/** Asks for what saving needs, before any work is done. iOS asks while saving. */
export async function askToSaveToGallery() {
  if (Platform.OS !== "android" || Number(Platform.Version) >= 29) return;
  const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE);
  if (answer === PermissionsAndroid.RESULTS.GRANTED) return;
  throw new GalleryError(answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? "blocked" : "permission");
}

/** `uri` is a file:// picture in the app's own folders; `name` has no extension. */
export async function saveToGallery(uri: string, name: string) {
  if (!saver) throw new GalleryError("failed");
  try {
    await saver.saveImage(uri, name, ALBUM);
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    if (code === "ERR_GALLERY_SPACE") throw new GalleryError("space");
    // iOS asks only once, so a refusal there can only be undone in Settings.
    if (code === "ERR_GALLERY_PERMISSION") throw new GalleryError(Platform.OS === "ios" ? "blocked" : "permission");
    if (__DEV__) console.warn("[gallery] save failed:", error instanceof Error ? error.message : error);
    throw new GalleryError("failed");
  }
}
