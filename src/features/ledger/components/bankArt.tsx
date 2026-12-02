import { memo, ReactNode, useId } from "react";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { mixColor } from "../../../theme";

/**
 * Background drawings of the bank QR cards: one abstract motif per bank, drawn for this app
 * (no bank logos or artwork are copied). Drawn on a 320 x 440 canvas. The QR panel covers
 * the middle, so motifs live in the corners and along the edges.
 */

const W = 320;
const H = 440;

/** `alt` = the bank's second color, `light` / `dark` = tints of the card itself. */
type Ink = { alt: string; light: string; dark: string };
type Motif = (ink: Ink) => ReactNode;

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

function polar(cx: number, cy: number, r: number, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
}

function polygon(cx: number, cy: number, r: number, sides: number, turn = 0) {
  return `M${range(sides)
    .map((i) => polar(cx, cy, r, turn + (360 / sides) * i))
    .join(" L")} Z`;
}

/** Leaf or petal from (0,0) pointing up, `h` tall and `w` wide. */
const leaf = (w: number, h: number) => `M0,0 C${-w},${-h * 0.35} ${-w * 0.6},${-h * 0.85} 0,${-h} C${w * 0.6},${-h * 0.85} ${w},${-h * 0.35} 0,0 Z`;

/** Wavy band across the card, filled down to the bottom. */
function wave(y: number, rise: number) {
  return `M0,${y} C60,${y - rise} 110,${y - rise} 160,${y} S260,${y + rise} 320,${y} V440 H0 Z`;
}

const leaves: Motif = ({ alt, light, dark }) => (
  <>
    <G transform="translate(336 120) rotate(-62)">
      <Path d={leaf(52, 190)} fill={light} opacity={0.2} />
      <Path d="M0,0 V-180" stroke={light} strokeWidth={1.5} opacity={0.35} />
    </G>
    <G transform="translate(330 70) rotate(-28)">
      <Path d={leaf(34, 120)} fill={alt} opacity={0.4} />
    </G>
    <G transform="translate(-14 448) rotate(22)">
      <Path d={leaf(46, 210)} fill={dark} opacity={0.4} />
    </G>
    <G transform="translate(10 456) rotate(58)">
      <Path d={leaf(40, 170)} fill={light} opacity={0.14} />
    </G>
    <G transform="translate(338 450) rotate(-30)">
      <Path d={leaf(34, 130)} fill={alt} opacity={0.3} />
    </G>
  </>
);

const orbits: Motif = ({ alt, light, dark }) => (
  <>
    <Circle cx={300} cy={20} r={150} fill={dark} opacity={0.25} />
    {[58, 92, 126, 160].map((r) => (
      <Circle key={r} cx={300} cy={20} r={r} stroke={light} strokeWidth={1.5} fill="none" opacity={0.35} />
    ))}
    <Circle cx={300} cy={20} r={30} fill={light} opacity={0.3} />
    <Circle cx={250} cy={49} r={7} fill={alt} />
    <Circle cx={268} cy={103} r={4.5} fill={light} opacity={0.9} />
    {[70, 104, 138].map((r) => (
      <Circle key={r} cx={0} cy={440} r={r} stroke={light} strokeWidth={1.5} fill="none" opacity={0.22} />
    ))}
    <Circle cx={20} cy={373} r={5} fill={alt} />
  </>
);

const blossom: Motif = ({ alt, light, dark }) => (
  <>
    <G transform="translate(292 34)">
      {range(5).map((i) => (
        <G key={i} transform={`rotate(${i * 72 + 12})`}>
          <Path d={leaf(34, 82)} fill={light} opacity={0.2} />
        </G>
      ))}
      <Circle r={13} fill={alt} opacity={0.9} />
    </G>
    <G transform="translate(18 420)">
      {range(5).map((i) => (
        <G key={i} transform={`rotate(${i * 72 + 30})`}>
          <Path d={leaf(26, 64)} fill={alt} opacity={0.24} />
        </G>
      ))}
      <Circle r={9} fill={light} opacity={0.4} />
    </G>
    <G transform="translate(304 400) rotate(-30)">
      <Path d={leaf(16, 44)} fill={dark} opacity={0.4} />
    </G>
    <G transform="translate(20 190) rotate(140)">
      <Path d={leaf(10, 26)} fill={alt} opacity={0.5} />
    </G>
  </>
);

