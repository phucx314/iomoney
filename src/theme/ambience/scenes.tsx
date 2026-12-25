import { ReactNode } from "react";
import Svg, { G } from "react-native-svg";
import { Flutter, LightInTurn, Mover, Ripple, RIPPLE_FROM, RIPPLE_TO, rippleOpacity, seeded, Turn, Twinkle } from "./engine";
import { artOverlay } from "./movingArt";

/**
 * Theme animations move the art's OWN small loose pieces, never new shapes: the snowflakes
 * the Christmas card draws fall, Tet's blossom petals drop from the branch, the beach gulls
 * glide, drawn stars and sparkles twinkle on the spot. The big art never moves.
 *
 * An art piece is listed once, with where the art draws it. While the art is still, these
 * overlays draw the pieces right there inside the art's Svg (so the still card is exactly
 * the drawing). While animations run they are left out of the Svg and the same pieces move
 * over it instead, starting from those spots, so nothing is drawn twice.
 */

/** A drawn piece: its centre on the card and its drawing around (0, 0), in card pixels. */
export type ArtPiece = {
  x: number;
  y: number;
  /** Side of a square that holds the whole drawing. */
  size: number;
  draw: ReactNode;
  /** An extra copy of a drawn piece that only exists while moving (it starts off the card). */
  extra?: boolean;
};

type Pieces = { pieces: ArtPiece[] };

function PieceSvg({ size, children }: { size: number; children: ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} pointerEvents="none">
      {children}
    </Svg>
  );
}

/** The pieces drawn in place, inside the art's Svg (used while the art is still). */
function StillPieces({ pieces }: Pieces) {
  return (
    <>
      {pieces.map((piece, index) =>
        piece.extra ? null : (
          <G key={index} transform={`translate(${piece.x} ${piece.y})`}>
            {piece.draw}
          </G>
        )
      )}
    </>
  );
}

type Travel = Pieces & {
  /** Card length along the travel axis (height for falling, width for gliding). */
  travel: number;
  /** Time for one trip across the card, varied a little per piece. */
  duration: number;
  wobble?: number;
  /** Degrees each piece turns per trip, alternating direction. */
  spin?: number;
  seed: number;
};

function Travelling({ direction, pieces, travel, duration, wobble = 0, spin = 0, seed }: Travel & { direction: "down" | "up" | "right" }) {
  const random = seeded(seed);
  return (
    <>
      {pieces.map((piece, index) => {
        const r = random();
        return (
          <Mover
            key={index}
            direction={direction}
            x={piece.x}
            y={piece.y}
            size={piece.size}
            travel={travel}
            duration={duration * (0.85 + r * 0.35)}
            wobble={wobble}
            wobbleDuration={2600 + r * 1600}
            spin={index % 2 === 0 ? spin : -spin * 0.8}
          >
            <PieceSvg size={piece.size}>{piece.draw}</PieceSvg>
          </Mover>
        );
      })}
    </>
  );
}

/** The pieces fall from where they are drawn, sway a little and come back in at the top. */
export const FallingPieces = artOverlay(function FallingPieces(props: Travel) {
  return <Travelling direction="down" {...props} />;
}, StillPieces);

/** The pieces rise from where they are drawn, sway a little and come back in at the bottom. */
export const RisingPieces = artOverlay(function RisingPieces(props: Travel) {
  return <Travelling direction="up" {...props} />;
}, StillPieces);

/** The pieces glide right from where they are drawn and come back in on the left. */
export const GlidingPieces = artOverlay(function GlidingPieces(props: Travel) {
  return <Travelling direction="right" {...props} />;
}, StillPieces);

/** The pieces stay where they are drawn and only dim and brighten, each on its own beat. */
export const TwinklingPieces = artOverlay(function TwinklingPieces({ pieces, min = 0.2 }: Pieces & { min?: number }) {
  return (
    <>
      {pieces.map((piece, index) => (
        <Twinkle key={index} x={piece.x} y={piece.y} size={piece.size} duration={1900 + ((index * 530) % 1300)} delay={(index * 770) % 2600} min={min}>
          <PieceSvg size={piece.size}>{piece.draw}</PieceSvg>
        </Twinkle>
      ))}
    </>
  );
}, StillPieces);

/** The pieces flutter in place (a flag: drawn with its hoist edge on the piece's centre). */
export const FlutteringPieces = artOverlay(function FlutteringPieces({ pieces, angle, duration }: Pieces & { angle: number; duration: number }) {
  return (
    <>
      {pieces.map((piece, index) => (
        <Flutter key={index} x={piece.x} y={piece.y} size={piece.size} angle={angle} duration={duration * (1 + index * 0.13)}>
          <PieceSvg size={piece.size}>{piece.draw}</PieceSvg>
        </Flutter>
      ))}
    </>
  );
}, StillPieces);

/** The pieces turn back and forth around their centres by up to `angle` degrees (a dial, a hanging sign). */
export const TurningPieces = artOverlay(function TurningPieces({ pieces, angle, duration }: Pieces & { angle: number; duration: number }) {
  return (
    <>
      {pieces.map((piece, index) => (
        <Turn key={index} x={piece.x} y={piece.y} size={piece.size} angle={index % 2 === 0 ? angle : -angle} duration={duration * (1 + index * 0.17)}>
          <PieceSvg size={piece.size}>{piece.draw}</PieceSvg>
        </Turn>
      ))}
    </>
  );
}, StillPieces);

/**
 * The pieces light up one after another, in the order listed, and go out together (lanterns
 * along a path, lamps around a dial). Still, they are all lit.
 */
export const LightingInTurn = artOverlay(function LightingInTurn({ pieces, step, lit, dark, min }: Pieces & { step: number; lit?: number; dark?: number; min?: number }) {
  return (
    <>
      {pieces.map((piece, index) => (
        <LightInTurn key={index} x={piece.x} y={piece.y} size={piece.size} index={index} count={pieces.length} step={step} lit={lit} dark={dark} min={min}>
          <PieceSvg size={piece.size}>{piece.draw}</PieceSvg>
        </LightInTurn>
      ))}
    </>
  );
}, StillPieces);

type Ripples = {
  /** Centre the rings widen from. */
  x: number;
  y: number;
  /** Side of a square that holds the widest ring. */
  size: number;
  /** The ring at its widest, around (0, 0). */
  draw: ReactNode;
  /** Where each ring is along its trip in the still art, 0..1 (one ring each). */
  phases: number[];
  /** Time for one ring to widen and fade. */
  duration: number;
};

/** Each ring as the still art draws it: the widest ring scaled and faded to its phase. */
function StillRipples({ x, y, draw, phases }: Ripples) {
  return (
    <>
      {phases.map((phase, index) => (
        <G key={index} transform={`translate(${x} ${y}) scale(${RIPPLE_FROM + (RIPPLE_TO - RIPPLE_FROM) * phase})`} opacity={rippleOpacity(phase)}>
          {draw}
        </G>
      ))}
    </>
  );
}

/** Rings that widen from one spot and fade, one after another (ripples on still water). */
export const RipplingPieces = artOverlay(function RipplingPieces({ x, y, size, draw, phases, duration }: Ripples) {
  return (
    <>
      {phases.map((phase, index) => (
        <Ripple key={index} x={x} y={y} size={size} duration={duration} phase={phase}>
          <PieceSvg size={size}>{draw}</PieceSvg>
        </Ripple>
      ))}
    </>
  );
}, StillRipples);
