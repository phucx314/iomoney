/**
 * When a list's top block (search, tabs, filter) hides and comes back, and when the back-to-top
 * button shows. The block hides after the list has moved REVEAL_TRAVEL down since the scroll last
 * turned, and comes back after the same travel up: small jitters change nothing. Near the top it
 * always shows. Pure functions; the animation is in shared/ui/collapsingHeader.
 */

/** Scroll travel (dp) in one direction, counted from where it last turned, that hides or shows the block. */
export const REVEAL_TRAVEL = 56;
/** The back-to-top button shows past this offset (dp). */
export const BACK_TO_TOP_AFTER = 520;

export type RevealState = {
  hidden: boolean;
  /** The last offset seen. */
  lastY: number;
  /** Where the scroll last changed direction. */
  turnY: number;
  /** 1 down, -1 up, 0 not moved yet. */
  direction: -1 | 0 | 1;
};

export const REVEAL_START: RevealState = { hidden: false, lastY: 0, turnY: 0, direction: 0 };

/** The state after the list moved to `y`; `blockHeight`: the block's height, within which it always shows. */
export function nextReveal(state: RevealState, y: number, blockHeight: number, travel = REVEAL_TRAVEL): RevealState {
  const offset = Math.max(0, y);
  const moved = offset - state.lastY;
  if (moved === 0) return state;
  const direction = moved > 0 ? 1 : -1;
  const turnY = direction === state.direction ? state.turnY : state.lastY;
  let hidden = state.hidden;
  if (offset < blockHeight) hidden = false;
  else if (Math.abs(offset - turnY) >= travel) hidden = direction > 0;
  return { hidden, lastY: offset, turnY, direction };
}

/** The back-to-top button: far enough down, and not at the end of the list where it would cover the last row. */
export function showsBackToTop(y: number, atEnd: boolean) {
  return y > BACK_TO_TOP_AFTER && !atEnd;
}