/** One rice ear: a bent stem with grains on both sides. */
function RiceEar({ stem, grain, opacity }: { stem: string; grain: string; opacity: number }) {
  return (
    <G opacity={opacity}>
      <Path d="M0,0 C-4,-60 4,-110 34,-150" stroke={stem} strokeWidth={2} fill="none" strokeLinecap="round" />
      {range(8).map((i) => {
        const k = i / 7;
        const x = -1 + k * k * 35;
        const y = -62 - k * 88;
        return (
          <G key={i} transform={`translate(${x} ${y})`}>
            <G transform={`rotate(${k * 34 - 42})`}>
              <Path d={leaf(5, 18)} fill={grain} />
            </G>
            <G transform={`rotate(${k * 34 + 42})`}>
              <Path d={leaf(5, 18)} fill={grain} />
            </G>
          </G>
        );
      })}
    </G>
  );
}

const rice: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M0,396 C90,370 210,420 320,384 V440 H0 Z" fill={dark} opacity={0.35} />
    <G transform="translate(14 446) scale(1.15)">
      <RiceEar stem={light} grain={light} opacity={0.32} />
    </G>
    <G transform="translate(-18 452) scale(0.95) rotate(-8)">
      <RiceEar stem={alt} grain={alt} opacity={0.55} />
    </G>
    <G transform="translate(306 446) scale(-1.1 1.1)">
      <RiceEar stem={alt} grain={alt} opacity={0.5} />
    </G>
    <Circle cx={288} cy={30} r={64} fill={light} opacity={0.12} />
    <Circle cx={288} cy={30} r={38} fill={alt} opacity={0.35} />
  </>
);

const diamonds: Motif = ({ alt, light, dark }) => (
  <>
    {range(5).map((row) =>
      range(4).map((col) => (
        <Path
          key={`${row}-${col}`}
          d={polygon(196 + col * 44 + (row % 2) * 22, -6 + row * 22, 20, 4)}
          fill={(row + col) % 3 === 0 ? alt : light}
          opacity={(row + col) % 3 === 0 ? 0.4 : 0.1 + col * 0.03}
        />
      ))
    )}
    <Path d={polygon(-6, 420, 92, 4)} fill={dark} opacity={0.35} />
    <Path d={polygon(-6, 420, 58, 4)} stroke={light} strokeWidth={1.5} fill="none" opacity={0.35} />
    <Path d={polygon(318, 420, 46, 4)} fill={light} opacity={0.12} />
    <Path d={polygon(318, 420, 24, 4)} fill={alt} opacity={0.45} />
  </>
);

const chevrons: Motif = ({ alt, light, dark }) => (
  <>
    {range(5).map((i) => (
      <Path key={i} d={`M${206 + i * 32},-10 L${246 + i * 32},40 L${206 + i * 32},90`} stroke={i === 1 ? alt : light} strokeWidth={12} fill="none" opacity={i === 1 ? 0.8 : 0.1 + i * 0.04} />
    ))}
    {range(5).map((i) => (
      <Path key={i} d={`M${-34 + i * 24},356 L${6 + i * 24},406 L${-34 + i * 24},456`} stroke={i === 2 ? alt : dark} strokeWidth={9} fill="none" opacity={i === 2 ? 0.45 : 0.35} />
    ))}
  </>
);

const stripes: Motif = ({ alt, light, dark }) => (
  <>
    {range(7).map((i) => (
      <Line key={i} x1={190 + i * 28} y1={-20} x2={90 + i * 28 + 60} y2={110} stroke={light} strokeWidth={2 + i * 1.6} opacity={0.1 + i * 0.025} />
    ))}
    <Path d="M320,60 L240,170 H320 Z" fill={alt} opacity={0.3} />
    <Path d="M0,440 V330 L110,440 Z" fill={dark} opacity={0.35} />
    {range(4).map((i) => (
      <Line key={i} x1={-10} y1={340 + i * 22} x2={90 - i * 22} y2={440} stroke={alt} strokeWidth={2} opacity={0.5} />
    ))}
    <Line x1={330} y1={360} x2={250} y2={450} stroke={light} strokeWidth={10} opacity={0.14} />
  </>
);

