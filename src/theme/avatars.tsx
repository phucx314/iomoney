import { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { MASCOT_POSES, MascotArt, MascotPose } from "./mascot";
import { useTheme } from "./ThemeProvider";

/**
 * Built-in profile avatars. They keep their own colors on every theme (like a
 * photo would), drawn on a 64 x 64 canvas that the caller clips to a circle.
 */

const INK = "#2B2622";
const WHITE = "#FFFFFF";

function Eyes({ y, dx = 7, r = 2.6, cx = 32 }: { y: number; dx?: number; r?: number; cx?: number }) {
  return (
    <G>
      {[cx - dx, cx + dx].map((x) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={r} fill={INK} />
          <Circle cx={x - r * 0.32} cy={y - r * 0.36} r={r * 0.34} fill={WHITE} />
        </G>
      ))}
    </G>
  );
}

function Cheeks({ y, dx = 12, r = 3, color = "#FF8FA3", cx = 32 }: { y: number; dx?: number; r?: number; color?: string; cx?: number }) {
  return (
    <G opacity={0.6}>
      <Circle cx={cx - dx} cy={y} r={r} fill={color} />
      <Circle cx={cx + dx} cy={y} r={r} fill={color} />
    </G>
  );
}

function Smile({ y, w = 3, cx = 32, color = INK }: { y: number; w?: number; cx?: number; color?: string }) {
  return <Path d={`M${cx - w} ${y} Q${cx} ${y + w * 0.95} ${cx + w} ${y}`} stroke={color} strokeWidth={1.8} strokeLinecap="round" fill="none" />;
}

/** The "w" mouth under a nose, used by cats, dogs and tigers. */
function CatMouth({ y, color = INK }: { y: number; color?: string }) {
  return (
    <Path
      d={`M32 ${y} q-1.3 2.4 -3.6 1.5 M32 ${y} q1.3 2.4 3.6 1.5`}
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      fill="none"
    />
  );
}

