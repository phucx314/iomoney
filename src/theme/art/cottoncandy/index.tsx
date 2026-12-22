import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { ArtPiece, FallingPieces, GlidingPieces, TwinklingPieces } from "../../ambience/scenes";

/**
 * Cotton Candy artwork. Palette mapping (ArtPalette):
 * leaf = candy pink (the floss), fern = lilac floss, leafDeep = berry shade, frond = sky,
 * moss = cloud body, ground = cloud shade, vein = cloud and floss highlight, leafPale = faint
 * backdrop, flower = pink sprinkles and hearts, pot = mint sprinkles, flowerAlt = lemon
 * sprinkles and the sun (the moon at night), flowerCenter = sparkles and glow, stem = the
 * paper cone, potShade = cone stripes and shades, leafLight = sparkle flourish on icons.
 */

/** Puffy cloud, ~64 wide and ~30 tall, its flat base centred on (0, 0). */
function CandyCloud({ body, shade, light, opacity = 1 }: { body: string; shade: string; light: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d="M-32,0 A10,10 0 0 1 -24,-14 A13,13 0 0 1 -4,-24 A15,15 0 0 1 20,-20 A11,11 0 0 1 32,0 Z" fill={body} />
      <Path d="M-32,0 Q-30,-5 -24,-6 Q-12,-2 0,-5 Q14,-1 26,-6 Q31,-4 32,0 Z" fill={shade} opacity={0.75} />
      <Path d="M-20,-15 A9,9 0 0 1 -6,-21" stroke={light} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.8} />
    </G>
  );
}

/** A cotton candy on its paper cone, ~92 tall, the cone's tip at (0, 0). */
function CottonCandy({ floss, flossAlt, light, cone, stripe }: { floss: string; flossAlt: string; light: string; cone: string; stripe: string }) {
  return (
    <G>
      {/* The cone, narrowing to its tip. */}
      <Path d="M-9,-40 L9,-40 L1.6,0 L-1.6,0 Z" fill={cone} />
      <Path d="M-6,-40 L-1,-2 M2,-40 L1,-14 M7,-40 L4,-22" stroke={stripe} strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
      {/* The floss: a big pink puff with lilac swirls and a light edge. */}
      <Path
        d="M-8,-40 C-30,-38 -36,-56 -26,-66 C-34,-80 -18,-94 -4,-88 C4,-100 26,-96 26,-80 C40,-74 38,-52 24,-46 C20,-38 4,-36 -8,-40 Z"
        fill={floss}
      />
      <Path d="M-22,-62 C-26,-74 -12,-82 -4,-76 C2,-86 18,-84 18,-72 C26,-66 22,-56 14,-56" stroke={flossAlt} strokeWidth={7} strokeLinecap="round" fill="none" opacity={0.85} />
      <Path d="M-12,-50 C-4,-56 8,-54 12,-48" stroke={flossAlt} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.7} />
      <Path d="M-20,-78 C-16,-86 -8,-88 -2,-86" stroke={light} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.75} />
      <Path d="M10,-90 C18,-90 24,-86 25,-80" stroke={light} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.6} />
    </G>
  );
}

