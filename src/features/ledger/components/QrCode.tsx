import Svg, { Path, Rect } from "react-native-svg";

/**
 * The only place BankQrCard draws a QR code. STUB until react-native-qrcode-svg is installed: it
 * draws a dashed frame that can never be mistaken for (or scanned as) a real code. To switch,
 * replace the body with
 *
 *   <QRCode value={value} size={size} ecl="M" onError={() => undefined} />
 *
 * Without `onError` the library throws on an empty or too long value. No quietZone: the white
 * panel around it is the quiet zone.
 */
export function QrCode({ value, size }: { value: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={value ? "QR" : undefined}>
      <Rect x={2} y={2} width={96} height={96} rx={8} fill="#FFFFFF" stroke="#B8BCC2" strokeWidth={1.5} strokeDasharray="5 4" />
      <Path d="M34,44 V34 H44 M56,34 H66 V44 M66,56 V66 H56 M44,66 H34 V56" stroke="#8A9099" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
