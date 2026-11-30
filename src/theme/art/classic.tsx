import { Image } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { useTheme } from "../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../types";
import { withAlpha } from "../color";
import { MovingArt, Part } from "../ambience/movingArt";
import { RisingBubbles } from "../ambience/scenes";

/** Quiet geometric artwork for the Classic Slate theme. */

function HeaderArt({ width, height }: ArtSizeProps) {
  const { colors } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Part motion={{ kind: "drift", dx: -10, dy: 6, duration: 5200 }}>
        <Circle cx={width - 30} cy={-20} r={56} fill={colors.accentSoft} opacity={0.7} />
      </Part>
      <Part motion={{ kind: "drift", dx: 12, dy: 5, duration: 6400, delay: 800 }}>
        <Circle cx={width - 110} cy={-36} r={40} fill={colors.accentSoft} opacity={0.45} />
      </Part>
    </MovingArt>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { colors, art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Circle cx={-40} cy={height + 10} r={180} fill="none" stroke={colors.borderStrong} strokeWidth={1} />
      <Circle cx={-40} cy={height + 10} r={130} fill="none" stroke={colors.borderStrong} strokeWidth={1} />
      <Circle cx={width + 30} cy={height * 0.35} r={90} fill="none" stroke={colors.borderStrong} strokeWidth={1} />
    </Svg>
  );
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { colors, art } = useTheme();
  return (
    <MovingArt width={width} height={height} opacity={art.heroOpacity}>
      <Part motion={{ kind: "pulse", x: width - 10, y: height + 6, scale: 1.06, dim: 0.7, duration: 3400 }}>
        {[40, 72, 104, 136].map((r) => (
          <Circle key={r} cx={width - 10} cy={height + 6} r={r} fill="none" stroke={colors.onHero} strokeWidth={1.2} />
        ))}
      </Part>
      <Part motion={{ kind: "drift", dx: -12, dy: 8, duration: 4200 }}>
        <Circle cx={width - 46} cy={34} r={10} fill={colors.onHero} opacity={0.5} />
      </Part>
      <RisingBubbles width={width} height={height} count={4} seed={11} color={withAlpha(colors.onHero, 0.14)} from={0.45} />
    </MovingArt>
  );
}

function EmptyArt({ size }: { size: number; variant?: EmptyArtVariant }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Circle cx={60} cy={60} r={52} fill={colors.surfaceSoft} />
      <G transform="translate(30 34)">
        <Rect x={8} y={-6} width={52} height={40} rx={8} fill={colors.controlStrong} />
        <Rect x={0} y={6} width={60} height={46} rx={9} fill={colors.surface} stroke={colors.borderStrong} strokeWidth={1.5} />
        <Rect x={10} y={18} width={26} height={5} rx={2.5} fill={colors.accent} opacity={0.7} />
        <Rect x={10} y={29} width={40} height={4} rx={2} fill={colors.border} />
        <Rect x={10} y={38} width={32} height={4} rx={2} fill={colors.border} />
      </G>
    </Svg>
  );
}

function Avatar({ size }: { size: number }) {
  return (
    <Image
      source={require("../../../assets/coine-peek-a-boo.png")}
      style={{ width: size * 1.25, height: size * 1.05, marginTop: size * 0.12 }}
      resizeMode="contain"
    />
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Rect x={4} y={10} width={16} height={4} rx={2} fill={colors.accent} opacity={0.8} />
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { colors } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Part motion={{ kind: "pulse", x: width, y: 0, scale: 1.08, dim: 0.8, duration: 4200 }}>
        <Path d={`M${width - 120},0 Q${width - 40},${height} ${width},${height * 0.4} L${width},0 Z`} fill={colors.accentSoft} opacity={0.6} />
      </Part>
    </MovingArt>
  );
}

export const classicArtwork: ThemeArtwork = {
  HeaderArt,
  BackdropArt,
  HeroArt,
  EmptyArt,
  Avatar,
  SectionOrnament,
  PageHeaderArt
};