/** A swirl lollipop on its stick, ~52 tall, the stick's end at (0, 0). */
function Lollipop({ candy, swirl, stick }: { candy: string; swirl: string; stick: string }) {
  return (
    <G>
      <Path d="M0,0 L0,-30" stroke={stick} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={0} cy={-40} r={13} fill={candy} />
      <Path d="M0,-40 m-2,0 a2,2 0 1 1 4,0 a5,5 0 1 1 -9,0 a8,8 0 1 1 16,0 a11,11 0 1 1 -21,1" stroke={swirl} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** A heart balloon on a curling string, ~70 tall, the string's end at (0, 0). */
function HeartBalloon({ color, shade, light, string }: { color: string; shade: string; light: string; string: string }) {
  return (
    <G>
      <Path d="M0,0 C6,-8 -6,-16 0,-26 C4,-32 -2,-36 0,-40" stroke={string} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M0,-40 L-3,-36 L3,-36 Z" fill={shade} />
      <Path d="M0,-40 C-20,-52 -22,-70 -10,-72 C-4,-73 0,-68 0,-64 C0,-68 4,-73 10,-72 C22,-70 20,-52 0,-40 Z" fill={color} />
      <Path d="M-11,-66 C-13,-60 -10,-55 -6,-52" stroke={light} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.7} />
    </G>
  );
}

/** One sugar sprinkle, ~8 long, centred on (0, 0). */
function Sprinkle({ color, angle = 0, size = 1 }: { color: string; angle?: number; size?: number }) {
  return <Rect x={-4 * size} y={-1.3 * size} width={8 * size} height={2.6 * size} rx={1.3 * size} fill={color} transform={`rotate(${angle})`} />;
}

/** Four-pointed sparkle, ~12 across at size 1, centred on (0, 0). */
function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 Q0.9,-0.9 6,0 Q0.9,0.9 0,6 Q-0.9,0.9 -6,0 Q-0.9,-0.9 0,-6 Z" fill={color} transform={`scale(${size})`} />;
}

/** A pastel arc of three bands (pink, lemon, mint), centred on (x, y), radius r to its outer edge. */
function PastelArc({ x, y, r, band, opacity = 1 }: { x: number; y: number; r: number; band: number; opacity?: number }) {
  const { art } = useTheme();
  const arc = (radius: number) => `M${x - radius},${y} A${radius},${radius} 0 0 1 ${x + radius},${y}`;
  return (
    <G opacity={opacity} fill="none" strokeLinecap="round">
      <Path d={arc(r - band / 2)} stroke={art.leaf} strokeWidth={band} />
      <Path d={arc(r - band * 1.5)} stroke={art.flowerAlt} strokeWidth={band} />
      <Path d={arc(r - band * 2.5)} stroke={art.pot} strokeWidth={band} />
    </G>
  );
}

/**
 * A crescent moon of radius r around (x, y), lit on the left: the outer half circle, then back
 * along a wider, flatter arc (an arc through the same two points needs a radius of at least r).
 */
function crescent(x: number, y: number, r: number) {
  return `M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} A${r * 1.3},${r * 1.3} 0 0 1 ${x},${y - r} Z`;
}

/** A soft sun by day; a crescent moon with a glow at night. */
function SkyBody({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  if (dark) {
    return (
      <G>
        <Circle cx={x} cy={y} r={r * 1.8} fill={art.flowerCenter} opacity={0.1} />
        <Path d={crescent(x, y, r)} fill={art.flowerAlt} />
      </G>
    );
  }
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.8} fill={art.flowerCenter} opacity={0.16} />
      <Circle cx={x} cy={y} r={r * 1.35} fill={art.flowerCenter} opacity={0.22} />
      <Circle cx={x} cy={y} r={r} fill={art.flowerAlt} />
      <Circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.3} fill={art.flowerCenter} opacity={0.7} />
    </G>
  );
}

/** A band of cloud tops (round puffs) from x0 to x1, its tops near y, filled down to `bottom`. */
function cloudBank(x0: number, x1: number, y: number, puff: number, bottom: number) {
  let d = `M${x0},${bottom} L${x0},${y}`;
  let up = true;
  for (let x = x0; x < x1; x += puff) {
    const r = puff * (up ? 0.62 : 0.52);
    d += ` A${r},${r} 0 0 1 ${x + puff},${y}`;
    up = !up;
  }
  return `${d} V${bottom} Z`;
}

const SPRINKLE_COLORS = (art: { flower: string; pot: string; flowerAlt: string; fern: string }) => [art.flower, art.pot, art.flowerAlt, art.fern];