const petals: Motif = ({ alt, light, dark }) => (
  <>
    <G transform="translate(330 -6)">
      {range(7).map((i) => (
        <G key={i} transform={`rotate(${-100 - i * 15})`}>
          <Path d={leaf(22, 100 + i * 12)} fill={i % 3 === 1 ? alt : light} opacity={i % 3 === 1 ? 0.45 : 0.13} />
        </G>
      ))}
    </G>
    <G transform="translate(-8 446)">
      {range(6).map((i) => (
        <G key={i} transform={`rotate(${4 + i * 17})`}>
          <Path d={leaf(20, 140 - i * 8)} fill={i % 3 === 0 ? alt : dark} opacity={0.32} />
        </G>
      ))}
    </G>
  </>
);

const triangles: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M320,0 H200 L320,120 Z" fill={light} opacity={0.14} />
    <Path d="M320,0 H246 L320,74 Z" fill={alt} opacity={0.75} />
    <Path d="M232,10 l22,38 h-44 Z" stroke={light} strokeWidth={2} fill="none" opacity={0.45} />
    <Path d="M290,118 l18,31 h-36 Z" fill={light} opacity={0.2} />
    <Path d="M0,440 V320 L120,440 Z" fill={dark} opacity={0.4} />
    <Path d="M0,440 V376 L64,440 Z" fill={alt} opacity={0.5} />
    <Path d="M18,300 l14,24 h-28 Z" stroke={light} strokeWidth={2} fill="none" opacity={0.35} />
    <Path d="M320,440 V392 L272,440 Z" fill={light} opacity={0.14} />
  </>
);

const sails: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M214,104 C244,60 252,10 248,-30 C290,10 306,60 304,104 Z" fill={light} opacity={0.2} />
    <Path d="M312,104 C316,66 316,20 304,-20 C340,20 350,70 350,104 Z" fill={alt} opacity={0.5} />
    <Path d={wave(112, 10)} fill={dark} opacity={0.16} />
    <Path d={wave(372, 18)} fill={dark} opacity={0.2} />
    <Path d={wave(402, 14)} fill={light} opacity={0.1} />
    <Path d="M0,424 C60,410 110,410 160,424 S260,438 320,424" stroke={alt} strokeWidth={2} fill="none" opacity={0.6} />
  </>
);

const rays: Motif = ({ alt, light, dark }) => (
  <>
    {range(9).map((i) => (
      <Path key={i} d={`M310,10 L${polar(310, 10, 190, 92 + i * 11)} L${polar(310, 10, 190, 97 + i * 11)} Z`} fill={i % 2 ? light : alt} opacity={i % 2 ? 0.16 : 0.32} />
    ))}
    <Circle cx={310} cy={10} r={44} fill={alt} opacity={0.9} />
    <Circle cx={310} cy={10} r={58} stroke={alt} strokeWidth={2} fill="none" opacity={0.5} />
    <Path d="M0,440 V350 C50,366 84,400 96,440 Z" fill={dark} opacity={0.4} />
    <Path d="M0,440 V386 C30,394 50,414 58,440 Z" fill={alt} opacity={0.5} />
  </>
);

