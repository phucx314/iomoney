import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place, Pot } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { ArtPiece, FallingPieces } from "../../ambience/scenes";

/**
 * Christmas Eve artwork. Palette mapping (ArtPalette):
 * leaf = pine, leafDeep = deep pine, leafLight = holly highlight, leafPale = faint snow/pine,
 * flower = berry / bauble red, flowerAlt = gold, flowerCenter = warm light, ground = snow, stem = wood.
 */

type Pt = { x: number; y: number };

function curvePoint(p0: Pt, p1: Pt, p2: Pt, t: number): Pt {
  const m = 1 - t;
  return { x: m * m * p0.x + 2 * m * t * p1.x + t * t * p2.x, y: m * m * p0.y + 2 * m * t * p1.y + t * t * p2.y };
}

function r1(v: number) {
  return Math.round(v * 10) / 10;
}

/**
 * Needles along a gently curved twig; anchor at the twig base, grows towards -y.
 * The needles shorten towards the tip so the branch ends in a point, not a flat cut.
 */
function buildPine(length: number, bend: number, count: number, needle: number) {
  const p0 = { x: 0, y: 0 };
  const p1 = { x: length * bend * 0.5, y: -length * 0.55 };
  const p2 = { x: length * bend, y: -length };
  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = 0.06 + (0.92 * i) / (count - 1);
    const a = curvePoint(p0, p1, p2, t);
    const b = curvePoint(p0, p1, p2, Math.min(1, t + 0.02));
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const tip = 0.2 + 0.8 * Math.min(1, (1 - t) / 0.3);
    const size = needle * (1 - 0.45 * t) * tip;
    for (const side of [-1, 1]) {
      const nx = -dir.y * side * 0.8 + dir.x * 0.6;
      const ny = dir.x * side * 0.8 + dir.y * 0.6;
      parts.push(`M${r1(a.x)},${r1(a.y)} L${r1(a.x + nx * size)},${r1(a.y + ny * size)}`);
    }
  }
  return { twig: `M0,0 Q${r1(p1.x)},${r1(p1.y)} ${r1(p2.x)},${r1(p2.y)}`, needles: parts.join(" "), p1, p2 };
}

const PINE = buildPine(120, 0.3, 34, 16);
const PINE_CURVE = { p1: PINE.p1, p2: PINE.p2 };

function PineBranch({ color, shade, stem, opacity = 1 }: { color: string; shade: string; stem: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d={PINE.needles} stroke={shade} strokeWidth={3} strokeLinecap="round" transform="translate(1.5 1.5)" />
      <Path d={PINE.needles} stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d={PINE.twig} stroke={stem} strokeWidth={2.6} strokeLinecap="round" fill="none" />
    </G>
  );
}

const HOLLY_LEAF = "M0,0 C-4,-4 -9,-6 -8,-11 C-12,-12 -12,-16 -9,-19 C-12,-22 -10,-27 -6,-27 C-6,-31 -2,-34 0,-36 C2,-34 6,-31 6,-27 C10,-27 12,-22 9,-19 C12,-16 12,-12 8,-11 C9,-6 4,-4 0,0 Z";

/** Two holly leaves and three berries, ~36 units. */
function Holly({ leaf, shade, berry, shine }: { leaf: string; shade: string; berry: string; shine?: string }) {
  return (
    <G>
      <Path d={HOLLY_LEAF} fill={leaf} transform="rotate(-58)" />
      <Path d={HOLLY_LEAF} fill={shade} transform="rotate(52)" />
      <Path d="M0,-2 L0,-30" stroke={shade} strokeWidth={1} opacity={0.4} transform="rotate(-58)" />
      <Circle cx={-3} cy={-4} r={4.2} fill={berry} />
      <Circle cx={4} cy={-6} r={4.2} fill={berry} />
      <Circle cx={0} cy={-11} r={4.2} fill={berry} />
      {shine ? <Circle cx={-4.2} cy={-5.4} r={1.2} fill={shine} opacity={0.6} /> : null}
    </G>
  );
}

