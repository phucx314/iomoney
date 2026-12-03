import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";

/** Four modules around a code of 29 (the shortest links): longer codes get more. */
const QUIET_SHARE = 4 / (29 + 8);

/**
 * A QR code, black on white on every theme, with the white margin scanners need inside `size`.
 * Nothing is drawn when the text is empty or too long for a QR (without `onError` the library
 * would throw). `onError` is called while drawing.
 */
export function QrCode({ value, size, radius = 0, onError }: { value: string; size: number; radius?: number; onError?: () => void }) {
  const quiet = Math.ceil(size * QUIET_SHARE);
  return (
    <View style={{ width: size, height: size, padding: quiet, borderRadius: radius, backgroundColor: "#FFFFFF" }}>
      <QRCode value={value} size={size - quiet * 2} color="#000000" backgroundColor="#FFFFFF" ecl="M" onError={() => onError?.()} />
    </View>
  );
}
