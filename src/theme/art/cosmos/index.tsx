import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../../ThemeProvider";
import type { ArtSizeProps, EmptyArtVariant, ThemeArtwork } from "../../types";
import { place } from "../jungle/primitives";
import { MovingArt, Part } from "../../ambience/movingArt";
import { Glints, ShootingStar } from "../../ambience/scenes";
import { seeded } from "../../ambience/engine";

/**
 * Cosmic Voyage artwork. Palette mapping (ArtPalette):
 * leaf / leafDeep = planet body and shade, frond = planet glow, flowerAlt = planet ring and moon,
 * flowerCenter = star glow, vein = starlight, fern / moss = pink and blue nebula,
 * leafPale = faint backdrop, ground = moon surface, stem = metal (rocket, satellite),
 * pot / potShade = rocket red, flower = accent planet, leafLight = star flourish on icons.
 */

/** Same stars on every render: a small seeded generator. */
function seededStars(count: number, seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  return Array.from({ length: count }, () => ({ x: next(), y: next(), r: next() }));
}

function Sparkle({ color, size = 1 }: { color: string; size?: number }) {
  return (
    <Path
      d="M0,-6 C0.5,-2 2,-0.5 6,0 C2,0.5 0.5,2 0,6 C-0.5,2 -2,0.5 -6,0 C-2,-0.5 -0.5,-2 0,-6 Z"
      fill={color}
      transform={`scale(${size})`}
    />
  );
}

/** Star dots and a few sparkles scattered over an area. */
function StarField({
  x = 0,
  y = 0,
  width,
  height,
  count,
  seed,
  sparkles = 3,
  opacity = 1,
  onDark
}: {
  x?: number;
  y?: number;
  width: number;
  height: number;
  count: number;
  seed: number;
  sparkles?: number;
  opacity?: number;
  /** Drawn on a dark surface (the hero card) even in light mode. */
  onDark?: boolean;
}) {
  const { art, dark } = useTheme();
  const stars = seededStars(count, seed);
  const night = dark || onDark;
  const dot = night ? art.vein : art.leaf;
  const glint = night ? art.flowerCenter : art.leafLight;
  return (
    <G opacity={opacity}>
      {stars.map((star, index) =>
        index < sparkles ? (
          <G key={index} transform={place(x + star.x * width, y + star.y * height, 0, 0.35 + star.r * 0.35)}>
            <Sparkle color={glint} />
          </G>
        ) : (
          <Circle key={index} cx={x + star.x * width} cy={y + star.y * height} r={0.6 + star.r * 0.9} fill={dot} opacity={0.35 + star.r * 0.5} />
        )
      )}
    </G>
  );
}

/** Ringed planet of radius r, centered on (0, 0). `id` names its gradient (must be unique per screen). */
function Planet({ r, id, ring = true, tilt = -16, body, glow }: { r: number; id: string; ring?: boolean; tilt?: number; body?: string; glow?: string }) {
  const { art } = useTheme();
  const R = r * 1.75;
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="34%" cy="30%" r="78%">
          <Stop offset="0" stopColor={glow ?? art.frond} />
          <Stop offset="1" stopColor={body ?? art.leaf} />
        </RadialGradient>
        <ClipPath id={`${id}Clip`}>
          <Circle cx={0} cy={0} r={r} />
        </ClipPath>
      </Defs>
      {ring ? (
        <Path d={`M${-R},0 A${R},${R * 0.3} 0 0 1 ${R},0`} stroke={art.flowerAlt} strokeWidth={r * 0.16} fill="none" transform={`rotate(${tilt})`} opacity={0.85} />
      ) : null}
      <Circle cx={0} cy={0} r={r} fill={`url(#${id})`} />
      <G clipPath={`url(#${id}Clip)`}>
        <Path
          d={`M${-r},${-r * 0.25} Q0,${r * 0.05} ${r},${-r * 0.4} M${-r},${r * 0.3} Q0,${r * 0.55} ${r},${r * 0.18}`}
          stroke={art.leafDeep}
          strokeWidth={r * 0.13}
          fill="none"
          opacity={0.22}
        />
      </G>
      {ring ? (
        <Path d={`M${R},0 A${R},${R * 0.3} 0 0 1 ${-R},0`} stroke={art.flowerAlt} strokeWidth={r * 0.16} fill="none" transform={`rotate(${tilt})`} />
      ) : null}
    </G>
  );
}