/** Hanging ornament ball; anchor at the top of its string. */
function Bauble({ color, cap, string, length = 18, r = 12, band }: { color: string; cap: string; string: string; length?: number; r?: number; band?: string }) {
  const shine = band ?? cap;
  return (
    <G>
      <Line x1={0} y1={0} x2={0} y2={length} stroke={string} strokeWidth={1.2} />
      <Rect x={-3.5} y={length} width={7} height={4.5} rx={1} fill={cap} />
      <Circle cx={0} cy={length + 4 + r} r={r} fill={color} />
      {band ? <Path d={`M${-r},${length + 4 + r} Q0,${length + 4 + r + r * 0.35} ${r},${length + 4 + r}`} stroke={band} strokeWidth={2} fill="none" /> : null}
      <Circle cx={-r * 0.35} cy={length + 4 + r * 0.6} r={r * 0.22} fill={shine} opacity={0.55} />
    </G>
  );
}

/** Six-armed snowflake, radius ~10. */
function Snowflake({ color, opacity = 1 }: { color: string; opacity?: number }) {
  const arm = "M0,0 L0,-10 M0,-6 L-3,-8.5 M0,-6 L3,-8.5";
  return (
    <G opacity={opacity}>
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <Path key={angle} d={arm} stroke={color} strokeWidth={1.4} strokeLinecap="round" transform={`rotate(${angle})`} />
      ))}
    </G>
  );
}

function Star({ color }: { color: string }) {
  return <Path d="M0,-10 L2.9,-3.1 L10,-3.1 L4.3,1.4 L6.2,8.6 L0,4.4 L-6.2,8.6 L-4.3,1.4 L-10,-3.1 L-2.9,-3.1 Z" fill={color} />;
}

function CandyCane({ stripe, base }: { stripe: string; base: string }) {
  const d = "M0,0 L0,-34 C0,-44 14,-44 14,-34";
  return (
    <G>
      <Path d={d} stroke={base} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d={d} stroke={stripe} strokeWidth={6} strokeLinecap="butt" strokeDasharray="4 4" fill="none" />
    </G>
  );
}

function GiftBox({ box, ribbon, w = 30, h = 24 }: { box: string; ribbon: string; w?: number; h?: number }) {
  return (
    <G>
      <Rect x={-w / 2} y={-h} width={w} height={h} rx={2} fill={box} />
      <Rect x={-w / 2 - 2} y={-h - 6} width={w + 4} height={7} rx={1.5} fill={box} />
      <Rect x={-2.5} y={-h - 6} width={5} height={h + 6} fill={ribbon} />
      <Path d={`M0,${-h - 6} C-8,${-h - 16} -14,${-h - 8} 0,${-h - 6} C14,${-h - 8} 8,${-h - 16} 0,${-h - 6} Z`} fill={ribbon} />
    </G>
  );
}