/** The card's sugar sprinkles [share of width, y, angle]; with animations on, these fall. */
const HERO_SPRINKLES: [number, number, number][] = [
  [0.44, 22, 30],
  [0.58, 58, -40],
  [0.7, 16, 70],
  [0.82, 44, -15],
  [0.93, 78, 50]
];
/** Three more, waiting above the card; they only exist while the sprinkles fall. */
const EXTRA_SPRINKLES: [number, number, number][] = [
  [0.5, -0.35, -60],
  [0.66, -0.7, 20],
  [0.88, -0.5, -30]
];
/** The card's small clouds [share of width, y of the base, scale]; with animations on, they drift right. */
const HERO_CLOUDS: [number, number, number][] = [
  [0.5, 40, 0.42],
  [0.76, 70, 0.3]
];
/** Sparkles that twinkle in place [share of width, y, size]. */
const HERO_SPARKLES: [number, number, number][] = [
  [0.62, 30, 0.7],
  [0.9, 24, 0.55],
  [0.74, 96, 0.5],
  [0.52, 84, 0.45]
];

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="candyHeaderBank" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="0.5" stopColor={art.ground} stopOpacity={0.55} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <SkyBody x={width - 150} y={19} r={7} />
      <G transform={place(width - 206, 30, 0, 0.45)}>
        <CandyCloud body={art.moss} shade={art.ground} light={art.vein} opacity={0.9} />
      </G>
      <G transform={place(width - 178, 12, 0, 0.5)}>
        <Sparkle color={art.flowerCenter} />
      </G>
      <G transform={place(width - 116, 30, 0, 0.36)}>
        <Sparkle color={art.leafLight} />
      </G>
      <Path d={cloudBank(width - 240, width, height - 9, 16, height)} fill="url(#candyHeaderBank)" />
      <G transform={place(width - 22, height + 6, 14, 0.5)}>
        <CottonCandy floss={art.leaf} flossAlt={art.fern} light={art.vein} cone={art.stem} stripe={art.potShade} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const colors = SPRINKLE_COLORS(art);
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="candyBackdropSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.4 : 0.55} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.32} fill="url(#candyBackdropSky)" />
      <Path d={cloudBank(-12, width + 30, height * 0.86, 44, height)} fill={art.leafPale} />
      <Path d={cloudBank(-40, width + 30, height * 0.91, 34, height)} fill={art.ground} opacity={dark ? 0.6 : 0.7} />
      <G transform={place(width * 0.14, height * 0.97, -8, 1.3)}>
        <CottonCandy floss={art.leafPale} flossAlt={art.leafPale} light={art.leafPale} cone={art.leafPale} stripe={art.leafPale} />
      </G>
      {[
        [0.7, 0.8, 30],
        [0.82, 0.84, -50],
        [0.6, 0.88, 70],
        [0.9, 0.78, 10]
      ].map(([fx, fy, angle], index) => (
        <G key={index} transform={place(width * fx, height * fy, 0, 1)} opacity={0.55}>
          <Sprinkle color={colors[index % colors.length]} angle={angle} />
        </G>
      ))}
    </Svg>
  );
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const colors = SPRINKLE_COLORS(art);
  const sprinkle = ([fx, y, angle]: [number, number, number], index: number, extra?: boolean): ArtPiece => ({
    x: width * fx,
    y: extra ? y * height : y,
    size: 12,
    extra,
    draw: (
      <G opacity={art.heroOpacity}>
        <Sprinkle color={colors[index % colors.length]} angle={angle} />
      </G>
    )
  });
  const sprinkles = [...HERO_SPRINKLES.map((spot, index) => sprinkle(spot, index)), ...EXTRA_SPRINKLES.map((spot, index) => sprinkle(spot, index + 1, true))];
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="candyHeroGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={dark ? 0.16 : 0.3} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width - 74} cy={height * 0.3} r={70} fill="url(#candyHeroGlow)" />
      <SkyBody x={width - 74} y={height * 0.3} r={dark ? 20 : 22} />
      <PastelArc x={width - 34} y={height + 4} r={86} band={6} opacity={dark ? 0.26 : 0.38} />
      <G opacity={art.heroOpacity}>
        {/* Kept below the card's footer line so the clouds never cross its text. */}
        <Path d={cloudBank(-20, width + 30, height - 1, 22, height)} fill={art.moss} opacity={dark ? 0.3 : 0.36} />
        <Path d={cloudBank(width - 130, width + 30, height - 6, 22, height)} fill={art.ground} opacity={dark ? 0.5 : 0.6} />
      </G>
      <G transform={place(width - 34, height + 4, 10, 0.86)}>
        <CottonCandy floss={art.leaf} flossAlt={art.fern} light={art.vein} cone={art.stem} stripe={art.potShade} />
      </G>
      {/* Small clouds that drift right with animations on. */}
      <GlidingPieces
        pieces={HERO_CLOUDS.map(([fx, y, s]) => ({
          x: width * fx,
          y: y - 12 * s,
          size: Math.ceil(68 * s),
          draw: (
            <G transform={`translate(0 ${12 * s}) scale(${s})`}>
              <CandyCloud body={art.moss} shade={art.ground} light={art.vein} opacity={dark ? 0.55 : 0.75} />
            </G>
          )
        }))}
        travel={width}
        duration={42000}
        wobble={2}
        seed={29}
      />
      {/* Sugar sprinkles that drift down, turning, and come back in at the top. */}
      <FallingPieces pieces={sprinkles} travel={height} duration={14000} wobble={6} spin={140} seed={61} />
      <TwinklingPieces
        pieces={HERO_SPARKLES.map(([fx, y, s]) => ({
          x: width * fx,
          y,
          size: Math.ceil(12 * s + 2),
          draw: <Sparkle color={art.flowerCenter} size={s} />
        }))}
        min={0.25}
      />
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="candyEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#candyEmptyGlow)" />
      <G transform={place(94, 24, 0, 0.7)}>
        <Sparkle color={art.flowerAlt} />
      </G>
      <G transform={place(22, 40, 0, 0.45)}>
        <Sparkle color={art.leaf} />
      </G>
      <G transform={place(60, 108, 0, 1.35)}>
        <CandyCloud body={art.moss} shade={art.ground} light={art.vein} />
      </G>
      <CandyThing variant={variant} />
    </Svg>
  );
}

function CandyThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <G transform={place(50, 102, -10, 1)}>
          <Lollipop candy={art.leaf} swirl={art.vein} stick={art.stem} />
        </G>
        <G transform={place(72, 104, 12, 0.8)}>
          <Lollipop candy={art.fern} swirl={art.vein} stick={art.stem} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G transform={place(60, 100, 0, 1)}>
        <HeartBalloon color={art.flower} shade={art.potShade} light={art.vein} string={art.potShade} />
      </G>
    );
  }
  return (
    <G transform={place(60, 104, 0, 0.88)}>
      <CottonCandy floss={art.leaf} flossAlt={art.fern} light={art.vein} cone={art.stem} stripe={art.potShade} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="candyAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#candyAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <G transform={place(44, 18, 0, 0.6)}>
          <Sparkle color={art.flowerAlt} />
        </G>
        <Path d={cloudBank(-4, 70, 52, 12, 64)} fill={art.moss} />
        <G transform={place(30, 62, 8, 0.5)}>
          <CottonCandy floss={art.leaf} flossAlt={art.fern} light={art.vein} cone={art.stem} stripe={art.potShade} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 23.5, 0, 0.24)}>
        <CottonCandy floss={art.leaf} flossAlt={art.fern} light={art.vein} cone={art.potShade} stripe={art.stem} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="candyPageBank" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.7} />
        </LinearGradient>
      </Defs>
      <SkyBody x={width - 96} y={17} r={5.5} />
      <G transform={place(width - 128, 26, 0, 0.36)}>
        <Sparkle color={art.leafLight} />
      </G>
      <Path d={cloudBank(width - 170, width, height - 8, 14, height)} fill="url(#candyPageBank)" />
      <G transform={place(width - 30, height + 2, 12, 0.5)}>
        <Lollipop candy={art.leaf} swirl={art.vein} stick={art.stem} />
      </G>
    </Svg>
  );
}

export const cottonCandyArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