const hexagons: Motif = ({ alt, light, dark }) => (
  <>
    {[
      [214, 18, 0.12],
      [259, 44, 0.2],
      [304, 18, 0.14],
      [304, 70, 0.1],
      [259, -8, 0.16]
    ].map(([x, y, opacity]) => (
      <Path key={`${x}-${y}`} d={polygon(x, y, 27, 6)} fill={light} opacity={opacity} />
    ))}
    <Path d={polygon(304, 18, 27, 6)} fill={alt} opacity={0.75} />
    <Path d={polygon(214, 70, 27, 6)} stroke={light} strokeWidth={1.5} fill="none" opacity={0.3} />
    <Path d={polygon(12, 412, 44, 6)} fill={dark} opacity={0.4} />
    <Path d={polygon(12, 412, 26, 6)} fill={alt} opacity={0.5} />
    <Path d={polygon(304, 420, 34, 6)} stroke={light} strokeWidth={1.5} fill="none" opacity={0.3} />
  </>
);

const arcs: Motif = ({ alt, light, dark }) => (
  <>
    {range(4).map((i) => (
      <Circle key={i} cx={320} cy={110} r={44 + i * 28} stroke={i === 1 ? alt : light} strokeWidth={14} fill="none" opacity={i === 1 ? 0.6 : 0.17 - i * 0.02} />
    ))}
    {range(3).map((i) => (
      <Circle key={i} cx={0} cy={440} r={36 + i * 30} stroke={i === 1 ? alt : dark} strokeWidth={14} fill="none" opacity={i === 1 ? 0.5 : 0.28} />
    ))}
  </>
);

const waves: Motif = ({ alt, light, dark }) => (
  <>
    {range(5).map((i) => (
      <Path key={i} d={`M150,${8 + i * 18} C190,${-10 + i * 18} 220,${-10 + i * 18} 250,${8 + i * 18} S310,${26 + i * 18} 340,${8 + i * 18}`} stroke={i === 2 ? alt : light} strokeWidth={i === 2 ? 4 : 2.5} fill="none" opacity={i === 2 ? 0.75 : 0.28} />
    ))}
    <Path d={wave(352, 22)} fill={light} opacity={0.08} />
    <Path d={wave(380, -18)} fill={dark} opacity={0.22} />
    <Path d={wave(414, 14)} fill={dark} opacity={0.28} />
  </>
);

const bubbles: Motif = ({ alt, light, dark }) => (
  <>
    <Circle cx={292} cy={36} r={58} fill={light} opacity={0.16} />
    <Circle cx={246} cy={10} r={34} fill={alt} opacity={0.5} />
    <Circle cx={222} cy={64} r={14} fill={light} opacity={0.22} />
    <Circle cx={304} cy={120} r={18} fill={alt} opacity={0.35} />
    <Circle cx={10} cy={420} r={62} fill={dark} opacity={0.35} />
    <Circle cx={54} cy={392} r={22} fill={alt} opacity={0.35} />
    <Circle cx={18} cy={330} r={12} fill={light} opacity={0.25} />
    <Circle cx={308} cy={424} r={34} stroke={light} strokeWidth={2} fill="none" opacity={0.3} />
  </>
);

const ribbons: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M176,-10 C230,70 270,20 340,110 V70 C280,0 250,40 216,-10 Z" fill={alt} opacity={0.65} />
    <Path d="M236,-10 C270,40 296,20 340,62 V34 C310,6 290,20 268,-10 Z" fill={light} opacity={0.25} />
    <Path d="M-10,330 C50,350 40,420 120,450 H70 C20,430 30,380 -10,370 Z" fill={alt} opacity={0.45} />
    <Path d="M-10,390 C20,400 20,430 50,450 H-10 Z" fill={dark} opacity={0.45} />
    <Path d="M340,360 C310,380 310,430 270,450 H300 C330,436 324,400 340,390 Z" fill={light} opacity={0.14} />
  </>
);

const globe: Motif = ({ alt, light, dark }) => (
  <>
    <G opacity={0.4}>
      <Circle cx={286} cy={30} r={88} stroke={light} strokeWidth={1.5} fill="none" />
      {[24, 54].map((rx) => (
        <Ellipse key={rx} cx={286} cy={30} rx={rx} ry={88} stroke={light} strokeWidth={1.5} fill="none" />
      ))}
      {[-44, 0, 44].map((dy) => {
        const half = Math.sqrt(88 * 88 - dy * dy);
        return <Line key={dy} x1={286 - half} y1={30 + dy} x2={286 + half} y2={30 + dy} stroke={light} strokeWidth={1.5} />;
      })}
    </G>
    <Path d="M180,112 C220,40 270,20 330,10" stroke={alt} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" fill="none" />
    <Circle cx={0} cy={440} r={96} fill={dark} opacity={0.3} />
    <Circle cx={0} cy={440} r={62} stroke={light} strokeWidth={1.5} fill="none" opacity={0.3} />
    <Circle cx={44} cy={396} r={5} fill={alt} />
  </>
);