/** Crescent moon of radius r, centered on (0, 0). */
function Crescent({ r, color }: { r: number; color: string }) {
  return <Path d={`M0,${-r} A${r},${r} 0 0 0 0,${r} A${r * 0.6},${r} 0 0 1 0,${-r} Z`} fill={color} />;
}

/** Comet streaking down-left, head at (0, 0). */
function Comet({ head, tail, length = 40 }: { head: string; tail: string; length?: number }) {
  return (
    <G transform="rotate(-28)">
      <Path d={`M0,-2.2 L${length},-0.4 L${length},0.4 L0,2.2 Z`} fill={tail} opacity={0.45} />
      <Circle cx={0} cy={0} r={2.6} fill={head} />
    </G>
  );
}

/** Little rocket, ~76 tall including its flame, base of the body at (0, 0). */
function Rocket({ body, nose, window, metal, flame, flameCore }: { body: string; nose: string; window: string; metal: string; flame: string; flameCore: string }) {
  return (
    <G>
      <Path d="M-7,-2 Q0,22 7,-2 Z" fill={flame} />
      <Path d="M-3.6,-2 Q0,11 3.6,-2 Z" fill={flameCore} />
      <Path d="M-10,-22 L-19,-4 L-19,2 L-10,-6 Z M10,-22 L19,-4 L19,2 L10,-6 Z" fill={nose} />
      <Path d="M0,-62 C11,-52 13,-32 10,-4 H-10 C-13,-32 -11,-52 0,-62 Z" fill={body} />
      <Path d="M0,-62 C6,-56 8.6,-50 9.6,-45 H-9.6 C-8.6,-50 -6,-56 0,-62 Z" fill={nose} />
      <Rect x={-10.5} y={-8} width={21} height={4} rx={1} fill={metal} />
      <Circle cx={0} cy={-31} r={6} fill={window} stroke={metal} strokeWidth={2.4} />
      <Path d="M-2.6,-33.4 A3.6,3.6 0 0 1 1.4,-35" stroke="#FFFFFF" strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.7} />
      <Path d="M0,-4 V-16" stroke={nose} strokeWidth={2.4} strokeLinecap="round" />
    </G>
  );
}

/** Satellite with two solar panels and a dish sending a signal, centered on (0, 0). */
function Satellite({ body, panel, line, signal }: { body: string; panel: string; line: string; signal: string }) {
  return (
    <G transform="rotate(-20)">
      <Path d="M-10,0 H-30 M10,0 H30" stroke={line} strokeWidth={1.6} />
      {[-38, 14].map((x) => (
        <G key={x}>
          <Rect x={x} y={-7} width={24} height={14} rx={1.4} fill={panel} />
          <Path d={`M${x + 8},-7 V7 M${x + 16},-7 V7 M${x},0 H${x + 24}`} stroke={line} strokeWidth={0.8} opacity={0.6} />
        </G>
      ))}
      <Rect x={-9} y={-9} width={18} height={18} rx={3} fill={body} />
      <Path d="M-9,-3 H9" stroke={line} strokeWidth={1} opacity={0.5} />
      <Path d="M-6,-9 Q0,-19 6,-9 Z" fill={body} stroke={line} strokeWidth={1} />
      <Path d="M0,-14 L0,-20" stroke={line} strokeWidth={1.2} strokeLinecap="round" />
      <Circle cx={0} cy={-21} r={1.6} fill={signal} />
      <Path d="M5,-26 A8,8 0 0 1 9,-20 M8,-31 A14,14 0 0 1 15,-20" stroke={signal} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** Soft nebula cloud: a stack of blurred-looking radial blobs. */
function Nebula({ id, x, y, rx, ry, color, opacity = 1 }: { id: string; x: number; y: number; rx: number; ry: number; color: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.9} />
          <Stop offset="0.55" stopColor={color} stopOpacity={0.35} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill={`url(#${id})`} />
      <Ellipse cx={x + rx * 0.45} cy={y - ry * 0.3} rx={rx * 0.6} ry={ry * 0.7} fill={`url(#${id})`} />
    </G>
  );
}

function HeaderArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <StarField x={width - 260} y={4} width={250} height={height - 8} count={18} seed={7} sparkles={2} opacity={0.85} />
      <Glints spots={twinkleSpots(width - 260, 4, 250, height - 8, 4, 7)} color={dark ? art.flowerCenter : art.leafLight} star />
      <Part motion={{ kind: "shoot", dx: -90, dy: 48, flight: 1200, pause: 6500, delay: 1500 }}>
        <G transform={place(width - 228, 14, 0, 1)}>
          <Comet head={art.flowerCenter} tail={art.flowerCenter} length={30} />
        </G>
      </Part>
      <Part motion={{ kind: "drift", dy: -3, duration: 3000 }}>
        <G transform={place(width - 140, 30, 0, 1)}>
          <Planet r={11} id="cosmosHeaderPlanet" />
        </G>
      </Part>
      <Part motion={{ kind: "drift", dx: 3, dy: 2, duration: 2600, delay: 600 }}>
        <G transform={place(width - 174, 46, 0, 1)}>
          <Planet r={4} id="cosmosHeaderMoon" ring={false} body={art.fern} glow={art.flowerCenter} />
        </G>
      </Part>
    </MovingArt>
  );
}

function BackdropArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={art.backdropOpacity}>
      <Nebula id="cosmosBackdropNebula" x={width * 0.85} y={height * 0.72} rx={width * 0.5} ry={height * 0.16} color={art.leafPale} />
      <StarField width={width} height={height} count={46} seed={42} sparkles={4} opacity={0.4} />
      <Circle cx={width * 0.08} cy={height * 0.98} r={width * 0.34} fill={art.leafPale} />
      <Path
        d={`M${-width * 0.4},${height * 0.98 + width * 0.06} A${width * 0.62},${width * 0.14} 0 0 1 ${width * 0.56},${height * 0.98 - width * 0.12}`}
        stroke={art.leafPale}
        strokeWidth={6}
        fill="none"
      />
    </Svg>
  );
}

function HeroArt({ width, height }: ArtSizeProps) {
  const { art } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <G opacity={art.heroOpacity}>
        <Nebula id="cosmosHeroPink" x={width * 0.78} y={height * 0.7} rx={width * 0.34} ry={height * 0.36} color={art.fern} opacity={0.55} />
        <Nebula id="cosmosHeroBlue" x={width * 0.45} y={height * 0.95} rx={width * 0.4} ry={height * 0.3} color={art.moss} opacity={0.5} />
        <StarField x={width * 0.3} y={6} width={width * 0.68} height={height - 12} count={26} seed={19} sparkles={3} onDark />
      </G>
      <Glints spots={twinkleSpots(width * 0.3, 6, width * 0.68, height - 12, 6, 19)} color={art.flowerCenter} star />
      <ShootingStar x={width * 0.72} y={6} dx={-width * 0.42} dy={56} color={art.vein} />
      <Part motion={{ kind: "drift", dy: -5, duration: 3400 }}>
        <G transform={place(width - 62, height * 0.36, 0, 1)}>
          <Planet r={24} id="cosmosHeroPlanet" />
        </G>
      </Part>
      <Part motion={{ kind: "pulse", x: width - 120, y: height * 0.2, scale: 1.12, dim: 0.6, duration: 2600 }}>
        <G transform={place(width - 120, height * 0.2, 0, 1)}>
          <Crescent r={7} color={art.flowerAlt} />
        </G>
      </Part>
    </MovingArt>
  );
}

/** Spots [x, y, size] for twinkling stars inside a star field's box. */
function twinkleSpots(x: number, y: number, width: number, height: number, count: number, seed: number): [number, number, number][] {
  const random = seeded(seed * 31 + 5);
  return Array.from({ length: count }, () => [x + random() * width, y + random() * height, 6 + random() * 5]);
}

