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
 * card and wrapping around: "down" falls, "up" rises, "right" glides. It starts exactly where the art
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
  direction: "down" | "up" | "right";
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
  const home = direction === "right" ? x : y;
  const span = travel + size;
  // Share of the trip already behind the piece at its home spot (below 0 when it waits outside the card).
  // Rising pieces travel from below the card's bottom edge to above its top.
  const start = direction === "up" ? (travel - home + size / 2) / span : (home + size / 2) / span;
  const progress = useCycle(duration, start);
  const sway = usePingPong(wobbleDuration);
  const style = useAnimatedStyle(() => {
    const along = direction === "up" ? travel + size / 2 - progress.value * span - home : -size / 2 + progress.value * span - home;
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

const box = (x: number, y: number, size: number) => ({ position: "absolute" as const, left: x - size / 2, top: y - size / 2, width: size, height: size });

/**
 * Turns back and forth around its centre (a dial, a sign on a hook) by up to `angle` degrees,
 * eased. Starts at rest, as drawn.
 */
export function Turn({ x, y, size, angle, duration, delay = 0, children }: { x: number; y: number; size: number; angle: number; duration: number; delay?: number; children: ReactNode }) {
  const swing = usePingPong(duration, delay);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * angle}deg` }] }));
  return <Animated.View style={[box(x, y, size), style]}>{children}</Animated.View>;
}

/** A ripple's scale over its trip: from RIPPLE_FROM to RIPPLE_TO of the drawn ring. */
export const RIPPLE_FROM = 0.3;
export const RIPPLE_TO = 1;

/** How strong a ripple shows at a point of its trip: it fades in just after it starts and out before it ends. */
export function rippleOpacity(progress: number) {
  "worklet";
  return Math.min(1, progress / 0.2) * Math.min(1, (1 - progress) / 0.45);
}

/**
 * A ring widening from its centre and fading, again and again (a ripple on still water). The
 * child is the ring at its widest; `phase` is the share of the trip at which the still art
 * draws it, so it starts from exactly that size and strength.
 */
export function Ripple({ x, y, size, duration, phase, children }: { x: number; y: number; size: number; duration: number; phase: number; children: ReactNode }) {
  const progress = useCycle(duration, phase);
  const style = useAnimatedStyle(() => ({
    opacity: rippleOpacity(progress.value),
    transform: [{ scale: RIPPLE_FROM + (RIPPLE_TO - RIPPLE_FROM) * progress.value }]
  }));
  return <Animated.View style={[box(x, y, size), style]}>{children}</Animated.View>;
}

/**
 * Lights that come on one after another (a path of lanterns, a row of lamps) and go out
 * together, again and again. Starts lit, as drawn: all stay lit for `lit` ms, fade to `min`
 * together, and then the `index`-th comes back `step` ms after the one before it.
 */
export function LightInTurn({
  x,
  y,
  size,
  index,
  count,
  step,
  lit = 2400,
  dark = 700,
  min = 0.12,
  children
}: {
  x: number;
  y: number;
  size: number;
  index: number;
  count: number;
  step: number;
  lit?: number;
  dark?: number;
  min?: number;
  children: ReactNode;
}) {
  const glow = useSharedValue(1);
  useEffect(() => {
    const fade = 500;
    const on = 360;
    glow.value = 1;
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: lit }),
        withTiming(0, { duration: fade, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: dark + index * step }),
        withTiming(1, { duration: on, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: Math.max(1, (count - 1 - index) * step) })
      ),
      -1,
      false
    );
    return () => cancelAnimation(glow);
  }, [count, dark, glow, index, lit, step]);
  const style = useAnimatedStyle(() => ({ opacity: min + (1 - min) * glow.value }));
  return <Animated.View style={[box(x, y, size), style]}>{children}</Animated.View>;
}

/**
 * Flutters like cloth on a pole: skews up and down by up to `angle` degrees and draws in a
 * little, eased, around the box's centre. A flag's hoist edge sits on that centre, so it stays
 * put while the fly end moves. Starts at rest, as drawn.
 */
export function Flutter({ x, y, size, angle, duration, children }: { x: number; y: number; size: number; angle: number; duration: number; children: ReactNode }) {
  const wave = usePingPong(duration);
  const style = useAnimatedStyle(() => ({ transform: [{ skewY: `${wave.value * angle}deg` }, { scaleX: 1 - 0.07 * wave.value }] }));
  return <Animated.View style={[box(x, y, size), style]}>{children}</Animated.View>;
}
