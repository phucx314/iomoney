import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtPalette, ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { GlidingPieces, RipplingPieces, TwinklingPieces } from "../../ambience/scenes";

/**
 * Zen Garden artwork (a reward theme). Palette mapping (ArtPalette):
 * ground = raked sand, flowerAlt = the rake lines' light, pot / potShade = stones and their
 * shade, moss = moss on the stones, leaf / leafDeep = pine needles and their shade, fern = far
 * pines and grass, stem = bark, flower = one red maple leaf, frond = mist and sky, vein =
 * water light and ripples, flowerCenter = the pale sun (the moon at night) and fireflies,
 * leafPale = faint backdrop shapes, leafLight = the leaf flourish on icons.
 */

/** A rounded stone, ~2w wide and ~h tall, its base centred on (0, 0), with a cap of moss. */
function Stone({ w, h, art, mossy = true }: { w: number; h: number; art: ArtPalette; mossy?: boolean }) {
  return (
    <G>
      <Ellipse cx={0} cy={0} rx={w * 1.1} ry={h * 0.16} fill={art.potShade} opacity={0.35} />
      <Path d={`M${-w},0 C${-w},${-h * 0.7} ${-w * 0.45},${-h} ${w * 0.1},${-h} C${w * 0.7},${-h} ${w},${-h * 0.55} ${w},0 Z`} fill={art.pot} />
      <Path d={`M${w * 0.25},${-h * 0.02} C${w * 0.75},${-h * 0.2} ${w * 0.92},${-h * 0.45} ${w},0 Z`} fill={art.potShade} opacity={0.6} />
      {mossy ? (
        <Path
          d={`M${-w * 0.78},${-h * 0.62} C${-w * 0.5},${-h * 1.02} ${w * 0.35},${-h * 1.06} ${w * 0.62},${-h * 0.7} C${w * 0.3},${-h * 0.62} ${-w * 0.3},${-h * 0.5} ${-w * 0.78},${-h * 0.62} Z`}
          fill={art.moss}
        />
      ) : null}
      <Path d={`M${-w * 0.6},${-h * 0.45} C${-w * 0.5},${-h * 0.62} ${-w * 0.3},${-h * 0.7} ${-w * 0.1},${-h * 0.72}`} stroke={art.vein} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.35} />
    </G>
  );
}

/** A cloud-pruned pine, ~110 tall, its trunk's foot at (0, 0). */
function Pine({ art }: { art: ArtPalette }) {
  const pad = (x: number, y: number, rx: number, ry: number) => (
    <G key={`${x},${y}`}>
      <Ellipse cx={x} cy={y + ry * 0.25} rx={rx} ry={ry} fill={art.leafDeep} />
      <Ellipse cx={x - rx * 0.08} cy={y} rx={rx * 0.92} ry={ry * 0.82} fill={art.leaf} />
      <Path d={`M${x - rx * 0.6},${y - ry * 0.2} Q${x},${y - ry * 0.75} ${x + rx * 0.5},${y - ry * 0.3}`} stroke={art.leafLight} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.6} />
    </G>
  );
  return (
    <G>
      <Path d="M-4,0 C-2,-24 -14,-38 -6,-58 C-2,-70 -10,-84 -4,-98 L2,-98 C-2,-84 6,-70 2,-56 C-4,-38 8,-24 5,0 Z" fill={art.stem} />
      <Path d="M-4,-44 C-14,-48 -24,-46 -32,-50 M0,-70 C10,-72 20,-70 30,-76" stroke={art.stem} strokeWidth={3} strokeLinecap="round" fill="none" />
      {pad(-34, -54, 20, 8)}
      {pad(30, -80, 18, 7)}
      {pad(-2, -102, 22, 9)}
      {pad(-14, -76, 12, 5.5)}
    </G>
  );
}

