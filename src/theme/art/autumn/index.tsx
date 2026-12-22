import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtPalette, ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { ArtPiece, FallingPieces, GlidingPieces, RisingPieces } from "../../ambience/scenes";

/**
 * Autumn Sky artwork (a reward theme). Palette mapping (ArtPalette):
 * leaf = maple orange, flower = maple red, fern = golden leaves, leafDeep = deep rust,
 * ground = the far hills, moss = the near hills, stem = trunks and baskets, pot / potShade =
 * a balloon's teal and cream stripes, flowerAlt = the low sun and a balloon's gold, flowerCenter
 * = the sun's glow, frond = the warm sky, vein = leaf veins and highlights, leafPale = faint
 * backdrop shapes, leafLight = the leaf flourish on icons.
 */

/** A maple leaf, ~18 tall at size 1, its stem's end at (0, 0). */
function MapleLeaf({ color, vein, size = 1 }: { color: string; vein: string; size?: number }) {
  return (
    <G transform={`scale(${size})`}>
      <Path
        d="M0,0 L0,-3 L-7,-2 L-6,-6 L-11,-9 L-7,-10 L-8,-15 L-3.5,-12.5 L0,-18 L3.5,-12.5 L8,-15 L7,-10 L11,-9 L6,-6 L7,-2 L0,-3 Z"
        fill={color}
        strokeLinejoin="round"
      />
      <Path d="M0,-2 L0,-15 M0,-6 L-6,-10 M0,-6 L6,-10" stroke={vein} strokeWidth={0.7} opacity={0.5} />
    </G>
  );
}

/** An oval leaf, ~14 long, centred on (0, 0). */
function OvalLeaf({ color, vein }: { color: string; vein: string }) {
  return (
    <G>
      <Path d="M-7,0 Q0,-6 7,0 Q0,6 -7,0 Z" fill={color} />
      <Path d="M-6,0 L6,0" stroke={vein} strokeWidth={0.7} opacity={0.5} />
    </G>
  );
}

/** A hot-air balloon, ~40 wide and ~58 tall at size 1, centred on (0, 0). */
function Balloon({ art, size = 1, alt = false }: { art: ArtPalette; size?: number; alt?: boolean }) {
  const a = alt ? art.flower : art.pot;
  const b = alt ? art.flowerAlt : art.potShade;
  return (
    <G transform={`scale(${size})`}>
      {/* Envelope: a rounded top narrowing to its mouth. */}
      <Path d="M0,-29 C14,-29 20,-18 20,-10 C20,0 10,8 6,13 L-6,13 C-10,8 -20,0 -20,-10 C-20,-18 -14,-29 0,-29 Z" fill={a} />
      <Path d="M0,-29 C6,-29 9,-18 9,-10 C9,0 4,8 2.6,13 L-2.6,13 C-4,8 -9,0 -9,-10 C-9,-18 -6,-29 0,-29 Z" fill={b} />
      <Path d="M0,-29 C2,-29 3,-18 3,-10 C3,0 1.4,8 0.8,13 L-0.8,13 C-1.4,8 -3,0 -3,-10 C-3,-18 -2,-29 0,-29 Z" fill={a} />
      <Path d="M-20,-10 Q0,-4 20,-10" stroke={art.leafDeep} strokeWidth={0.8} fill="none" opacity={0.25} />
      <Path d="M-14,-22 C-17,-17 -18,-12 -17,-7" stroke={art.vein} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.5} />
      <Rect x={-6} y={13} width={12} height={2.4} rx={1} fill={art.stem} />
      {/* Ropes and the basket. */}
      <Path d="M-5.5,15 L-4,22 M5.5,15 L4,22" stroke={art.stem} strokeWidth={0.9} />
      <Rect x={-5} y={22} width={10} height={7} rx={1.6} fill={art.stem} />
      <Path d="M-5,24.5 L5,24.5" stroke={art.vein} strokeWidth={0.7} opacity={0.4} />
    </G>
  );
}

/** A round maple tree, ~44 tall at size 1, its foot at (0, 0). */
function MapleTree({ art, size = 1, tint = 0 }: { art: ArtPalette; size?: number; tint?: number }) {
  const crowns = [art.leaf, art.flower, art.fern];
  const main = crowns[tint % 3];
  const side = crowns[(tint + 1) % 3];
  return (
    <G transform={`scale(${size})`}>
      <Path d="M-2,0 L-1.4,-18 L-6,-24 M-1.2,-16 L5,-23 M-1.4,-18 L-1,-26" stroke={art.stem} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Circle cx={-7} cy={-27} r={10} fill={side} />
      <Circle cx={7} cy={-29} r={11} fill={main} />
      <Circle cx={0} cy={-36} r={11} fill={main} />
      <Circle cx={-3} cy={-38} r={4} fill={art.vein} opacity={0.18} />
    </G>
  );
}

