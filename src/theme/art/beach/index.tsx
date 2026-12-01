import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { PalmFrond, place } from "../jungle/primitives";
import { MovingArt } from "../../ambience/movingArt";
import { GlidingPieces, TwinklingPieces } from "../../ambience/scenes";

/** The card's gulls (sparkles at night): [share of width, y, size]. */
const HERO_SKY: [number, number, number][] = [
  [0.55, 26, 1],
  [0.63, 40, 0.7],
  [0.7, 18, 0.8]
];

/**
 * Summer Beach artwork. Palette mapping (ArtPalette):
 * leaf / leafDeep = palm fronds, frond = sky, stem = palm trunk, fern = shallow sea,
 * moss = deep sea, vein = wave foam, ground = sand, leafPale = faint backdrop,
 * flower = coral shell, flowerAlt = sun (moon at night), flowerCenter = sun glow,
 * pot / potShade = umbrella and bucket red, leafLight = shell flourish on icons.
 */

/** A band of sea whose top edge rolls in waves, from x0 to x1, filled down to `bottom`. */
function wavePath(x0: number, x1: number, y: number, amp: number, length: number, bottom: number) {
  let d = `M${x0},${bottom} L${x0},${y}`;
  for (let x = x0; x < x1; x += length) d += ` q${length / 4},${-amp} ${length / 2},0 t${length / 2},0`;
  return `${d} V${bottom} Z`;
}

/** Just the rolling top edge, for foam lines. */
function waveLine(x0: number, x1: number, y: number, amp: number, length: number) {
  let d = `M${x0},${y}`;
  for (let x = x0; x < x1; x += length) d += ` q${length / 4},${-amp} ${length / 2},0 t${length / 2},0`;
  return d;
}

/** Leaning coconut palm, ~120 units tall, anchored at the base of its trunk. */
function PalmTree({ trunk, frond, shade, nut, opacity = 1 }: { trunk: string; frond: string; shade: string; nut: string; opacity?: number }) {
  const crown = { x: 18, y: -112 };
  const trunkPath = "M0,0 C5,-40 3,-82 18,-112";
  return (
    <G opacity={opacity}>
      <Path d={trunkPath} stroke={trunk} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d={trunkPath} stroke={shade} strokeWidth={8} strokeDasharray="1.6 6" fill="none" opacity={0.35} />
      {[
        [-112, 0.42, shade],
        [-150, 0.36, frond],
        [-64, 0.44, frond],
        [-18, 0.4, shade],
        [34, 0.38, frond],
        [78, 0.34, shade]
      ].map(([angle, scale, color]) => (
        <G key={`${angle}`} transform={place(crown.x, crown.y, angle as number, scale as number)}>
          <PalmFrond color={color as string} />
        </G>
      ))}
      <Circle cx={crown.x - 3} cy={crown.y + 5} r={3.6} fill={nut} />
      <Circle cx={crown.x + 4} cy={crown.y + 6} r={3.6} fill={nut} />
      <Circle cx={crown.x + 0.5} cy={crown.y + 10} r={3.4} fill={nut} />
    </G>
  );
}

/** Scallop shell, ~34 units tall, hinge at (0, 0). */
function Scallop({ color, shade }: { color: string; shade: string }) {
  return (
    <G>
      <Path
        d="M0,0 L-16,-15 Q-19,-24 -13,-27 Q-11,-33 -5,-33 Q0,-38 5,-33 Q11,-33 13,-27 Q19,-24 16,-15 Z"
        fill={color}
      />
      <Path d="M0,-2 L-13,-25 M0,-2 L-5,-32 M0,-2 L5,-32 M0,-2 L13,-25" stroke={shade} strokeWidth={1.4} strokeLinecap="round" opacity={0.55} />
      <Path d="M-6,0 L6,0 L4,4 L-4,4 Z" fill={shade} opacity={0.8} />
    </G>
  );
}

/** Five-armed starfish, radius ~15, centered on (0, 0). */
function Starfish({ color, shade }: { color: string; shade: string }) {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = ((-90 + i * 36) * Math.PI) / 180;
    const r = i % 2 === 0 ? 15 : 6.5;
    points.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return (
    <G>
      <Path d={`M${points.join(" L")} Z`} fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = ((-90 + i * 72) * Math.PI) / 180;
        return [4, 8].map((r) => <Circle key={`${i}-${r}`} cx={Math.cos(angle) * r} cy={Math.sin(angle) * r} r={1} fill={shade} opacity={0.7} />);
      })}
    </G>
  );
}

