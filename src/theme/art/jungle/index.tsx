import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { Berries, FernFrond, Hibiscus, MonsteraLeaf, PalmFrond, place, Plumeria, Pot, SimpleLeaf } from "./primitives";
import { ArtGroup, MovingArt, Part } from "../../ambience/movingArt";
import { FallingPetals } from "../../ambience/scenes";

/** Canopy hanging into the top-right corner of the app header. */
function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Part motion={{ kind: "sway", x: width + 30, y: -8, degrees: 3, duration: 3400 }}>
        <G transform={place(width + 30, -8, 112, 0.72)}>
          <PalmFrond color={art.frond} ribColor={art.leafDeep} opacity={0.55} />
        </G>
      </Part>
      <Part motion={{ kind: "sway", x: width - 130, y: -30, degrees: 4, duration: 2900, delay: 400 }}>
        <G transform={place(width - 130, -30, 196, 0.34)}>
          <FernFrond color={art.fern} opacity={0.4} />
        </G>
      </Part>
      <Part motion={{ kind: "sway", x: width - 128, y: height + 6, degrees: 4, duration: 3100, delay: 900 }}>
        <G transform={place(width - 128, height + 6, 150, 0.36)}>
          <FernFrond color={art.fern} opacity={0.35} />
        </G>
      </Part>
      <Part motion={{ kind: "sway", x: width + 4, y: -40, degrees: 2.2, duration: 4200, delay: 600 }}>
        <G transform={place(width + 4, -40, 222, 0.5)}>
          <MonsteraLeaf color={art.leaf} veinColor={art.vein} stemColor={art.leafDeep} opacity={0.9} />
        </G>
      </Part>
      <Part motion={{ kind: "drift", dy: 2.5, duration: 2600 }}>
        <G transform={place(width - 136, 15, 0, 0.24)}>
          <Plumeria petal={art.flowerAlt} center={art.flowerCenter} opacity={0.9} />
        </G>
      </Part>
    </MovingArt>
  );
}

/** Faint foliage behind every screen. */
function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <G transform={place(-40, height + 30, 28, 1.75)}>
        <MonsteraLeaf color={art.leafPale} veinColor={art.leafLight} veins={false} />
      </G>
      <G transform={place(width + 24, height * 0.42, -118, 1.25)}>
        <FernFrond color={art.leafPale} />
      </G>
      <G transform={place(width * 0.62, height + 40, -18, 1.1)}>
        <PalmFrond color={art.leafPale} />
      </G>
      <G transform={place(-20, height * 0.18, 112, 0.9)}>
        <PalmFrond color={art.leafPale} />
      </G>
    </Svg>
  );
}

/** Leaves and a flower layered on the dashboard overview card. */
function HeroArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <ArtGroup opacity={art.heroOpacity}>
        <Part motion={{ kind: "sway", x: width + 30, y: -40, degrees: 2.4, duration: 4000 }}>
          <G transform={place(width + 30, -40, 214, 1)}>
            <MonsteraLeaf color={art.leafLight} veinColor={art.leafDeep} stemColor={art.leafLight} />
          </G>
        </Part>
        <Part motion={{ kind: "sway", x: width + 20, y: height + 24, degrees: 3, duration: 3300, delay: 500 }}>
          <G transform={place(width + 20, height + 24, -64, 0.95)}>
            <PalmFrond color={art.leaf} ribColor={art.leafLight} />
          </G>
        </Part>
        <Part motion={{ kind: "sway", x: -26, y: height + 16, degrees: 3.5, duration: 3700, delay: 1100 }}>
          <G transform={place(-26, height + 16, 38, 0.8)}>
            <FernFrond color={art.leaf} />
          </G>
        </Part>
      </ArtGroup>
      <Part motion={{ kind: "pulse", x: width - 58, y: height * 0.6, scale: 1.06, duration: 2600 }}>
        <G transform={place(width - 58, height * 0.6, -12, 0.62)}>
          <Hibiscus petal={art.flower} center={art.flowerCenter} throat={art.leafDeep} />
        </G>
      </Part>
      <Part motion={{ kind: "sway", x: width - 26, y: height * 0.36, degrees: 8, duration: 2400 }}>
        <G transform={place(width - 26, height * 0.36, 30, 0.34)}>
          <Plumeria petal={art.flowerAlt} center={art.flowerCenter} />
        </G>
      </Part>
      <FallingPetals width={width} height={height} count={3} seed={23} colors={[art.flowerAlt, art.leafLight, art.flowerAlt]} from={0.45} />
    </MovingArt>
  );
}

/** A potted plant; the plant changes with the empty state's context. */
function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="emptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#emptyGlow)" />
      <Ellipse cx={60} cy={108} rx={38} ry={5} fill={art.ground} opacity={0.5} />
      <EmptyPlant variant={variant} />
      <G transform="translate(60 108)">
        <Pot color={art.pot} shade={art.potShade} width={38} />
      </G>
    </Svg>
  );
}

