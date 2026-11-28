import { memo } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "../../theme";
import { glyphs, IconName } from "./glyphs";

export type { IconName } from "./glyphs";
export { isIconName } from "./glyphs";

const LEAF_PATH = "M0,0 C-2.1,-1.9 -2.1,-5 0,-7 C2.1,-5 2.1,-1.9 0,0 Z";

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Draw the theme's leaf flourish (category icons only). */
  flourish?: boolean;
  flourishColor?: string;
  style?: StyleProp<ViewStyle>;
};

export const Icon = memo(function Icon({ name, size = 22, color, strokeWidth, flourish, flourishColor, style }: IconProps) {
  const theme = useTheme();
  const stroke = color ?? theme.colors.text;
  const width = strokeWidth ?? theme.icon.strokeWidth;
  const glyph = glyphs[name] ?? glyphs.pricetag;
  const showLeaf = Boolean(flourish && theme.icon.leafAccent && glyph.leaf);

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={[styles.layer, style]} pointerEvents="none">
      {glyph.fill ? <Path d={glyph.fill} fill={stroke} /> : null}
      {glyph.d ? <Path d={glyph.d} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      {glyph.rects?.map(([x, y, w, h, r], index) => (
        <Rect key={`r${index}`} x={x} y={y} width={w} height={h} rx={r} stroke={stroke} strokeWidth={width} fill="none" />
      ))}
      {glyph.circles?.map(([cx, cy, r], index) => (
        <Circle key={`c${index}`} cx={cx} cy={cy} r={r} stroke={stroke} strokeWidth={width} fill="none" />
      ))}
      {glyph.dots?.map(([cx, cy, r], index) => (
        <Circle key={`d${index}`} cx={cx} cy={cy} r={r} fill={stroke} />
      ))}
      {showLeaf && glyph.leaf ? (
        <Path
          d={LEAF_PATH}
          fill={flourishColor ?? theme.art.leafLight}
          transform={`translate(${glyph.leaf[0]} ${glyph.leaf[1] + 3.5}) rotate(${glyph.leaf[2]})`}
        />
      ) : null}
    </Svg>
  );
});

// Keeps icons above frosted (absolute-fill) backgrounds on web, where an
// unpositioned <svg> would otherwise be painted underneath them.
const styles = StyleSheet.create({ layer: { position: "relative" } });
