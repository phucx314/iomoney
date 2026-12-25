import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtPalette, ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { ArtPiece, FallingPieces, LightingInTurn, TurningPieces, TwinklingPieces } from "../../ambience/scenes";

/**
 * Treasure Vault artwork (a reward theme). Palette mapping (ArtPalette):
 * pot = the vault door, potShade = its frame and shades, fern = patina
 * highlights, leafDeep = deep steel, leaf = gold (bolts, the wheel), flower = coin faces,
 * flowerAlt = coin edges and dark gold, flowerCenter = glints and lamp light, vein = gleams,
 * stem = the chest's wood, ground = the floor, frond = the wall's wash, leafPale = faint
 * backdrop shapes, leafLight = the diamond flourish on icons and the gold dust.
 */

/** A round vault door, radius r, centred on (0, 0): frame, door, gold bolts and an inner ring. */
function VaultDoor({ r, art }: { r: number; art: ArtPalette }) {
  const bolts = Array.from({ length: 12 }, (_, index) => (index * Math.PI * 2) / 12);
  return (
    <G>
      <Circle cx={0} cy={0} r={r} fill={art.potShade} />
      <Circle cx={0} cy={0} r={r * 0.86} fill={art.pot} />
      <Path d={`M${-r * 0.8},${-r * 0.2} A${r * 0.82},${r * 0.82} 0 0 1 ${-r * 0.2},${-r * 0.8}`} stroke={art.fern} strokeWidth={r * 0.06} strokeLinecap="round" fill="none" opacity={0.7} />
      {bolts.map((angle, index) => (
        <Circle key={index} cx={Math.cos(angle) * r * 0.93} cy={Math.sin(angle) * r * 0.93} r={r * 0.042} fill={art.leaf} />
      ))}
      {[45, 135, 225, 315].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return (
          <Path
            key={deg}
            d={`M${Math.cos(a) * r * 0.62},${Math.sin(a) * r * 0.62} L${Math.cos(a) * r * 0.76},${Math.sin(a) * r * 0.76}`}
            stroke={art.potShade}
            strokeWidth={r * 0.05}
            strokeLinecap="round"
          />
        );
      })}
      <Circle cx={0} cy={0} r={r * 0.55} fill={art.potShade} opacity={0.45} />
      <Circle cx={0} cy={0} r={r * 0.55} fill="none" stroke={art.leafDeep} strokeWidth={r * 0.04} />
    </G>
  );
}

/** The door's three-spoke gold wheel, radius r, centred on (0, 0). With animations on, it turns. */
function VaultWheel({ r, art }: { r: number; art: ArtPalette }) {
  return (
    <G>
      <Circle cx={0} cy={0} r={r * 0.72} fill="none" stroke={art.flowerAlt} strokeWidth={r * 0.14} />
      <Circle cx={0} cy={0} r={r * 0.72} fill="none" stroke={art.leaf} strokeWidth={r * 0.08} />
      {[-90, 30, 150].map((deg) => {
        const a = (deg * Math.PI) / 180;
        const x = Math.cos(a) * r * 0.86;
        const y = Math.sin(a) * r * 0.86;
        return (
          <G key={deg}>
            <Path d={`M0,0 L${x},${y}`} stroke={art.leaf} strokeWidth={r * 0.14} strokeLinecap="round" />
            <Circle cx={x} cy={y} r={r * 0.16} fill={art.leaf} />
            <Circle cx={x - r * 0.04} cy={y - r * 0.05} r={r * 0.06} fill={art.vein} opacity={0.8} />
          </G>
        );
      })}
      <Circle cx={0} cy={0} r={r * 0.28} fill={art.leaf} />
      <Circle cx={0} cy={0} r={r * 0.14} fill={art.flowerAlt} />
      <Path d={`M${-r * 0.5},${-r * 0.42} A${r * 0.66},${r * 0.66} 0 0 1 ${-r * 0.1},${-r * 0.66}`} stroke={art.vein} strokeWidth={r * 0.05} strokeLinecap="round" fill="none" opacity={0.7} />
    </G>
  );
}