const hills: Motif = ({ alt, light, dark }) => (
  <>
    <Circle cx={278} cy={38} r={34} fill={alt} opacity={0.7} />
    <Circle cx={278} cy={38} r={52} stroke={alt} strokeWidth={1.5} fill="none" opacity={0.45} />
    <Circle cx={278} cy={38} r={72} stroke={alt} strokeWidth={1.5} fill="none" opacity={0.25} />
    <Path d="M0,370 C70,320 130,372 190,360 S290,330 320,352 V440 H0 Z" fill={light} opacity={0.1} />
    <Path d="M0,398 C80,360 150,410 220,394 S300,384 320,392 V440 H0 Z" fill={dark} opacity={0.3} />
    <Path d="M0,424 C80,404 190,436 320,414 V440 H0 Z" fill={dark} opacity={0.3} />
  </>
);

const fan: Motif = ({ alt, light, dark }) => (
  <>
    {range(8).map((i) => (
      <Path key={i} d={`M326,130 L${polar(326, 130, 150, 182 + i * 12)} L${polar(326, 130, 150, 190 + i * 12)} Z`} fill={i % 3 === 1 ? alt : light} opacity={i % 3 === 1 ? 0.5 : 0.17} />
    ))}
    {[0, 34, 68].map((inset) => (
      <Circle key={inset} cx={0} cy={452} r={118 - inset} fill={inset === 34 ? alt : dark} opacity={inset === 34 ? 0.35 : 0.28} />
    ))}
  </>
);

const steps: Motif = ({ alt, light, dark }) => (
  <>
    {range(5).map((i) => (
      <Rect key={i} x={200 + i * 26} y={-10} width={18} height={34 + i * 22} rx={9} fill={i === 3 ? alt : light} opacity={i === 3 ? 0.75 : 0.12 + i * 0.03} />
    ))}
    {range(4).map((i) => (
      <Rect key={i} x={-4 + i * 26} y={346 + i * 24} width={18} height={130} rx={9} fill={i === 1 ? alt : dark} opacity={i === 1 ? 0.45 : 0.35} />
    ))}
    <Rect x={296} y={392} width={18} height={80} rx={9} fill={light} opacity={0.14} />
  </>
);

const dots: Motif = ({ alt, light, dark }) => (
  <>
    {range(6).map((row) =>
      range(8).map((col) =>
        col >= row ? <Circle key={`${row}-${col}`} cx={166 + col * 21} cy={12 + row * 18} r={1.6 + col * 0.55} fill={(row * 3 + col) % 7 === 0 ? alt : light} opacity={(row * 3 + col) % 7 === 0 ? 0.95 : 0.34} /> : null
      )
    )}
    <Circle cx={0} cy={440} r={104} fill={dark} opacity={0.35} />
    <Circle cx={0} cy={440} r={66} fill={alt} opacity={0.3} />
    <Circle cx={312} cy={408} r={16} stroke={alt} strokeWidth={5} fill="none" opacity={0.6} />
  </>
);

/** Sprinkles and icing drips. */
const sprinkles: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M160,-4 H320 V70 C314,92 298,92 294,70 C290,50 276,50 272,66 C266,104 246,104 242,62 C240,40 226,40 222,52 C216,74 202,70 200,46 C196,20 180,16 160,-4 Z" fill={light} opacity={0.2} />
    {[
      [196, 16, 30],
      [232, 24, -40],
      [264, 12, 70],
      [296, 34, 10],
      [256, 48, -15],
      [304, 108, 50],
      [14, 300, 30],
      [26, 350, -50],
      [14, 400, 80],
      [52, 424, 10],
      [92, 432, -35],
      [300, 388, 40],
      [276, 426, -20]
    ].map(([x, y, turn], index) => (
      <G key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <Rect x={-9} y={-3} width={18} height={6} rx={3} fill={[alt, light, dark][index % 3]} opacity={[0.95, 0.6, 0.4][index % 3]} />
      </G>
    ))}
  </>
);

