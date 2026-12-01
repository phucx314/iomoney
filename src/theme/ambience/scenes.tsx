import { ReactNode } from "react";
import Svg, { G } from "react-native-svg";
import { Mover, seeded, Twinkle } from "./engine";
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

function Travelling({ direction, pieces, travel, duration, wobble = 0, spin = 0, seed }: Travel & { direction: "down" | "right" }) {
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
