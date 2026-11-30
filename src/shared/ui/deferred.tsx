import { startTransition, useEffect, useState } from "react";

/**
 * For content below the fold of a screen that is just opening: false in the screen's first
 * frame, true right after (set as a low-priority, interruptible render). The tab switch then
 * shows its first frame without waiting for rows nobody can see yet.
 *
 * Pass `enabled = false` when the screen opens scrolled down (its saved scroll offset needs
 * the full content to land on): the hook then reports true from the start.
 */
export function useAfterFirstFrame(enabled = true) {
  const [ready, setReady] = useState(!enabled);
  useEffect(() => {
    if (ready) return;
    const frame = requestAnimationFrame(() => startTransition(() => setReady(true)));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return ready;
}