function EmptyPlant({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "notifications") {
    return (
      <G>
        <Path d="M60,84 C60,66 62,52 66,40" stroke={art.stem} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        <G transform={place(60, 80, -48, 0.5)}>
          <SimpleLeaf color={art.leaf} veinColor={art.vein} />
        </G>
        <G transform={place(62, 70, 52, 0.46)}>
          <SimpleLeaf color={art.leafLight} veinColor={art.vein} />
        </G>
        <G transform={place(66, 36, 8, 0.72)}>
          <Hibiscus petal={art.flower} center={art.flowerCenter} throat={art.leafDeep} />
        </G>
      </G>
    );
  }
  if (variant === "notes") {
    return (
      <G>
        <G transform={place(60, 84, -24, 0.42)}>
          <FernFrond color={art.fern} ribColor={art.leafDeep} />
        </G>
        <G transform={place(60, 84, 30, 0.36)}>
          <FernFrond color={art.leafLight} ribColor={art.leafDeep} />
        </G>
        <Path d="M60,84 C58,70 54,62 50,58 c-4,-4 -10,-2 -9,3 c1,4 6,4 7,1" stroke={art.leaf} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      </G>
    );
  }
  if (variant === "debts") {
    return (
      <G>
        <G transform={place(58, 84, -30, 0.78)}>
          <SimpleLeaf color={art.leaf} veinColor={art.vein} />
        </G>
        <G transform={place(62, 84, 30, 0.78)}>
          <SimpleLeaf color={art.leafLight} veinColor={art.vein} />
        </G>
        <G transform={place(60, 46, 0, 0.5)}>
          <Plumeria petal={art.flowerAlt} center={art.flowerCenter} />
        </G>
      </G>
    );
  }
  if (variant === "planning") {
    return (
      <G>
        <Path d="M60,84 L60,46" stroke={art.stem} strokeWidth={2.4} strokeLinecap="round" />
        <G transform={place(60, 74, -56, 0.5)}>
          <SimpleLeaf color={art.leaf} veinColor={art.vein} />
        </G>
        <G transform={place(60, 64, 56, 0.5)}>
          <SimpleLeaf color={art.leafLight} veinColor={art.vein} />
        </G>
        <G transform={place(60, 52, -40, 0.42)}>
          <SimpleLeaf color={art.leaf} veinColor={art.vein} />
        </G>
        <G transform={place(60, 48, 6, 0.46)}>
          <SimpleLeaf color={art.leafLight} veinColor={art.vein} />
        </G>
        <G transform={place(74, 60, 0, 0.7)}>
          <Berries color={art.flower} />
        </G>
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G>
        <G transform={place(54, 86, -26, 0.4)}>
          <FernFrond color={art.fern} />
        </G>
        <G transform={place(62, 86, 12, 0.5)}>
          <MonsteraLeaf color={art.leaf} veinColor={art.vein} stemColor={art.leafDeep} />
        </G>
      </G>
    );
  }
  return (
    <G>
      <G transform={place(56, 86, -18, 0.52)}>
        <MonsteraLeaf color={art.leaf} veinColor={art.vein} stemColor={art.leafDeep} />
      </G>
      <G transform={place(64, 86, 34, 0.36)}>
        <MonsteraLeaf color={art.leafLight} veinColor={art.vein} stemColor={art.leafDeep} />
      </G>
    </G>
  );
}

/** Round profile badge: a monstera leaf with a hibiscus bloom. */
function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
      <Circle cx={32} cy={32} r={30.5} fill="none" stroke={colors.accent} strokeOpacity={0.25} strokeWidth={1} />
      <G transform={place(30, 60, -10, 0.38)}>
        <MonsteraLeaf color={art.leaf} veinColor={art.vein} stemColor={art.leafDeep} />
      </G>
      <G transform={place(46, 44, 0, 0.36)}>
        <Hibiscus petal={art.flower} center={art.flowerCenter} throat={art.leafDeep} />
      </G>
    </Svg>
  );
}

/** Two-leaf sprig placed before section titles. */
function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      {/* The two leaves reach past the left edge; shrink and recenter the sprig to fit the box. */}
      <G transform="translate(3.4 0.2) scale(0.875)">
        <G transform={place(11, 22, -34, 0.4)}>
          <SimpleLeaf color={art.leaf} veinColor={art.vein} />
        </G>
        <G transform={place(12, 22, 30, 0.32)}>
          <SimpleLeaf color={art.leafLight} veinColor={art.vein} />
        </G>
      </G>
    </Svg>
  );
}

/** Light foliage in the corner of secondary page headers. */
function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Part motion={{ kind: "sway", x: width + 14, y: -18, degrees: 3, duration: 3400 }}>
        <G transform={place(width + 14, -18, 122, 0.6)}>
          <PalmFrond color={art.frond} opacity={0.75} />
        </G>
      </Part>
      <Part motion={{ kind: "sway", x: width - 64, y: -12, degrees: 4, duration: 2900, delay: 500 }}>
        <G transform={place(width - 64, -12, 186, 0.36)}>
          <FernFrond color={art.fern} opacity={0.6} />
        </G>
      </Part>
    </MovingArt>
  );
}

export const jungleArtwork: ThemeArtwork = {
  HeaderArt,
  BackdropArt,
  HeroArt,
  EmptyArt,
  Avatar,
  SectionOrnament,
  PageHeaderArt
};
