import { useMemo } from "react";
import Svg, { Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { withAlpha } from "../color";
import { useTheme } from "../ThemeProvider";
import type { AmbienceSceneProps, ThemeAmbience } from "../types";
import { Dot, Mover, seeded, Shooter, Twinkle } from "./engine";

/**
 * What each theme does when Settings > Theme animations is on. Front scenes sit above
 * the screens (small, see-through things that fall or float), back scenes sit just
 * above the backdrop art (twinkles and clouds, mostly in the header band and margins).
 * Counts stay small on purpose.
 */

const LEAF = "M0,0 C-10,-12 -10,-34 0,-48 C10,-34 10,-12 0,0 Z";
const PETAL = "M0,0 C-5,-2 -7,-9 -3,-12.5 C-1.5,-13.8 1.5,-13.8 3,-12.5 C7,-9 5,-2 0,0 Z";
const SPARKLE = "M0,-6 L1.2,-1.2 L6,0 L1.2,1.2 L0,6 L-1.2,1.2 L-6,0 L-1.2,-1.2 Z";
const STAR = "M0,-6 C0.5,-2 2,-0.5 6,0 C2,0.5 0.5,2 0,6 C-0.5,2 -2,0.5 -6,0 C-2,-0.5 -0.5,-2 0,-6 Z";
const CLOUD = "M-22,0 A8,8 0 0 1 -16,-11 A11,11 0 0 1 2,-15 A9,9 0 0 1 17,-9 A7,7 0 0 1 22,0 Z";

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

/** Random spots inside the header band, where back scenes stay visible between the cards. */
function bandSpots(seed: number, count: number, { width, top }: AmbienceSceneProps, band = 64) {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, index) => ({
    key: index,
    x: 12 + random() * (width - 24),
    y: Math.max(6, top - 18) + random() * (band + Math.min(top, 18) - 6),
    r: random()
  }));
}

/** Travellers spread across the screen with their own speed and starting point. */
function travellers(seed: number, count: number, span: number) {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, index) => ({
    key: index,
    start: ((index + random() * 0.8) / count) * span,
    phase: random(),
    r: random(),
    r2: random()
  }));
}

/** Classic: a few soft accent bubbles drifting up. */
function ClassicFront(props: AmbienceSceneProps) {
  const { colors } = useTheme();
  const items = useMemo(() => travellers(11, 6, props.width), [props.width]);
  return (
    <>
      {items.map((item) => {
        const size = 10 + item.r * 16;
        return (
          <Mover key={item.key} direction="up" start={item.start} travel={props.height} size={size} duration={24000 + item.r2 * 10000} phase={item.phase} wobble={12}>
            <Dot size={size} color={withAlpha(colors.accent, 0.08 + item.r2 * 0.06)} />
          </Mover>
        );
      })}
    </>
  );
}

/** Jungle: leaves and a frangipani petal tumbling down. (The header canopy also sways, see headerSway.) */
function JungleFront(props: AmbienceSceneProps) {
  const { art, dark } = useTheme();
  const items = useMemo(() => travellers(23, 5, props.width), [props.width]);
  const leaf = dark ? art.leafLight : art.leaf;
  const tones = [leaf, art.fern, art.flowerAlt, leaf, art.fern];
  return (
    <>
      {items.map((item, index) => {
        const size = 16 + item.r * 8;
        return (
          <Mover
            key={item.key}
            direction="down"
            start={item.start}
            travel={props.height}
            size={size}
            duration={14000 + item.r2 * 6000}
            phase={item.phase}
            wobble={26}
            wobbleDuration={2600 + item.r * 900}
            spin={item.r2 > 0.5 ? 300 : -240}
            opacity={0.9}
          >
            {index === 2 ? (
              <Shape d={PETAL} size={size * 0.7} color={tones[index]} box="-8 -14 16 16" />
            ) : (
              <Shape d={LEAF} size={size} color={tones[index % tones.length]} box="-25 -49 50 50" />
            )}
          </Mover>
        );
      })}
    </>
  );
}

