import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place, Plumeria, Pot } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { TwinklingPieces } from "../../ambience/scenes";

/**
 * Desert Dunes artwork. Palette mapping (ArtPalette):
 * leaf = cactus green, leafDeep = cactus shade, leafLight = sage, leafPale = faint dune,
 * flower = cactus bloom, flowerAlt = sun, flowerCenter = sun glow, ground = sand, stem = rock.
 */

/** Saguaro cactus, ~110 units tall, anchored at its base. */
function Saguaro({ color, shade, bloom, opacity = 1 }: { color: string; shade: string; bloom?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d="M0,0 L0,-100" stroke={color} strokeWidth={22} strokeLinecap="round" />
      <Path d="M0,-46 H-20 Q-28,-46 -28,-55 V-78" stroke={color} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M0,-62 H18 Q26,-62 26,-71 V-92" stroke={color} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M-5,-4 L-5,-102 M5,-4 L5,-102 M-28,-58 L-28,-80 M26,-73 L26,-94" stroke={shade} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
      {bloom ? (
        <G transform={place(0, -110, 0, 0.32)}>
          <Plumeria petal={bloom} center={shade} />
        </G>
      ) : null}
    </G>
  );
}

/** Prickly pear: stacked pads with fruits, ~70 units tall. */
function PricklyPear({ color, shade, fruit, opacity = 1 }: { color: string; shade: string; fruit: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Ellipse cx={0} cy={-20} rx={15} ry={21} fill={color} />
      <Ellipse cx={-15} cy={-50} rx={11} ry={16} fill={color} transform="rotate(-24 -15 -50)" />
      <Ellipse cx={15} cy={-52} rx={11} ry={16} fill={shade} transform="rotate(24 15 -52)" />
      {[
        [-4, -28],
        [5, -14],
        [-16, -52],
        [14, -56]
      ].map(([x, y]) => (
        <Circle key={`${x}${y}`} cx={x} cy={y} r={1.2} fill={shade} opacity={0.7} />
      ))}
      <Ellipse cx={-22} cy={-66} rx={4} ry={5} fill={fruit} />
      <Ellipse cx={-12} cy={-68} rx={4} ry={5} fill={fruit} />
      <Ellipse cx={22} cy={-68} rx={4} ry={5} fill={fruit} />
    </G>
  );
}

/** Round barrel cactus with a crown of blooms, ~40 units tall. */
function BarrelCactus({ color, shade, bloom }: { color: string; shade: string; bloom: string }) {
  return (
    <G>
      <Ellipse cx={0} cy={-18} rx={17} ry={19} fill={color} />
      <Path d="M0,-37 L0,0 M-9,-34 Q-13,-18 -9,-2 M9,-34 Q13,-18 9,-2" stroke={shade} strokeWidth={1.4} fill="none" opacity={0.6} />
      <G transform={place(-6, -37, -20, 0.2)}>
        <Plumeria petal={bloom} center={shade} />
      </G>
      <G transform={place(6, -38, 20, 0.2)}>
        <Plumeria petal={bloom} center={shade} />
      </G>
    </G>
  );
}

/** Agave rosette of sharp leaves, ~44 units tall. */
function Agave({ color, shade, opacity = 1 }: { color: string; shade: string; opacity?: number }) {
  const leaf = "M0,0 C-5,-12 -4,-30 0,-44 C4,-30 5,-12 0,0 Z";
  return (
    <G opacity={opacity}>
      {[-68, -44, -20, 20, 44, 68].map((angle) => (
        <Path key={angle} d={leaf} fill={Math.abs(angle) > 40 ? shade : color} transform={`rotate(${angle}) scale(${Math.abs(angle) > 40 ? 0.8 : 1})`} />
      ))}
      <Path d={leaf} fill={color} />
    </G>
  );
}

function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 L1.2,-1.2 L6,0 L1.2,1.2 L0,6 L-1.2,1.2 L-6,0 L-1.2,-1.2 Z" fill={color} transform={`scale(${size})`} />;
}

/** Sun by day, crescent moon with stars by night. */
function SkyBody({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  if (dark) {
    return (
      <G>
        <Path d={`M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} A${r * 0.62},${r} 0 0 1 ${x},${y - r} Z`} fill={art.flowerCenter} />
        <G transform={place(x - r * 2.4, y + r * 0.9, 0, 0.5)}>
          <Sparkle color={art.flowerCenter} />
        </G>
        <G transform={place(x - r * 1.1, y + r * 2.1, 0, 0.32)}>
          <Sparkle color={art.flowerCenter} />
        </G>
      </G>
    );
  }
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.6} fill={art.flowerCenter} opacity={0.25} />
      <Circle cx={x} cy={y} r={r} fill={art.flowerAlt} />
    </G>
  );
}

/** The card's night moon: a crescent (same shape as SkyBody's) in two soft rings of glow. */
function HeroMoon({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <G>
      {/* The glow sits on the lit side (the crescent is the left edge of the disc). */}
      <Circle cx={x - r * 0.45} cy={y} r={r * 2} fill={color} opacity={0.06} />
      <Circle cx={x - r * 0.45} cy={y} r={r * 1.4} fill={color} opacity={0.1} />
      <Path d={`M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} A${r * 0.62},${r} 0 0 1 ${x},${y - r} Z`} fill={color} />
    </G>
  );
}

