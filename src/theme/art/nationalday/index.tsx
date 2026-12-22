import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtPalette, ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { FlutteringPieces, GlidingPieces, RipplingPieces, TwinklingPieces } from "../../ambience/scenes";

/**
 * National Day artwork (2 September). Palette mapping (ArtPalette):
 * pot = flag red, potShade = its shade, leaf = the flag's gold star and gold trims,
 * flowerAlt = bright gold (bunting, finials, fireworks), flower = lotus pink, moss / fern =
 * lotus leaves and rice, leafDeep = their shade, flowerCenter = glow and sparkles, vein = doves
 * and highlights, stem = poles and the hat's ribs, ground = water banks and terraces, frond =
 * the sky wash, leafPale = faint backdrop shapes, leafLight = the sparkle flourish on icons.
 *
 * Kept festive and plain: flags, bunting, lotus, doves, a non la and fireworks; no people's
 * faces, no slogans.
 */

/** A five-pointed star of outer radius r around (cx, cy), one point up. */
function starPath(cx: number, cy: number, r: number) {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.382;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `M${points.join(" L")} Z`;
}

/** The flag, w wide (3:2), its hoist edge's middle at (0, 0), a soft wave along its length. */
function Flag({ w, art }: { w: number; art: ArtPalette }) {
  const h = (w * 2) / 3;
  const wave = h * 0.08;
  const body = `M0,${-h / 2} C${w * 0.3},${-h / 2 - wave} ${w * 0.6},${-h / 2 + wave} ${w},${-h / 2} L${w},${h / 2} C${w * 0.6},${h / 2 + wave} ${w * 0.3},${h / 2 - wave} 0,${h / 2} Z`;
  return (
    <G>
      <Path d={body} fill={art.pot} />
      {/* A thin light edge keeps the flag clear of a red background. */}
      <Path d={body} fill="none" stroke={art.vein} strokeWidth={0.8} opacity={0.45} />
      <Path d={`M${w * 0.42},${-h / 2 + wave * 0.4} C${w * 0.5},${-h * 0.1} ${w * 0.5},${h * 0.1} ${w * 0.42},${h / 2 - wave * 0.4}`} stroke={art.potShade} strokeWidth={w * 0.05} fill="none" opacity={0.35} />
      <Path d={starPath(w / 2, 0, h * 0.3)} fill={art.leaf} />
    </G>
  );
}

/** A flagpole from (0, 0) up to (0, -length), with a gold finial. */
function Pole({ length, art }: { length: number; art: ArtPalette }) {
  return (
    <G>
      <Path d={`M0,0 L0,${-length}`} stroke={art.stem} strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={0} cy={-length - 2} r={2.6} fill={art.flowerAlt} />
      <Rect x={-4} y={-2} width={8} height={3} rx={1} fill={art.stem} />
    </G>
  );
}

/** Bunting: a string sagging from (x0, y) to (x1, y), with n pennants alternating red and gold. */
function Bunting({ x0, x1, y, sag, n, art, size = 1 }: { x0: number; x1: number; y: number; sag: number; n: number; art: ArtPalette; size?: number }) {
  const at = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y + 4 * sag * t * (1 - t) });
  return (
    <G>
      <Path d={`M${x0},${y} Q${(x0 + x1) / 2},${y + sag * 2} ${x1},${y}`} stroke={art.flowerAlt} strokeWidth={1} fill="none" opacity={0.9} />
      {Array.from({ length: n }, (_, index) => {
        const p = at((index + 0.5) / n);
        const red = index % 2 === 0;
        const w = 9 * size;
        const h = 12 * size;
        return (
          <G key={index}>
            <Path d={`M${p.x - w / 2},${p.y} L${p.x + w / 2},${p.y} L${p.x},${p.y + h} Z`} fill={red ? art.pot : art.flowerAlt} />
            {red ? <Path d={starPath(p.x, p.y + h * 0.36, w * 0.24)} fill={art.leaf} /> : null}
          </G>
        );
      })}
    </G>
  );
}