/** Three geese in a V, ~30 across, centred on (0, 0), flying right. */
function Geese({ color }: { color: string }) {
  const bird = (x: number, y: number, s: number) => <Path key={`${x}`} d={`M${x - 5 * s},${y - 2 * s} Q${x - 2 * s},${y - 3 * s} ${x},${y} Q${x + 2 * s},${y - 3 * s} ${x + 5 * s},${y - 2 * s}`} stroke={color} strokeWidth={1.5} strokeLinecap="round" fill="none" />;
  return (
    <G>
      {bird(8, -2, 1)}
      {bird(-2, -6, 0.85)}
      {bird(-3, 5, 0.85)}
    </G>
  );
}

/** A rolling hill line from x0 to x1, its tops near y, filled down to `bottom`. */
function hill(x0: number, x1: number, y: number, bump: number, bottom: number) {
  const w = x1 - x0;
  return `M${x0},${bottom} L${x0},${y + bump * 0.6} C${x0 + w * 0.2},${y - bump} ${x0 + w * 0.42},${y - bump * 0.2} ${x0 + w * 0.56},${y} C${x0 + w * 0.72},${y + bump * 0.2} ${x0 + w * 0.84},${y - bump * 1.1} ${x1},${y - bump * 0.4} L${x1},${bottom} Z`;
}

/** The low sun, its glow and a few rays of warmth. */
function LowSun({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 2.2} fill={art.flowerCenter} opacity={dark ? 0.07 : 0.16} />
      <Circle cx={x} cy={y} r={r * 1.45} fill={art.flowerCenter} opacity={dark ? 0.1 : 0.24} />
      <Circle cx={x} cy={y} r={r} fill={art.flowerAlt} opacity={dark ? 0.85 : 1} />
    </G>
  );
}