function dunePath(width: number, height: number, top: number, wave: number) {
  return `M0,${height * top} C${width * 0.22},${height * (top - wave)} ${width * 0.42},${height * (top + wave * 0.6)} ${width * 0.66},${height * (top - wave * 0.4)} S${width * 0.92},${height * (top - wave * 0.8)} ${width},${height * (top - wave * 0.2)} V${height} H0 Z`;
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <SkyBody x={width - 148} y={20} r={9} />
      <Path d={`M${width - 190},${height} C${width - 140},${height - 22} ${width - 70},${height - 8} ${width},${height - 26} V${height} Z`} fill={art.ground} opacity={0.55} />
      <G transform={place(width - 8, height + 10, 6, 0.46)}>
        <Saguaro color={art.leaf} shade={art.leafDeep} bloom={art.flower} opacity={0.9} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Path d={dunePath(width, height, 0.84, 0.05)} fill={art.leafPale} />
      <Path d={dunePath(width, height, 0.92, -0.03)} fill={art.ground} opacity={0.55} />
      <G transform={place(width * 0.16, height * 0.9, -4, 1.1)}>
        <Saguaro color={art.leafPale} shade={art.leafPale} />
      </G>
      <G transform={place(width * 0.86, height * 0.94, 0, 0.9)}>
        <PricklyPear color={art.leafPale} shade={art.leafPale} fruit={art.leafPale} />
      </G>
    </Svg>
  );
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="desertSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={1} />
          <Stop offset="1" stopColor={art.flowerAlt} stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <G opacity={art.heroOpacity}>
        {/* Sun by day; at night a crescent moon with a soft glow, like the header's. */}
        {dark ? <HeroMoon x={width - 56} y={height * 0.28} r={24} color={art.flowerCenter} /> : <Circle cx={width - 52} cy={height * 0.28} r={42} fill="url(#desertSun)" opacity={0.75} />}
        <Path d={dunePath(width, height, 0.8, 0.12)} fill={art.potShade} opacity={0.5} />
        <Path d={dunePath(width, height, 0.92, -0.06)} fill={art.potShade} opacity={0.8} />
      </G>
      <G transform={place(width - 34, height + 8, 4, 0.82)}>
        <Saguaro color={art.leafDeep} shade={art.leaf} bloom={art.flower} opacity={0.95} />
      </G>
      {/* Night sky sparkles; with animations on they twinkle where they are. By day the card has nothing loose to move. */}
      {dark ? (
        <TwinklingPieces
          pieces={[
            [width * 0.52, 24, 0.5],
            [width * 0.66, 48, 0.32],
            [width * 0.8, 20, 0.42]
          ].map(([x, y, s]) => ({
            x,
            y,
            size: Math.ceil(12 * s + 2),
            draw: (
              <G transform={`scale(${s})`}>
                <Sparkle color={art.flowerCenter} />
              </G>
            )
          }))}
        />
      ) : null}
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="desertGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#desertGlow)" />
      <G transform="translate(0 0)">
        <SkyBody x={90} y={28} r={8} />
      </G>
      <Ellipse cx={60} cy={108} rx={40} ry={5} fill={art.ground} opacity={0.7} />
      <DesertPlant variant={variant} />
      <G transform="translate(60 108)">
        <Pot color={art.pot} shade={art.potShade} width={38} />
      </G>
    </Svg>
  );
}

function DesertPlant({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G transform={place(60, 86, 0, 0.62)}>
        <PricklyPear color={art.leaf} shade={art.leafDeep} fruit={art.flower} />
      </G>
    );
  }
  if (variant === "notifications" || variant === "notes") {
    return (
      <G transform={place(60, 86, 0, 0.72)}>
        <Agave color={art.leafLight} shade={art.leaf} />
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G transform={place(60, 86, 0, 0.9)}>
        <BarrelCactus color={art.leaf} shade={art.leafDeep} bloom={art.flower} />
      </G>
    );
  }
  return (
    <G transform={place(60, 86, 0, 0.5)}>
      <Saguaro color={art.leaf} shade={art.leafDeep} bloom={art.flower} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
      <Circle cx={42} cy={24} r={9} fill={art.flowerAlt} opacity={0.85} />
      <Path d="M1,44 C14,36 26,42 38,38 S58,36 63,40 V48 A31,31 0 0 1 1,48 Z" fill={art.ground} />
      <G transform={place(24, 56, 0, 0.36)}>
        <Saguaro color={art.leaf} shade={art.leafDeep} bloom={art.flower} />
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 22, 0, 0.17)}>
        <Saguaro color={art.leaf} shade={art.leafDeep} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <SkyBody x={width - 92} y={18} r={7} />
      <Path d={`M${width - 150},${height} C${width - 100},${height - 18} ${width - 50},${height - 6} ${width},${height - 20} V${height} Z`} fill={art.ground} opacity={0.5} />
      <G transform={place(width - 18, height + 4, 0, 0.34)}>
        <Saguaro color={art.leaf} shade={art.leafDeep} opacity={0.75} />
      </G>
    </Svg>
  );
}

export const desertArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
