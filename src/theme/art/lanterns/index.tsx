import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtPalette, ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { LightingInTurn, TwinklingPieces } from "../../ambience/scenes";

/**
 * Lantern Path artwork (a reward theme). Palette mapping (ArtPalette):
 * leaf = lantern amber (lit), flower = red lanterns, flowerAlt = the lit core and the moon,
 * flowerCenter = glow and fireflies, potShade = an unlit lantern's paper, stem = posts and
 * caps, ground = the path, pot = its stones, fern = the far hills, moss = the near hills,
 * leafDeep = the dusk's deepest shade, frond = the sky, vein = highlights, leafPale = faint
 * backdrop shapes, leafLight = the sparkle flourish on icons.
 */

/** Where a post's lantern hangs, from the post's foot, at size 1. */
const HANG = { x: 8, y: -27 };

/** A post with an arm, ~36 tall at size 1, its foot at (0, 0); the lantern's paper hangs unlit. */
function LanternPost({ art, size = 1, flip = false }: { art: ArtPalette; size?: number; flip?: boolean }) {
  return (
    <G transform={`scale(${flip ? -size : size} ${size})`}>
      <Path d="M0,0 L0,-36 L9,-36" stroke={art.stem} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M8,-36 L8,-34" stroke={art.stem} strokeWidth={1} />
      <G transform={`translate(${HANG.x} ${HANG.y})`}>
        <PaperLantern body={art.potShade} cap={art.stem} rib={art.leafDeep} />
      </G>
      <Ellipse cx={0} cy={0} rx={3.4} ry={1.2} fill={art.leafDeep} opacity={0.4} />
    </G>
  );
}

/** A round paper lantern, ~12 wide, centred on (0, 0), with caps and a tassel. */
function PaperLantern({ body, cap, rib }: { body: string; cap: string; rib: string }) {
  return (
    <G>
      <Rect x={-3} y={-8.6} width={6} height={2} rx={0.8} fill={cap} />
      <Ellipse cx={0} cy={0} rx={6.2} ry={7} fill={body} />
      <Path d="M-3.4,-6 Q-4.6,0 -3.4,6 M0,-7 L0,7 M3.4,-6 Q4.6,0 3.4,6" stroke={rib} strokeWidth={0.6} fill="none" opacity={0.35} />
      <Rect x={-3} y={6.6} width={6} height={2} rx={0.8} fill={cap} />
      <Path d="M0,8.6 L0,12.4" stroke={cap} strokeWidth={1.1} strokeLinecap="round" />
    </G>
  );
}

/** A lantern's light: its glow, the lit paper and a bright core; drawn over the unlit paper. */
function LanternLight({ art, size = 1, red = false }: { art: ArtPalette; size?: number; red?: boolean }) {
  return (
    <G transform={`scale(${size})`}>
      <Circle cx={0} cy={0} r={15} fill={art.flowerCenter} opacity={0.16} />
      <Circle cx={0} cy={0} r={10} fill={art.flowerCenter} opacity={0.24} />
      <Ellipse cx={0} cy={0} rx={6.2} ry={7} fill={red ? art.flower : art.leaf} />
      <Ellipse cx={-0.6} cy={-0.6} rx={3.2} ry={4} fill={art.flowerAlt} opacity={0.85} />
    </G>
  );
}

/** A point along the path (a cubic from the card's foot up to the hill) and its direction. */
function pathPoint(width: number, height: number, t: number) {
  const p = [
    [width - 150, height + 6],
    [width - 28, height - 14],
    [width - 22, height * 0.58],
    [width - 40, height * 0.26]
  ];
  const u = 1 - t;
  const x = u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0];
  const y = u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1];
  const dx = 3 * u * u * (p[1][0] - p[0][0]) + 6 * u * t * (p[2][0] - p[1][0]) + 3 * t * t * (p[3][0] - p[2][0]);
  const dy = 3 * u * u * (p[1][1] - p[0][1]) + 6 * u * t * (p[2][1] - p[1][1]) + 3 * t * t * (p[3][1] - p[2][1]);
  const length = Math.hypot(dx, dy) || 1;
  return { x, y, nx: -dy / length, ny: dx / length };
}

/** The path as a band that narrows into the distance. */
function pathBand(width: number, height: number) {
  const steps = 24;
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { x, y, nx, ny } = pathPoint(width, height, t);
    const half = 15 * (1 - t) + 1.5;
    left.push(`${(x + nx * half).toFixed(1)},${(y + ny * half).toFixed(1)}`);
    right.push(`${(x - nx * half).toFixed(1)},${(y - ny * half).toFixed(1)}`);
  }
  return `M${left.join(" L")} L${right.reverse().join(" L")} Z`;
}

/**
 * A crescent moon of radius r around (x, y), lit on the left: the outer half circle, then back
 * along a wider, flatter arc (an arc through the same two points needs a radius of at least r).
 */