/** A stack of n coins seen from the side, its base centred on (0, 0); ~22 wide, 4 per coin. */
function CoinStack({ n, art }: { n: number; art: ArtPalette }) {
  return (
    <G>
      {Array.from({ length: n }, (_, index) => {
        const y = -index * 4;
        // Every other coin sits a little off, as a stack really does.
        const dx = index % 3 === 1 ? 1.2 : index % 3 === 2 ? -0.8 : 0;
        return (
          <G key={index} transform={`translate(${dx} 0)`}>
            <Ellipse cx={0} cy={y} rx={11} ry={3.6} fill={art.flowerAlt} />
            <Rect x={-11} y={y - 4} width={22} height={4} fill={art.flowerAlt} />
            <Path d={`M-8,${y - 3} V${y + 0.6} M-3,${y - 3.4} V${y + 1.4} M3,${y - 3.4} V${y + 1.4} M8,${y - 3} V${y + 0.6}`} stroke={art.flower} strokeWidth={0.8} opacity={0.5} />
            <Ellipse cx={0} cy={y - 4} rx={11} ry={3.6} fill={art.flower} />
          </G>
        );
      })}
      <Ellipse cx={0} cy={-n * 4} rx={6.5} ry={1.8} fill="none" stroke={art.flowerAlt} strokeWidth={0.9} opacity={0.7} />
    </G>
  );
}

/** A coin seen face on, radius r, centred on (0, 0). */
function Coin({ r, art, tilt = 0 }: { r: number; art: ArtPalette; tilt?: number }) {
  return (
    <G transform={`rotate(${tilt}) scale(1 ${tilt ? 0.8 : 1})`}>
      <Circle cx={0} cy={0} r={r} fill={art.flowerAlt} />
      <Circle cx={-r * 0.06} cy={-r * 0.06} r={r * 0.9} fill={art.flower} />
      <Circle cx={-r * 0.06} cy={-r * 0.06} r={r * 0.62} fill="none" stroke={art.flowerAlt} strokeWidth={r * 0.1} opacity={0.7} />
      <Path d={`M${-r * 0.55},${-r * 0.3} A${r * 0.66},${r * 0.66} 0 0 1 ${-r * 0.2},${-r * 0.62}`} stroke={art.vein} strokeWidth={r * 0.12} strokeLinecap="round" fill="none" opacity={0.8} />
    </G>
  );
}

/** A small treasure chest, ~64 wide and ~50 tall, its base centred on (0, 0). */
function Chest({ art }: { art: ArtPalette }) {
  return (
    <G>
      {/* Coins spilling over the rim, behind the lid. */}
      <G transform="translate(-14 -36)">
        <Coin r={7} art={art} tilt={-20} />
      </G>
      <G transform="translate(10 -38)">
        <Coin r={6} art={art} tilt={25} />
      </G>
      <Path d="M-30,-30 Q0,-46 30,-30 L30,-24 L-30,-24 Z" fill={art.stem} />
      <Path d="M-30,-30 Q0,-46 30,-30" stroke={art.flowerAlt} strokeWidth={2.4} fill="none" />
      <Rect x={-30} y={-26} width={60} height={26} rx={3} fill={art.stem} />
      <Rect x={-30} y={-26} width={60} height={4} fill={art.flowerAlt} opacity={0.9} />
      <Rect x={-24} y={-38} width={6} height={38} fill={art.leaf} opacity={0.9} />
      <Rect x={18} y={-38} width={6} height={38} fill={art.leaf} opacity={0.9} />
      <Rect x={-6} y={-24} width={12} height={12} rx={2} fill={art.leaf} />
      <Circle cx={0} cy={-19.5} r={1.8} fill={art.leafDeep} />
      <Path d="M0,-19 L0,-15" stroke={art.leafDeep} strokeWidth={1.6} strokeLinecap="round" />
    </G>
  );
}

/** A gold key, ~44 long, its ring's centre at (0, 0), pointing right. */
function Key({ art }: { art: ArtPalette }) {
  return (
    <G>
      <Circle cx={0} cy={0} r={8} fill="none" stroke={art.leaf} strokeWidth={4} />
      <Circle cx={0} cy={0} r={8} fill="none" stroke={art.flowerAlt} strokeWidth={1} opacity={0.6} />
      <Path d="M8,0 L40,0" stroke={art.leaf} strokeWidth={4} strokeLinecap="round" />
      <Path d="M30,0 L30,7 M36,0 L36,5" stroke={art.leaf} strokeWidth={3.4} strokeLinecap="round" />
      <Path d="M-4,-5 A6,6 0 0 1 3,-6" stroke={art.vein} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.8} />
    </G>
  );
}

