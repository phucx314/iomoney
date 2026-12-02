import Svg, { Path, Rect } from "react-native-svg";

/**
 * The only place that draws a QR code. STUB until react-native-qrcode-svg is installed: it draws
 * a dashed frame that can never be mistaken for (or scanned as) a real code. To switch, replace
 * the body with
 *
 *   <QRCode value={value} size={size} color="#000000" backgroundColor="#FFFFFF" ecl="M" onError={onError} />
 *
 * The caller already leaves a white quiet zone around it.
 */
export function QrCode({ value, size }: { value: string; size: number; onError?: () => void }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={value ? "QR" : undefined}>
      <Rect x={2} y={2} width={96} height={96} rx={8} fill="#FFFFFF" stroke="#B8BCC2" strokeWidth={1.5} strokeDasharray="5 4" />
      <Path d="M34,44 V34 H44 M56,34 H66 V44 M66,56 V66 H56 M44,66 H34 V56" stroke="#8A9099" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
