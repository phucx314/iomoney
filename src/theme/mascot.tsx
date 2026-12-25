import { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { useTheme } from "./ThemeProvider";
import type { MascotOutfit } from "./types";

/**
 * Coine, the IOMoney mascot: a green coin with a gold rim, glossy black eyes,
 * a small gold smile and a crown with a coin emblem (see assets/icon.png).
 *
 * Use <Mascot pose="wave" size={160} /> anywhere (onboarding, empty states,
 * avatars). It dresses for the active theme unless `outfit` is given.
 * Drawn on a 120 x 120 canvas; brand colors stay the same on every theme.
 */

export type MascotPose =
  | "idle"
  | "wave"
  | "cheer"
  | "point"
  | "think"
  | "sleep"
  | "love"
  | "surprised"
  | "oops"
  | "celebrate"
  | "coin"
  | "peek";

export const MASCOT_POSES: { pose: MascotPose; name: string; use: string }[] = [
  { pose: "idle", name: "Hello", use: "Default, profile" },
  { pose: "wave", name: "Wave", use: "Welcome, first launch" },
  { pose: "cheer", name: "Cheer", use: "Goal reached, onboarding done" },
  { pose: "point", name: "Point", use: "Onboarding tips: tap here" },
  { pose: "think", name: "Think", use: "Explaining a feature, loading" },
  { pose: "sleep", name: "Sleep", use: "Nothing to show yet" },
  { pose: "love", name: "Love", use: "Thanks, positive month" },
  { pose: "surprised", name: "Surprised", use: "Over budget, big expense" },
  { pose: "oops", name: "Oops", use: "Errors, failed import" },
  { pose: "celebrate", name: "Celebrate", use: "Milestones, new year" },
  { pose: "coin", name: "Saving", use: "Savings, budgets" },
  { pose: "peek", name: "Peek", use: "Peeking over cards and sheets" }
];

const C = {
  green: "#3E9A49",
  greenDark: "#2D7A37",
  greenLight: "#79CB7F",
  gold: "#D9A92E",
  goldLight: "#F6D978",
  goldDark: "#A97E14",
  eye: "#151515",
  mouth: "#5A2416",
  blush: "#FF8C8C",
  white: "#FFFFFF"
};

type Expression = "smile" | "happy" | "sleep" | "surprised" | "sad" | "wink" | "think";

type Arm = { d: string; hand: [number, number] };

type PoseSpec = {
  arms: Arm[];
  expression: Expression;
  look?: [number, number];
  cheeks?: boolean;
  feet?: boolean;
  /** Where the right hand is free to hold a prop (Tet red envelope). */
  freeHand?: [number, number];
  behind?: ReactNode;
  /** Something held in both hands: drawn over the body, under the hands. */
  held?: ReactNode;
  front?: ReactNode;
};

const ARM_LEFT_DOWN: Arm = { d: "M27 74 Q18 82 20 92", hand: [20, 92] };
const ARM_RIGHT_DOWN: Arm = { d: "M93 74 Q102 82 100 92", hand: [100, 92] };
const ARMS_UP: Arm[] = [
  { d: "M27 64 Q14 52 16 36", hand: [16, 36] },
  { d: "M93 64 Q106 52 104 36", hand: [104, 36] }
];

function Sparkle({ x, y, s, color = C.goldLight }: { x: number; y: number; s: number; color?: string }) {
  return <Path d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`} fill={color} />;
}

function Heart({ x, y, s, color = "#F0506E" }: { x: number; y: number; s: number; color?: string }) {
  return (
    <Path
      d={`M${x} ${y + s * 0.9} C${x - s * 1.6} ${y - s * 0.1} ${x - s * 0.9} ${y - s * 1.3} ${x} ${y - s * 0.45} C${x + s * 0.9} ${y - s * 1.3} ${x + s * 1.6} ${y - s * 0.1} ${x} ${y + s * 0.9} Z`}
      fill={color}
    />
  );
}

function BigCoin({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={C.gold} />
      <Circle cx={x} cy={y} r={r * 0.72} fill="none" stroke={C.goldDark} strokeWidth={1.4} />
      <Path d={`M${x - 1} ${y - r * 0.35} l2 -1.2 v${r * 0.85}`} stroke={C.goldDark} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Path d={`M${x - r * 0.6} ${y - r * 0.45} a${r * 0.75} ${r * 0.75} 0 0 1 ${r * 0.5} ${-r * 0.3}`} stroke={C.goldLight} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </G>
  );
}

const CONFETTI = [
  { x: 14, y: 20, r: 20, c: "#F0506E" },
  { x: 30, y: 10, r: -30, c: "#4FC3F7" },
  { x: 92, y: 12, r: 40, c: "#FFD166" },
  { x: 108, y: 24, r: -15, c: "#7BD389" },
  { x: 8, y: 50, r: 60, c: "#FFD166" },
  { x: 112, y: 54, r: -50, c: "#F0506E" },
  { x: 22, y: 112, r: 10, c: "#4FC3F7" },
  { x: 100, y: 110, r: 30, c: "#B39DDB" }
];

const POSES: Record<Exclude<MascotPose, "peek">, PoseSpec> = {
  idle: { arms: [ARM_LEFT_DOWN, ARM_RIGHT_DOWN], expression: "smile", feet: true, freeHand: [100, 92] },
  wave: {
    arms: [ARM_LEFT_DOWN, { d: "M93 64 Q106 54 104 38", hand: [104, 38] }],
    expression: "smile",
    cheeks: true,
    feet: true,
    freeHand: [104, 38],
    front: (
      <Path d="M111 28 q4 4 2 10 M115 22 q6 6 3 15" stroke={C.gold} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.75} />
    )
  },
  cheer: {
    arms: ARMS_UP,
    expression: "happy",
    cheeks: true,
    feet: true,
    freeHand: [104, 36],
    front: (
      <G>
        <Sparkle x={10} y={20} s={5} />
        <Sparkle x={112} y={16} s={4} />
        <Sparkle x={20} y={8} s={3} />
      </G>
    )
  },
  point: {
    arms: [ARM_LEFT_DOWN, { d: "M94 68 Q106 66 113 60", hand: [113, 60] }],
    expression: "smile",
    look: [2.2, -0.5],
    feet: true,
    front: <Path d="M110 47 l4 -5 M116 52 l6 -2 M104 45 l1 -6" stroke={C.gold} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
  },
  think: {
    arms: [ARM_LEFT_DOWN, { d: "M93 76 Q94 94 77 91", hand: [77, 91] }],
    expression: "think",
    look: [-2, -2.2],
    feet: true,
    front: (
      <G fill="#D8EBDA" stroke={C.greenDark} strokeWidth={1}>
        <Circle cx={22} cy={33} r={2.6} />
        <Circle cx={14} cy={23} r={3.6} />
        <Circle cx={22} cy={11} r={5} />
      </G>
    )
  },
  sleep: {
    arms: [
      { d: "M27 76 Q22 88 29 94", hand: [29, 94] },
      { d: "M93 76 Q98 88 91 94", hand: [91, 94] }
    ],
    expression: "sleep",
    feet: true,
    front: <Path d="M14 30 h8 l-8 9 h8 M6 14 h6 l-6 7 h6" stroke="#8FA3C7" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  },
  love: {
    arms: [
      { d: "M27 74 Q30 92 48 95", hand: [48, 95] },
      { d: "M93 74 Q90 92 72 95", hand: [72, 95] }
    ],
    expression: "happy",
    cheeks: true,
    feet: true,
    held: <Heart x={60} y={95} s={9} />,
    front: (
      <G>
        <Heart x={14} y={26} s={4} color="#F79AAD" />
        <Heart x={106} y={20} s={3} color="#F79AAD" />
      </G>
    )
  },
  surprised: {
    arms: [
      { d: "M27 66 Q16 60 12 48", hand: [12, 48] },
      { d: "M93 66 Q104 60 108 48", hand: [108, 48] }
    ],
    expression: "surprised",
    feet: true,
    freeHand: [108, 48],
    front: <Path d="M20 30 l-5 -6 M15 38 l-7 -1 M26 23 l-2 -7" stroke={C.gold} strokeWidth={2.2} strokeLinecap="round" />
  },
  oops: {
    arms: [
      { d: "M27 76 Q20 86 24 96", hand: [24, 96] },
      { d: "M93 76 Q100 86 96 96", hand: [96, 96] }
    ],
    expression: "sad",
    look: [0, 1],
    feet: true
  },
  celebrate: {
    arms: ARMS_UP,
    expression: "happy",
    cheeks: true,
    feet: true,
    freeHand: [104, 36],
    behind: (
      <G>
        {CONFETTI.map((piece, index) => (
          <Rect key={index} x={piece.x - 2} y={piece.y - 4} width={4} height={8} rx={1.2} fill={piece.c} transform={`rotate(${piece.r} ${piece.x} ${piece.y})`} />
        ))}
        <Path d="M4 70 q6 -6 12 0 t12 0 M92 76 q6 -6 12 0 t12 0" stroke="#4FC3F7" strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.8} />
      </G>
    )
  },
  coin: {
    arms: [
      { d: "M27 74 Q30 92 48 96", hand: [48, 96] },
      { d: "M93 74 Q90 92 72 96", hand: [72, 96] }
    ],
    expression: "happy",
    cheeks: true,
    feet: true,
    held: <BigCoin x={60} y={98} r={10.5} />,
    front: <Sparkle x={84} y={104} s={3.5} />
  }
};

function Limb({ arm }: { arm: Arm }) {
  const [hx, hy] = arm.hand;
  return (
    <G>
      <Path d={arm.d} stroke={C.greenDark} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d={arm.d} stroke={C.green} strokeWidth={5.4} strokeLinecap="round" fill="none" />
      <Hand x={hx} y={hy} />
    </G>
  );
}

function Hand({ x, y, r = 4.8 }: { x: number; y: number; r?: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={C.gold} stroke={C.goldDark} strokeWidth={0.8} />
      <Circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.3} fill={C.goldLight} />
    </G>
  );
}

function Feet() {
  return (
    <G>
      <Path d="M50 98 L48 106 M70 98 L72 106" stroke={C.greenDark} strokeWidth={7} strokeLinecap="round" />
      <Path d="M50 98 L48 106 M70 98 L72 106" stroke={C.green} strokeWidth={4.6} strokeLinecap="round" />
      <Ellipse cx={46.5} cy={108} rx={6} ry={3.6} fill={C.gold} stroke={C.goldDark} strokeWidth={0.8} />
      <Ellipse cx={73.5} cy={108} rx={6} ry={3.6} fill={C.gold} stroke={C.goldDark} strokeWidth={0.8} />
    </G>
  );
}

function Body() {
  return (
    <G>
      <Circle cx={60} cy={66} r={36} fill={C.gold} />
      <Circle cx={60} cy={66} r={36} fill="none" stroke={C.goldDark} strokeWidth={1} />
      <Path d="M29.6 51.8 A33.5 33.5 0 0 1 48.5 34.5" stroke={C.goldLight} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Circle cx={60} cy={66} r={31} fill={C.green} />
      <Circle cx={60} cy={66} r={31} fill="none" stroke={C.greenDark} strokeWidth={2.2} opacity={0.55} />
      <Ellipse cx={47} cy={50} rx={13} ry={8} fill={C.greenLight} opacity={0.35} transform="rotate(-32 47 50)" />
    </G>
  );
}

/** Upper half of the body, for the peek pose (the bottom edge is the card it peeks over). */
function HalfBody() {
  return (
    <G>
      <Path d="M24 100 A36 36 0 0 1 96 100 Z" fill={C.gold} />
      <Path d="M29.6 85.8 A33.5 33.5 0 0 1 48.5 68.5" stroke={C.goldLight} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M29 100 A31 31 0 0 1 91 100 Z" fill={C.green} />
      <Ellipse cx={47} cy={84} rx={13} ry={8} fill={C.greenLight} opacity={0.35} transform="rotate(-32 47 84)" />
    </G>
  );
}

function Eye({ x, y, look }: { x: number; y: number; look: [number, number] }) {
  const ex = x + look[0];
  const ey = y + look[1];
  return (
    <G>
      <Ellipse cx={ex} cy={ey} rx={5.6} ry={6.6} fill={C.eye} />
      <Ellipse cx={ex - 1.8} cy={ey - 2.4} rx={1.8} ry={2.2} fill={C.white} opacity={0.92} />
      <Circle cx={ex + 2} cy={ey + 2.6} r={0.9} fill={C.white} opacity={0.6} />
    </G>
  );
}

function ClosedEye({ x, y, up }: { x: number; y: number; up?: boolean }) {
  const d = up ? `M${x - 5} ${y + 1} Q${x} ${y - 5} ${x + 5} ${y + 1}` : `M${x - 5} ${y - 1} Q${x} ${y + 4} ${x + 5} ${y - 1}`;
  return <Path d={d} stroke={C.eye} strokeWidth={2.8} strokeLinecap="round" fill="none" />;
}

function Face({ expression, look = [0, 0], cheeks }: { expression: Expression; look?: [number, number]; cheeks?: boolean }) {
  const goldLine = { stroke: C.gold, strokeWidth: 2.6, strokeLinecap: "round" as const, fill: "none" };
  let eyes: ReactNode;
  let mouth: ReactNode;
  switch (expression) {
    case "happy":
      eyes = (
        <G>
          <ClosedEye x={47} y={68} up />
          <ClosedEye x={73} y={68} up />
        </G>
      );
      mouth = <Path d="M53 77 Q60 87 67 77 Z" fill={C.mouth} stroke={C.gold} strokeWidth={1.6} strokeLinejoin="round" />;
      break;
    case "sleep":
      eyes = (
        <G>
          <ClosedEye x={47} y={69} />
          <ClosedEye x={73} y={69} />
        </G>
      );
      mouth = <Path d="M57 80 Q60 82 63 80" {...goldLine} />;
      break;
    case "surprised":
      eyes = (
        <G>
          <Eye x={47} y={66} look={look} />
          <Eye x={73} y={66} look={look} />
        </G>
      );
      mouth = <Ellipse cx={60} cy={81} rx={3.4} ry={4.2} fill={C.mouth} stroke={C.gold} strokeWidth={1.4} />;
      break;
    case "sad":
      eyes = (
        <G>
          <Eye x={47} y={68} look={look} />
          <Eye x={73} y={68} look={look} />
          <Path d="M40 59 l9 -2 M80 59 l-9 -2" stroke={C.greenDark} strokeWidth={2} strokeLinecap="round" />
        </G>
      );
      mouth = <Path d="M55 82 Q60 77 65 82" {...goldLine} />;
      break;
    case "wink":
      eyes = (
        <G>
          <Eye x={47} y={68} look={look} />
          <ClosedEye x={73} y={68} up />
        </G>
      );
      mouth = <Path d="M55 78 Q60 83 65 78" {...goldLine} />;
      break;
    case "think":
      eyes = (
        <G>
          <Eye x={47} y={68} look={look} />
          <Eye x={73} y={68} look={look} />
        </G>
      );
      mouth = <Path d="M56 80 Q60 78 64 80.5" {...goldLine} />;
      break;
    default:
      eyes = (
        <G>
          <Eye x={47} y={68} look={look} />
          <Eye x={73} y={68} look={look} />
        </G>
      );
      mouth = <Path d="M55 78 Q60 83 65 78" {...goldLine} />;
  }
  return (
    <G>
      {cheeks ? (
        <G opacity={0.45}>
          <Ellipse cx={37} cy={77} rx={4.6} ry={2.8} fill={C.blush} />
          <Ellipse cx={83} cy={77} rx={4.6} ry={2.8} fill={C.blush} />
        </G>
      ) : null}
      {eyes}
      {mouth}
      {expression === "sad" ? <Path d="M38 74 q-3 5 0 7 q3 -2 0 -7 Z" fill="#7CC7F2" /> : null}
    </G>
  );
}

/** Headwear for each outfit, placed on the top-right of the head. */
function Headwear({ outfit }: { outfit: MascotOutfit }) {
  switch (outfit) {
    case "jungle":
      return (
        <G transform="translate(80 34) rotate(20)">
          <Path d="M-2 0 Q-15 -7 -19 3 Q-8 7 -2 0 Z" fill="#4FAE57" />
          <Path d="M2 0 Q15 -10 19 -2 Q8 5 2 0 Z" fill="#79CB7F" />
          <Path d="M0 -2 Q-4 -15 4 -19 Q7 -8 0 -2 Z" fill="#3E9A49" />
          <Path d="M-2 0 Q-10 -2 -16 2 M2 0 Q10 -4 16 -2" stroke="#2D7A37" strokeWidth={0.8} fill="none" />
          {[0, 72, 144, 216, 288].map((angle) => (
            <Ellipse key={angle} cx={0} cy={-6} rx={3.4} ry={5} fill="#F25C78" transform={`rotate(${angle} 0 -1)`} />
          ))}
          <Circle cx={0} cy={-1} r={2.2} fill="#FFD166" />
        </G>
      );
    case "desert":
      return (
        <G transform="translate(62 33) rotate(-10)">
          <Ellipse cx={0} cy={0} rx={27} ry={5.5} fill="#B98249" />
          <Path d="M-14 -1 Q-15 -17 -5 -18 Q0 -14 5 -18 Q15 -17 14 -1 Z" fill="#D9A86A" />
          <Path d="M-14 -6 Q0 -3 14 -6 L14 -1 Q0 2 -14 -1 Z" fill="#9C4A2A" />
          <Circle cx={8} cy={-3.5} r={2.2} fill="#F06C9B" />
          <Ellipse cx={0} cy={-0.5} rx={27} ry={5.5} fill="none" stroke="#8C5A2B" strokeWidth={1} />
        </G>
      );
    case "christmas":
      return (
        // Centered on the crown of the head (60, 30), the brim hugging the rim, the tip flopping right.
        <G transform="translate(60 34) rotate(-4)">
          <Path d="M-19 2 Q-15 -20 3 -25 Q18 -28 26 -14 Q15 -18 11 -10 Q8 -3 19 2 Z" fill="#D7263D" />
          <Path d="M-12 -8 Q-5 -19 6 -22" stroke="#F25C6E" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.7} />
          <Rect x={-21} y={-2} width={42} height={9} rx={4.5} fill={C.white} />
          <Circle cx={26} cy={-14} r={5} fill={C.white} />
        </G>
      );
    case "tet":
      return (
        <G transform="translate(82 33) rotate(24)">
          <Path d="M-14 4 Q-4 -2 4 -6 Q10 -9 16 -16" stroke="#6B3E26" strokeWidth={2} strokeLinecap="round" fill="none" />
          <Path d="M2 -5 Q4 -12 1 -16" stroke="#6B3E26" strokeWidth={1.4} strokeLinecap="round" fill="none" />
          {[
            [-9, 0, 4.2],
            [6, -7, 3.6],
            [14, -15, 3],
            [1, -16, 2.6]
          ].map(([x, y, r], index) => (
            <G key={index}>
              {[0, 72, 144, 216, 288].map((angle) => (
                <Ellipse key={angle} cx={x} cy={y - r * 0.8} rx={r * 0.55} ry={r * 0.8} fill="#F4B400" transform={`rotate(${angle} ${x} ${y})`} />
              ))}
              <Circle cx={x} cy={y} r={r * 0.35} fill="#C1440E" />
            </G>
          ))}
        </G>
      );
    case "beach":
      return (
        // Straw sun hat with a turquoise ribbon and a coral flower.
        <G transform="translate(68 32) rotate(12)">
          <Ellipse cx={0} cy={0} rx={27} ry={6} fill="#E9C77B" stroke="#C79A45" strokeWidth={1} />
          <Ellipse cx={0} cy={0} rx={20} ry={3.6} fill="none" stroke="#C79A45" strokeWidth={0.7} strokeDasharray="2 2.4" opacity={0.7} />
          <Path d="M-13 -1 Q-13 -16 0 -16 Q13 -16 13 -1 Z" fill="#F0D48E" />
          <Path d="M-13 -6 Q0 -3 13 -6 L13 -1 Q0 2 -13 -1 Z" fill="#1FA3B0" />
          <Path d="M12 -3 L19 4 L15.5 4.6 Z M12 -3 L15 6 L12.4 6.4 Z" fill="#1FA3B0" />
          {[0, 72, 144, 216, 288].map((angle) => (
            <Ellipse key={angle} cx={-7} cy={-6.4} rx={1.6} ry={2.4} fill="#F2765A" transform={`rotate(${angle} -7 -4)`} />
          ))}
          <Circle cx={-7} cy={-4} r={1.3} fill="#FFE08A" />
        </G>
      );
    case "luxury":
      return (
        // Black top hat with a gold band and a ruby.
        <G transform="translate(68 31) rotate(12)">
          <Ellipse cx={0} cy={0} rx={20} ry={4.4} fill="#1A1814" stroke="#6E6450" strokeWidth={0.8} />
          <Path d="M-12 -1 L-11 -27 Q0 -29.5 11 -27 L12 -1 Z" fill="#242018" stroke="#6E6450" strokeWidth={0.8} />
          <Ellipse cx={0} cy={-27.4} rx={11} ry={2.6} fill="#3A352B" />
          <Path d="M-12 -8 L12 -8 L12 -2.4 L-12 -2.4 Z" fill="#D9B65E" />
          <Path d="M0 -8 L2.6 -5.2 L0 -2.4 L-2.6 -5.2 Z" fill="#8E2C3B" />
          <Path d="M-8 -24 L-8.6 -11" stroke="#4A4436" strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
        </G>
      );
    case "cosmos":
      return (
        // Headband with two antennae tipped with glowing stars.
        <G transform="translate(60 32)">
          <Path d="M-10 -0.5 L-17 -17 M10 -0.5 L17 -17" stroke="#6A57E0" strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M-22 5.5 Q0 -9 22 5.5" stroke="#6A57E0" strokeWidth={3.6} strokeLinecap="round" fill="none" />
          {[-17, 17].map((x) => (
            <G key={x}>
              <Circle cx={x} cy={-18} r={5.4} fill="#FFE39A" opacity={0.45} />
              <Circle cx={x} cy={-18} r={3.4} fill="#F5C25A" />
              <Path d={`M${x} -21 L${x + 0.8} -18.8 L${x + 3} -18 L${x + 0.8} -17.2 L${x} -15 L${x - 0.8} -17.2 L${x - 3} -18 L${x - 0.8} -18.8 Z`} fill="#FFFFFF" />
            </G>
          ))}
        </G>
      );
    case "cottoncandy":
      return (
        // A pink bow with a few sugar sprinkles.
        <G transform="translate(78 34) rotate(18)">
          <Path d="M0 0 Q-14 -13 -19 -3 Q-17 7 0 0 Z" fill="#F06292" />
          <Path d="M0 0 Q14 -13 19 -3 Q17 7 0 0 Z" fill="#F06292" />
          <Path d="M-2 -1 Q-11 -8 -14 -3 M2 -1 Q11 -8 14 -3" stroke="#FFB6D2" strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Path d="M-2 2 L-7 12 L-3 11 Z M2 2 L7 12 L3 11 Z" fill="#C2185B" />
          <Circle cx={0} cy={0} r={3.6} fill="#C2185B" />
          <Rect x={-12} y={-6} width={4} height={1.6} rx={0.8} fill="#7FD8C2" transform="rotate(-30 -10 -5)" />
          <Rect x={9} y={-6} width={4} height={1.6} rx={0.8} fill="#FFD36E" transform="rotate(40 11 -5)" />
        </G>
      );
    case "nationalday":
      return (
        // A non la (conical hat), its red chin strap tucked behind.
        <G transform="translate(62 32) rotate(-6)">
          <Path d="M-27 1 Q0 -27 0 -27 Q0 -27 27 1 Q0 7 -27 1 Z" fill="#EBCF94" stroke="#B9944E" strokeWidth={0.9} strokeLinejoin="round" />
          <Path d="M-17 -8 Q0 -5 17 -8 M-9 -16 Q0 -14 9 -16" stroke="#B9944E" strokeWidth={0.8} fill="none" opacity={0.7} />
          <Path d="M-27 1 Q0 7 27 1" stroke="#9C7A3A" strokeWidth={1.2} fill="none" />
          <Path d="M-14 3 Q-16 8 -13 11 M14 3 Q16 8 13 11" stroke="#DA251D" strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </G>
      );
    case "vault":
      return (
        // A gold key tucked behind a teal ribbon.
        <G transform="translate(80 32) rotate(-35)">
          <Circle cx={-10} cy={0} r={5.6} fill="none" stroke="#D9A92E" strokeWidth={3} />
          <Path d="M-4.6 0 L14 0" stroke="#D9A92E" strokeWidth={3} strokeLinecap="round" />
          <Path d="M8 0 L8 5 M12.5 0 L12.5 3.6" stroke="#D9A92E" strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M-2 -5 L2 5 L5 -4 Z" fill="#0B6670" />
          <Path d="M-12.4 -3.4 A3.6 3.6 0 0 1 -8 -4.4" stroke="#F6D978" strokeWidth={1.2} strokeLinecap="round" fill="none" />
        </G>
      );
    case "zen":
      return (
        // A bamboo sprig with three leaves.
        <G transform="translate(80 32) rotate(18)">
          <Path d="M0 6 L0 -16" stroke="#7FA36E" strokeWidth={3.4} strokeLinecap="round" />
          <Path d="M-1.8 -4 L1.8 -4 M-1.8 -12 L1.8 -12" stroke="#4E7444" strokeWidth={1.2} strokeLinecap="round" />
          <Path d="M0 -12 Q10 -18 18 -14 Q9 -10 0 -12 Z" fill="#6E9A5B" />
          <Path d="M0 -4 Q-9 -12 -17 -9 Q-9 -4 0 -4 Z" fill="#86AE72" />
          <Path d="M0 -12 Q4 -22 11 -24 Q6 -16 0 -12 Z" fill="#4E7444" />
        </G>
      );
    case "autumn":
      return (
        // A maple leaf and an acorn.
        <G transform="translate(80 33) rotate(20)">
          <Path
            d="M0 4 L0 1 L-7 2 L-6 -2 L-11 -5 L-7 -6 L-8 -11 L-3.5 -8.5 L0 -14 L3.5 -8.5 L8 -11 L7 -6 L11 -5 L6 -2 L7 2 L0 1 Z"
            fill="#E0662A"
            strokeLinejoin="round"
          />
          <Path d="M0 2 L0 -11 M0 -2 L-6 -6 M0 -2 L6 -6" stroke="#FFF3E0" strokeWidth={0.7} opacity={0.6} />
          <Ellipse cx={-12} cy={6} rx={3.4} ry={4.2} fill="#B8743A" />
          <Path d="M-16 3.6 Q-12 0 -8 3.6 Z" fill="#6B4226" />
          <Path d="M-12 1.4 L-11 -0.6" stroke="#6B4226" strokeWidth={1.2} strokeLinecap="round" />
        </G>
      );
    case "lanterns":
      return (
        // A small paper lantern, lit, hanging from a stick.
        <G transform="translate(76 26) rotate(12)">
          <Path d="M-8 -6 L10 -6" stroke="#3A3550" strokeWidth={2} strokeLinecap="round" />
          <Path d="M6 -6 L6 -2" stroke="#3A3550" strokeWidth={1} />
          <Circle cx={6} cy={6} r={10} fill="#FFF3C8" opacity={0.35} />
          <Rect x={3.6} y={-2.4} width={4.8} height={1.8} rx={0.7} fill="#3A3550" />
          <Ellipse cx={6} cy={5} rx={5.4} ry={6.2} fill="#F2A33A" />
          <Ellipse cx={5.4} cy={4.4} rx={2.8} ry={3.4} fill="#FFE7A8" />
          <Rect x={3.6} y={10.6} width={4.8} height={1.8} rx={0.7} fill="#3A3550" />
          <Path d="M6 12.4 L6 15.6" stroke="#E0533A" strokeWidth={1.1} strokeLinecap="round" />
        </G>
      );
    default:
      return (
        <G transform="translate(80 33) rotate(22)">
          <Path d="M-13 4 L13 4 L14 -2 L8 -12 L4 -4 L0 -14 L-4 -4 L-8 -12 L-14 -2 Z" fill="#4FAE57" stroke={C.greenDark} strokeWidth={1.2} strokeLinejoin="round" />
          <Circle cx={-8} cy={-12} r={1.6} fill={C.gold} />
          <Circle cx={0} cy={-14} r={1.6} fill={C.gold} />
          <Circle cx={8} cy={-12} r={1.6} fill={C.gold} />
          <Circle cx={0} cy={-1} r={4.4} fill={C.gold} stroke={C.goldDark} strokeWidth={1} />
          <Path d="M-0.8 -3 l1.4 -0.8 v4.6" stroke={C.goldDark} strokeWidth={1.1} strokeLinecap="round" fill="none" />
        </G>
      );
  }
}

/** Red envelope (li xi) held up in a hand, for the Tet outfit. */
function RedEnvelope({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y - 9}) rotate(-12)`}>
      <Rect x={-6.5} y={-9} width={13} height={17} rx={1.8} fill="#D7263D" stroke="#9E1027" strokeWidth={0.8} />
      <Path d="M-6.5 -6 L0 -1.5 L6.5 -6" stroke="#F4B400" strokeWidth={1.2} fill="none" strokeLinejoin="round" />
      <Circle cx={0} cy={2} r={2.6} fill="#F4B400" />
    </G>
  );
}

