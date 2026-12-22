import { glyphs } from "../shared/icons/glyphs";
import type { MascotOutfit } from "../theme/types";

/**
 * SVG markup for home-screen widgets. Widgets are drawn by the launcher from
 * plain views, so pictures go in as SVG strings rather than React components.
 */

/** One of the app's line icons as an SVG string. */
export function iconSvg(name: keyof typeof glyphs, color: string, strokeWidth = 2) {
  const glyph = glyphs[name] as { d?: string; circles?: [number, number, number][] };
  const path = glyph.d
    ? `<path d="${glyph.d}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
    : "";
  const circles = (glyph.circles ?? [])
    .map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${color}" stroke-width="${strokeWidth}" fill="none"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${path}${circles}</svg>`;
}

const HEADWEAR: Record<MascotOutfit, string> = {
  classic: `<g transform="translate(80 33) rotate(22)">
    <path d="M-13 4 L13 4 L14 -2 L8 -12 L4 -4 L0 -14 L-4 -4 L-8 -12 L-14 -2 Z" fill="#4FAE57" stroke="#2D7A37" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="-8" cy="-12" r="1.6" fill="#D9A92E"/><circle cx="0" cy="-14" r="1.6" fill="#D9A92E"/><circle cx="8" cy="-12" r="1.6" fill="#D9A92E"/>
    <circle cx="0" cy="-1" r="4.4" fill="#D9A92E" stroke="#A97E14" stroke-width="1"/></g>`,
  jungle: `<g transform="translate(80 34) rotate(20)">
    <path d="M-2 0 Q-15 -7 -19 3 Q-8 7 -2 0 Z" fill="#4FAE57"/><path d="M2 0 Q15 -10 19 -2 Q8 5 2 0 Z" fill="#79CB7F"/>
    <path d="M0 -2 Q-4 -15 4 -19 Q7 -8 0 -2 Z" fill="#3E9A49"/>
    ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6" rx="3.4" ry="5" fill="#F25C78" transform="rotate(${a} 0 -1)"/>`).join("")}
    <circle cx="0" cy="-1" r="2.2" fill="#FFD166"/></g>`,
  desert: `<g transform="translate(62 33) rotate(-10)">
    <ellipse cx="0" cy="0" rx="27" ry="5.5" fill="#B98249"/>
    <path d="M-14 -1 Q-15 -17 -5 -18 Q0 -14 5 -18 Q15 -17 14 -1 Z" fill="#D9A86A"/>
    <path d="M-14 -6 Q0 -3 14 -6 L14 -1 Q0 2 -14 -1 Z" fill="#9C4A2A"/><circle cx="8" cy="-3.5" r="2.2" fill="#F06C9B"/></g>`,
  christmas: `<g transform="translate(60 34) rotate(-4)">
    <path d="M-19 2 Q-15 -20 3 -25 Q18 -28 26 -14 Q15 -18 11 -10 Q8 -3 19 2 Z" fill="#D7263D"/>
    <rect x="-21" y="-2" width="42" height="9" rx="4.5" fill="#FFFFFF"/><circle cx="26" cy="-14" r="5" fill="#FFFFFF"/></g>`,
  tet: `<g transform="translate(82 33) rotate(24)">
    <path d="M-14 4 Q-4 -2 4 -6 Q10 -9 16 -16" stroke="#6B3E26" stroke-width="2" stroke-linecap="round" fill="none"/>
    ${[
      [-9, 0, 4.2],
      [6, -7, 3.6],
      [14, -15, 3]
    ]
      .map(
        ([x, y, r]) =>
          [0, 72, 144, 216, 288]
            .map((a) => `<ellipse cx="${x}" cy="${y - r * 0.8}" rx="${r * 0.55}" ry="${r * 0.8}" fill="#F4B400" transform="rotate(${a} ${x} ${y})"/>`)
            .join("") + `<circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="#C1440E"/>`
      )
      .join("")}</g>`,
  beach: `<g transform="translate(68 32) rotate(12)">
    <ellipse cx="0" cy="0" rx="27" ry="6" fill="#E9C77B" stroke="#C79A45" stroke-width="1"/>
    <path d="M-13 -1 Q-13 -16 0 -16 Q13 -16 13 -1 Z" fill="#F0D48E"/>
    <path d="M-13 -6 Q0 -3 13 -6 L13 -1 Q0 2 -13 -1 Z" fill="#1FA3B0"/>
    <path d="M12 -3 L19 4 L15.5 4.6 Z M12 -3 L15 6 L12.4 6.4 Z" fill="#1FA3B0"/>
    <circle cx="-7" cy="-4" r="3" fill="#F2765A"/><circle cx="-7" cy="-4" r="1.3" fill="#FFE08A"/></g>`,
  luxury: `<g transform="translate(68 31) rotate(12)">
    <ellipse cx="0" cy="0" rx="20" ry="4.4" fill="#1A1814" stroke="#6E6450" stroke-width="0.8"/>
    <path d="M-12 -1 L-11 -27 Q0 -29.5 11 -27 L12 -1 Z" fill="#242018" stroke="#6E6450" stroke-width="0.8"/>
    <ellipse cx="0" cy="-27.4" rx="11" ry="2.6" fill="#3A352B"/>
    <path d="M-12 -8 L12 -8 L12 -2.4 L-12 -2.4 Z" fill="#D9B65E"/>
    <path d="M0 -8 L2.6 -5.2 L0 -2.4 L-2.6 -5.2 Z" fill="#8E2C3B"/></g>`,
  cosmos: `<g transform="translate(60 32)">
    <path d="M-10 -0.5 L-17 -17 M10 -0.5 L17 -17" stroke="#6A57E0" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M-22 5.5 Q0 -9 22 5.5" stroke="#6A57E0" stroke-width="3.6" stroke-linecap="round" fill="none"/>
    <circle cx="-17" cy="-18" r="5.4" fill="#FFE39A" opacity="0.45"/><circle cx="-17" cy="-18" r="3.4" fill="#F5C25A"/>
    <circle cx="17" cy="-18" r="5.4" fill="#FFE39A" opacity="0.45"/><circle cx="17" cy="-18" r="3.4" fill="#F5C25A"/></g>`,
  cottoncandy: `<g transform="translate(78 34) rotate(18)">
    <path d="M0 0 Q-14 -13 -19 -3 Q-17 7 0 0 Z" fill="#F06292"/><path d="M0 0 Q14 -13 19 -3 Q17 7 0 0 Z" fill="#F06292"/>
    <path d="M-2 -1 Q-11 -8 -14 -3 M2 -1 Q11 -8 14 -3" stroke="#FFB6D2" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M-2 2 L-7 12 L-3 11 Z M2 2 L7 12 L3 11 Z" fill="#C2185B"/><circle cx="0" cy="0" r="3.6" fill="#C2185B"/></g>`,
  nationalday: `<g transform="translate(62 32) rotate(-6)">
    <path d="M-27 1 Q0 -27 0 -27 Q0 -27 27 1 Q0 7 -27 1 Z" fill="#EBCF94" stroke="#B9944E" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M-17 -8 Q0 -5 17 -8 M-9 -16 Q0 -14 9 -16" stroke="#B9944E" stroke-width="0.8" fill="none" opacity="0.7"/>
    <path d="M-27 1 Q0 7 27 1" stroke="#9C7A3A" stroke-width="1.2" fill="none"/></g>`,
  vault: `<g transform="translate(80 32) rotate(-35)">
    <circle cx="-10" cy="0" r="5.6" fill="none" stroke="#D9A92E" stroke-width="3"/>
    <path d="M-4.6 0 L14 0" stroke="#D9A92E" stroke-width="3" stroke-linecap="round"/>
    <path d="M8 0 L8 5 M12.5 0 L12.5 3.6" stroke="#D9A92E" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-2 -5 L2 5 L5 -4 Z" fill="#0B6670"/></g>`,
  zen: `<g transform="translate(80 32) rotate(18)">
    <path d="M0 6 L0 -16" stroke="#7FA36E" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M0 -12 Q10 -18 18 -14 Q9 -10 0 -12 Z" fill="#6E9A5B"/><path d="M0 -4 Q-9 -12 -17 -9 Q-9 -4 0 -4 Z" fill="#86AE72"/>
    <path d="M0 -12 Q4 -22 11 -24 Q6 -16 0 -12 Z" fill="#4E7444"/></g>`,
  autumn: `<g transform="translate(80 33) rotate(20)">
    <path d="M0 4 L0 1 L-7 2 L-6 -2 L-11 -5 L-7 -6 L-8 -11 L-3.5 -8.5 L0 -14 L3.5 -8.5 L8 -11 L7 -6 L11 -5 L6 -2 L7 2 L0 1 Z" fill="#E0662A" stroke-linejoin="round"/>
    <ellipse cx="-12" cy="6" rx="3.4" ry="4.2" fill="#B8743A"/><path d="M-16 3.6 Q-12 0 -8 3.6 Z" fill="#6B4226"/></g>`,
  lanterns: `<g transform="translate(76 26) rotate(12)">
    <path d="M-8 -6 L10 -6" stroke="#3A3550" stroke-width="2" stroke-linecap="round"/>
    <circle cx="6" cy="6" r="10" fill="#FFF3C8" opacity="0.35"/>
    <ellipse cx="6" cy="5" rx="5.4" ry="6.2" fill="#F2A33A"/><ellipse cx="5.4" cy="4.4" rx="2.8" ry="3.4" fill="#FFE7A8"/>
    <rect x="3.6" y="-2.4" width="4.8" height="1.8" rx="0.7" fill="#3A3550"/><rect x="3.6" y="10.6" width="4.8" height="1.8" rx="0.7" fill="#3A3550"/></g>`
};

/** Coine's head and shoulders (no limbs), dressed for the theme. */
export function mascotSvg(outfit: MascotOutfit) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 6 84 98">
  <circle cx="60" cy="66" r="36" fill="#D9A92E" stroke="#A97E14" stroke-width="1"/>
  <path d="M29.6 51.8 A33.5 33.5 0 0 1 48.5 34.5" stroke="#F6D978" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <circle cx="60" cy="66" r="31" fill="#3E9A49"/>
  <ellipse cx="47" cy="50" rx="13" ry="8" fill="#79CB7F" opacity="0.35" transform="rotate(-32 47 50)"/>
  <ellipse cx="47" cy="68" rx="5.6" ry="6.6" fill="#151515"/><ellipse cx="73" cy="68" rx="5.6" ry="6.6" fill="#151515"/>
  <ellipse cx="45.2" cy="65.6" rx="1.8" ry="2.2" fill="#FFFFFF"/><ellipse cx="71.2" cy="65.6" rx="1.8" ry="2.2" fill="#FFFFFF"/>
  <path d="M55 78 Q60 83 65 78" stroke="#D9A92E" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  ${HEADWEAR[outfit]}
</svg>`;
}
