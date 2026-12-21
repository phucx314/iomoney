import { createContext, ReactNode, startTransition, useContext, useEffect, useState } from "react";
import { AccessibilityInfo, AppState, Platform } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { useThemeController } from "../ThemeProvider";

/**
 * Building blocks for theme animations. Everything moves on the UI thread through
 * reanimated shared values: no React state ticks per frame and nothing re-renders
 * while an animation runs.
 */

/**
 * True when theme animations should play: the Settings toggle is on, the phone's
 * "reduce motion" is off and the app is in the foreground. Leaving the foreground
 * unmounts the animated layers, which stops their loops.
 */
export function useAmbienceRunning() {
  const { animationsEnabled } = useThemeController();
  const reducedAtStart = useReducedMotion();
  const [reduceMotion, setReduceMotion] = useState(reducedAtStart);
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");

  useEffect(() => {
    if (!animationsEnabled) return;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setReduceMotion(value);
      })
      .catch(() => undefined);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    const app = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => {
      alive = false;
      motion.remove();
      app.remove();
    };
  }, [animationsEnabled]);

  return animationsEnabled && !reduceMotion && foreground;
}

/**
 * Whether the page holding the art is on screen. A page kept mounted while another tab shows
 * (KeptScreen) is wrapped in `<AmbienceShown value={active}>`; anything outside one counts as shown.
 */
const AmbienceShownContext = createContext(true);
export const AmbienceShown = AmbienceShownContext.Provider;

/** After the page shows: past the tab bar's slide (220 ms) and the page's own first frames. */
const START_AFTER_MS = 350;
/**
 * After the page hides, on the phone: past the tab bar's slide too. The hidden page stays
 * attached (Home's KeptScreen), so going back to the still art redraws the hero's Svg there
 * (react-native-svg draws in software, on the UI thread); during the slide that cost a frame or
 * two. Until then the pieces only move off screen, on the UI thread. On web the pieces move on
 * the JS thread, so they stop at once there.
 */
const stopAfterMs = () => (Platform.OS === "web" ? 0 : 300);

/**
 * True once the art's page has been on screen for a moment; false as soon as it hides. The pieces
 * start moving from exactly where the still art draws them, so starting late shows no jump: the
 * first frames of a tab switch only draw the still art, and the animations do not share the UI
 * thread with the tab bar's slide. A hidden page's pieces stop once the switch is over (at once on
 * web) instead of moving out of sight; back before that, they never stopped. Both are
 * interruptible renders, never part of the switch.
 */
export function useAmbienceSettled() {
  const shown = useContext(AmbienceShownContext);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setSettled(shown)), shown ? START_AFTER_MS : stopAfterMs());
    return () => clearTimeout(timer);
  }, [shown]);
  return settled;
}

/** Same numbers on every render, so particles keep their places between mounts. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 0 -> 1 over `duration`, again and again, the first trip starting at `phase` (below 0:
 * that far before the card).
 */
function useCycle(duration: number, phase: number) {
  const value = useSharedValue(phase);
  useEffect(() => {
    const linear = { duration, easing: Easing.linear };
    value.value = phase;
    value.value = withSequence(
      withTiming(1, { duration: Math.max(1, duration * (1 - phase)), easing: Easing.linear }),
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, linear)), -1, false)
    );
    return () => cancelAnimation(value);
  }, [duration, phase, value]);
  return value;
}

/** 0 <-> 1, eased, back and forth forever; starts after `delay`. */
function usePingPong(duration: number, delay = 0) {
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(value);
  }, [delay, duration, value]);
  return value;
}

/**
 * One of the art's own drawn pieces (a snowflake, a petal, a gull) travelling across the
 * card and wrapping around: "down" falls, "right" glides. It starts exactly where the art
 * draws it (centre x, y), so switching animations on sets that piece moving instead of
 * adding a new one. It wobbles sideways by up to `wobble` px and can turn.
 */
export function Mover({
  direction,
  x,
  y,
  size,
  travel,
  duration,
  wobble = 0,
  wobbleDuration = 3000,
  spin = 0,
  children
}: {
  direction: "down" | "right";
  /** Centre of the piece where the art draws it. Extra copies start outside the card. */
  x: number;
  y: number;
  /** Side of the square the piece is drawn in. */
  size: number;
  /** Card length along the travel axis. */
  travel: number;
  /** Time for one trip across the card. */
  duration: number;
  wobble?: number;
  wobbleDuration?: number;
  /** Degrees turned per trip. */
  spin?: number;
  children: ReactNode;
}) {
  const home = direction === "down" ? y : x;
  const span = travel + size;
  // Share of the trip already behind the piece at its home spot (below 0 when it waits outside the card).
  const start = (home + size / 2) / span;
  const progress = useCycle(duration, start);
  const sway = usePingPong(wobbleDuration);
  const style = useAnimatedStyle(() => {
    const along = -size / 2 + progress.value * span - home;
    const side = sway.value * wobble;
    const rotate = `${(progress.value - start) * spin}deg`;
    if (direction === "right") return { transform: [{ translateX: along }, { translateY: side }, { rotate }] };
    return { transform: [{ translateX: side }, { translateY: along }, { rotate }] };
  });
  return <Animated.View style={[{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>{children}</Animated.View>;
}

/**
 * Dims and brightens on the spot (opacity only, it never moves): the art's drawn stars and
 * sparkles. Starts fully lit, as drawn.
 */
export function Twinkle({
  x,
  y,
  size,
  duration,
  delay,
  min = 0.2,
  children
}: {
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  min?: number;
  children: ReactNode;
}) {
  const glow = usePingPong(duration, delay);
  const style = useAnimatedStyle(() => ({ opacity: 1 - (1 - min) * glow.value }));
  return <Animated.View style={[{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>{children}</Animated.View>;
}