/** Coine in a pose, on a transparent background. */
export function MascotArt({ pose, outfit }: { pose: MascotPose; outfit: MascotOutfit }) {
  if (pose === "peek") {
    return (
      <G>
        <HalfBody />
        {/* The face sits in the visible half; the hat follows the head top, which moved down 34. */}
        <G transform="translate(0 12)">
          <Face expression="smile" look={[0, -1]} />
        </G>
        <G transform="translate(0 34)">
          <Headwear outfit={outfit} />
        </G>
        <Hand x={27} y={99} r={5.6} />
        <Hand x={93} y={99} r={5.6} />
      </G>
    );
  }
  const spec = POSES[pose];
  const holdsEnvelope = outfit === "tet" && spec.freeHand;
  return (
    <G>
      {spec.behind}
      {spec.feet ? <Feet /> : null}
      <Body />
      <Face expression={spec.expression} look={spec.look} cheeks={spec.cheeks} />
      <Headwear outfit={outfit} />
      {holdsEnvelope ? <RedEnvelope x={spec.freeHand![0]} y={spec.freeHand![1]} /> : null}
      {spec.held}
      {spec.arms.map((arm, index) => (
        <Limb key={index} arm={arm} />
      ))}
      {spec.front}
    </G>
  );
}

/**
 * The mascot as a standalone picture. `outfit` defaults to the active theme's.
 * `viewBox` can crop the 120 x 120 canvas (e.g. "10 10 100 100" to zoom in).
 */
export function Mascot({
  pose = "idle",
  size,
  outfit,
  viewBox = "0 0 120 120"
}: {
  pose?: MascotPose;
  size: number;
  outfit?: MascotOutfit;
  viewBox?: string;
}) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox={viewBox}>
      <MascotArt pose={pose} outfit={outfit ?? theme.mascotOutfit} />
    </Svg>
  );
}