/** Four-pointed glint, ~12 across at size 1, centred on (0, 0). */
function Glint({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 Q0.9,-0.9 6,0 Q0.9,0.9 0,6 Q-0.9,0.9 -6,0 Q-0.9,-0.9 0,-6 Z" fill={color} transform={`scale(${size})`} />;
}

/** A fleck of gold dust: a small diamond. */
function Fleck({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d={`M0,${-3 * size} L${2 * size},0 L0,${3 * size} L${-2 * size},0 Z`} fill={color} />;
}

/** A lamp light: a warm halo and its bright core. */
function LampLight({ art }: { art: ArtPalette }) {
  return (
    <G>
      <Circle cx={0} cy={0} r={6.5} fill={art.flowerCenter} opacity={0.35} />
      <Circle cx={0} cy={0} r={3} fill={art.flowerCenter} />
    </G>
  );
}

/** Gold dust in the air [share of width, y, size]; with animations on, it drifts down. */
const HERO_DUST: [number, number, number][] = [
  [0.66, 64, 1],
  [0.78, 150, 0.8],
  [0.96, 30, 0.9],
  [0.7, 224, 0.7]
];
const EXTRA_DUST: [number, number, number][] = [
  [0.74, -0.4, 0.9],
  [0.9, -0.8, 0.7]
];
/** Glints that twinkle on the coins and the door [x from the right edge, y from the bottom, size]. */
const HERO_GLINTS: [number, number, number][] = [
  [98, 42, 0.7],
  [12, 178, 0.55],
  [58, 30, 0.5],
  [160, 222, 0.45]
];

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  // The card's right strip, beside the amount and above the chips.
  const r = 36;
  const cx = width - r - 12;
  const cy = Math.min(height * 0.42, 108);
  const lamps = [-150, -122, -94, -66, -38].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return { x: cx + Math.cos(a) * (r + 9), y: cy + Math.sin(a) * (r + 9) };
  });
  const dust = ([fx, y, s]: [number, number, number], index: number, extra?: boolean): ArtPiece => ({
    x: width * fx,
    y: extra ? y * height : y,
    size: 10,
    extra,
    draw: (
      <G opacity={art.heroOpacity}>
        <Fleck color={index % 2 === 0 ? art.leafLight : art.flowerCenter} size={s} />
      </G>
    )
  });
  const wheel = r * 0.5;
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="vaultHeroGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={dark ? 0.16 : 0.26} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="vaultHeroFloor" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="0.5" stopColor={art.ground} stopOpacity={dark ? 0.3 : 0.22} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={dark ? 0.45 : 0.32} />
        </LinearGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={r * 1.9} fill="url(#vaultHeroGlow)" />
      <Rect x={width - 170} y={height - 8} width={170} height={8} fill="url(#vaultHeroFloor)" />
      <G opacity={art.heroOpacity}>
        <G transform={`translate(${cx} ${cy})`}>
          <VaultDoor r={r} art={art} />
        </G>
        {/* The lamps' sockets; their lights are listed below. */}
        {lamps.map((lamp, index) => (
          <Circle key={index} cx={lamp.x} cy={lamp.y} r={3.6} fill={art.potShade} />
        ))}
        {/* Coins in the bottom-right corner, right of the footer line and under the chips. */}
        <G transform={place(width - 74, height - 3, 0, 1)}>
          <CoinStack n={5} art={art} />
        </G>
        <G transform={place(width - 50, height - 1, 0, 1)}>
          <CoinStack n={8} art={art} />
        </G>
        <G transform={place(width - 98, height - 2, 0, 0.9)}>
          <CoinStack n={2} art={art} />
        </G>
        <G transform={place(width - 24, height - 4, 0, 0.9)}>
          <CoinStack n={4} art={art} />
        </G>
      </G>
      {/* With animations on, the wheel turns as if the door were opening, and the lamps light one by one. */}
      <TurningPieces pieces={[{ x: cx, y: cy, size: Math.ceil(wheel * 2 + 8), draw: <VaultWheel r={wheel} art={art} /> }]} angle={48} duration={2800} />
      <LightingInTurn pieces={lamps.map((lamp) => ({ x: lamp.x, y: lamp.y, size: 14, draw: <LampLight art={art} /> }))} step={420} lit={2600} min={0.1} />
      <FallingPieces pieces={[...HERO_DUST.map((spot, index) => dust(spot, index)), ...EXTRA_DUST.map((spot, index) => dust(spot, index + 1, true))]} travel={height} duration={16000} wobble={5} spin={120} seed={47} />
      <TwinklingPieces
        pieces={HERO_GLINTS.map(([fromRight, fromBottom, s]) => ({
          x: width - fromRight,
          y: height - fromBottom,
          size: Math.ceil(12 * s + 2),
          draw: <Glint color={art.flowerCenter} size={s} />
        }))}
        min={0.2}
      />
    </MovingArt>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="vaultHeaderFloor" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <Rect x={width - 220} y={height - 6} width={220} height={6} fill="url(#vaultHeaderFloor)" />
      <G transform={place(width - 128, 22, -18, 0.5)}>
        <Key art={art} />
      </G>
      <G transform={place(width - 150, 12, 0, 0.5)}>
        <Glint color={art.flowerCenter} />
      </G>
      <G transform={place(width - 56, height - 2, 0, 0.7)}>
        <CoinStack n={5} art={art} />
      </G>
      <G transform={place(width - 34, height - 1, 0, 0.7)}>
        <CoinStack n={8} art={art} />
      </G>
      <G transform={place(width - 76, height - 2, 0, 0.6)}>
        <CoinStack n={2} art={art} />
      </G>
      <G transform={place(width - 30, 14, 0, 0.42)}>
        <Glint color={art.leafLight} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="vaultBackdropWash" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.35 : 0.5} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.3} fill="url(#vaultBackdropWash)" />
      {/* A big faint door in the corner, and a floor of coins. */}
      <G transform={`translate(${width * 0.1} ${height * 0.93})`}>
        <Circle cx={0} cy={0} r={92} fill={art.leafPale} />
        <Circle cx={0} cy={0} r={72} fill="none" stroke={art.ground} strokeWidth={6} />
        <Circle cx={0} cy={0} r={30} fill="none" stroke={art.ground} strokeWidth={5} />
      </G>
      <Rect x={0} y={height * 0.96} width={width} height={height * 0.04} fill={art.ground} opacity={dark ? 0.6 : 0.7} />
      {[
        [0.66, 0.955, 4],
        [0.76, 0.96, 7],
        [0.86, 0.955, 3]
      ].map(([fx, fy, n], index) => (
        <G key={index} transform={place(width * fx, height * fy, 0, 1)} opacity={0.55}>
          <CoinStack n={n} art={art} />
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
        <RadialGradient id="vaultEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={0.55} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#vaultEmptyGlow)" />
      <Ellipse cx={60} cy={106} rx={44} ry={6} fill={art.ground} />
      <G transform={place(96, 26, 0, 0.7)}>
        <Glint color={art.flowerAlt} />
      </G>
      <G transform={place(22, 40, 0, 0.45)}>
        <Glint color={art.leaf} />
      </G>
      <VaultThing variant={variant} />
    </Svg>
  );
}

function VaultThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <G transform={place(42, 106, 0, 1.2)}>
          <CoinStack n={4} art={art} />
        </G>
        <G transform={place(68, 106, 0, 1.2)}>
          <CoinStack n={8} art={art} />
        </G>
        <G transform={place(88, 104, 0, 1)}>
          <Coin r={9} art={art} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G>
        <G transform={place(60, 66, 0, 0.62)}>
          <VaultDoor r={44} art={art} />
          <VaultWheel r={22} art={art} />
        </G>
        <G transform={place(40, 104, -10, 0.7)}>
          <Key art={art} />
        </G>
      </G>
    );
  }
  return (
    <G transform={place(60, 104, 0, 1.15)}>
      <Chest art={art} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="vaultAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#vaultAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <G transform="translate(34 36)">
          <VaultDoor r={22} art={art} />
          <VaultWheel r={11} art={art} />
        </G>
        <G transform={place(14, 18, 0, 0.5)}>
          <Glint color={art.flowerAlt} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 21, 0, 0.62)}>
        <CoinStack n={4} art={art} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="vaultPageFloor" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.7} />
        </LinearGradient>
      </Defs>
      <Rect x={width - 170} y={height - 5} width={170} height={5} fill="url(#vaultPageFloor)" />
      <G transform={place(width - 104, 20, -14, 0.42)}>
        <Key art={art} />
      </G>
      <G transform={place(width - 36, height - 1, 0, 0.62)}>
        <CoinStack n={6} art={art} />
      </G>
      <G transform={place(width - 56, height - 2, 0, 0.55)}>
        <CoinStack n={3} art={art} />
      </G>
    </Svg>
  );
}

export const vaultArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