/** Raked sand lines: n parallel waves from x0 to x1 at y, `gap` apart. */
function rakeLines(x0: number, x1: number, y: number, n: number, gap: number, wave: number) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const yy = y + i * gap;
    d += `M${x0},${yy}`;
    for (let x = x0; x < x1; x += 40) d += ` q10,${-wave} 20,0 t20,0`;
  }
  return d;
}

/** A dragonfly, ~22 across, centred on (0, 0), flying right. */
function Dragonfly({ art }: { art: ArtPalette }) {
  return (
    <G>
      <Ellipse cx={-4} cy={-3.5} rx={6} ry={2.2} fill={art.vein} opacity={0.75} transform="rotate(-18 -4 -3.5)" />
      <Ellipse cx={4} cy={-3.5} rx={6} ry={2.2} fill={art.vein} opacity={0.75} transform="rotate(18 4 -3.5)" />
      <Ellipse cx={-3.5} cy={-1} rx={5} ry={1.8} fill={art.vein} opacity={0.6} transform="rotate(14 -3.5 -1)" />
      <Ellipse cx={3.5} cy={-1} rx={5} ry={1.8} fill={art.vein} opacity={0.6} transform="rotate(-14 3.5 -1)" />
      <Path d="M-10,0 L8,0" stroke={art.leafDeep} strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={9} cy={0} r={1.8} fill={art.leafDeep} />
    </G>
  );
}

/** A soft band of mist, ~2w wide, centred on (0, 0). */
function Mist({ w, art, opacity }: { w: number; art: ArtPalette; opacity: number }) {
  return (
    <G opacity={opacity}>
      <Ellipse cx={0} cy={0} rx={w} ry={4.5} fill={art.frond} />
      <Ellipse cx={-w * 0.3} cy={-2.5} rx={w * 0.55} ry={3.5} fill={art.frond} />
    </G>
  );
}

/** A single red maple leaf, ~14 across, its stem at (0, 0). */
function MapleLeaf({ color, vein }: { color: string; vein: string }) {
  return (
    <G>
      <Path
        d="M0,0 L0,-3 L-6,-2 L-5,-5 L-9,-8 L-6,-9 L-7,-13 L-3,-11 L0,-16 L3,-11 L7,-13 L6,-9 L9,-8 L5,-5 L6,-2 L0,-3 Z"
        fill={color}
        strokeLinejoin="round"
      />
      <Path d="M0,-3 L0,-13 M0,-6 L-5,-9 M0,-6 L5,-9" stroke={vein} strokeWidth={0.6} opacity={0.5} />
    </G>
  );
}

/** The pale sun by day; a moon at night. */
function SkyDisc({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.7} fill={art.flowerCenter} opacity={dark ? 0.08 : 0.2} />
      <Circle cx={x} cy={y} r={r} fill={art.flowerCenter} opacity={dark ? 0.9 : 0.85} />
      {dark ? <Circle cx={x + r * 0.3} cy={y - r * 0.2} r={r * 0.2} fill={art.frond} opacity={0.25} /> : null}
    </G>
  );
}

