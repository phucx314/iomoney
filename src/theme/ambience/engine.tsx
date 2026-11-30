import { ReactNode, useEffect, useState } from "react";
import { AccessibilityInfo, AppState, StyleProp, ViewStyle } from "react-native";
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

/** 0 -> 1 over `duration`, again and again, starting part way through (`phase` 0..1). */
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

type Direction = "down" | "up" | "right";

/**
 * Something that travels across the screen and wraps around: snow and petals fall
 * ("down"), bubbles rise ("up"), clouds and sand drift ("right"). It wobbles sideways
 * by `wobble` px and can spin.
 */
export function Mover({
  direction,
  start,
  travel,
  size,
  duration,
  phase,
  wobble = 0,
  wobbleDuration = 3000,
  spin = 0,
  opacity = 1,
  children
}: {
  direction: Direction;
  /** Fixed coordinate across the travel axis (x for down/up, y for right). */
  start: number;
  /** Screen length along the travel axis. */
  travel: number;
  size: number;
  duration: number;
  phase: number;
  wobble?: number;
  wobbleDuration?: number;
  /** Degrees turned per trip. */
  spin?: number;
  opacity?: number;
  children: ReactNode;
}) {
  const progress = useCycle(duration, phase);
  const sway = usePingPong(wobbleDuration, Math.round(phase * wobbleDuration));
  const style = useAnimatedStyle(() => {
    const along = -size + progress.value * (travel + size * 2);
    const side = (sway.value - 0.5) * 2 * wobble;
    const rotate = `${progress.value * spin}deg`;
    if (direction === "right") return { transform: [{ translateX: along }, { translateY: side }, { rotate }] };
    return { transform: [{ translateX: side }, { translateY: direction === "down" ? along : travel - along }, { rotate }] };
  });
  const base: StyleProp<ViewStyle> =
    direction === "right"
      ? { position: "absolute", left: 0, top: start, width: size, height: size, opacity }
      : { position: "absolute", left: start, top: 0, width: size, height: size, opacity };
  return <Animated.View style={[base, style]}>{children}</Animated.View>;
}

/** Fades and grows a little, then dims again: stars, sparkles, fireflies. */
export function Twinkle({
  x,
  y,
  size,
  duration,
  delay,
  min = 0.15,
  max = 1,
  children
}: {
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  min?: number;
  max?: number;
  children: ReactNode;
}) {
  const glow = usePingPong(duration, delay);
  const style = useAnimatedStyle(() => ({
    opacity: min + (max - min) * glow.value,
    transform: [{ scale: 0.7 + 0.3 * glow.value }]
  }));
  return <Animated.View style={[{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, opacity: min }, style]}>{children}</Animated.View>;
}

/** Swings its content between -degrees and +degrees around `origin` (CSS transform-origin). */
export function Sway({
  origin,
  degrees,
  duration,
  delay = 0,
  style,
  children
}: {
  origin: string;
  degrees: number;
  duration: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const swing = usePingPong(duration, delay);
  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${(swing.value - 0.5) * 2 * degrees}deg` }] }));
  return <Animated.View style={[style, { transformOrigin: origin }, animated]}>{children}</Animated.View>;
}

/** A streak that crosses by (dx, dy) in `flight` ms, then waits `pause` ms before the next one. */
export function Shooter({
  x,
  y,
  dx,
  dy,
  size,
  flight,
  pause,
  delay = 0,
  children
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  flight: number;
  pause: number;
  delay?: number;
  children: ReactNode;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: flight, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 }), withDelay(pause, withTiming(0, { duration: 0 }))),
        -1,
        false
      )
    );
    return () => cancelAnimation(progress);
  }, [delay, flight, pause, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value <= 0 ? 0 : Math.sin(progress.value * Math.PI),
    transform: [{ translateX: progress.value * dx }, { translateY: progress.value * dy }]
  }));
  return <Animated.View style={[{ position: "absolute", left: x, top: y, width: size, height: size, opacity: 0 }, style]}>{children}</Animated.View>;
}

/** A plain round dot (snow, sand, dust): cheaper than an SVG. */
export function Dot({ size, color }: { size: number; color: string }) {
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}