/** Layered fir tree with a star and baubles, ~90 units tall. */
function XmasTree({ leaf, shade, star, berry, trunk }: { leaf: string; shade: string; star: string; berry: string; trunk: string }) {
  return (
    <G>
      <Rect x={-5} y={-12} width={10} height={12} fill={trunk} />
      <Path d="M-34,-12 L0,-48 L34,-12 Z" fill={shade} />
      <Path d="M-28,-36 L0,-68 L28,-36 Z" fill={leaf} />
      <Path d="M-20,-58 L0,-84 L20,-58 Z" fill={shade} />
      <Circle cx={-14} cy={-22} r={3.2} fill={berry} />
      <Circle cx={12} cy={-28} r={3.2} fill={star} />
      <Circle cx={-6} cy={-46} r={3} fill={star} />
      <Circle cx={8} cy={-60} r={2.8} fill={berry} />
      <G transform="translate(0 -88)">
        <Star color={star} />
      </G>
    </G>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art, colors } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <G transform={place(width + 10, -10, -122, 0.62)}>
        <PineBranch color={art.leaf} shade={art.leafDeep} stem={art.stem} />
      </G>
      {[
        [width - 176, 18, 0.7],
        [width - 214, 40, 0.5]
      ].map(([x, y, s]) => (
        <G key={`${x}`} transform={place(x, y, 0, s)}>
          <Snowflake color={colors.muted} opacity={0.5} />
        </G>
      ))}
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  const flakes = [
    [0.1, 0.22, 1.2],
    [0.82, 0.14, 0.9],
    [0.6, 0.36, 0.7],
    [0.2, 0.52, 0.8],
    [0.9, 0.58, 1.1],
    [0.4, 0.7, 0.6],
    [0.72, 0.78, 0.9]
  ];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      {flakes.map(([fx, fy, s]) => (
        <G key={`${fx}${fy}`} transform={place(width * fx, height * fy, fx * 90, s * 1.6)}>
          <Snowflake color={art.leafPale} />
        </G>
      ))}
      <Path d={`M0,${height * 0.9} C${width * 0.3},${height * 0.84} ${width * 0.6},${height * 0.93} ${width},${height * 0.86} V${height} H0 Z`} fill={art.ground} />
      <G transform={place(-10, height + 10, 32, 1.4)}>
        <PineBranch color={art.leafPale} shade={art.leafPale} stem={art.leafPale} />
      </G>
    </Svg>
  );
}

/** The card's pine branch: its base just off the top-right corner (x is from the right edge). */
const HERO_PINE = { x: 8, y: -6, rotate: -120, scale: 0.95 };
/** Where on the twig (0 base .. 1 tip) each bauble hangs, and how long its string is. */
const HERO_BAUBLES = [
  { t: 0.62, length: 16, r: 13 },
  { t: 0.28, length: 53, r: 10 }
];

/** A point on the pine twig placed with place(x, y, rotate, scale), `t` from base (0) to tip (1). */
function pineHook(x: number, y: number, rotate: number, scale: number, t: number) {
  const p = curvePoint({ x: 0, y: 0 }, PINE_CURVE.p1, PINE_CURVE.p2, t);
  const a = (rotate * Math.PI) / 180;
  return { x: x + scale * (p.x * Math.cos(a) - p.y * Math.sin(a)), y: y + scale * (p.x * Math.sin(a) + p.y * Math.cos(a)) };
}

/** The card's snowflakes [x, y, scale]; with animations on, these are the ones that fall. */
function heroFlakes(width: number, height: number): [number, number, number][] {
  return [
    [width * 0.46, 26, 0.9],
    [width * 0.62, 70, 0.7],
    [width * 0.74, 22, 0.6],
    [width * 0.9, height - 40, 0.8]
  ];
}

/** Three more of the same flakes, waiting above the card; they only exist while snow falls. */
function extraFlakes(width: number, height: number): [number, number, number][] {
  return [
    [width * 0.3, -height * 0.3, 0.7],
    [width * 0.55, -height * 0.62, 0.8],
    [width * 0.84, -height * 0.9, 0.6]
  ];
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  const flake = ([x, y, s]: [number, number, number], extra?: boolean): ArtPiece => ({
    x,
    y,
    size: Math.ceil(2 * (10 * s + 1.5)),
    extra,
    draw: (
      <G opacity={art.heroOpacity} transform={`scale(${s})`}>
        <Snowflake color={art.flowerCenter} />
      </G>
    )
  });
  const flakes = [...heroFlakes(width, height).map((spot) => flake(spot)), ...extraFlakes(width, height).map((spot) => flake(spot, true))];
  return (
    <MovingArt width={width} height={height}>
      <FallingPieces pieces={flakes} travel={height} duration={12000} wobble={8} spin={90} seed={83} />
      {/* The baubles hang from points on the twig and are drawn under the branch, so each string
          starts among the needles. */}
      {HERO_BAUBLES.map((bauble, index) => {
        const hook = pineHook(width + HERO_PINE.x, HERO_PINE.y, HERO_PINE.rotate, HERO_PINE.scale, bauble.t);
        return (
          <G key={index} transform={place(hook.x, hook.y, 0, 1)}>
            {index === 0 ? (
              <Bauble color={art.flowerAlt} cap={art.flowerCenter} string={art.flowerCenter} length={bauble.length} r={bauble.r} band={art.flower} />
            ) : (
              <Bauble color={art.flower} cap={art.flowerAlt} string={art.flowerCenter} length={bauble.length} r={bauble.r} band={art.flowerCenter} />
            )}
          </G>
        );
      })}
      <G transform={place(width + HERO_PINE.x, HERO_PINE.y, HERO_PINE.rotate, HERO_PINE.scale)}>
        <PineBranch color={art.leafLight} shade={art.leafDeep} stem={art.stem} />
      </G>
      <G transform={place(width - 40, height - 30, -14, 0.9)}>
        <Holly leaf={art.leafLight} shade={art.leaf} berry={art.flower} />
      </G>
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="xmasGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={0.35} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#xmasGlow)" />
      {[
        [22, 30, 0.8],
        [96, 22, 0.6],
        [100, 70, 0.5],
        [18, 76, 0.55]
      ].map(([x, y, s]) => (
        <G key={`${x}`} transform={place(x, y, 0, s)}>
          <Snowflake color={art.leafPale} />
        </G>
      ))}
      <Ellipse cx={60} cy={106} rx={42} ry={7} fill={art.ground} />
      <XmasScene variant={variant} />
    </Svg>
  );
}