const blobs: Motif = ({ alt, light, dark }) => (
  <>
    <Path d="M196,-20 C186,40 240,50 262,78 C290,114 340,96 350,60 V-20 Z" fill={light} opacity={0.16} />
    <Path d="M248,-20 C244,22 280,30 298,50 C314,68 340,60 346,40 V-20 Z" fill={alt} opacity={0.55} />
    <Circle cx={214} cy={72} r={9} fill={light} opacity={0.3} />
    <Path d="M-20,320 C30,320 40,366 70,380 C112,400 108,440 100,470 H-20 Z" fill={dark} opacity={0.3} />
    <Path d="M-20,378 C14,376 24,406 44,416 C64,428 62,446 58,470 H-20 Z" fill={alt} opacity={0.45} />
    <Circle cx={296} cy={408} r={12} fill={light} opacity={0.2} />
  </>
);

const pills: Motif = ({ alt, light, dark }) => (
  <>
    <G transform="rotate(-38 280 30)">
      <Rect x={196} y={-24} width={170} height={26} rx={13} fill={light} opacity={0.15} />
      <Rect x={226} y={10} width={150} height={26} rx={13} fill={alt} opacity={0.7} />
      <Rect x={206} y={44} width={170} height={26} rx={13} fill={light} opacity={0.2} />
      <Rect x={250} y={78} width={120} height={26} rx={13} fill={dark} opacity={0.25} />
    </G>
    <G transform="rotate(-38 20 420)">
      <Rect x={-70} y={382} width={120} height={24} rx={12} fill={dark} opacity={0.35} />
      <Rect x={-60} y={414} width={150} height={24} rx={12} fill={alt} opacity={0.45} />
      <Rect x={-60} y={446} width={120} height={24} rx={12} fill={light} opacity={0.15} />
    </G>
  </>
);

/** Voucher, 84 x 48 around (0,0): a notch on each long side and a dashed tear line. */
function Ticket({ fill, line, opacity }: { fill: string; line: string; opacity: number }) {
  return (
    <G opacity={opacity}>
      <Path d="M-36,-24 H8 A7,7 0 0 0 22,-24 H36 A6,6 0 0 1 42,-18 V18 A6,6 0 0 1 36,24 H22 A7,7 0 0 0 8,24 H-36 A6,6 0 0 1 -42,18 V-18 A6,6 0 0 1 -36,-24 Z" fill={fill} />
      <Line x1={15} y1={-12} x2={15} y2={14} stroke={line} strokeWidth={2} strokeDasharray="4 5" />
      <Path d="M-28,-7 H-2 M-28,6 H-12" stroke={line} strokeWidth={5} strokeLinecap="round" />
    </G>
  );
}

const tickets: Motif = ({ alt, light, dark }) => (
  <>
    <Circle cx={300} cy={24} r={96} fill={alt} opacity={0.3} />
    <G transform="translate(318 112) rotate(-38) scale(0.9)">
      <Ticket fill={light} line={dark} opacity={0.3} />
    </G>
    <G transform="translate(276 36) rotate(-16) scale(1.05)">
      <Ticket fill={alt} line={dark} opacity={0.9} />
    </G>
    <G transform="translate(8 414) rotate(28) scale(1.1)">
      <Ticket fill={alt} line={dark} opacity={0.75} />
    </G>
    <G transform="translate(308 420) rotate(-32) scale(0.8)">
      <Ticket fill={light} line={dark} opacity={0.22} />
    </G>
    <Circle cx={16} cy={322} r={5} fill={light} opacity={0.4} />
    <Circle cx={304} cy={150} r={4} fill={light} opacity={0.4} />
  </>
);

