import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { withAlpha } from "../../color";
import { MovingArt, Part } from "../../ambience/movingArt";
import { FallingSnow } from "../../ambience/scenes";

/**
 * Noir & Gold artwork: art deco fans, marble veins and cut gems. Palette mapping (ArtPalette):
 * leaf = gold, frond = pale gold, leafDeep = ink black, vein = marble vein,
 * leafPale = faint marble backdrop, ground = marble plinth, fern = pearl / glass,
 * flower = ruby, flowerAlt = emerald, flowerCenter = champagne, stem = pewter,
 * pot / potShade = black lacquer, moss = bronze, leafLight = gold diamond on icons.
 */

function arc(r: number, from: number, to: number) {
  const a = (from * Math.PI) / 180;
  const b = (to * Math.PI) / 180;
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)} A${r},${r} 0 ${large} 1 ${(Math.cos(b) * r).toFixed(2)},${(Math.sin(b) * r).toFixed(2)}`;
}

/** Art deco sunburst: rings and rays spreading from (0, 0) between two angles (degrees, clockwise from +x). */
function DecoFan({
  r,
  from,
  to,
  color,
  rays = 9,
  rings = [0.32, 0.62, 1],
  width = 1.2,
  opacity = 1
}: {
  r: number;
  from: number;
  to: number;
  color: string;
  rays?: number;
  rings?: number[];
  width?: number;
  opacity?: number;
}) {
  const lines: string[] = [];
  for (let i = 0; i <= rays; i += 1) {
    const angle = ((from + ((to - from) * i) / rays) * Math.PI) / 180;
    const inner = r * rings[0];
    lines.push(
      `M${(Math.cos(angle) * inner).toFixed(2)},${(Math.sin(angle) * inner).toFixed(2)} L${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`
    );
  }
  return (
    <G opacity={opacity}>
      {rings.map((k) => (
        <Path key={k} d={arc(r * k, from, to)} stroke={color} strokeWidth={width} fill="none" />
      ))}
      <Path d={lines.join(" ")} stroke={color} strokeWidth={width * 0.7} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** Brilliant-cut gem, ~28 wide and ~27 tall, centered on (0, 0). */
function Gem({ color, light, edge }: { color: string; light: string; edge: string }) {
  return (
    <G>
      <Path d="M-14,-6 L-8,-13 L8,-13 L14,-6 L0,14 Z" fill={color} />
      <Path d="M-8,-13 L-4,-6 L0,-13 Z M0,-13 L4,-6 L8,-13 Z" fill={light} opacity={0.7} />
      <Path d="M-4,-6 L0,14 L4,-6 Z" fill={light} opacity={0.35} />
      <Path
        d="M-14,-6 L-8,-13 L8,-13 L14,-6 L0,14 Z M-14,-6 H14 M-8,-13 L-4,-6 L0,-13 L4,-6 L8,-13 M-4,-6 L0,14 L4,-6"
        stroke={edge}
        strokeWidth={1}
        strokeLinejoin="round"
        fill="none"
        opacity={0.8}
      />
    </G>
  );
}

function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 L1,-1 L6,0 L1,1 L0,6 L-1,1 L-6,0 L-1,-1 Z" fill={color} transform={`scale(${size})`} />;
}

/** Marble veining across a w x h area: a few long wandering veins with thin branches. */
function Marble({ width: w, height: h, color, opacity = 1 }: { width: number; height: number; color: string; opacity?: number }) {
  return (
    <G opacity={opacity} fill="none" stroke={color} strokeLinecap="round">
      <Path d={`M-10,${h * 0.16} C${w * 0.22},${h * 0.1} ${w * 0.3},${h * 0.3} ${w * 0.55},${h * 0.26} S${w * 0.86},${h * 0.38} ${w + 10},${h * 0.33}`} strokeWidth={1.4} />
      <Path d={`M${w * 0.34},${h * 0.27} C${w * 0.4},${h * 0.36} ${w * 0.32},${h * 0.44} ${w * 0.42},${h * 0.52}`} strokeWidth={0.7} />
      <Path d={`M${w * 0.72},${h * 0.31} C${w * 0.7},${h * 0.22} ${w * 0.8},${h * 0.18} ${w * 0.84},${h * 0.1}`} strokeWidth={0.7} />
      <Path d={`M-10,${h * 0.7} C${w * 0.2},${h * 0.62} ${w * 0.42},${h * 0.78} ${w * 0.62},${h * 0.66} S${w * 0.9},${h * 0.6} ${w + 10},${h * 0.72}`} strokeWidth={1.1} />
      <Path d={`M${w * 0.5},${h * 0.71} C${w * 0.56},${h * 0.8} ${w * 0.5},${h * 0.88} ${w * 0.6},${h * 0.95}`} strokeWidth={0.6} />
    </G>
  );
}

/** Hourglass in a gold frame, ~64 tall, base at (0, 0). */
function Hourglass({ frame, glass, sand }: { frame: string; glass: string; sand: string }) {
  return (
    <G transform="translate(0 -32)">
      <Path d="M-12,-26 H12 Q12,-12 2,-2 V2 Q12,12 12,26 H-12 Q-12,12 -2,2 V-2 Q-12,-12 -12,-26 Z" fill={glass} opacity={0.55} />
      <Path d="M-7,-14 H7 Q5,-8 0,-3 Q-5,-8 -7,-14 Z" fill={sand} />
      <Path d="M0,2 V20 M-10,25 Q0,14 10,25 Z" stroke={sand} strokeWidth={1} fill={sand} />
      <Path d="M-12,-26 H12 Q12,-12 2,-2 V2 Q12,12 12,26 H-12 Q-12,12 -2,2 V-2 Q-12,-12 -12,-26 Z" stroke={frame} strokeWidth={1} fill="none" opacity={0.8} />
      <Rect x={-17} y={-31} width={34} height={5} rx={1.2} fill={frame} />
      <Rect x={-17} y={26} width={34} height={5} rx={1.2} fill={frame} />
      <Path d="M-15,-26 V26 M15,-26 V26" stroke={frame} strokeWidth={2.2} />
    </G>
  );
}

/** Envelope closed with a wax seal, ~54 wide, resting on (0, 0). */
function SealedLetter({ paper, edge, wax, mark }: { paper: string; edge: string; wax: string; mark: string }) {
  return (
    <G transform="translate(0 -20) rotate(-6)">
      <Rect x={-27} y={-18} width={54} height={36} rx={2} fill={paper} stroke={edge} strokeWidth={1.2} />
      <Path d="M-27,-18 L0,4 L27,-18" stroke={edge} strokeWidth={1.2} fill="none" strokeLinejoin="round" />
      <Path d="M-27,18 L-8,-1 M27,18 L8,-1" stroke={edge} strokeWidth={0.8} opacity={0.5} />
      <Circle cx={0} cy={4} r={8} fill={wax} />
      <Circle cx={0} cy={4} r={5.6} stroke={mark} strokeWidth={0.8} fill="none" opacity={0.8} />
      <Path d="M0,0.6 L2.4,4 L0,7.4 L-2.4,4 Z" fill={mark} />
    </G>
  );
}

/** Gold ring with a gem, ~46 tall, base at (0, 0). */
function Ring({ band, gem, light, edge }: { band: string; gem: string; light: string; edge: string }) {
  return (
    <G transform="translate(0 -16)">
      <Circle cx={0} cy={0} r={14} stroke={band} strokeWidth={4.5} fill="none" />
      <Path d="M-9,-10 A14,14 0 0 1 9,-10" stroke={light} strokeWidth={1.4} fill="none" opacity={0.7} />
      <Path d="M-6,-16 L-3,-12 H3 L6,-16 Z" fill={band} />
      <G transform={place(0, -22, 0, 0.62)}>
        <Gem color={gem} light={light} edge={edge} />
      </G>
    </G>
  );
}

/** Stepped marble plinth, centered on x = 0, top at y = 0. */
function Plinth({ top, side, line }: { top: string; side: string; line: string }) {
  return (
    <G>
      <Rect x={-30} y={0} width={60} height={7} fill={top} />
      <Rect x={-36} y={7} width={72} height={6} fill={side} />
      <Path d="M-30,0 H30 M-36,7 H36" stroke={line} strokeWidth={1} />
    </G>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <G transform={`translate(${width - 118} ${height + 4})`}>
        <DecoFan r={96} from={-160} to={-20} color={art.leaf} rays={12} rings={[0.4, 0.58, 0.78, 1]} width={1} opacity={0.42} />
      </G>
      <Part motion={{ kind: "pulse", x: width - 196, y: 22, scale: 1.3, dim: 0.15, duration: 1900 }}>
        <G transform={place(width - 196, 22, 0, 0.55)}>
          <Sparkle color={art.leaf} />
        </G>
      </Part>
      <Part motion={{ kind: "pulse", x: width - 214, y: 38, scale: 1.3, dim: 0.15, duration: 2400, delay: 900 }}>
        <G transform={place(width - 214, 38, 0, 0.32)}>
          <Sparkle color={art.leaf} />
        </G>
      </Part>
    </MovingArt>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Marble width={width} height={height} color={art.vein} opacity={0.55} />
      <G transform={`translate(${width} ${height})`}>
        <DecoFan r={width * 0.62} from={180} to={270} color={art.leafPale} rays={10} rings={[0.3, 0.5, 0.7, 0.85, 1]} width={1.6} />
      </G>
    </Svg>
  );
}

/** Gold double frame on the overview card: [inset, stroke width, opacity]. */
const FRAME_INSETS: [number, number, number][] = [
  [7, 0.8, 0.4],
  [11, 0.5, 0.25]
];

/** The overview card (DashboardScreen `hero`) is rounded with `radius.xl`. */
function HeroArt({ width, height }: ArtSizeProps) {
  const { art, radius } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <LinearGradient id="luxuryHeroGold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={art.frond} />
          <Stop offset="1" stopColor={art.leaf} />
        </LinearGradient>
      </Defs>
      <G opacity={art.heroOpacity}>
        <Marble width={width} height={height} color={art.frond} opacity={0.08} />
        <G transform={`translate(${width - 4} ${height + 6})`}>
          <DecoFan r={Math.min(150, height * 0.95)} from={180} to={270} color={art.leaf} rays={11} rings={[0.26, 0.48, 0.7, 0.86, 1]} width={1} opacity={0.4} />
        </G>
        {FRAME_INSETS.map(([inset, strokeWidth, opacity]) => (
          <Rect
            key={inset}
            x={inset}
            y={inset}
            width={width - inset * 2}
            height={height - inset * 2}
            // Concentric with the card's corners: the card's radius minus the inset.
            rx={Math.max(0, radius.xl - inset)}
            stroke={art.leaf}
            strokeWidth={strokeWidth}
            fill="none"
            opacity={opacity}
          />
        ))}
      </G>
      <Part motion={{ kind: "pulse", x: width - 44, y: 40, scale: 1.06, dim: 0.8, duration: 2600 }}>
        <G transform={place(width - 44, 40, 0, 0.95)}>
          <Gem color="url(#luxuryHeroGold)" light={art.flowerCenter} edge={art.leafDeep} />
        </G>
      </Part>
      {[
        [width - 78, 24, 0.45],
        [width - 20, 70, 0.32]
      ].map(([x, y, s], index) => (
        <Part key={`${x}`} motion={{ kind: "pulse", x, y, scale: 1.35, dim: 0.15, duration: 1800 + index * 600, delay: index * 800 }}>
          <G transform={place(x, y, 0, s)}>
            <Sparkle color={art.frond} />
          </G>
        </Part>
      ))}
      <FallingSnow width={width} height={height} count={5} seed={67} color={withAlpha(art.leaf, 0.75)} flakeEvery={0} size={1.8} duration={12000} from={0.3} />
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="luxuryEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#luxuryEmptyGlow)" />
      <G transform="translate(60 96)">
        <DecoFan r={50} from={-180} to={0} color={art.leaf} rays={12} rings={[0.5, 0.75, 1]} width={0.9} opacity={0.4} />
      </G>
      <G transform="translate(60 96)">
        <Plinth top={art.ground} side={art.leaf} line={art.moss} />
      </G>
      <LuxuryPiece variant={variant} />
    </Svg>
  );
}

function LuxuryPiece({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G transform={place(60, 96, 0, 0.92)}>
        <Hourglass frame={art.leaf} glass={art.fern} sand={art.frond} />
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G transform={place(60, 94, 0, 1)}>
        <SealedLetter paper={art.fern} edge={art.moss} wax={art.flower} mark={art.frond} />
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={16} ry={2.4} fill={art.leafDeep} opacity={0.2} />
        <G transform={place(60, 76, 0, 1.25)}>
          <Gem color={art.flowerAlt} light={art.flowerCenter} edge={art.leafDeep} />
        </G>
      </G>
    );
  }
  return (
    <G transform={place(60, 96, 0, 1)}>
      <Ring band={art.leaf} gem={art.flower} light={art.flowerCenter} edge={art.leafDeep} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="luxuryAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#luxuryAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={art.pot} />
        <G transform="translate(32 54)">
          <DecoFan r={40} from={-180} to={0} color={art.leaf} rays={10} rings={[0.45, 0.7, 1]} width={1} opacity={0.55} />
        </G>
      </G>
      <Circle cx={32} cy={32} r={29.5} stroke={art.leaf} strokeWidth={1.4} fill="none" />
      <G transform={place(32, 33, 0, 0.9)}>
        <Gem color={art.leaf} light={art.flowerCenter} edge={art.leafDeep} />
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <Path d="M12,5 L17,12 L12,19 L7,12 Z" fill={art.leaf} />
      <Path d="M12,8.4 L14.6,12 L12,15.6 L9.4,12 Z" fill={art.frond} opacity={0.6} />
      <Path d="M1.5,12 H5 M19,12 H22.5" stroke={art.leaf} strokeWidth={1.2} strokeLinecap="round" />
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <G transform={`translate(${width - 80} ${height + 2})`}>
        <DecoFan r={70} from={-160} to={-20} color={art.leaf} rays={10} rings={[0.45, 0.72, 1]} width={0.9} opacity={0.38} />
      </G>
      <Part motion={{ kind: "pulse", x: width - 150, y: 20, scale: 1.3, dim: 0.15, duration: 2000 }}>
        <G transform={place(width - 150, 20, 0, 0.42)}>
          <Sparkle color={art.leaf} />
        </G>
      </Part>
    </MovingArt>
  );
}

export const luxuryArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