/** A lotus flower, ~30 across at size 1, its base at (0, 0). */
function Lotus({ art, size = 1 }: { art: ArtPalette; size?: number }) {
  return (
    <G transform={`scale(${size})`}>
      <Path d="M0,0 C-10,-2 -16,-8 -15,-16 C-8,-14 -3,-9 0,-2 Z" fill={art.flower} opacity={0.85} />
      <Path d="M0,0 C10,-2 16,-8 15,-16 C8,-14 3,-9 0,-2 Z" fill={art.flower} opacity={0.85} />
      <Path d="M0,-1 C-8,-6 -9,-16 -4,-24 C0,-18 1,-10 0,-1 Z" fill={art.flower} />
      <Path d="M0,-1 C8,-6 9,-16 4,-24 C0,-18 -1,-10 0,-1 Z" fill={art.flower} />
      <Path d="M0,-2 C-4,-10 -3,-20 0,-27 C3,-20 4,-10 0,-2 Z" fill={art.vein} opacity={0.55} />
      <Path d="M0,-2 C-3,-10 -2,-19 0,-25 C2,-19 3,-10 0,-2 Z" fill={art.flower} />
      <Ellipse cx={0} cy={-3} rx={4} ry={1.6} fill={art.flowerAlt} />
    </G>
  );
}

/** A lotus bud on its stem, ~34 tall at size 1, the stem's foot at (0, 0). */
function LotusBud({ art, size = 1 }: { art: ArtPalette; size?: number }) {
  return (
    <G transform={`scale(${size})`}>
      <Path d="M0,0 C1,-8 -1,-16 0,-22" stroke={art.leafDeep} strokeWidth={1.6} fill="none" />
      <Path d="M0,-21 C-6,-24 -6,-31 0,-36 C6,-31 6,-24 0,-21 Z" fill={art.flower} />
      <Path d="M0,-22 C-2,-26 -2,-31 0,-35" stroke={art.vein} strokeWidth={1} fill="none" opacity={0.5} />
    </G>
  );
}

/** A round lotus leaf lying on the water, ~2r wide, centred on (0, 0). */
function LotusPad({ r, art }: { r: number; art: ArtPalette }) {
  return (
    <G>
      <Path d={`M0,0 L${r * 0.9},${-r * 0.14} A${r},${r * 0.34} 0 1 1 ${r * 0.9},${r * 0.14} Z`} fill={art.moss} />
      <Path d={`M0,0 L${-r * 0.8},${-r * 0.1} M0,0 L${-r * 0.3},${-r * 0.3} M0,0 L${-r * 0.4},${r * 0.28}`} stroke={art.leafDeep} strokeWidth={0.8} opacity={0.4} />
    </G>
  );
}

/** A dove in flight, ~20 across, centred on (0, 0), flying right. */
function Dove({ art }: { art: ArtPalette }) {
  return (
    <G>
      <Path d="M-8,1 C-4,-2 3,-2 7,0 L10,-1 L8,1.5 C4,4 -3,4 -8,1 Z" fill={art.vein} />
      <Path d="M-2,0 C-5,-6 -3,-10 1,-11 C1,-6 2,-3 3,0 Z" fill={art.vein} />
      <Path d="M-8,1 L-11,-1 L-11,3 Z" fill={art.vein} />
      <Circle cx={7} cy={-0.4} r={0.7} fill={art.stem} />
    </G>
  );
}

/** A firework burst, radius r, centred on (0, 0): rays and sparks in gold and pink. */
function Burst({ r, art, tint }: { r: number; art: ArtPalette; tint: string }) {
  const rays = 12;
  return (
    <G>
      {Array.from({ length: rays }, (_, index) => {
        const a = (index * Math.PI * 2) / rays;
        const x0 = Math.cos(a) * r * 0.35;
        const y0 = Math.sin(a) * r * 0.35;
        const x1 = Math.cos(a) * r * 0.85;
        const y1 = Math.sin(a) * r * 0.85;
        return (
          <G key={index}>
            <Path d={`M${x0},${y0} L${x1},${y1}`} stroke={index % 2 === 0 ? tint : art.flowerAlt} strokeWidth={1.4} strokeLinecap="round" />
            <Circle cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={1.4} fill={index % 2 === 0 ? art.flowerCenter : tint} />
          </G>
        );
      })}
      <Circle cx={0} cy={0} r={r * 0.14} fill={art.flowerCenter} opacity={0.8} />
    </G>
  );
}