function crescent(x: number, y: number, r: number) {
  return `M${x},${y - r} A${r},${r} 0 0 0 ${x},${y + r} A${r * 1.3},${r * 1.3} 0 0 1 ${x},${y - r} Z`;
}

/** A crescent moon at night; the evening star by day. */
function DuskSky({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  if (dark) {
    return (
      <G>
        <Circle cx={x} cy={y} r={r * 1.8} fill={art.flowerCenter} opacity={0.08} />
        <Path d={crescent(x, y, r)} fill={art.flowerAlt} />
      </G>
    );
  }
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.1} fill={art.flowerCenter} opacity={0.18} />
      <Path d={`M${x},${y - r * 0.7} Q${x + r * 0.12},${y - r * 0.12} ${x + r * 0.7},${y} Q${x + r * 0.12},${y + r * 0.12} ${x},${y + r * 0.7} Q${x - r * 0.12},${y + r * 0.12} ${x - r * 0.7},${y} Q${x - r * 0.12},${y - r * 0.12} ${x},${y - r * 0.7} Z`} fill={art.flowerAlt} />
    </G>
  );
}

/** Where the lanterns stand along the path, near to far: [t, which side]. */
const POSTS: [number, number][] = [
  [0.1, 1],
  [0.26, -1],
  [0.42, 1],
  [0.58, -1],
  [0.74, 1],
  [0.9, -1]
];
/** Stars and fireflies that twinkle [x from the right edge, y, size, firefly]. */
const HERO_TWINKLES: [number, number, number, number][] = [
  [150, 18, 0.6, 0],
  [196, 34, 0.45, 0],
  [10, 70, 0.5, 0],
  [96, 226, 0.8, 1],
  [66, 140, 0.7, 1]
];

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const posts = POSTS.map(([t, side], index) => {
    const at = pathPoint(width, height, t);
    const s = 1 - 0.55 * t;
    const off = (13 * (1 - t) + 5) * side;
    const foot = { x: at.x + at.nx * off, y: at.y + at.ny * off };
    const flip = side < 0;
    return { foot, s, flip, light: { x: foot.x + (flip ? -HANG.x : HANG.x) * s, y: foot.y + HANG.y * s }, red: index % 3 === 2 };
  });
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <LinearGradient id="lanternHeroDusk" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={0} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={dark ? 0.08 : 0.16} />
        </LinearGradient>
        <LinearGradient id="lanternHeroHills" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.fern} stopOpacity={0} />
          <Stop offset="0.45" stopColor={art.fern} stopOpacity={dark ? 0.5 : 0.36} />
          <Stop offset="1" stopColor={art.fern} stopOpacity={dark ? 0.7 : 0.5} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={height * 0.45} width={width} height={height * 0.55} fill="url(#lanternHeroDusk)" />
      <DuskSky x={width - 110} y={38} r={dark ? 11 : 9} />
      <G opacity={art.heroOpacity}>
        <Path d={`M${width - 280},${height} L${width - 280},${height - 18} C${width - 210},${height * 0.5} ${width - 130},${height * 0.42} ${width - 60},${height * 0.32} C${width - 30},${height * 0.3} ${width},${height * 0.34} ${width},${height * 0.36} L${width},${height} Z`} fill="url(#lanternHeroHills)" />
        <Path d={`M${width - 150},${height} C${width - 110},${height - 30} ${width - 60},${height - 46} ${width},${height - 52} L${width},${height} Z`} fill={art.moss} opacity={dark ? 0.55 : 0.45} />
        <Path d={pathBand(width, height)} fill={art.ground} opacity={dark ? 0.65 : 0.55} />
        {[0.16, 0.34, 0.52, 0.7].map((t) => {
          const at = pathPoint(width, height, t);
          return <Ellipse key={t} cx={at.x} cy={at.y} rx={6 * (1 - t) + 1.5} ry={2 * (1 - t) + 0.6} fill={art.pot} opacity={0.6} />;
        })}
        {/* Far posts first, so the near ones overlap them. */}
        {[...posts].reverse().map((post, index) => (
          <G key={index} transform={place(post.foot.x, post.foot.y, 0, 1)}>
            <LanternPost art={art} size={post.s} flip={post.flip} />
          </G>
        ))}
      </G>
      {/* With animations on, the lanterns go out together and light again one by one up the path. */}
      <LightingInTurn
        pieces={posts.map((post) => ({ x: post.light.x, y: post.light.y, size: Math.ceil(32 * post.s), draw: <LanternLight art={art} size={post.s} red={post.red} /> }))}
        step={520}
        lit={3200}
        dark={600}
        min={0}
      />
      <TwinklingPieces
        pieces={HERO_TWINKLES.map(([fromRight, y, s, firefly]) => ({
          x: width - fromRight,
          y,
          size: Math.ceil(12 * s + 2),
          draw: firefly ? (
            <G>
              <Circle cx={0} cy={0} r={4 * s} fill={art.flowerCenter} opacity={0.35} />
              <Circle cx={0} cy={0} r={1.8 * s} fill={art.flowerCenter} />
            </G>
          ) : (
            <Path d="M0,-6 Q0.9,-0.9 6,0 Q0.9,0.9 0,6 Q-0.9,0.9 -6,0 Q-0.9,-0.9 0,-6 Z" fill={art.flowerAlt} transform={`scale(${s})`} />
          )
        }))}
        min={0.2}
      />
    </MovingArt>
  );
}