/** Desert: sand grains blowing across. */
function DesertFront(props: AmbienceSceneProps) {
  const { art, dark } = useTheme();
  const sand = dark ? withAlpha(art.flowerCenter, 0.6) : withAlpha(art.flowerAlt, 0.55);
  const items = useMemo(() => travellers(37, 7, props.height), [props.height]);
  return (
    <>
      {items.map((item) => {
        const size = 2.5 + item.r * 2.5;
        return (
          <Mover key={item.key} direction="right" start={item.start} travel={props.width} size={size} duration={7000 + item.r2 * 5000} phase={item.phase} wobble={10} wobbleDuration={1800}>
            <Dot size={size} color={sand} />
          </Mover>
        );
      })}
    </>
  );
}

/** Desert: heat glints around the sun in the header. */
function DesertBack(props: AmbienceSceneProps) {
  const { art } = useTheme();
  const spots = useMemo(() => bandSpots(41, 3, { ...props, width: props.width * 0.55 }), [props]);
  return (
    <>
      {spots.map((spot) => (
        <Twinkle key={spot.key} x={props.width * 0.45 + spot.x} y={spot.y} size={10} duration={1600 + spot.r * 900} delay={spot.r * 1500} min={0} max={0.85}>
          <Shape d={SPARKLE} size={10} color={art.flowerCenter} box="-6 -6 12 12" />
        </Twinkle>
      ))}
    </>
  );
}

/** Beach: clouds drifting through the header sky. */
function BeachBack(props: AmbienceSceneProps) {
  const { art, dark } = useTheme();
  const clouds = [
    { key: 0, y: props.top + 6, size: 46, duration: 52000, phase: 0.15 },
    { key: 1, y: props.top + 26, size: 34, duration: 68000, phase: 0.62 }
  ];
  const color = dark ? withAlpha(art.vein, 0.22) : "#FFFFFF";
  return (
    <>
      {clouds.map((cloud) => (
        <Mover key={cloud.key} direction="right" start={cloud.y} travel={props.width} size={cloud.size} duration={cloud.duration} phase={cloud.phase} wobble={2} wobbleDuration={5000} opacity={dark ? 1 : 0.85}>
          <Svg width={cloud.size} height={cloud.size * 0.36} viewBox="-22 -16 44 16" pointerEvents="none">
            <Path d={CLOUD} fill={color} />
          </Svg>
        </Mover>
      ))}
    </>
  );
}

/** Beach: sea bubbles floating up. */
function BeachFront(props: AmbienceSceneProps) {
  const { art, dark } = useTheme();
  const bubble = dark ? art.vein : art.fern;
  const items = useMemo(() => travellers(53, 5, props.width), [props.width]);
  return (
    <>
      {items.map((item) => {
        const size = 6 + item.r * 8;
        return (
          <Mover key={item.key} direction="up" start={item.start} travel={props.height} size={size} duration={16000 + item.r2 * 8000} phase={item.phase} wobble={10} wobbleDuration={2200}>
            <Dot size={size} color={withAlpha(bubble, 0.22 + item.r2 * 0.12)} />
          </Mover>
        );
      })}
    </>
  );
}

/** Noir & Gold: gold sparkles catching the light. */
function LuxuryBack(props: AmbienceSceneProps) {
  const { art } = useTheme();
  const spots = useMemo(() => bandSpots(61, 5, props), [props]);
  return (
    <>
      {spots.map((spot) => {
        const size = 10 + spot.r * 6;
        return (
          <Twinkle key={spot.key} x={spot.x} y={spot.y} size={size} duration={1800 + spot.r * 1400} delay={spot.r * 2400} min={0} max={0.9}>
            <Shape d={SPARKLE} size={size} color={art.leaf} box="-6 -6 12 12" />
          </Twinkle>
        );
      })}
    </>
  );
}

/** Noir & Gold: a little gold dust settling. */
function LuxuryFront(props: AmbienceSceneProps) {
  const { art } = useTheme();
  const items = useMemo(() => travellers(67, 5, props.width), [props.width]);
  return (
    <>
      {items.map((item) => {
        const size = 2 + item.r * 1.5;
        return (
          <Mover key={item.key} direction="down" start={item.start} travel={props.height} size={size} duration={18000 + item.r2 * 8000} phase={item.phase} wobble={8} wobbleDuration={3200}>
            <Dot size={size} color={withAlpha(art.leaf, 0.7)} />
          </Mover>
        );
      })}
    </>
  );
}

