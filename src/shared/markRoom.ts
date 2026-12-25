import { PixelRatio } from "react-native";
import { markRoomFor } from "../domain/textMarks";

/**
 * For a Text without Android's font padding: room inside it for Vietnamese marks ("Ể", "ỵ"), with
 * negative margins that keep the layout as it was (domain/textMarks.ts). Spread it after the
 * style's lineHeight; pass the style's own top / bottom margins here instead of setting them.
 * The font scale is read when the style sheet is made; `maxScale`: the Text's maxFontSizeMultiplier.
 */
export function markRoom(fontSize: number, lineHeight?: number, margin?: { top?: number; bottom?: number }, maxScale = Infinity) {
  return markRoomFor(fontSize, lineHeight, Math.min(PixelRatio.getFontScale(), maxScale), margin);
}

/**
 * For a style laid over one that has markRoom (common.hint, common.rowMeta...) and sets its own top
 * or bottom margin: only those margins, with the room taken off, so the base's room still holds.
 */
export function markMargins(fontSize: number, lineHeight: number | undefined, margin: { top?: number; bottom?: number }) {
  const room = markRoom(fontSize, lineHeight, margin);
  return {
    ...(margin.top !== undefined ? { marginTop: room.marginTop } : {}),
    ...(margin.bottom !== undefined ? { marginBottom: room.marginBottom } : {})
  };
}