/** Dew by day, fireflies at night [x from the right edge, y, size]: they twinkle in place. */
const HERO_LIGHTS: [number, number, number][] = [
  [156, 40, 1],
  [100, 30, 0.8],
  [58, 136, 0.7],
  [20, 96, 0.8]
];

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const pondX = width - 124;
  const pondY = height - 20;
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <LinearGradient id="zenHeroSand" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="0.35" stopColor={art.ground} stopOpacity={dark ? 0.3 : 0.32} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={dark ? 0.45 : 0.5} />
        </LinearGradient>
        <RadialGradient id="zenHeroPond" cx="50%" cy="40%" r="60%">
          <Stop offset="0" stopColor={art.vein} stopOpacity={dark ? 0.18 : 0.3} />
          <Stop offset="1" stopColor={art.vein} stopOpacity={dark ? 0.06 : 0.1} />
        </RadialGradient>
      </Defs>
      <SkyDisc x={width - 98} y={58} r={dark ? 14 : 15} />
      {/* Far pines in the mist. */}
      <G opacity={dark ? 0.22 : 0.28}>
        {[0, 1, 2, 3].map((index) => (
          <Path key={index} d={`M${width - 210 + index * 26},${height - 34} l10,-${30 + (index % 2) * 12} l10,${30 + (index % 2) * 12} Z`} fill={art.fern} />
        ))}
      </G>
      <G opacity={art.heroOpacity}>
        <Path d={`M${width - 250},${height - 30} Q${width - 150},${height - 40} ${width},${height - 34} L${width},${height} L${width - 250},${height} Z`} fill="url(#zenHeroSand)" />
        <Path d={rakeLines(width - 166, width + 20, height - 22, 3, 6, 1.6)} stroke={art.flowerAlt} strokeWidth={1.2} fill="none" opacity={dark ? 0.3 : 0.6} />
        <Ellipse cx={pondX} cy={pondY} rx={38} ry={8.5} fill="url(#zenHeroPond)" />
        <Ellipse cx={pondX} cy={pondY} rx={38} ry={8.5} fill="none" stroke={art.potShade} strokeWidth={1} opacity={0.4} />
        <G transform={place(width - 96, height - 9, 0, 1)}>
          <Stone w={16} h={20} art={art} />
        </G>
        <G transform={place(width - 76, height - 6, 0, 1)}>
          <Stone w={9} h={10} art={art} mossy={false} />
        </G>
        <G transform={place(width - 38, height - 2, 0, 1)}>
          <Pine art={art} />
        </G>
        <G transform={place(width - 100, height - 30, 30, 0.7)}>
          <MapleLeaf color={art.flower} vein={art.vein} />
        </G>
      </G>
      {/* The pond's ripples widen and fade, one after another. */}
      <RipplingPieces
        x={pondX + 6}
        y={pondY}
        size={72}
        draw={<Ellipse cx={0} cy={0} rx={33} ry={7} fill="none" stroke={art.vein} strokeWidth={1.4} />}
        phases={[0.2, 0.52, 0.84]}
        duration={6400}
      />
      <GlidingPieces
        pieces={[
          // In the gaps between the card's rows of text: under the amount, and under the top row.
          { x: width * 0.56, y: 144, size: 92, draw: <Mist w={44} art={art} opacity={dark ? 0.22 : 0.45} /> },
          { x: width * 0.86, y: 60, size: 72, draw: <Mist w={34} art={art} opacity={dark ? 0.18 : 0.38} /> }
        ]}
        travel={width}
        duration={56000}
        wobble={1.5}
        seed={13}
      />
      <GlidingPieces pieces={[{ x: width * 0.66, y: 142, size: 26, draw: <Dragonfly art={art} /> }]} travel={width} duration={17000} wobble={5} seed={5} />
      <TwinklingPieces
        pieces={HERO_LIGHTS.map(([fromRight, y, s]) => ({
          x: width - fromRight,
          y,
          size: Math.ceil(9 * s),
          draw: (
            <G>
              <Circle cx={0} cy={0} r={3.6 * s} fill={art.flowerCenter} opacity={0.35} />
              <Circle cx={0} cy={0} r={1.6 * s} fill={art.flowerCenter} />
            </G>
          )
        }))}
        min={0.15}
      />
    </MovingArt>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="zenHeaderSand" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      <SkyDisc x={width - 150} y={18} r={7} />
      <Rect x={width - 240} y={height - 12} width={240} height={12} fill="url(#zenHeaderSand)" />
      <Path d={rakeLines(width - 200, width + 20, height - 9, 2, 5, 1.2)} stroke={art.flowerAlt} strokeWidth={1} fill="none" opacity={0.7} />
      <G transform={place(width - 74, height - 4, 0, 0.75)}>
        <Stone w={14} h={16} art={art} />
      </G>
      <G transform={place(width - 52, height - 3, 0, 0.75)}>
        <Stone w={8} h={9} art={art} mossy={false} />
      </G>
      <G transform={place(width - 22, height + 2, 0, 0.42)}>
        <Pine art={art} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="zenBackdropMist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.4 : 0.6} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.3} fill="url(#zenBackdropMist)" />
      {/* An ink circle drawn in one stroke, left a little open. */}
      <Path
        d={`M${width * 0.86 + 34},${height * 0.12} A40,40 0 1 0 ${width * 0.86 + 30},${height * 0.12 + 22}`}
        stroke={art.leafPale}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
      />
      <Rect x={0} y={height * 0.9} width={width} height={height * 0.1} fill={art.leafPale} />
      <Path d={rakeLines(-10, width + 20, height * 0.92, 4, 7, 2)} stroke={art.ground} strokeWidth={1.6} fill="none" opacity={dark ? 0.5 : 0.7} />
      <G transform={place(width * 0.16, height * 0.95, 0, 1.6)} opacity={0.5}>
        <Stone w={14} h={16} art={art} />
      </G>
    </Svg>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="zenEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#zenEmptyGlow)" />
      <Ellipse cx={60} cy={106} rx={48} ry={7} fill={art.ground} />
      <Path d={rakeLines(18, 100, 104, 2, 4, 1)} stroke={art.flowerAlt} strokeWidth={1} fill="none" opacity={0.8} />
      <ZenThing variant={variant} />
    </Svg>
  );
}

function ZenThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <G transform={place(64, 104, 0, 0.82)}>
          <Pine art={art} />
        </G>
        <G transform={place(34, 105, 0, 1)}>
          <Stone w={10} h={12} art={art} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G>
        {[0.45, 0.7, 1].map((s, index) => (
          <Ellipse key={index} cx={60} cy={84} rx={40 * s} ry={10 * s} fill="none" stroke={art.potShade} strokeWidth={1.4} opacity={0.25 + 0.2 * (2 - index)} />
        ))}
        <G transform={place(58, 76, 20, 1.6)}>
          <MapleLeaf color={art.flower} vein={art.vein} />
        </G>
      </G>
    );
  }
  // A small cairn of stones.
  return (
    <G>
      <G transform={place(60, 104, 0, 1)}>
        <Stone w={22} h={18} art={art} mossy={false} />
      </G>
      <G transform={place(58, 88, 0, 1)}>
        <Stone w={16} h={14} art={art} mossy={false} />
      </G>
      <G transform={place(61, 75, 0, 1)}>
        <Stone w={11} h={11} art={art} />
      </G>
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="zenAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#zenAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <Circle cx={44} cy={18} r={6} fill={art.flowerCenter} opacity={0.9} />
        <Rect x={0} y={48} width={64} height={16} fill={art.ground} />
        <Path d={rakeLines(-4, 70, 52, 2, 5, 1)} stroke={art.flowerAlt} strokeWidth={1} fill="none" />
        <G transform={place(24, 52, 0, 1)}>
          <Stone w={14} h={14} art={art} />
        </G>
        <G transform={place(46, 64, 0, 0.42)}>
          <Pine art={art} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 22, 0, 0.42)}>
        <Stone w={20} h={14} art={art} mossy={false} />
      </G>
      <G transform={place(12, 16, 0, 0.42)}>
        <Stone w={13} h={11} art={art} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="zenPageSand" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <SkyDisc x={width - 100} y={16} r={5.5} />
      <Rect x={width - 180} y={height - 9} width={180} height={9} fill="url(#zenPageSand)" />
      <Path d={rakeLines(width - 150, width + 20, height - 7, 2, 4, 1)} stroke={art.flowerAlt} strokeWidth={1} fill="none" opacity={0.7} />
      <G transform={place(width - 40, height - 2, 0, 0.62)}>
        <Stone w={14} h={16} art={art} />
      </G>
      <G transform={place(width - 20, height - 1, 0, 0.6)}>
        <Stone w={8} h={9} art={art} mossy={false} />
      </G>
    </Svg>
  );
}

export const zenArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
