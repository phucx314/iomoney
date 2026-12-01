import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { ArtPiece, FallingPieces, TwinklingPieces } from "../../ambience/scenes";

/**
 * Tet 2027 (Year of the Goat) artwork. Palette mapping (ArtPalette):
 * flower = peach blossom pink, flowerAlt = apricot (mai) yellow / gold trim,
 * flowerCenter = light gold, stem = blossom branch, leaf = young leaves,
 * pot = lucky red, potShade = deep red, ground = soft gold glow, moss = goat cream.
 */

const PETAL = "M0,0 C-5,-2 -7,-9 -3,-12.5 C-1.5,-13.8 1.5,-13.8 3,-12.5 C7,-9 5,-2 0,0 Z";

/** Five round petals with stamens; radius ~13 at scale 1. */
function Blossom({ petal, center, scale = 1, opacity = 1 }: { petal: string; center: string; scale?: number; opacity?: number }) {
  return (
    <G opacity={opacity} transform={`scale(${scale})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path key={angle} d={PETAL} fill={petal} transform={`rotate(${angle})`} />
      ))}
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <Line key={`s${angle}`} x1={0} y1={0} x2={0} y2={-5.5} stroke={center} strokeWidth={0.9} transform={`rotate(${angle})`} />
      ))}
      <Circle r={2.4} fill={center} />
    </G>
  );
}

const BRANCH_MAIN = "M0,0 C20,-14 40,-22 64,-30 C82,-36 100,-48 118,-66";
const BRANCH_TWIGS = "M40,-22 C44,-36 52,-46 60,-52 M78,-38 C84,-50 84,-62 80,-74 M98,-50 C108,-50 118,-46 126,-40 M22,-12 C24,-24 20,-32 14,-40";
const BLOOMS: [number, number, number][] = [
  [60, -52, 1],
  [80, -74, 0.9],
  [126, -40, 0.85],
  [14, -40, 0.8],
  [118, -66, 1.05],
  [64, -30, 0.75],
  [48, -40, 0.65],
  [96, -50, 0.7]
];
const BUDS: [number, number][] = [
  [88, -58],
  [30, -20],
  [106, -62],
  [72, -46]
];
const LEAVES: [number, number, number][] = [
  [52, -26, 40],
  [86, -44, -20],
  [110, -56, 30]
];

/** Blossoming branch (mai or dao), ~130 units long, anchored at its base. */
function BlossomBranch({ petal, center, stem, leaf, opacity = 1 }: { petal: string; center: string; stem: string; leaf?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d={BRANCH_MAIN} stroke={stem} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d={BRANCH_TWIGS} stroke={stem} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      {leaf
        ? LEAVES.map(([x, y, r]) => (
            <Path key={`l${x}`} d="M0,0 C-3,-4 -3,-9 0,-12 C3,-9 3,-4 0,0 Z" fill={leaf} transform={`translate(${x} ${y}) rotate(${r})`} />
          ))
        : null}
      {BUDS.map(([x, y]) => (
        <Circle key={`b${x}`} cx={x} cy={y} r={3.2} fill={petal} />
      ))}
      {BLOOMS.map(([x, y, s]) => (
        <G key={`f${x}${y}`} transform={`translate(${x} ${y})`}>
          <Blossom petal={petal} center={center} scale={s * 0.85} />
        </G>
      ))}
    </G>
  );
}

/** Red lantern; anchor at the top of its string. */
function Lantern({ body, trim, length = 16, scale = 1 }: { body: string; trim: string; length?: number; scale?: number }) {
  const cy = length + 26;
  return (
    <G transform={`scale(${scale})`}>
      <Line x1={0} y1={0} x2={0} y2={length + 4} stroke={trim} strokeWidth={1.4} />
      <Rect x={-8} y={length + 2} width={16} height={5} rx={1.5} fill={trim} />
      <Ellipse cx={0} cy={cy} rx={18} ry={20} fill={body} />
      <Ellipse cx={0} cy={cy} rx={9} ry={20} fill="none" stroke={trim} strokeWidth={1.1} opacity={0.75} />
      <Line x1={0} y1={cy - 20} x2={0} y2={cy + 20} stroke={trim} strokeWidth={1.1} opacity={0.75} />
      <Rect x={-8} y={cy + 17} width={16} height={5} rx={1.5} fill={trim} />
      <Path d={`M-3,${cy + 22} L-4,${cy + 36} M0,${cy + 22} L0,${cy + 38} M3,${cy + 22} L4,${cy + 36}`} stroke={trim} strokeWidth={1.4} strokeLinecap="round" />
    </G>
  );
}

/** Red envelope (li xi), 30x40, anchored at its bottom center. */
function RedEnvelope({ body, flap, seal }: { body: string; flap: string; seal: string }) {
  return (
    <G>
      <Rect x={-15} y={-40} width={30} height={40} rx={3} fill={body} />
      <Path d="M-15,-37 Q0,-22 15,-37 L15,-40 L-15,-40 Z" fill={flap} />
      <Circle cx={0} cy={-26} r={5.5} fill={seal} />
      <Circle cx={0} cy={-26} r={3} fill={body} />
      <Path d="M-9,-10 H9 M-6,-6 H6" stroke={seal} strokeWidth={1.2} strokeLinecap="round" opacity={0.8} />
    </G>
  );
}

/** String of firecrackers hanging from its top. */
function Firecrackers({ body, band, cord }: { body: string; band: string; cord: string }) {
  return (
    <G>
      <Path d="M0,0 L0,74" stroke={cord} strokeWidth={1.6} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const y = 6 + i * 11;
        return (
          <G key={i} transform={`translate(${side * 6} ${y}) rotate(${side * -24})`}>
            <Rect x={-4} y={0} width={8} height={15} rx={2} fill={body} />
            <Rect x={-4} y={2} width={8} height={2} fill={band} />
            <Rect x={-4} y={11} width={8} height={2} fill={band} />
          </G>
        );
      })}
    </G>
  );
}

/** Square banh chung wrapped in leaves and tied with strings. */
function BanhChung({ leaf, shade, string }: { leaf: string; shade: string; string: string }) {
  return (
    <G>
      <Rect x={-22} y={-44} width={44} height={44} rx={4} fill={leaf} />
      <Rect x={-22} y={-44} width={44} height={10} rx={4} fill={shade} opacity={0.5} />
      <Path d="M-8,-44 V0 M8,-44 V0 M-22,-30 H22 M-22,-14 H22" stroke={string} strokeWidth={2} opacity={0.9} />
    </G>
  );
}

/** Stylised goat head for the Year of the Goat. */
function GoatHead({ face, horn, eye }: { face: string; horn: string; eye: string }) {
  return (
    <G>
      <Path d="M-7,-12 C-14,-22 -26,-18 -23,-8 C-21,-1 -13,-4 -15,-10" stroke={horn} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      <Path d="M7,-12 C14,-22 26,-18 23,-8 C21,-1 13,-4 15,-10" stroke={horn} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      <Ellipse cx={-14} cy={-4} rx={6} ry={2.8} fill={face} transform="rotate(20 -14 -4)" />
      <Ellipse cx={14} cy={-4} rx={6} ry={2.8} fill={face} transform="rotate(-20 14 -4)" />
      <Path d="M-9,-12 C-10,-2 -7,8 0,12 C7,8 10,-2 9,-12 C5,-16 -5,-16 -9,-12 Z" fill={face} />
      <Circle cx={-4} cy={-3} r={1.5} fill={eye} />
      <Circle cx={4} cy={-3} r={1.5} fill={eye} />
      <Ellipse cx={0} cy={6} rx={2.4} ry={1.4} fill={eye} opacity={0.5} />
      <Path d="M-2.5,11.5 L0,18 L2.5,11.5 Z" fill={face} />
    </G>
  );
}

function Sparkle({ color }: { color: string }) {
  return <Path d="M0,-6 L1.2,-1.2 L6,0 L1.2,1.2 L0,6 L-1.2,1.2 L-6,0 L-1.2,-1.2 Z" fill={color} />;
}

function FallingPetal({ color }: { color: string }) {
  return <Path d={PETAL} fill={color} />;
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <G transform={place(width + 6, -4, 172, 0.5)}>
        <BlossomBranch petal={art.flowerAlt} center={art.potShade} stem={art.stem} leaf={art.leaf} opacity={0.85} />
      </G>
      <G transform={place(width - 150, -2, 0, 0.42)}>
        <Lantern body={art.pot} trim={art.flowerAlt} length={6} />
      </G>
      <G transform={place(width - 180, -2, 0, 0.32)}>
        <Lantern body={art.pot} trim={art.flowerAlt} length={22} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  const petals = [
    [0.18, 0.3, 20],
    [0.7, 0.22, -30],
    [0.42, 0.46, 60],
    [0.86, 0.5, 10],
    [0.3, 0.66, -50],
    [0.62, 0.74, 35]
  ];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <G transform={place(-16, height - 10, -6, 1.6)}>
        <BlossomBranch petal={art.leafPale} center={art.leafPale} stem={art.leafPale} />
      </G>
      <G transform={place(width + 20, height * 0.16, 168, 1.2)}>
        <BlossomBranch petal={art.leafPale} center={art.leafPale} stem={art.leafPale} />
      </G>
      {petals.map(([px, py, r]) => (
        <G key={`${px}${py}`} transform={place(width * px, height * py, r, 0.9)}>
          <FallingPetal color={art.leafPale} />
        </G>
      ))}
    </Svg>
  );
}

/** The card's blossom branch, placed with place(width + x, y, rotate, scale). */
const HERO_BRANCH = { x: 10, y: -6, rotate: 168, scale: 0.95 };

/**
 * One petal of the branch's own blossoms (same shape, colour and size), set off from the
 * middle of each blossom that sits on the card. The blossoms stay on the branch: they are
 * where the petals come from.
 */
function branchPetals(width: number, color: string): ArtPiece[] {
  const a = (HERO_BRANCH.rotate * Math.PI) / 180;
  const pieces: ArtPiece[] = [];
  BLOOMS.forEach(([bx, by, s], index) => {
    const x = width + HERO_BRANCH.x + HERO_BRANCH.scale * (bx * Math.cos(a) - by * Math.sin(a));
    const y = HERO_BRANCH.y + HERO_BRANCH.scale * (bx * Math.sin(a) + by * Math.cos(a));
    if (x > width - 10 || y < 4 || pieces.length >= 5) return;
    const k = s * 0.85 * HERO_BRANCH.scale;
    pieces.push({
      x,
      y,
      size: Math.ceil(14 * k + 3),
      extra: true,
      draw: (
        <G transform={`rotate(${index * 67}) scale(${k}) translate(0 6.9)`}>
          <Path d={PETAL} fill={color} />
        </G>
      )
    });
  });
  return pieces;
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  const sparkles: ArtPiece[] = [
    [width * 0.5, 30],
    [width * 0.62, 62],
    [width * 0.76, height - 30]
  ].map(([x, y]) => ({
    x,
    y,
    size: 10,
    draw: (
      <G transform="scale(0.6)">
        <Sparkle color={art.flowerCenter} />
      </G>
    )
  }));
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="tetGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={0.45} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width - 50} cy={height * 0.26} r={78} fill="url(#tetGlow)" opacity={art.heroOpacity} />
      <G transform={place(width + HERO_BRANCH.x, HERO_BRANCH.y, HERO_BRANCH.rotate, HERO_BRANCH.scale)}>
        <BlossomBranch petal={art.flowerAlt} center={art.potShade} stem={art.stem} leaf={art.leaf} />
      </G>
      <G transform={place(width - 36, height * 0.28, 0, 0.62)}>
        <Lantern body={art.flowerAlt} trim={art.potShade} length={10} />
      </G>
      <TwinklingPieces pieces={sparkles} />
      <FallingPieces pieces={branchPetals(width, art.flowerAlt)} travel={height} duration={10000} wobble={14} spin={300} seed={97} />
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="tetEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0.9} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#tetEmptyGlow)" />
      <TetScene variant={variant} />
    </Svg>
  );
}

function TetScene({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "notifications") {
    return (
      <G transform="translate(60 6)">
        <Lantern body={art.pot} trim={art.flowerAlt} length={18} scale={1.35} />
      </G>
    );
  }
  if (variant === "notes" || variant === "debts") {
    return (
      <G>
        <Ellipse cx={60} cy={106} rx={34} ry={5} fill={art.potShade} opacity={0.18} />
        <G transform="translate(48 104) rotate(-10)">
          <RedEnvelope body={art.pot} flap={art.potShade} seal={art.flowerAlt} />
        </G>
        <G transform="translate(74 106) rotate(8)">
          <RedEnvelope body={art.pot} flap={art.potShade} seal={art.flowerAlt} />
        </G>
      </G>
    );
  }
  if (variant === "planning") {
    return (
      <G>
        <Ellipse cx={60} cy={106} rx={34} ry={5} fill={art.potShade} opacity={0.18} />
        <G transform="translate(60 104)">
          <BanhChung leaf={art.leaf} shade={art.leafDeep} string={art.flowerCenter} />
        </G>
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G transform="translate(60 18) scale(1.15)">
        <Firecrackers body={art.pot} band={art.flowerAlt} cord={art.stem} />
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={60} cy={108} rx={30} ry={5} fill={art.potShade} opacity={0.18} />
      <Path d="M46,80 L74,80 L70,108 L50,108 Z" fill={art.pot} />
      <Rect x={44} y={76} width={32} height={6} rx={2} fill={art.flowerAlt} />
      <G transform={place(54, 80, -40, 0.56)}>
        <BlossomBranch petal={art.flowerAlt} center={art.potShade} stem={art.stem} leaf={art.leaf} />
      </G>
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Circle cx={32} cy={32} r={31} fill={art.pot} />
      <Circle cx={32} cy={32} r={27.5} fill="none" stroke={art.flowerAlt} strokeWidth={1.4} opacity={0.8} />
      <G transform="translate(32 33) scale(1.05)">
        <GoatHead face={art.moss} horn={art.flowerAlt} eye={art.potShade} />
      </G>
      <G transform="translate(50 48)">
        <Blossom petal={art.flowerAlt} center={art.potShade} scale={0.42} />
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform="translate(12 12)">
        <Blossom petal={art.flowerAlt} center={art.potShade} scale={0.72} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <G transform={place(width + 6, -2, 172, 0.42)}>
        <BlossomBranch petal={art.flowerAlt} center={art.potShade} stem={art.stem} opacity={0.8} />
      </G>
      <G transform={place(width - 100, -2, 0, 0.34)}>
        <Lantern body={art.pot} trim={art.flowerAlt} length={8} />
      </G>
    </Svg>
  );
}

export const tetArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