/** Striped beach umbrella planted in the sand, ~70 units tall, base at (0, 0). */
function Umbrella({ canopy, stripe, pole }: { canopy: string; stripe: string; pole: string }) {
  return (
    <G>
      <Path d="M0,0 L7,-62" stroke={pole} strokeWidth={2.6} strokeLinecap="round" />
      <G transform={place(7, -62, 8, 1)}>
        <Path
          d="M-34,0 Q-30,-26 0,-28 Q30,-26 34,0 Q28,-5 22.6,0 Q17,-5 11.3,0 Q5.6,-5 0,0 Q-5.6,-5 -11.3,0 Q-17,-5 -22.6,0 Q-28,-5 -34,0 Z"
          fill={canopy}
        />
        <Path d="M0,-28 Q-9,-20 -11.3,0 Q-5.6,-5 0,0 Q-2,-16 0,-28 Z" fill={stripe} />
        <Path d="M0,-28 Q20,-23 22.6,0 Q17,-5 11.3,0 Q10,-18 0,-28 Z" fill={stripe} />
        <Path d="M0,-28 Q-26,-24 -34,0 Q-28,-5 -22.6,0 Q-20,-18 0,-28 Z" fill={stripe} opacity={0.55} />
        <Circle cx={0} cy={-29} r={2.4} fill={pole} />
      </G>
    </G>
  );
}

/** Message in a bottle lying on the sand, ~56 units long, resting on (0, 0). */
function Bottle({ glass, edge, cork, paper }: { glass: string; edge: string; cork: string; paper: string }) {
  return (
    <G transform="rotate(-14)">
      <Rect x={-26} y={-20} width={38} height={20} rx={8} fill={glass} opacity={0.6} stroke={edge} strokeWidth={1.4} />
      <Path d="M12,-15 L22,-13 L22,-7 L12,-5 Z" fill={glass} opacity={0.6} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
      <Rect x={22} y={-14} width={6} height={8} rx={1.6} fill={cork} />
      <Rect x={-18} y={-15} width={24} height={10} rx={2} fill={paper} transform="rotate(-6 -6 -10)" />
      <Path d="M-14,-11.5 H2 M-14,-8 H-2" stroke={edge} strokeWidth={1} strokeLinecap="round" opacity={0.6} transform="rotate(-6 -6 -10)" />
      <Path d="M-20,-16 Q-10,-19 2,-17" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.5} />
    </G>
  );
}

function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M0,-6 L1.2,-1.2 L6,0 L1.2,1.2 L0,6 L-1.2,1.2 L-6,0 L-1.2,-1.2 Z" fill={color} transform={`scale(${size})`} />;
}

function Gull({ color, size = 1 }: { color: string; size?: number }) {
  return <Path d="M-8,0 Q-4,-5 0,0 Q4,-5 8,0" stroke={color} strokeWidth={1.6 / size} strokeLinecap="round" fill="none" transform={`scale(${size})`} />;
}

/** Puffy cloud, ~44 wide, its flat base on (0, 0). */
function Cloud({ color, opacity = 1 }: { color: string; opacity?: number }) {
  return (
    <Path
      d="M-22,0 A8,8 0 0 1 -16,-11 A11,11 0 0 1 2,-15 A9,9 0 0 1 17,-9 A7,7 0 0 1 22,0 Z"
      fill={color}
      opacity={opacity}
    />
  );
}

/** Clouds by day only. */
function Clouds({ spots }: { spots: [number, number, number][] }) {
  const { dark } = useTheme();
  if (dark) return null;
  return (
    <G>
      {spots.map(([x, y, s]) => (
        <G key={`${x}-${y}`} transform={place(x, y, 0, s)}>
          <Cloud color="#FFFFFF" opacity={0.9} />
        </G>
      ))}
    </G>
  );
}

/** Sun with short rays by day, a full moon with stars by night. */
function SkyBody({ x, y, r }: { x: number; y: number; r: number }) {
  const { art, dark } = useTheme();
  if (dark) {
    return (
      <G>
        <Circle cx={x} cy={y} r={r * 1.7} fill={art.flowerCenter} opacity={0.12} />
        <Circle cx={x} cy={y} r={r} fill={art.flowerAlt} />
        <Circle cx={x - r * 0.3} cy={y - r * 0.2} r={r * 0.22} fill={art.flowerCenter} opacity={0.6} />
        <Circle cx={x + r * 0.35} cy={y + r * 0.3} r={r * 0.16} fill={art.flowerCenter} opacity={0.6} />
        <G transform={place(x - r * 2.6, y + r * 0.6, 0, 0.45)}>
          <Sparkle color={art.flowerCenter} />
        </G>
        <G transform={place(x - r * 1.4, y + r * 2, 0, 0.3)}>
          <Sparkle color={art.flowerCenter} />
        </G>
      </G>
    );
  }
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.7} fill={art.flowerCenter} opacity={0.35} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <Path
          key={angle}
          d={`M${x},${y - r * 1.35} L${x},${y - r * 1.75}`}
          stroke={art.flowerAlt}
          strokeWidth={1.6}
          strokeLinecap="round"
          transform={`rotate(${angle} ${x} ${y})`}
        />
      ))}
      <Circle cx={x} cy={y} r={r} fill={art.flowerAlt} />
    </G>
  );
}

