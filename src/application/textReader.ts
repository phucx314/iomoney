import { requireOptionalNativeModule } from "expo";
import { AccountTextRead, joinTextLines, readAccountText, TextLine } from "../domain/accountText";

/**
 * Reads an account from the text in a picture (modules/text-reader: ML Kit on Android, Vision on
 * iOS). Everything happens on the phone: the picture and its text are never sent or kept.
 */

type TextReader = { readText(uri: string): Promise<TextLine[]> };

/** Null on the web and in builds made before the module existed. */
const reader = requireOptionalNativeModule<TextReader>("TextReader");

export const canReadText = reader !== null;

/** What the picture's text says about an account; null when its text could not be read. */
export async function readAccountInPicture(uri: string): Promise<AccountTextRead | null> {
  if (!reader) return null;
  try {
    return readAccountText(joinTextLines(await reader.readText(uri)));
  } catch (error) {
    // Only the reason: the text itself may be someone's account details.
    if (__DEV__) console.warn("[text-reader] failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