/** Leaves in the air [share of width, y, kind, angle]; with animations on, they fall turning. */
const HERO_LEAVES: [number, number, number, number][] = [
  [0.66, 70, 0, 20],
  [0.72, 150, 1, -30],
  [0.8, 24, 2, 60],
  [0.86, 188, 0, -10],
  [0.94, 120, 1, 40],
  [0.98, 40, 2, -50]
];
const EXTRA_LEAVES: [number, number, number, number][] = [
  [0.7, -0.3, 0, 30],
  [0.82, -0.65, 2, -20],
  [0.92, -0.45, 1, 10]
];

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const colors = [art.leaf, art.flower, art.fern];
  const leaf = ([fx, y, kind, angle]: [number, number, number, number], index: number, extra?: boolean): ArtPiece => ({
    x: width * fx,
    y: extra ? y * height : y,
    size: 20,
    extra,
    draw: (
      <G opacity={art.heroOpacity} transform={`rotate(${angle})`}>
        {kind === 1 ? <OvalLeaf color={colors[index % 3]} vein={art.vein} /> : <G transform="translate(0 8)"><MapleLeaf color={colors[index % 3]} vein={art.vein} size={0.8} /></G>}
      </G>
    )
  });
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <LinearGradient id="autumnHeroFar" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="0.4" stopColor={art.ground} stopOpacity={dark ? 0.35 : 0.4} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={dark ? 0.55 : 0.6} />
        </LinearGradient>
        <RadialGradient id="autumnHeroGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={dark ? 0.12 : 0.24} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width - 118} cy={42} r={64} fill="url(#autumnHeroGlow)" />
      <LowSun x={width - 118} y={42} r={dark ? 12 : 13} />
      {/* Kept below the card's footer line so the hills never cross its text. */}
      <G opacity={art.heroOpacity}>
        <Path d={hill(width - 270, width + 10, height - 10, 6, height)} fill="url(#autumnHeroFar)" />
        <G transform={place(width - 146, height - 9, 0, 0.5)} opacity={0.8}>
          <MapleTree art={art} tint={2} />
        </G>
        <G transform={place(width - 126, height - 11, 0, 0.42)} opacity={0.8}>
          <MapleTree art={art} tint={1} />
        </G>
        <Path d={hill(width - 190, width + 10, height - 5, 5, height)} fill={art.moss} opacity={dark ? 0.75 : 0.85} />
        <G transform={place(width - 62, height - 4, 0, 0.98)}>
          <MapleTree art={art} tint={0} />
        </G>
        <G transform={place(width - 26, height - 6, 0, 0.8)}>
          <MapleTree art={art} tint={1} />
        </G>
      </G>
      {/* A balloon that rises slowly up the card's right strip (beside the amount, right of the chips) and comes back up from below. */}
      <RisingPieces pieces={[{ x: width - 28, y: 112, size: 62, draw: <Balloon art={art} size={0.9} /> }]} travel={height} duration={30000} wobble={4} seed={7} />
      {/* A small one far off, drifting right along the gap under the top row (it never crosses the text). */}
      <GlidingPieces pieces={[{ x: width * 0.42, y: 40, size: 36, draw: <Balloon art={art} size={0.55} alt /> }]} travel={width} duration={60000} wobble={2} seed={31} />
      <GlidingPieces pieces={[{ x: width * 0.56, y: 66, size: 30, draw: <Geese color={dark ? art.vein : art.leafDeep} /> }]} travel={width} duration={26000} wobble={3} seed={19} />
      <FallingPieces pieces={[...HERO_LEAVES.map((spot, index) => leaf(spot, index)), ...EXTRA_LEAVES.map((spot, index) => leaf(spot, index + 1, true))]} travel={height} duration={12000} wobble={10} spin={220} seed={83} />
    </MovingArt>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="autumnHeaderHill" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      <LowSun x={width - 150} y={18} r={7} />
      <G transform={place(width - 196, 24, 0, 0.42)}>
        <Balloon art={art} alt />
      </G>
      <Path d={hill(width - 240, width, height - 8, 4, height)} fill="url(#autumnHeaderHill)" />
      <G transform={place(width - 54, height - 2, 0, 0.62)}>
        <MapleTree art={art} />
      </G>
      <G transform={place(width - 28, height - 2, 0, 0.48)}>
        <MapleTree art={art} tint={1} />
      </G>
      <G transform={place(width - 112, 34, 30, 0.5)}>
        <MapleLeaf color={art.flower} vein={art.vein} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const colors = [art.leaf, art.flower, art.fern];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="autumnBackdropSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.4 : 0.55} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.32} fill="url(#autumnBackdropSky)" />
      <Path d={hill(-10, width + 10, height * 0.9, 18, height)} fill={art.leafPale} />
      <Path d={hill(-30, width + 10, height * 0.95, 10, height)} fill={art.ground} opacity={dark ? 0.5 : 0.55} />
      <G transform={place(width * 0.12, height * 0.98, -12, 3.4)} opacity={0.9}>
        <MapleLeaf color={art.leafPale} vein={art.leafPale} />
      </G>
      {[
        [0.64, 0.84, 20],
        [0.76, 0.88, -40],
        [0.9, 0.82, 60],
        [0.56, 0.9, -10]
      ].map(([fx, fy, angle], index) => (
        <G key={index} transform={place(width * fx, height * fy, angle, 0.8)} opacity={0.5}>
          <MapleLeaf color={colors[index % 3]} vein={art.vein} />
        </G>
      ))}
    </Svg>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="autumnEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#autumnEmptyGlow)" />
      <Path d={hill(10, 110, 104, 5, 112)} fill={art.ground} />
      <AutumnThing variant={variant} />
    </Svg>
  );
}

function AutumnThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <G transform={place(56, 104, 0, 1.6)}>
          <MapleTree art={art} />
        </G>
        <G transform={place(90, 70, 30, 0.8)}>
          <MapleLeaf color={art.flower} vein={art.vein} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G>
        {[
          [44, 104, -30, 0],
          [58, 106, 10, 1],
          [72, 103, 50, 2],
          [52, 100, 80, 2],
          [66, 99, -60, 0]
        ].map(([x, y, angle, tint], index) => (
          <G key={index} transform={place(x, y, angle, 1)}>
            <MapleLeaf color={[art.leaf, art.flower, art.fern][tint]} vein={art.vein} />
          </G>
        ))}
        <G transform={place(76, 52, 25, 1.1)}>
          <MapleLeaf color={art.flower} vein={art.vein} />
        </G>
      </G>
    );
  }
  return (
    <G transform={place(60, 58, 0, 1.3)}>
      <Balloon art={art} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="autumnAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#autumnAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <Path d={hill(-4, 68, 52, 4, 64)} fill={art.moss} />
        <G transform={place(32, 28, 0, 0.72)}>
          <Balloon art={art} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 22, 0, 1.05)}>
        <MapleLeaf color={art.leaf} vein={art.vein} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="autumnPageHill" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <LowSun x={width - 100} y={16} r={5.5} />
      <Path d={hill(width - 180, width, height - 7, 3, height)} fill="url(#autumnPageHill)" />
      <G transform={place(width - 34, height - 1, 0, 0.5)}>
        <MapleTree art={art} />
      </G>
      <G transform={place(width - 132, 28, -20, 0.45)}>
        <MapleLeaf color={art.leaf} vein={art.vein} />
      </G>
    </Svg>
  );
}

export const autumnArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
