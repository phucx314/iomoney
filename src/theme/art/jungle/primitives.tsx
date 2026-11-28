import { Circle, Ellipse, G, Line, Path } from "react-native-svg";

/**
 * Botanical building blocks for the jungle theme. Every primitive is drawn
 * with its anchor (stem base / flower center) at (0, 0), growing towards -y,
 * so compositions can place it with `translate(x y) rotate(deg) scale(s)`.
 */

type Point = { x: number; y: number };

export function place(x: number, y: number, rotate = 0, scale = 1) {
  return `translate(${x} ${y}) rotate(${rotate}) scale(${scale})`;
}

const MONSTERA_BLADE =
  "M50,84 Q46,95 38.1,94.4 A46,46 0 0 1 20.4,85.2 L40,76 L15.8,80.8 A46,46 0 0 1 6.8,65.7 L38,60 L5,59.6 " +
  "A46,46 0 0 1 4.7,42 L38,45 L6.3,35.8 A46,46 0 0 1 14.8,20.4 L41,30 L19.2,15.8 A46,46 0 0 1 50,4 " +
  "A46,46 0 0 1 80.8,15.8 L59,30 L85.2,20.4 A46,46 0 0 1 93.7,35.8 L62,45 L95.3,42 A46,46 0 0 1 95,59.6 " +
  "L62,60 L93.2,65.7 A46,46 0 0 1 84.2,80.8 L60,76 L79.6,85.2 A46,46 0 0 1 61.9,94.4 Q54,95 50,84 Z " +
  "M41.6,66 a2.2,4.6 0 1 0 4.4,0 a2.2,4.6 0 1 0 -4.4,0 Z " +
  "M54,52 a2,4.2 0 1 0 4,0 a2,4.2 0 1 0 -4,0 Z " +
  "M42.4,38 a1.9,3.8 0 1 0 3.8,0 a1.9,3.8 0 1 0 -3.8,0 Z";

const MONSTERA_VEINS =
  "M50,86 L50,9 M50,79 Q40,84 28,90 M50,79 Q60,84 72,90 M50,64 Q30,66 11,73 M50,64 Q70,66 89,73 " +
  "M50,50 Q28,49 6,51 M50,50 Q72,49 94,51 M50,35 Q30,30 11,28 M50,35 Q70,30 89,28 M50,20 Q42,12 34,8 M50,20 Q58,12 66,8";

/** Split-leaf monstera, ~128 units tall including the stem. */
export function MonsteraLeaf({
  color,
  veinColor,
  stemColor,
  opacity = 1,
  veins = true
}: {
  color: string;
  veinColor: string;
  stemColor?: string;
  opacity?: number;
  veins?: boolean;
}) {
  return (
    <G opacity={opacity}>
      <G transform="translate(-48 -128)">
        <Path d="M50,84 C50,100 49,112 48,128" stroke={stemColor ?? color} strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <Path d={MONSTERA_BLADE} fill={color} fillRule="evenodd" />
        {veins ? <Path d={MONSTERA_VEINS} stroke={veinColor} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.75} /> : null}
      </G>
    </G>
  );
}

function bezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
  };
}

function tangent(p0: Point, p1: Point, p2: Point, t: number): Point {
  const x = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const y = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function n(value: number) {
  return Math.round(value * 10) / 10;
}

type FrondOptions = {
  length: number;
  bend: number;
  count: number;
  leafletLength: number;
  leafletWidth: number;
  slant: number;
  droop: number;
  rounded?: boolean;
};

function buildFrond({ length, bend, count, leafletLength, leafletWidth, slant, droop, rounded }: FrondOptions) {
  const p0 = { x: 0, y: 0 };
  const p1 = { x: length * bend * 0.6, y: -length * 0.62 };
  const p2 = { x: length * bend, y: -length };
  const leaflets: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = 0.1 + (0.88 * i) / Math.max(1, count - 1);
    const base = bezier(p0, p1, p2, t);
    const dir = tangent(p0, p1, p2, t);
    const normal = { x: -dir.y, y: dir.x };
    const size = leafletLength * Math.sin(Math.PI * (0.18 + 0.78 * t)) * (1 - 0.35 * t);
    for (const side of [-1, 1]) {
      const d = {
        x: normal.x * side * Math.cos(slant) + dir.x * Math.sin(slant),
        y: normal.y * side * Math.cos(slant) + dir.y * Math.sin(slant)
      };
      const tip = { x: base.x + d.x * size, y: base.y + d.y * size + size * droop };
      const mid = { x: base.x + (tip.x - base.x) * 0.45, y: base.y + (tip.y - base.y) * 0.45 };
      const span = Math.hypot(tip.x - base.x, tip.y - base.y) || 1;
      const perp = { x: -(tip.y - base.y) / span, y: (tip.x - base.x) / span };
      const width = size * leafletWidth;
      const c1 = { x: mid.x + perp.x * width, y: mid.y + perp.y * width };
      const c2 = { x: mid.x - perp.x * width, y: mid.y - perp.y * width };
      leaflets.push(
        rounded
          ? `M${n(base.x)},${n(base.y)} C${n(c1.x)},${n(c1.y)} ${n(tip.x + perp.x * width * 0.6)},${n(tip.y + perp.y * width * 0.6)} ${n(tip.x)},${n(tip.y)} C${n(tip.x - perp.x * width * 0.6)},${n(tip.y - perp.y * width * 0.6)} ${n(c2.x)},${n(c2.y)} ${n(base.x)},${n(base.y)} Z`
          : `M${n(base.x)},${n(base.y)} Q${n(c1.x)},${n(c1.y)} ${n(tip.x)},${n(tip.y)} Q${n(c2.x)},${n(c2.y)} ${n(base.x)},${n(base.y)} Z`
      );
    }
  }
  return {
    rachis: `M0,0 Q${n(p1.x)},${n(p1.y)} ${n(p2.x)},${n(p2.y)}`,
    leaflets: leaflets.join(" ")
  };
}