function Sparkle({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return <Path d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`} fill={color} />;
}

type AvatarPreset = { id: string; name: string; background: string; art?: ReactNode; mascot?: MascotPose };

/** Coine in every pose. It wears the active theme's outfit, so these change with the theme. */
const MASCOT_AVATARS: AvatarPreset[] = MASCOT_POSES.map(({ pose, name }) => ({ id: `coine-${pose}`, name: `Coine: ${name}`, background: "#FFF3D6", mascot: pose }));

export const AVATAR_PRESETS: AvatarPreset[] = [
  ...MASCOT_AVATARS,
  {
    id: "cat",
    name: "Ginger cat",
    background: "#FFE3C4",
    art: (
      <G>
        <Path d="M15 30 L17 11 L30 21 Z M49 30 L47 11 L34 21 Z" fill="#F08A3C" />
        <Path d="M18.5 25 L19.5 15.5 L26 21 Z M45.5 25 L44.5 15.5 L38 21 Z" fill="#FFB8A8" />
        <Ellipse cx={32} cy={37} rx={19} ry={17} fill="#F4A259" />
        <Path d="M32 21 v6 M27 22 l1 4 M37 22 l-1 4" stroke="#D9772E" strokeWidth={2} strokeLinecap="round" />
        <Ellipse cx={32} cy={43} rx={8} ry={5.5} fill="#FFE9D2" />
        <Eyes y={36} dx={7.5} />
        <Cheeks y={42} dx={12.5} />
        <Path d="M30.2 40.3 h3.6 l-1.8 2.2 z" fill="#E86A7A" />
        <CatMouth y={42.6} />
        <Path d="M13 39 l8 1.2 M13 44.5 l8 -1 M51 39 l-8 1.2 M51 44.5 l-8 -1" stroke="#C4703A" strokeWidth={1.2} strokeLinecap="round" />
      </G>
    )
  },
  {
    id: "fox",
    name: "Fox",
    background: "#FFE6D3",
    art: (
      <G>
        <Path d="M13 30 L17 9 L29 21 Z M51 30 L47 9 L35 21 Z" fill="#E06A2C" />
        <Path d="M17 25 L18.5 14 L25 21 Z M47 25 L45.5 14 L39 21 Z" fill="#4A2C22" />
        <Path d="M12 28 Q14 18 32 18 Q50 18 52 28 Q52 44 32 54 Q12 44 12 28 Z" fill="#EB7A34" />
        <Path d="M18 36 Q25 33 32 38 Q39 33 46 36 Q42 49 32 54 Q22 49 18 36 Z" fill="#FFF5EC" />
        <Eyes y={32} dx={8} />
        <Cheeks y={41} dx={12} color="#FF9F8A" />
        <Ellipse cx={32} cy={44} rx={2.6} ry={2} fill={INK} />
        <Smile y={47} w={2.4} />
      </G>
    )
  },
  {
    id: "panda",
    name: "Panda",
    background: "#DDF2E3",
    art: (
      <G>
        <Circle cx={17} cy={20} r={7.5} fill="#2F2F35" />
        <Circle cx={47} cy={20} r={7.5} fill="#2F2F35" />
        <Ellipse cx={32} cy={37} rx={20} ry={18} fill={WHITE} />
        <Ellipse cx={24} cy={35} rx={5} ry={6.5} fill="#2F2F35" transform="rotate(-25 24 35)" />
        <Ellipse cx={40} cy={35} rx={5} ry={6.5} fill="#2F2F35" transform="rotate(25 40 35)" />
        <Circle cx={24.5} cy={34.5} r={2.2} fill={WHITE} />
        <Circle cx={39.5} cy={34.5} r={2.2} fill={WHITE} />
        <Circle cx={24.8} cy={34.8} r={1.2} fill={INK} />
        <Circle cx={39.2} cy={34.8} r={1.2} fill={INK} />
        <Cheeks y={43} dx={13} color="#FFB3C1" />
        <Ellipse cx={32} cy={42} rx={2.8} ry={2} fill={INK} />
        <CatMouth y={44} />
      </G>
    )
  },
  {
    id: "bear",
    name: "Brown bear",
    background: "#F6E6D4",
    art: (
      <G>
        <Circle cx={17} cy={21} r={7.5} fill="#9B6A45" />
        <Circle cx={47} cy={21} r={7.5} fill="#9B6A45" />
        <Circle cx={17} cy={21} r={4} fill="#D9A77F" />
        <Circle cx={47} cy={21} r={4} fill="#D9A77F" />
        <Circle cx={32} cy={37} r={19} fill="#B07A50" />
        <Ellipse cx={32} cy={43} rx={8.5} ry={6.5} fill="#EBCDAE" />
        <Eyes y={35} dx={8} />
        <Cheeks y={41} dx={13} color="#F2A08B" />
        <Ellipse cx={32} cy={40.6} rx={3} ry={2.2} fill={INK} />
        <Smile y={44.5} w={2.6} />
      </G>
    )
  },
  {
    id: "bunny",
    name: "Bunny",
    background: "#FCE3EC",
    art: (
      <G>
        <Ellipse cx={24} cy={16} rx={5.5} ry={13} fill={WHITE} transform="rotate(-10 24 16)" />
        <Ellipse cx={40} cy={16} rx={5.5} ry={13} fill={WHITE} transform="rotate(10 40 16)" />
        <Ellipse cx={24} cy={17} rx={2.6} ry={9} fill="#FFB6CB" transform="rotate(-10 24 17)" />
        <Ellipse cx={40} cy={17} rx={2.6} ry={9} fill="#FFB6CB" transform="rotate(10 40 17)" />
        <Ellipse cx={32} cy={40} rx={18} ry={16} fill={WHITE} />
        <Eyes y={38} dx={7} />
        <Cheeks y={44} dx={11} color="#FF9EB8" />
        <Path d="M30 42 h4 l-2 2 z" fill="#F27A9B" />
        <CatMouth y={44} />
        <Rect x={30.7} y={46.2} width={2.6} height={2.6} rx={0.6} fill={WHITE} stroke="#E7C9D3" strokeWidth={0.8} />
      </G>
    )
  },
  {
    id: "owl",
    name: "Night owl",
    background: "#E6E6FA",
    art: (
      <G>
        <Path d="M14 27 L16 12 L24 20 Q32 17 40 20 L48 12 L50 27 Q54 52 32 55 Q10 52 14 27 Z" fill="#7A67B8" />
        <Ellipse cx={32} cy={46} rx={10} ry={8} fill="#B8ABE3" />
        <Path d="M27.5 45 q2.2 2.2 4.5 0 q2.2 2.2 4.5 0 M29.5 49.5 q1.2 1.4 2.5 0 q1.2 1.4 2.5 0" stroke="#8E7CC9" strokeWidth={1.4} strokeLinecap="round" fill="none" />
        <Circle cx={24} cy={31} r={7.5} fill={WHITE} />
        <Circle cx={40} cy={31} r={7.5} fill={WHITE} />
        <Eyes y={31.5} dx={8} r={3.6} />
        <Path d="M29.5 37 L34.5 37 L32 41.5 Z" fill="#F4B03E" />
      </G>
    )
  },
  {
    id: "frog",
    name: "Frog",
    background: "#E2F5D6",
    art: (
      <G>
        <Circle cx={22} cy={23} r={8} fill="#5DB34A" />
        <Circle cx={42} cy={23} r={8} fill="#5DB34A" />
        <Ellipse cx={32} cy={39} rx={21} ry={15} fill="#6CC257" />
        <Circle cx={22} cy={23} r={5} fill={WHITE} />
        <Circle cx={42} cy={23} r={5} fill={WHITE} />
        <Eyes y={23.5} dx={10} r={2.6} />
        <Circle cx={29.5} cy={34} r={0.9} fill="#2E6B25" />
        <Circle cx={34.5} cy={34} r={0.9} fill="#2E6B25" />
        <Cheeks y={41} dx={15} color="#FF9C9C" />
        <Path d="M20 40 Q32 50 44 40" stroke="#2E6B25" strokeWidth={2} strokeLinecap="round" fill="none" />
      </G>
    )
  },
  {
    id: "penguin",
    name: "Penguin",
    background: "#D8ECFA",
    art: (
      <G>
        <Ellipse cx={32} cy={37} rx={20} ry={19} fill="#2F3B4C" />
        <Path d="M32 27 Q38 20 45 26 Q50 34 44 46 Q38 53 32 53 Q26 53 20 46 Q14 34 19 26 Q26 20 32 27 Z" fill={WHITE} />
        <Eyes y={35} dx={7} />
        <Cheeks y={42} dx={11} color="#FFA8B8" />
        <Path d="M28.5 40 Q32 37.5 35.5 40 Q32 44.5 28.5 40 Z" fill="#F7A531" />
      </G>
    )
  },
  {
    id: "koala",
    name: "Koala",
    background: "#E5EBF0",
    art: (
      <G>
        <Circle cx={15} cy={26} r={10} fill="#8E9AA8" />
        <Circle cx={49} cy={26} r={10} fill="#8E9AA8" />
        <Circle cx={15} cy={26} r={6} fill="#E3E8EE" />
        <Circle cx={49} cy={26} r={6} fill="#E3E8EE" />
        <Ellipse cx={32} cy={38} rx={18} ry={17} fill="#A3AFBC" />
        <Eyes y={35} dx={8.5} />
        <Cheeks y={43} dx={12.5} color="#F5B3C0" />
        <Ellipse cx={32} cy={41} rx={4.2} ry={5.5} fill="#3A3F47" />
        <Ellipse cx={30.8} cy={39} rx={1.2} ry={1.6} fill={WHITE} opacity={0.35} />
        <Smile y={48.5} w={2.4} />
      </G>
    )
  },
  {
    id: "tiger",
    name: "Tiger cub",
    background: "#FFF0CE",
    art: (
      <G>
        <Circle cx={17} cy={21} r={6.5} fill="#F09A30" />
        <Circle cx={47} cy={21} r={6.5} fill="#F09A30" />
        <Circle cx={17} cy={21} r={3.2} fill="#FFE8C8" />
        <Circle cx={47} cy={21} r={3.2} fill="#FFE8C8" />
        <Ellipse cx={32} cy={37} rx={20} ry={18} fill="#F5A43A" />
        <Path
          d="M32 20 v5 M27 21 l1 4 M37 21 l-1 4 M12.5 34 l6 1.5 M13 40 l5.5 -0.5 M51.5 34 l-6 1.5 M51 40 l-5.5 -0.5"
          stroke="#3B2A20"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path d="M23 43 Q32 35 41 43 Q41 51 32 51 Q23 51 23 43 Z" fill="#FFF6E6" />
        <Eyes y={34} dx={7.5} />
        <Path d="M29.5 40.5 h5 l-2.5 2.6 z" fill="#3B2A20" />
        <CatMouth y={43} />
      </G>
    )
  },
  {
    id: "piggy",
    name: "Piggy bank",
    background: "#FDE3E7",
    art: (
      <G>
        <Path d="M14 28 L16 15 L26 22 Z M50 28 L48 15 L38 22 Z" fill="#F08DA3" />
        <Ellipse cx={32} cy={38} rx={19} ry={16} fill="#F7A9BA" />
        <Rect x={27} y={23} width={10} height={2.4} rx={1.2} fill="#D9708A" />
        <Circle cx={32} cy={13} r={6} fill="#F5C542" />
        <Circle cx={32} cy={13} r={3.8} fill="none" stroke="#D9A21E" strokeWidth={1.2} />
        <Eyes y={35} dx={8.5} />
        <Cheeks y={41} dx={14} color="#FF7F9C" />
        <Ellipse cx={32} cy={42} rx={7} ry={5} fill="#F28BA2" />
        <Ellipse cx={29.5} cy={42} rx={1.2} ry={1.8} fill="#C9607A" />
        <Ellipse cx={34.5} cy={42} rx={1.2} ry={1.8} fill="#C9607A" />
      </G>
    )
  },
  {
    id: "chick",
    name: "Chick",
    background: "#FFF4C7",
    art: (
      <G>
        <Circle cx={32} cy={38} r={19} fill="#FFD84A" />
        <Path d="M30 20 Q30 12 34 15 Q35 11 37.5 16" stroke="#F2B705" strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Path d="M14 42 q3 4 7 3 M50 42 q-3 4 -7 3" stroke="#F2B705" strokeWidth={1.8} strokeLinecap="round" fill="none" />
        <Eyes y={35} dx={7.5} />
        <Cheeks y={42} dx={12} color="#FF9B7A" />
        <Path d="M28.5 40 L35.5 40 L32 44.5 Z" fill="#F58A2E" />
      </G>
    )
  },
  {
    id: "goat",
    name: "Little goat",
    background: "#EFE6D6",
    art: (
      <G>
        <Path d="M24 21 Q19 10 12 14 Q17 15 19 23 Z M40 21 Q45 10 52 14 Q47 15 45 23 Z" fill="#B08A5E" />
        <Ellipse cx={13} cy={31} rx={7} ry={3.5} fill="#F1E7D6" transform="rotate(20 13 31)" />
        <Ellipse cx={51} cy={31} rx={7} ry={3.5} fill="#F1E7D6" transform="rotate(-20 51 31)" />
        <Ellipse cx={13} cy={31} rx={4} ry={1.8} fill="#F4C7B8" transform="rotate(20 13 31)" />
        <Ellipse cx={51} cy={31} rx={4} ry={1.8} fill="#F4C7B8" transform="rotate(-20 51 31)" />
        <Path d="M29.5 50 Q32 59 34.5 50 Z" fill="#E2D4BC" />
        <Path d="M18 27 Q32 14 46 27 Q48 42 38 50 Q32 54 26 50 Q16 42 18 27 Z" fill="#FBF5EA" />
        <Path d="M27 22 q2.5 3 5 0 q2.5 3 5 0" stroke="#E2D4BC" strokeWidth={2} strokeLinecap="round" fill="none" />
        <Eyes y={33} dx={7} />
        <Cheeks y={40} dx={12} color="#F7A8A0" />
        <Ellipse cx={32} cy={44} rx={5} ry={3.2} fill="#F4C7B8" />
        <Circle cx={30.4} cy={43.6} r={0.8} fill={INK} />
        <Circle cx={33.6} cy={43.6} r={0.8} fill={INK} />
      </G>
    )
  },
  {
    id: "shiba",
    name: "Shiba",
    background: "#FFE9D6",
    art: (
      <G>
        <Path d="M14 30 L16 11 L28 20 Z M50 30 L48 11 L36 20 Z" fill="#D98443" />
        <Path d="M17.5 25 L18.5 15 L25 20 Z M46.5 25 L45.5 15 L39 20 Z" fill="#FFF3E6" />
        <Ellipse cx={32} cy={37} rx={20} ry={17} fill="#E59A55" />
        <Path d="M14 38 Q20 30 27 34 Q32 37 37 34 Q44 30 50 38 Q48 52 32 53 Q16 52 14 38 Z" fill="#FFF6EC" />
        <Ellipse cx={24} cy={28} rx={1.8} ry={1.1} fill="#FFF6EC" />
        <Ellipse cx={40} cy={28} rx={1.8} ry={1.1} fill="#FFF6EC" />
        <Eyes y={33.5} dx={8} />
        <Cheeks y={43} dx={13} color="#FFA48C" />
        <Ellipse cx={32} cy={41} rx={2.8} ry={2} fill={INK} />
        <CatMouth y={43} />
      </G>
    )
  },
  {
    id: "whale",
    name: "Whale",
    background: "#D3EEF8",
    art: (
      <G>
        <Path d="M32 17 V9 M32 17 Q31 11 26 9 M32 17 Q33 11 38 9" stroke="#5BB5E0" strokeWidth={2} strokeLinecap="round" fill="none" />
        <Path d="M10 38 Q10 20 32 20 Q54 20 54 38 Q54 52 32 52 Q10 52 10 38 Z" fill="#4C8FD0" />
        <Path d="M14 43 Q32 50 50 43 Q46 52 32 52 Q18 52 14 43 Z" fill="#BFE2F7" />
        <Eyes y={34} dx={9} />
        <Cheeks y={39} dx={15} color="#FF9EB5" />
        <Smile y={39} w={3.4} />
      </G>
    )
  },
  {
    id: "cactus",
    name: "Cactus",
    background: "#E6F4DC",
    art: (
      <G>
        <Path d="M23 32 h-4 a3 3 0 0 1 -3 -3 v-5 M41 28 h4 a3 3 0 0 0 3 -3 v-5" stroke="#5FAE5C" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Rect x={23} y={16} width={18} height={30} rx={9} fill="#5FAE5C" />
        <Path d="M27 21 l-1.2 -1.2 M37 21 l1.2 -1.2 M26.5 39 l-1.2 1.2 M37.5 39 l1.2 1.2" stroke="#3F8A3F" strokeWidth={1.1} strokeLinecap="round" />
        <Circle cx={32} cy={15} r={3.2} fill="#F06C9B" />
        <Circle cx={32} cy={15} r={1.2} fill="#FFD86A" />
        <Eyes y={29} dx={4.5} r={2} />
        <Cheeks y={33} dx={7} r={2} color="#FF9EB0" />
        <Smile y={33} w={2.2} />
        <Path d="M20 44 H44 L41 56 H23 Z" fill="#D9774B" />
        <Rect x={18} y={41} width={28} height={5} rx={2} fill="#E88D5E" />
      </G>
    )
  },
  {
    id: "sprout",
    name: "Sprout",
    background: "#DDF1E4",
    art: (
      <G>
        <Path d="M32 31 Q20 31 16 19 Q28 16 32 31 Z" fill="#4FAF6C" />
        <Path d="M32 31 Q44 29 49 15 Q35 14 32 31 Z" fill="#6CC584" />
        <Path d="M32 31 Q24 25 19 20 M32 31 Q40 23 46 17" stroke="#3D8E55" strokeWidth={1.2} strokeLinecap="round" fill="none" />
        <Path d="M32 30 v8" stroke="#3D8E55" strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M18 38 H46 L42 56 H22 Z" fill="#E8A15A" />
        <Rect x={16} y={35} width={32} height={6} rx={3} fill="#F3B676" />
        <Eyes y={46} dx={6} r={2.2} />
        <Cheeks y={50} dx={10} r={2.4} color="#FF9F8C" />
        <Smile y={50} w={2.6} />
      </G>
    )
  },
  {
    id: "sun",
    name: "Sunny",
    background: "#FFF1C4",
    art: (
      <G>
        <Path
          d="M32 9 v6 M32 53 v6 M7 34 h6 M51 34 h6 M14.3 16.3 L18.6 20.6 M49.7 16.3 L45.4 20.6 M14.3 51.7 L18.6 47.4 M49.7 51.7 L45.4 47.4"
          stroke="#F5A623"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Circle cx={32} cy={34} r={14} fill="#FFC93C" />
        <Eyes y={32} dx={5.5} r={2.2} />
        <Cheeks y={37} dx={9} r={2.4} color="#FF9A6B" />
        <Smile y={37} w={3.2} />
      </G>
    )
  },
  {
    id: "moon",
    name: "Sleepy moon",
    background: "#2E3560",
    art: (
      <G>
        <Sparkle x={47} y={15} s={3} color="#FFE9A6" />
        <Sparkle x={52} y={44} s={2.2} color="#FFE9A6" />
        <Sparkle x={13} y={14} s={1.8} color="#FFE9A6" />
        <Circle cx={30} cy={34} r={19} fill="#FFDD7A" />
        <Circle cx={39} cy={27} r={15} fill="#2E3560" />
        <Path d="M14.5 36 q2 2 4 0 M21.5 39.5 q2 2 4 0" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        <Circle cx={15} cy={41.5} r={2.2} fill="#FF9E7A" opacity={0.6} />
        <Path d="M18 45 q3 2.5 6 0" stroke={INK} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </G>
    )
  },
  {
    id: "mushroom",
    name: "Mushroom",
    background: "#FDE7E1",
    art: (
      <G>
        <Path d="M24 35 Q23 52 26 55 H38 Q41 52 40 35 Z" fill="#FFF4E2" />
        <Path d="M10 36 Q10 14 32 13 Q54 14 54 36 Q32 41 10 36 Z" fill="#E5533D" />
        <Circle cx={22} cy={25} r={3.5} fill="#FFF4E2" />
        <Circle cx={37} cy={20} r={2.6} fill="#FFF4E2" />
        <Circle cx={45} cy={29} r={3} fill="#FFF4E2" />
        <Circle cx={31} cy={31} r={2} fill="#FFF4E2" />
        <Eyes y={44} dx={4} r={1.9} />
        <Cheeks y={48} dx={6.5} r={2} color="#FF9E9E" />
        <Smile y={48} w={2} />
      </G>
    )
  }
];

export function findAvatarPreset(id: string) {
  return AVATAR_PRESETS.find((preset) => preset.id === id);
}

/**
 * Draws a built-in avatar, filling a square of `size`. Clip it to a circle in the caller.
 * `size="100%"` fills the parent exactly, even when its width is a fraction of a pixel
 * (a measured, rounded-down size left a thin flat strip on the right and bottom of the circle).
 */
export function PresetAvatarArt({ id, size }: { id: string; size: number | "100%" }) {
  const { mascotOutfit } = useTheme();
  const preset = findAvatarPreset(id) ?? AVATAR_PRESETS[0];
  if (preset.mascot) {
    return (
      <Svg width={size} height={size} viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice">
        <Rect x={0} y={0} width={120} height={120} fill={preset.background} />
        {/* Nudged up a little so hats and feet both stay inside the round crop. */}
        <G transform="translate(0 -3)">
          <MascotArt pose={preset.mascot} outfit={mascotOutfit} />
        </G>
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" preserveAspectRatio="xMidYMid slice">
      <Rect x={0} y={0} width={64} height={64} fill={preset.background} />
      {preset.art}
    </Svg>
  );
}
