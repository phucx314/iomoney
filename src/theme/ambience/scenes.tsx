import { useMemo } from "react";
import Svg, { Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { Dot, Mover, seeded, Shooter, Twinkle } from "./engine";
import { artOverlay } from "./movingArt";

/**
 * Small moving extras an art piece can add inside its own box while theme animations
 * run (see MovingArt): snow and petals falling through the card, sand blowing over the
 * dunes, glints, a shooting star. Positions are in the art's own coordinates. They are
 * left out entirely when the art is still. Counts stay small on purpose.
 */

const LEAF = "M0,0 C-10,-12 -10,-34 0,-48 C10,-34 10,-12 0,0 Z";
const PETAL = "M0,0 C-5,-2 -7,-9 -3,-12.5 C-1.5,-13.8 1.5,-13.8 3,-12.5 C7,-9 5,-2 0,0 Z";
const SPARKLE = "M0,-6 L1.2,-1.2 L6,0 L1.2,1.2 L0,6 L-1.2,1.2 L-6,0 L-1.2,-1.2 Z";
const STAR = "M0,-6 C0.5,-2 2,-0.5 6,0 C2,0.5 0.5,2 0,6 C-0.5,2 -2,0.5 -6,0 C-2,-0.5 -0.5,-2 0,-6 Z";

function Shape({ d, size, color, box }: { d: string; size: number; color: string; box: string }) {
  return (
    <Svg width={size} height={size} viewBox={box} pointerEvents="none">
      <Path d={d} fill={color} />
    </Svg>
  );
}

function Snowflake({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="-11 -11 22 22" pointerEvents="none">
      {[0, 60, 120].map((angle) => (
        <Line key={angle} x1={0} y1={-9} x2={0} y2={9} stroke={color} strokeWidth={1.8} strokeLinecap="round" transform={`rotate(${angle})`} />
      ))}
    </Svg>
  );
}

/** Travellers spread over [from, to] of `span`, each with its own speed and starting point. */
function travellers(seed: number, count: number, from: number, to: number) {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, index) => ({
    key: index,
    start: from + ((index + random() * 0.8) / count) * (to - from),
    phase: random(),
    r: random(),
    r2: random()
  }));
}

type Box = { width: number; height: number };
/** Share of the width (or height, for sand) the particles use, 0..1. */
type Band = { from?: number; to?: number };

/** Snow: dots, and every `flakeEvery`-th one a little six-armed flake. Also gold dust (flakeEvery 0). */
export const FallingSnow = artOverlay(function FallingSnow({
  width,
  height,
  count,
  seed,
  color,
  flakeEvery = 4,
  size = 3,
  duration = 9000,
  from = 0,
  to = 1
}: Box & Band & { count: number; seed: number; color: string; flakeEvery?: number; size?: number; duration?: number }) {
  const items = useMemo(() => travellers(seed, count, width * from, width * to), [count, from, seed, to, width]);
  return (
    <>
      {items.map((item, index) => {
        const flake = flakeEvery > 0 && index % flakeEvery === 0;
        const px = flake ? 9 + item.r * 4 : size + item.r * size;
        return (
          <Mover
            key={item.key}
            direction="down"
            start={item.start}
            travel={height}
            size={px}
            duration={duration * (flake ? 1.3 : 1) + item.r2 * duration * 0.6}
            phase={item.phase}
            wobble={6 + item.r * 8}
            wobbleDuration={2400 + item.r2 * 1600}
            spin={flake ? 120 : 0}
          >
            {flake ? <Snowflake size={px} color={color} /> : <Dot size={px} color={color} />}
          </Mover>
        );
      })}
    </>
  );
});

/** Petals (or leaves) tumbling down. */
export const FallingPetals = artOverlay(function FallingPetals({
  width,
  height,
  count,
  seed,
  colors,
  leaf,
  from = 0,
  to = 1
}: Box & Band & { count: number; seed: number; colors: string[]; leaf?: boolean }) {
  const items = useMemo(() => travellers(seed, count, width * from, width * to), [count, from, seed, to, width]);
  return (
    <>
      {items.map((item, index) => {
        const size = (leaf ? 13 : 9) + item.r * 5;
        const color = colors[index % colors.length];
        return (
          <Mover
            key={item.key}
            direction="down"
            start={item.start}
            travel={height}
            size={size}
            duration={9000 + item.r2 * 5000}
            phase={item.phase}
            wobble={16}
            wobbleDuration={2400 + item.r * 1000}
            spin={item.r2 > 0.5 ? 320 : -260}
            opacity={0.9}
          >
            {leaf ? <Shape d={LEAF} size={size} color={color} box="-25 -49 50 50" /> : <Shape d={PETAL} size={size} color={color} box="-8 -14 16 16" />}
          </Mover>
        );
      })}
    </>
  );
});

/** Soft round bubbles floating up. */
export const RisingBubbles = artOverlay(function RisingBubbles({
  width,
  height,
  count,
  seed,
  color,
  from = 0,
  to = 1
}: Box & Band & { count: number; seed: number; color: string }) {
  const items = useMemo(() => travellers(seed, count, width * from, width * to), [count, from, seed, to, width]);
  return (
    <>
      {items.map((item) => {
        const size = 6 + item.r * 9;
        return (
          <Mover key={item.key} direction="up" start={item.start} travel={height} size={size} duration={10000 + item.r2 * 6000} phase={item.phase} wobble={8} wobbleDuration={2400}>
            <Dot size={size} color={color} />
          </Mover>
        );
      })}
    </>
  );
});

/** Sand grains blowing across, inside a horizontal band (shares of the height). */
export const BlowingSand = artOverlay(function BlowingSand({
  width,
  height,
  count,
  seed,
  color,
  from = 0.6,
  to = 0.95
}: Box & Band & { count: number; seed: number; color: string }) {
  const items = useMemo(() => travellers(seed, count, height * from, height * to), [count, from, height, seed, to]);
  return (
    <>
      {items.map((item) => {
        const size = 2.2 + item.r * 2.2;
        return (
          <Mover key={item.key} direction="right" start={item.start} travel={width} size={size} duration={5000 + item.r2 * 4000} phase={item.phase} wobble={6} wobbleDuration={1600}>
            <Dot size={size} color={color} />
          </Mover>
        );
      })}
    </>
  );
});

/** Sparkles or stars that fade in and out at fixed spots [x, y, size]. */
export const Glints = artOverlay(function Glints({ spots, color, star }: { spots: [number, number, number][]; color: string; star?: boolean }) {
  return (
    <>
      {spots.map(([x, y, size], index) => (
        <Twinkle key={index} x={x} y={y} size={size} duration={1500 + ((index * 530) % 1300)} delay={(index * 770) % 2600} min={0} max={0.9}>
          <Shape d={star ? STAR : SPARKLE} size={size} color={color} box="-6 -6 12 12" />
        </Twinkle>
      ))}
    </>
  );
});

/** Now and then a streak crossing from (x, y) by (dx, dy). */
export const ShootingStar = artOverlay(function ShootingStar({
  x,
  y,
  dx,
  dy,
  color,
  delay = 2500,
  pause = 6500
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  delay?: number;
  pause?: number;
}) {
  return (
    <Shooter x={x} y={y} dx={dx} dy={dy} size={48} flight={1000} pause={pause} delay={delay}>
      <Svg width={48} height={40} viewBox="0 0 48 40" pointerEvents="none">
        <Defs>
          <LinearGradient id="artShootingStar" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Line x1={5} y1={34} x2={44} y2={14} stroke="url(#artShootingStar)" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </Shooter>
  );
});