/** Cosmos: twinkling stars and now and then a shooting star. */
function CosmosBack(props: AmbienceSceneProps) {
  const { art } = useTheme();
  const spots = useMemo(() => bandSpots(71, 8, props, 80), [props]);
  return (
    <>
      {spots.map((spot) => {
        const size = 6 + spot.r * 6;
        return (
          <Twinkle key={spot.key} x={spot.x} y={spot.y} size={size} duration={1400 + spot.r * 1800} delay={spot.r * 3000} min={0.1} max={0.95}>
            <Shape d={STAR} size={size} color={spot.r > 0.6 ? art.flowerCenter : art.vein} box="-6 -6 12 12" />
          </Twinkle>
        );
      })}
      <Shooter x={props.width * 0.72} y={props.top + 2} dx={-props.width * 0.5} dy={44} size={56} flight={1100} pause={7000} delay={2500}>
        <Svg width={56} height={48} viewBox="0 0 56 48" pointerEvents="none">
          <Defs>
            <LinearGradient id="ambienceComet" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={art.vein} stopOpacity={1} />
              <Stop offset="1" stopColor={art.vein} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Line x1={6} y1={40} x2={50} y2={18} stroke="url(#ambienceComet)" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Shooter>
    </>
  );
}

/** Christmas: snow falling. (The header pine branch also sways.) */
function ChristmasFront(props: AmbienceSceneProps) {
  const { colors, dark } = useTheme();
  const items = useMemo(() => travellers(83, 14, props.width), [props.width]);
  const snow = dark ? withAlpha("#FFFFFF", 0.8) : withAlpha(colors.muted, 0.5);
  return (
    <>
      {items.map((item, index) => {
        const flake = index % 5 === 0;
        const size = flake ? 10 + item.r * 4 : 3 + item.r * 3;
        return (
          <Mover
            key={item.key}
            direction="down"
            start={item.start}
            travel={props.height}
            size={size}
            duration={(flake ? 15000 : 11000) + item.r2 * 7000}
            phase={item.phase}
            wobble={8 + item.r * 10}
            wobbleDuration={2400 + item.r2 * 1600}
            spin={flake ? 120 : 0}
          >
            {flake ? <Snowflake size={size} color={snow} /> : <Dot size={size} color={snow} />}
          </Mover>
        );
      })}
    </>
  );
}

/** Tet: apricot and peach petals drifting down. (The header branch and lanterns also sway.) */
function TetFront(props: AmbienceSceneProps) {
  const { art } = useTheme();
  const items = useMemo(() => travellers(97, 8, props.width), [props.width]);
  return (
    <>
      {items.map((item, index) => {
        const size = 9 + item.r * 5;
        return (
          <Mover
            key={item.key}
            direction="down"
            start={item.start}
            travel={props.height}
            size={size}
            duration={13000 + item.r2 * 6000}
            phase={item.phase}
            wobble={22}
            wobbleDuration={2400 + item.r * 1000}
            spin={item.r2 > 0.5 ? 360 : -300}
            opacity={0.85}
          >
            <Shape d={PETAL} size={size} color={index % 2 ? art.flower : art.flowerAlt} box="-8 -14 16 16" />
          </Mover>
        );
      })}
    </>
  );
}

/** A hanging header decoration swinging from the top-right corner. */
const HANGING_SWAY = { origin: "100% 0%", degrees: 1.8, duration: 4200 };

export const classicAmbience: ThemeAmbience = { Front: ClassicFront };
export const jungleAmbience: ThemeAmbience = { Front: JungleFront, headerSway: { ...HANGING_SWAY, degrees: 2.4 } };
export const desertAmbience: ThemeAmbience = { Front: DesertFront, Back: DesertBack };
export const beachAmbience: ThemeAmbience = { Front: BeachFront, Back: BeachBack };
export const luxuryAmbience: ThemeAmbience = { Front: LuxuryFront, Back: LuxuryBack };
export const cosmosAmbience: ThemeAmbience = { Back: CosmosBack };
export const christmasAmbience: ThemeAmbience = { Front: ChristmasFront, headerSway: HANGING_SWAY };
export const tetAmbience: ThemeAmbience = { Front: TetFront, headerSway: { ...HANGING_SWAY, degrees: 2.2, duration: 3600 } };