function XmasScene({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "notes" || variant === "debts") {
    return (
      <G>
        <G transform="translate(46 106)">
          <GiftBox box={art.flower} ribbon={art.flowerAlt} w={34} h={28} />
        </G>
        <G transform="translate(80 106)">
          <GiftBox box={art.leaf} ribbon={art.flowerCenter} w={24} h={20} />
        </G>
      </G>
    );
  }
  if (variant === "notifications") {
    return (
      <G transform={place(60, 18, 0, 1.6)}>
        <Bauble color={art.flower} cap={art.flowerAlt} string={art.flowerAlt} length={14} r={16} band={art.flowerCenter} />
      </G>
    );
  }
  if (variant === "planning") {
    return (
      <G>
        <G transform={place(50, 104, -8, 1.3)}>
          <CandyCane stripe={art.flower} base={art.ground} />
        </G>
        <G transform={place(76, 100, 0, 0.9)}>
          <Holly leaf={art.leafLight} shade={art.leaf} berry={art.flower} />
        </G>
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G>
        {/* Tree first: the pot's rim (top at y 82.4) covers the trunk's lower end, so it stands in the pot. */}
        <G transform="translate(60 88) scale(0.78)">
          <XmasTree leaf={art.leafLight} shade={art.leaf} star={art.flowerAlt} berry={art.flower} trunk={art.stem} />
        </G>
        <G transform="translate(60 108)">
          <Pot color={art.pot} shade={art.potShade} width={30} />
        </G>
      </G>
    );
  }
  return (
    <G transform="translate(60 106)">
      <XmasTree leaf={art.leafLight} shade={art.leaf} star={art.flowerAlt} berry={art.flower} trunk={art.stem} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
      <G transform="translate(32 56) scale(0.52)">
        <XmasTree leaf={art.leafLight} shade={art.leaf} star={art.flowerAlt} berry={art.flower} trunk={art.stem} />
      </G>
      <G transform={place(14, 18, 0, 0.45)}>
        <Snowflake color={art.leafPale} />
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      {/* Holly spans about 72 x 40 units; this fits it inside the 24-unit box with a small margin. */}
      <G transform="translate(12.2 15.3) scale(0.31)">
        <Holly leaf={art.leafLight} shade={art.leaf} berry={art.flower} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art, colors } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <G transform={place(width + 8, -8, -122, 0.5)}>
        <PineBranch color={art.leaf} shade={art.leafDeep} stem={art.stem} opacity={0.85} />
      </G>
      <G transform={place(width - 96, 16, 0, 0.6)}>
        <Snowflake color={colors.muted} opacity={0.5} />
      </G>
    </Svg>
  );
}

export const christmasArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