const PALM = buildFrond({ length: 130, bend: 0.42, count: 15, leafletLength: 62, leafletWidth: 0.11, slant: 0.62, droop: 0.22 });
const FERN = buildFrond({ length: 110, bend: 0.3, count: 17, leafletLength: 26, leafletWidth: 0.34, slant: 0.32, droop: 0.06, rounded: true });

/** Arching palm frond, ~130 units long. */
export function PalmFrond({ color, ribColor, opacity = 1 }: { color: string; ribColor?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d={PALM.leaflets} fill={color} />
      <Path d={PALM.rachis} stroke={ribColor ?? color} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** Fern frond with rounded pinnae and a curled tip, ~110 units long. */
export function FernFrond({ color, ribColor, opacity = 1 }: { color: string; ribColor?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d={FERN.leaflets} fill={color} />
      <Path d={FERN.rachis} stroke={ribColor ?? color} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <Path d="M33,-110 c4,-4 9,-2 9,3 c0,4 -4,6 -7,4" stroke={ribColor ?? color} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** Lance-shaped leaf with a midrib, ~48 units long. */
export function SimpleLeaf({ color, veinColor, opacity = 1 }: { color: string; veinColor?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Path d="M0,0 C-10,-12 -10,-34 0,-48 C10,-34 10,-12 0,0 Z" fill={color} />
      {veinColor ? <Path d="M0,-2 L0,-44" stroke={veinColor} strokeWidth={1.2} strokeLinecap="round" opacity={0.8} /> : null}
    </G>
  );
}

const HIBISCUS_PETAL = "M0,0 C-11,-5 -18,-19 -12,-28 C-7,-35 -1,-32 0,-28 C1,-32 7,-35 12,-28 C18,-19 11,-5 0,0 Z";

/** Five-petal hibiscus with a long stamen, radius ~30. */
export function Hibiscus({ petal, center, throat, opacity = 1 }: { petal: string; center: string; throat?: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path key={angle} d={HIBISCUS_PETAL} fill={petal} transform={`rotate(${angle})`} />
      ))}
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path
          key={`vein-${angle}`}
          d="M0,-3 L0,-18"
          stroke={throat ?? center}
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.55}
          transform={`rotate(${angle})`}
        />
      ))}
      <Circle r={6.5} fill={throat ?? center} opacity={0.85} />
      <Line x1={0} y1={0} x2={13} y2={-19} stroke={center} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={13} cy={-20} r={2.2} fill={center} />
      <Circle cx={10} cy={-21.5} r={1.5} fill={center} />
      <Circle cx={15.5} cy={-17.5} r={1.5} fill={center} />
    </G>
  );
}

const PLUMERIA_PETAL = "M0,0 C-8,-4 -12,-18 -6,-26 C-1,-31 7,-28 8,-20 C9,-10 5,-4 0,0 Z";

/** Frangipani with five pinwheel petals, radius ~26. */
export function Plumeria({ petal, center, opacity = 1 }: { petal: string; center: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path key={angle} d={PLUMERIA_PETAL} fill={petal} transform={`rotate(${angle})`} />
      ))}
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path key={`c-${angle}`} d="M0,0 C-3,-3 -4,-9 -2,-12 C0,-9 1,-4 0,0 Z" fill={center} transform={`rotate(${angle})`} />
      ))}
      <Circle r={3} fill={center} />
    </G>
  );
}

/** Small berry cluster, handy for filling gaps. */
export function Berries({ color, opacity = 1 }: { color: string; opacity?: number }) {
  return (
    <G opacity={opacity}>
      <Circle cx={0} cy={0} r={4} fill={color} />
      <Circle cx={7} cy={-3} r={3.2} fill={color} />
      <Circle cx={3} cy={-8} r={3.4} fill={color} />
    </G>
  );
}

/** Terracotta-style pot with rim, centered on x = 0, sitting on y = 0. */
export function Pot({ color, shade, width = 40 }: { color: string; shade: string; width?: number }) {
  const half = width / 2;
  const height = width * 0.62;
  return (
    <G>
      <Path d={`M${-half * 0.84},${-height} L${half * 0.84},${-height} L${half * 0.66},0 L${-half * 0.66},0 Z`} fill={color} />
      <Path d={`M${-half * 0.84},${-height} L${half * 0.84},${-height} L${half * 0.78},${-height * 0.62} L${-half * 0.78},${-height * 0.62} Z`} fill={shade} opacity={0.55} />
      <Path d={`M${-half},${-height - 7} L${half},${-height - 7} L${half},${-height} L${-half},${-height} Z`} fill={color} />
      <Ellipse cx={0} cy={-height - 7} rx={half} ry={2.2} fill={shade} opacity={0.6} />
    </G>
  );
}