/** A non la (conical hat), ~44 wide at size 1, its brim's middle at (0, 0). */
function NonLa({ art, size = 1 }: { art: ArtPalette; size?: number }) {
  return (
    <G transform={`scale(${size})`}>
      <Path d="M-22,0 Q0,-30 0,-30 Q0,-30 22,0 Q0,6 -22,0 Z" fill={art.ground} />
      <Path d="M-22,0 Q0,6 22,0" stroke={art.stem} strokeWidth={1.2} fill="none" opacity={0.6} />
      {[0.3, 0.55, 0.8].map((t) => (
        <Path key={t} d={`M${-22 * t},${-30 * (1 - t)} Q0,${-30 * (1 - t) + 4 * t} ${22 * t},${-30 * (1 - t)}`} stroke={art.stem} strokeWidth={0.8} fill="none" opacity={0.35} />
      ))}
      <Path d="M-10,-2 Q-12,6 -6,10 M10,-2 Q12,6 6,10" stroke={art.pot} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </G>
  );
}

/** Four-pointed sparkle, ~12 across at size 1, centred on (0, 0). */
function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 Q0.9,-0.9 6,0 Q0.9,0.9 0,6 Q-0.9,0.9 -6,0 Q-0.9,-0.9 0,-6 Z" fill={color} transform={`scale(${size})`} />;
}

/** Rice terraces: n stepped curves across the width from y, each `step` lower. */
function terraces(width: number, y: number, n: number, step: number) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const yy = y + i * step;
    d += `M-10,${yy + 6} C${width * 0.25},${yy - 4} ${width * 0.55},${yy + 8} ${width + 10},${yy - 2} `;
  }
  return d;
}

/** Sparkles that twinkle [x from the right edge, y, size]. */
const HERO_SPARKLES: [number, number, number][] = [
  [60, 64, 0.6],
  [12, 120, 0.5],
  [108, 226, 0.55],
  [200, 44, 0.45]
];
/** The night's fireworks [x from the right edge, y, radius, phase, duration]: they burst again and again. */
const FIREWORKS: [number, number, number, number, number][] = [
  [178, 38, 22, 0.62, 2900],
  [118, 50, 16, 0.38, 3300],
  [22, 150, 18, 0.8, 3100]
];

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  const poleX = width - 36;
  const flagW = 30;
  const flagY = 74;
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="natdayHeroGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={dark ? 0.12 : 0.2} />
          <Stop offset="1" stopColor={art.flowerCenter} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="natdayHeroWater" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.ground} stopOpacity={0} />
          <Stop offset="0.3" stopColor={art.ground} stopOpacity={dark ? 0.35 : 0.28} />
          <Stop offset="1" stopColor={art.ground} stopOpacity={dark ? 0.5 : 0.4} />
        </LinearGradient>
      </Defs>
      <Circle cx={poleX + 10} cy={flagY} r={60} fill="url(#natdayHeroGlow)" />
      {/* Bunting across the gap in the top row. */}
      <Bunting x0={width - 206} x1={width - 84} y={12} sag={7} n={7} art={art} />
      <G opacity={art.heroOpacity}>
        {/* The pond, right of the footer line: lotus leaves, two flowers and a bud. */}
        <Path d={`M${width - 170},${height} C${width - 150},${height - 18} ${width - 60},${height - 22} ${width},${height - 20} L${width},${height} Z`} fill="url(#natdayHeroWater)" />
        {dark ? (
          <Path
            d={`M${width - 120},${height - 8} l14,0 M${width - 96},${height - 12} l10,0 M${width - 70},${height - 6} l16,0`}
            stroke={art.flowerAlt}
            strokeWidth={1.2}
            strokeLinecap="round"
            opacity={0.45}
          />
        ) : null}
        <G transform={place(width - 128, height - 8, 0, 1)}>
          <LotusPad r={14} art={art} />
        </G>
        <G transform={place(width - 64, height - 6, 0, 1)}>
          <LotusPad r={12} art={art} />
        </G>
        <G transform={place(width - 104, height - 6, 0, 0.95)}>
          <Lotus art={art} />
        </G>
        <G transform={place(width - 80, height - 10, 0, 0.7)}>
          <LotusBud art={art} />
        </G>
        <G transform={place(width - 146, height - 4, 0, 0.62)}>
          <Lotus art={art} />
        </G>
        <G transform={`translate(${poleX} ${height - 14})`}>
          <Pole length={height - 14 - (flagY - 12)} art={art} />
        </G>
      </G>
      {/* The flag flutters on its pole with animations on. */}
      <FlutteringPieces pieces={[{ x: poleX, y: flagY, size: flagW * 2 + 4, draw: <Flag w={flagW} art={art} /> }]} angle={7} duration={1400} />
      {dark ? (
        FIREWORKS.map(([fromRight, y, r, phase, duration], index) => (
          <RipplingPieces
            key={index}
            x={width - fromRight}
            y={y}
            size={Math.ceil(r * 2 + 6)}
            draw={<Burst r={r} art={art} tint={[art.flowerCenter, art.flower, art.vein][index]} />}
            phases={[phase]}
            duration={duration}
          />
        ))
      ) : (
        // Doves by day, in the gap between the amount and the chips.
        <GlidingPieces
          pieces={[
            { x: width * 0.58, y: 143, size: 24, draw: <Dove art={art} /> },
            { x: width * 0.84, y: 140, size: 24, draw: <Dove art={art} /> }
          ]}
          travel={width}
          duration={22000}
          wobble={4}
          seed={23}
        />
      )}
      <TwinklingPieces
        pieces={HERO_SPARKLES.map(([fromRight, y, s]) => ({ x: width - fromRight, y, size: Math.ceil(12 * s + 2), draw: <Sparkle color={art.flowerCenter} size={s} /> }))}
        min={0.25}
      />
    </MovingArt>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Bunting x0={width - 250} x1={width - 60} y={4} sag={6} n={9} art={art} size={0.85} />
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="natdayBackdropSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.4 : 0.55} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.3} fill="url(#natdayBackdropSky)" />
      {/* Rice terraces along the foot of the screen, and a faint lotus. */}
      <Path d={`M-10,${height} L-10,${height * 0.86} C${width * 0.3},${height * 0.82} ${width * 0.6},${height * 0.9} ${width + 10},${height * 0.84} L${width + 10},${height} Z`} fill={art.leafPale} />
      <Path d={terraces(width, height * 0.88, 4, height * 0.028)} stroke={art.ground} strokeWidth={2} fill="none" opacity={dark ? 0.6 : 0.8} />
      <G transform={place(width * 0.16, height * 0.97, 0, 3.2)}>
        <G opacity={0.9}>
          <Path d="M0,0 C-10,-2 -16,-8 -15,-16 C-8,-14 -3,-9 0,-2 Z M0,0 C10,-2 16,-8 15,-16 C8,-14 3,-9 0,-2 Z M0,-1 C-8,-6 -9,-16 -4,-24 C0,-18 1,-10 0,-1 Z M0,-1 C8,-6 9,-16 4,-24 C0,-18 -1,-10 0,-1 Z M0,-2 C-3,-10 -2,-19 0,-25 C2,-19 3,-10 0,-2 Z" fill={art.leafPale} />
        </G>
      </G>
    </Svg>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="natdayEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#natdayEmptyGlow)" />
      <NationalDayThing variant={variant} />
    </Svg>
  );
}

function NationalDayThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <Path d={terraces(120, 92, 3, 8)} stroke={art.moss} strokeWidth={3} fill="none" strokeLinecap="round" />
        <G transform={place(60, 72, -6, 1.3)}>
          <NonLa art={art} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G>
        <Bunting x0={14} x1={106} y={26} sag={8} n={6} art={art} />
        <G transform={place(60, 72, -8, 2.6)}>
          <Dove art={art} />
        </G>
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={60} cy={104} rx={46} ry={7} fill={art.ground} />
      <G transform={place(38, 104, 0, 1)}>
        <LotusPad r={18} art={art} />
      </G>
      <G transform={place(62, 102, 0, 2.1)}>
        <Lotus art={art} />
      </G>
      <G transform={place(90, 104, 0, 1.1)}>
        <LotusBud art={art} />
      </G>
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="natdayAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#natdayAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <G transform="translate(20 58)">
          <Pole length={44} art={art} />
        </G>
        <G transform="translate(20 24)">
          <Flag w={30} art={art} />
        </G>
        <G transform={place(44, 62, 0, 0.8)}>
          <Lotus art={art} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 20, 0, 0.68)}>
        <Lotus art={art} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Bunting x0={width - 190} x1={width - 10} y={3} sag={5} n={8} art={art} size={0.75} />
      <G transform={place(width - 30, height - 1, 0, 0.6)}>
        <Lotus art={art} />
      </G>
    </Svg>
  );
}

export const nationalDayArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
