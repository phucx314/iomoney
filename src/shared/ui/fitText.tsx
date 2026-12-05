import { useState } from "react";
import { StyleProp, Text, TextStyle, View } from "react-native";

/** Rough glyph widths (in em) for the bold display font, enough to size numbers. */
function estimateEm(text: string) {
  let em = 0;
  for (const char of text) {
    if (char >= "0" && char <= "9") em += 0.6;
    else if (char === "," || char === "." || char === " ") em += 0.28;
    else if (char === "-" || char === "+") em += 0.48;
    else em += 0.66;
  }
  return Math.max(em, 0.1);
}

/**
 * One line of text that shrinks to fit its width, but never below `minSize`.
 * If even `minSize` is too wide, it shows `fallback` (e.g. a compact amount)
 * instead of letting the text turn unreadably small, which is what Android's
 * adjustsFontSizeToFit does with long amounts.
 */
export function FitText({
  text,
  fallback,
  size,
  minSize,
  letterSpacing = 0,
  style
}: {
  text: string;
  fallback?: string;
  size: number;
  minSize: number;
  /** The style's letter spacing: it adds a fixed width per glyph whatever the font size. */
  letterSpacing?: number;
  style?: StyleProp<TextStyle>;
}) {
  const [width, setWidth] = useState(0);
  let shown = text;
  let fontSize = size;
  if (width > 0) {
    // Keep a little slack: the per-glyph estimate is close, not exact.
    const usable = width * 0.93 - letterSpacing * [...text].length;
    const fitted = Math.floor((usable / estimateEm(text)) * 10) / 10;
    if (fitted >= size) fontSize = size;
    else if (fitted >= minSize || !fallback) fontSize = Math.max(minSize, fitted);
    else {
      shown = fallback;
      fontSize = Math.max(minSize, Math.min(size, Math.floor((usable / estimateEm(fallback)) * 10) / 10));
    }
  }
  return (
    <View style={{ alignSelf: "stretch" }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Text style={[style, { fontSize, opacity: width > 0 ? 1 : 0 }]} numberOfLines={1}>
        {shown}
      </Text>
    </View>
  );
}