/** Gulls by day, a few stars by night. */
function SkyLife({ spots, gullColor }: { spots: [number, number, number][]; gullColor?: string }) {
  const { art, colors, dark } = useTheme();
  return (
    <G>
      {spots.map(([x, y, s]) => (
        <G key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          {dark ? <Sparkle color={art.flowerCenter} size={s * 0.5} /> : <Gull color={gullColor ?? colors.muted} size={s} />}
        </G>
      ))}
    </G>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  const x0 = width - 240;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="beachHeaderSea" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.fern} stopOpacity={0} />
          <Stop offset="0.45" stopColor={art.fern} stopOpacity={0.45} />
          <Stop offset="1" stopColor={art.fern} stopOpacity={0.6} />
        </LinearGradient>
      </Defs>
      <Clouds spots={[[width - 218, 30, 0.55]]} />
      <SkyBody x={width - 150} y={19} r={8} />
      <SkyLife
        spots={[
          [width - 196, 22, 0.8],
          [width - 182, 14, 0.6]
        ]}
      />
      <Path d={wavePath(x0, width, height - 9, 2.4, 20, height)} fill="url(#beachHeaderSea)" />
      <G transform={`translate(${width - 6} ${height + 8}) scale(-0.46 0.46)`}>
        <PalmTree trunk={art.stem} frond={art.leaf} shade={art.leafDeep} nut={art.potShade} opacity={0.92} />
      </G>
    </Svg>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Defs>
        <LinearGradient id="beachBackdropSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={art.frond} stopOpacity={dark ? 0.35 : 0.55} />
          <Stop offset="1" stopColor={art.frond} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.32} fill="url(#beachBackdropSky)" />
      <Path d={wavePath(-10, width + 10, height * 0.84, 6, 48, height)} fill={art.leafPale} />
      <Path d={wavePath(-34, width + 10, height * 0.885, 4, 40, height)} fill={art.fern} opacity={0.35} />
      <Path d={waveLine(-34, width + 10, height * 0.885 + 6, 2.4, 40)} stroke={art.vein} strokeWidth={2} fill="none" opacity={0.7} />
      <Path d={`M0,${height * 0.93} C${width * 0.3},${height * 0.91} ${width * 0.6},${height * 0.94} ${width},${height * 0.915} V${height} H0 Z`} fill={art.ground} opacity={0.85} />
      <G transform={place(width * 0.12, height * 0.95, -2, 1.25)}>
        <PalmTree trunk={art.leafPale} frond={art.leafPale} shade={art.leafPale} nut={art.leafPale} opacity={0.8} />
      </G>
      <G transform={place(width * 0.82, height * 0.965, -18, 0.9)}>
        <Starfish color={art.flower} shade={art.potShade} />
      </G>
    </Svg>
  );
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <Defs>
        <RadialGradient id="beachHeroSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={art.flowerCenter} stopOpacity={1} />
          <Stop offset="1" stopColor={art.flowerAlt} stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <G opacity={art.heroOpacity}>
        {/* Kept below the card's footer line ("N records in this period") so the foam never crosses text. */}
        <Path d={wavePath(-10, width + 10, height * 0.84, 5, 54, height)} fill={art.fern} opacity={0.3} />
        <Path d={wavePath(-30, width + 10, height - 14, 3, 46, height)} fill={art.moss} opacity={0.6} />
        <Path d={waveLine(-30, width + 10, height - 11, 1.6, 46)} stroke={art.vein} strokeWidth={1.4} fill="none" opacity={0.55} />
        <Path d={`M${width - 150},${height} C${width - 110},${height - 16} ${width - 60},${height - 22} ${width},${height - 26} V${height} Z`} fill={art.ground} />
      </G>
      {/* Sun by day; at night the header's full moon (craters, soft glow). */}
      {dark ? (
        <G>
          <Circle cx={width - 70} cy={height * 0.3} r={40} fill={art.flowerCenter} opacity={0.08} />
          <Circle cx={width - 70} cy={height * 0.3} r={24} fill={art.flowerAlt} />
          <Circle cx={width - 70 - 24 * 0.3} cy={height * 0.3 - 24 * 0.2} r={24 * 0.22} fill={art.flowerCenter} opacity={0.6} />
          <Circle cx={width - 70 + 24 * 0.35} cy={height * 0.3 + 24 * 0.3} r={24 * 0.16} fill={art.flowerCenter} opacity={0.6} />
        </G>
      ) : (
        <G>
          <Circle cx={width - 70} cy={height * 0.3} r={42} fill="#FFFFFF" opacity={0.2} />
          <Circle cx={width - 70} cy={height * 0.3} r={30} fill="url(#beachHeroSun)" />
        </G>
      )}
      <Clouds
        spots={[
          [width * 0.5, 34, 0.7],
          [width - 128, 66, 0.5]
        ]}
      />
      <G transform={`translate(${width - 22} ${height + 6}) scale(-0.86 0.86)`}>
        <PalmTree trunk={art.leafDeep} frond={art.leafDeep} shade={art.leaf} nut={art.leafDeep} opacity={0.9} />
      </G>
      {/* The sky's gulls by day (with animations on they glide slowly across), sparkles by night (they twinkle in place). */}
      {dark ? (
        <TwinklingPieces
          pieces={HERO_SKY.map(([fx, y, s]) => ({
            x: width * fx,
            y,
            size: Math.ceil(6 * s + 2),
            draw: <Sparkle color={art.flowerCenter} size={s * 0.5} />
          }))}
        />
      ) : (
        <GlidingPieces
          pieces={HERO_SKY.map(([fx, y, s]) => ({
            x: width * fx,
            y,
            size: Math.ceil(2 * (8 * s + 2)),
            draw: <Gull color="rgba(255, 255, 255, 0.85)" size={s} />
          }))}
          travel={width}
          duration={30000}
          wobble={3}
          seed={53}
        />
      )}
    </MovingArt>
  );
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="beachEmptyGlow" cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={56} fill="url(#beachEmptyGlow)" />
      <SkyBody x={92} y={26} r={7} />
      <Path d={wavePath(14, 106, 92, 2.4, 18, 104)} fill={art.fern} opacity={0.45} />
      <Ellipse cx={60} cy={106} rx={46} ry={8} fill={art.ground} />
      <BeachThing variant={variant} />
    </Svg>
  );
}

function BeachThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G>
        <Ellipse cx={66} cy={104} rx={18} ry={3} fill={art.moss} opacity={0.18} />
        <G transform={place(56, 104, 0, 1)}>
          <Umbrella canopy={art.pot} stripe={art.vein} pole={art.stem} />
        </G>
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G transform={place(60, 104, 0, 1)}>
        <Bottle glass={art.fern} edge={art.moss} cork={art.stem} paper={art.flowerCenter} />
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G>
        <G transform={place(54, 104, -8, 1.25)}>
          <Scallop color={art.flower} shade={art.potShade} />
        </G>
        <G transform={place(84, 100, 14, 0.62)}>
          <Starfish color={art.flowerAlt} shade={art.potShade} />
        </G>
      </G>
    );
  }
  return (
    <G transform={place(52, 104, 0, 0.66)}>
      <PalmTree trunk={art.stem} frond={art.leaf} shade={art.leafDeep} nut={art.potShade} />
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="beachAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#beachAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.accentSoft} />
        <Circle cx={40} cy={25} r={9} fill={art.flowerAlt} opacity={0.9} />
        <Path d={wavePath(0, 64, 38, 2, 16, 64)} fill={art.fern} opacity={0.75} />
        <Path d="M0,50 C18,45 40,48 64,45 V64 H0 Z" fill={art.ground} />
        <G transform="translate(22 56) scale(-0.32 0.32)">
          <PalmTree trunk={art.stem} frond={art.leaf} shade={art.leafDeep} nut={art.potShade} />
        </G>
      </G>
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(12, 21, 0, 0.52)}>
        <Scallop color={art.flower} shade={art.potShade} />
      </G>
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="beachPageSea" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={art.fern} stopOpacity={0} />
          <Stop offset="1" stopColor={art.fern} stopOpacity={0.5} />
        </LinearGradient>
      </Defs>
      <SkyBody x={width - 96} y={17} r={6} />
      <Path d={wavePath(width - 170, width, height - 8, 2, 18, height)} fill="url(#beachPageSea)" />
      <G transform={place(width - 30, height - 4, 14, 0.5)}>
        <Starfish color={art.flower} shade={art.potShade} />
      </G>
    </Svg>
  );
}

export const beachArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