/** Quiet rings for a bank we do not know. */
const rings: Motif = ({ light, dark }) => (
  <>
    {[40, 74, 108].map((r) => (
      <Circle key={r} cx={304} cy={14} r={r} stroke={light} strokeWidth={1.5} fill="none" opacity={0.26} />
    ))}
    <Circle cx={0} cy={440} r={92} fill={dark} opacity={0.18} />
    <Circle cx={0} cy={440} r={54} stroke={light} strokeWidth={1.5} fill="none" opacity={0.26} />
  </>
);

const MOTIFS: Record<string, Motif> = {
  vietcombank: leaves,
  vietinbank: orbits,
  bidv: blossom,
  agribank: rice,
  techcombank: diamonds,
  mb: chevrons,
  acb: stripes,
  vpbank: petals,
  tpbank: triangles,
  sacombank: sails,
  hdbank: rays,
  vib: hexagons,
  shb: arcs,
  seabank: waves,
  ocb: bubbles,
  msb: ribbons,
  eximbank: globe,
  lpbank: hills,
  namabank: fan,
  bvbank: steps,
  timo: dots,
  cake: sprinkles,
  momo: blobs,
  zalopay: pills,
  shopeepay: tickets
};

/** Other ids and names the same bank goes by. */
const ALIASES: Record<string, string> = {
  vcb: "vietcombank",
  ctg: "vietinbank",
  icb: "vietinbank",
  agb: "agribank",
  vba: "agribank",
  varb: "agribank",
  tcb: "techcombank",
  mbbank: "mb",
  vpb: "vpbank",
  tpb: "tpbank",
  stb: "sacombank",
  hdb: "hdbank",
  vibbank: "vib",
  seab: "seabank",
  ssb: "seabank",
  eib: "eximbank",
  lpb: "lpbank",
  lienvietpostbank: "lpbank",
  nab: "namabank",
  nama: "namabank",
  bvb: "bvbank",
  vietcapitalbank: "bvbank",
  vccb: "bvbank",
  cakebyvpbank: "cake",
  timobybvbank: "timo"
};

function motifKey(name: string) {
  const key = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return ALIASES[key] ?? key;
}

function pickMotif(id: string | undefined, shortName: string | undefined): Motif {
  if (!id && !shortName) return rings;
  const known = (id ? MOTIFS[motifKey(id)] : undefined) ?? (shortName ? MOTIFS[motifKey(shortName)] : undefined);
  if (known) return known;
  // A bank added later still gets its own steady pattern.
  const list = Object.values(MOTIFS);
  const seed = motifKey(id || shortName || "");
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return list[hash % list.length];
}

export const BankArt = memo(function BankArt({
  id,
  shortName,
  start,
  end,
  wideHeader,
  ...ink
}: Ink & { id?: string; shortName?: string; start: string; end: string; wideHeader?: boolean }) {
  // Gradient ids are global on web, so each card needs its own.
  const gradient = `bank${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const mid = mixColor(start, end, 0.35);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={start} />
          <Stop offset="1" stopColor={end} />
        </LinearGradient>
        <RadialGradient id={`${gradient}h`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={start} stopOpacity={0.9} />
          <Stop offset="0.6" stopColor={start} stopOpacity={0.75} />
          <Stop offset="1" stopColor={start} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${gradient}a`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={mid} stopOpacity={0.9} />
          <Stop offset="0.6" stopColor={mid} stopOpacity={0.7} />
          <Stop offset="1" stopColor={mid} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={-W} y={-H} width={W * 3} height={H * 3} fill={start} />
      <Rect width={W} height={H} fill={`url(#${gradient})`} />
      {pickMotif(id, shortName)(ink)}
      {/* The card's own color, faded over the art where the bank name and the account are written. */}
      <Ellipse cx={wideHeader ? 190 : 80} cy={44} rx={wideHeader ? 210 : 170} ry={74} fill={`url(#${gradient}h)`} />
      <Ellipse cx={160} cy={394} rx={166} ry={58} fill={`url(#${gradient}a)`} />
    </Svg>
  );
});