/** A post with its lantern lit, for the still pieces of art. */
function LitPost({ art, size = 1, flip = false, red = false }: { art: ArtPalette; size?: number; flip?: boolean; red?: boolean }) {
  return (
    <G>
      <LanternPost art={art} size={size} flip={flip} />
      <G transform={`translate(${(flip ? -HANG.x : HANG.x) * size} ${HANG.y * size})`}>
        <LanternLight art={art} size={size} red={red} />
      </G>
    </G>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="lanternHeaderHill" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.8} />
        </LinearGradient>
      </Defs>
      <DuskSky x={width - 150} y={18} r={7} />
      <Path d={`M${width - 240},${height} C${width - 160},${height - 12} ${width - 80},${height - 14} ${width},${height - 12} L${width},${height} Z`} fill="url(#lanternHeaderHill)" />
      <G transform={place(width - 96, height - 6, 0, 1)}>
        <LitPost art={art} size={0.62} />
      </G>
      <G transform={place(width - 30, height - 2, 0, 1)}>
        <LitPost art={art} size={0.82} flip red />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="lanternBackdropSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.4 : 0.55} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.3} fill="url(#lanternBackdropSky)" />
      <Path d={`M-10,${height} L-10,${height * 0.88} C${width * 0.3},${height * 0.82} ${width * 0.7},${height * 0.9} ${width + 10},${height * 0.84} L${width + 10},${height} Z`} fill={art.leafPale} />
      {/* A string of faint lanterns across the top. */}
      <Path d={`M-10,${height * 0.05} Q${width / 2},${height * 0.11} ${width + 10},${height * 0.04}`} stroke={art.leafPale} strokeWidth={1.4} fill="none" />
      {[0.14, 0.34, 0.54, 0.74, 0.92].map((fx) => {
        const y = height * (0.05 + 0.06 * (1 - Math.abs(fx - 0.5) * 2)) + 10;
        return (
          <G key={fx} transform={place(width * fx, y, 0, 1.3)}>
            <PaperLantern body={art.leafPale} cap={art.leafPale} rib={art.leafPale} />
          </G>
        );
      })}
    </Svg>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="lanternEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#lanternEmptyGlow)" />
      <Ellipse cx={60} cy={106} rx={44} ry={6} fill={art.ground} opacity={0.7} />
      <LanternThing variant={variant} />
    </Svg>
  );
}

function LanternThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <G transform={place(30, 106, 0, 1)}>
          <LitPost art={art} size={1.1} />
        </G>
        <G transform={place(62, 100, 0, 1)}>
          <LitPost art={art} size={0.85} red />
        </G>
        <G transform={place(88, 95, 0, 1)}>
          <LitPost art={art} size={0.62} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G>
        <Path d="M60,14 L60,40" stroke={art.stem} strokeWidth={1.6} />
        <G transform="translate(60 62) scale(2.6)">
          <PaperLantern body={art.potShade} cap={art.stem} rib={art.leafDeep} />
          <LanternLight art={art} red />
        </G>
      </G>
    );
  }
  return (
    <G transform={place(50, 106, 0, 1)}>
      <LitPost art={art} size={2} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="lanternAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#lanternAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <Path d="M-4,64 L-4,52 C20,46 44,48 68,44 L68,64 Z" fill={art.moss} opacity={0.6} />
        <G transform={place(24, 58, 0, 1)}>
          <LitPost art={art} size={1.15} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform="translate(12 12) scale(1.15)">
        <PaperLantern body={art.leaf} cap={art.stem} rib={art.leafDeep} />
        <Ellipse cx={-0.6} cy={-0.6} rx={3.2} ry={4} fill={art.flowerAlt} opacity={0.8} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="lanternPageHill" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0.7} />
        </LinearGradient>
      </Defs>
      <DuskSky x={width - 100} y={16} r={5.5} />
      <Rect x={width - 170} y={height - 6} width={170} height={6} fill="url(#lanternPageHill)" />
      <G transform={place(width - 64, height - 3, 0, 1)}>
        <LitPost art={art} size={0.5} />
      </G>
      <G transform={place(width - 24, height - 1, 0, 1)}>
        <LitPost art={art} size={0.66} flip red />
      </G>
    </Svg>
  );
}

export const lanternsArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