function EmptyArt({ size, variant = "generic" }: { size: number; variant?: EmptyArtVariant }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Defs>
        <RadialGradient id="cosmosEmptyGlow" cx="50%" cy="52%" r="50%">
          <Stop offset="0" stopColor={art.leafPale} stopOpacity={0.95} />
          <Stop offset="1" stopColor={art.leafPale} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={60} r={56} fill="url(#cosmosEmptyGlow)" />
      <Ellipse cx={60} cy={64} rx={50} ry={18} stroke={art.leaf} strokeWidth={1} strokeDasharray="2 4" fill="none" opacity={0.45} transform="rotate(-12 60 64)" />
      <StarField x={10} y={8} width={100} height={100} count={14} seed={3} sparkles={3} />
      <SpaceThing variant={variant} />
    </Svg>
  );
}

function SpaceThing({ variant }: { variant: EmptyArtVariant }) {
  const { art } = useTheme();
  if (variant === "planning" || variant === "debts") {
    return (
      <G transform={place(58, 90, 18, 0.9)}>
        <Rocket body={art.vein} nose={art.pot} window={art.moss} metal={art.stem} flame={art.flowerAlt} flameCore={art.flowerCenter} />
      </G>
    );
  }
  if (variant === "notes" || variant === "notifications") {
    return (
      <G transform={place(58, 64, 0, 1.05)}>
        <Satellite body={art.stem} panel={art.moss} line={art.leafDeep} signal={art.flowerAlt} />
      </G>
    );
  }
  if (variant === "ledger") {
    return (
      <G transform={place(60, 62, 0, 1)}>
        <Planet r={22} id="cosmosEmptyPlanet" />
      </G>
    );
  }
  return (
    <G>
      <G transform={place(56, 62, -20, 1)}>
        <Crescent r={24} color={art.flowerAlt} />
      </G>
      <G transform={place(82, 40, 0, 1)}>
        <Planet r={7} id="cosmosEmptyMoon" ring={false} />
      </G>
    </G>
  );
}

function Avatar({ size }: { size: number }) {
  const { art, colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" pointerEvents="none">
      <Defs>
        <ClipPath id="cosmosAvatarClip">
          <Circle cx={32} cy={32} r={31} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#cosmosAvatarClip)">
        <Circle cx={32} cy={32} r={31} fill={colors.heroStart} />
        <Nebula id="cosmosAvatarNebula" x={20} y={48} rx={30} ry={18} color={art.fern} opacity={0.6} />
        {[
          [12, 16, 0.8],
          [52, 50, 0.6],
          [48, 12, 0.5],
          [16, 44, 0.5]
        ].map(([x, y, r]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.8} />
        ))}
        <G transform={place(33, 33, 0, 1)}>
          <Planet r={12} id="cosmosAvatarPlanet" />
        </G>
      </G>
      <Circle cx={32} cy={32} r={30.4} stroke={art.leaf} strokeWidth={1.2} fill="none" opacity={0.7} />
    </Svg>
  );
}

function SectionOrnament({ size }: { size: number }) {
  const { art } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      <G transform={place(11, 13, 0, 1.25)}>
        <Sparkle color={art.leafLight} />
      </G>
      <Circle cx={20} cy={5} r={1.4} fill={art.leaf} />
      <Circle cx={4} cy={21} r={1} fill={art.leaf} opacity={0.7} />
    </Svg>
  );
}

function PageHeaderArt({ width, height }: ArtSizeProps) {
  const { art, dark } = useTheme();
  return (
    <MovingArt width={width} height={height}>
      <StarField x={width - 190} y={4} width={180} height={height - 8} count={12} seed={11} sparkles={2} opacity={0.8} />
      <Glints spots={twinkleSpots(width - 190, 4, 180, height - 8, 3, 11)} color={dark ? art.flowerCenter : art.leafLight} star />
      <Part motion={{ kind: "drift", dy: -3, duration: 3000 }}>
        <G transform={place(width - 96, 26, 0, 1)}>
          <Planet r={8} id="cosmosPagePlanet" />
        </G>
      </Part>
    </MovingArt>
  );
}

export const cosmosArtwork: ThemeArtwork = { HeaderArt, BackdropArt, HeroArt, EmptyArt, Avatar, SectionOrnament, PageHeaderArt };
