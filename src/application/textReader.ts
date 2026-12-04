import { requireOptionalNativeModule } from "expo";
import { AccountTextRead, joinTextLines, readAccountText, TextLine } from "../domain/accountText";

/**
 * Reads an account from the text in a picture (modules/text-reader: ML Kit on Android, Vision on
 * iOS). Everything happens on the phone: the picture and its text are never sent or kept.
 */

/** Lines with their boxes; on Android also each line's words (iOS gives lines only). */
type TextReader = { readText(uri: string): Promise<TextLine[]> };

/** Null on the web and in builds made before the module existed. */
const reader = requireOptionalNativeModule<TextReader>("TextReader");

export const canReadText = reader !== null;

/**
 * Builds that take the text model from Google Play (iomoneyOcrModel=play) cannot read text until
 * Play has downloaded it, usually minutes after install. The bundled build never throws it.
 */
export class TextModelLoadingError extends Error {}

/**
 * What the picture's text says about an account; null when its text could not be read. Throws
 * TextModelLoadingError while the model is still downloading.
 */
export async function readAccountInPicture(uri: string): Promise<AccountTextRead | null> {
  if (!reader) return null;
  try {
    return readAccountText(joinTextLines(await reader.readText(uri)));
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "ERR_TEXT_MODEL_LOADING") throw new TextModelLoadingError("The text model is still downloading");
    // Only the reason: the text itself may be someone's account details.
    if (__DEV__) console.warn("[text-reader] failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
