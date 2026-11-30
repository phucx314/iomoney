import { Children, createContext, Fragment, isValidElement, ReactElement, ReactNode, useContext, useEffect } from "react";
import { View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Defs, G } from "react-native-svg";
import { useAmbienceRunning, usePingPong } from "./engine";

/**
 * Theme art that moves inside its own box (Settings > Theme animations).
 *
 * An art component draws `<MovingArt>` where it used to draw `<Svg>`, and wraps the
 * pieces that should move in `<Part motion={...}>`: a branch that sways, a sparkle that
 * twinkles, a cloud that drifts. Small extras that only exist while moving (snow,
 * petals, a shooting star) are "overlays" (see scenes.tsx).
 *
 * Still (toggle off, reduce motion, app in the background, or inside <StillArt>):
 * exactly the one Svg it always drew, overlays left out.
 * Moving: the same pieces split into stacked Svg layers, each moving part in its own
 * Animated.View driven on the UI thread, all clipped to the art's box.
 */

const MotionAllowed = createContext(true);

/** Art inside this never moves (sheets and other modal pages). */
export function StillArt({ children }: { children: ReactNode }) {
  return <MotionAllowed.Provider value={false}>{children}</MotionAllowed.Provider>;
}

export type PartMotion =
  /** Rocks between -degrees and +degrees around (x, y), the point it hangs from or grows out of. */
  | { kind: "sway"; x: number; y: number; degrees: number; duration: number; delay?: number }
  /** Breathes around (x, y): scales up to `scale` and dims down to `dim` and back. Twinkles, glows. */
  | { kind: "pulse"; x: number; y: number; scale?: number; dim?: number; duration: number; delay?: number }
  /** Slides by (dx, dy) and back. Clouds, birds, waves, a floating planet. */
  | { kind: "drift"; dx?: number; dy?: number; duration: number; delay?: number }
  /** Streaks by (dx, dy), fading in and out, then waits `pause` ms. A comet. */
  | { kind: "shoot"; dx: number; dy: number; flight: number; pause: number; delay?: number };

/** A moving piece of the art. Still, it is just its children. */
export function Part({ children }: { motion: PartMotion; children: ReactNode }) {
  return <>{children}</>;
}

/** `<G opacity>` that MovingArt can see through, so parts inside it can still move on their own. */
export function ArtGroup({ opacity, children }: { opacity?: number; children: ReactNode }) {
  return <G opacity={opacity}>{children}</G>;
}

/** Marks a component as an overlay: drawn only while the art moves, as Views over the art. */
export function artOverlay<P>(component: (props: P) => ReactNode) {
  (component as unknown as { artOverlay: boolean }).artOverlay = true;
  return component;
}

function isOverlay(node: ReactNode) {
  return isValidElement(node) && typeof node.type === "function" && Boolean((node.type as unknown as { artOverlay?: boolean }).artOverlay);
}

type Item = { kind: "static"; node: ReactNode } | { kind: "part"; node: ReactNode; motion: PartMotion } | { kind: "overlay"; node: ReactNode };

function fade(node: ReactNode, opacity: number, key: string) {
  return opacity === 1 ? node : (
    <G key={key} opacity={opacity}>
      {node}
    </G>
  );
}

function flatten(children: ReactNode, opacity: number, defs: ReactNode[], items: Item[], prefix: string) {
  Children.toArray(children).forEach((child, index) => {
    const key = `${prefix}${index}`;
    if (!isValidElement(child)) {
      items.push({ kind: "static", node: child });
      return;
    }
    const element = child as ReactElement<{ children?: ReactNode; opacity?: number; motion?: PartMotion }>;
    if (element.type === Defs) defs.push(element);
    else if (element.type === Fragment) flatten(element.props.children, opacity, defs, items, `${key}.`);
    else if (element.type === ArtGroup) flatten(element.props.children, opacity * (element.props.opacity ?? 1), defs, items, `${key}.`);
    else if (element.type === Part) items.push({ kind: "part", motion: element.props.motion as PartMotion, node: fade(element.props.children, opacity, key) });
    else if (isOverlay(element)) items.push({ kind: "overlay", node: element });
    else items.push({ kind: "static", node: fade(element, opacity, key) });
  });
}

const STACKED = { position: "absolute" as const, left: 0, top: 0 };

type Layer = { kind: "static"; nodes: ReactNode[] } | { kind: "part"; node: ReactNode; motion: PartMotion } | { kind: "overlay"; node: ReactNode };

export function MovingArt({ width, height, opacity, children }: { width: number; height: number; opacity?: number; children: ReactNode }) {
  const allowed = useContext(MotionAllowed);
  const running = useAmbienceRunning() && allowed;
  if (!running) {
    return (
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={opacity}>
        {Children.map(children, (child) => (isOverlay(child) ? null : child))}
      </Svg>
    );
  }

  const defs: ReactNode[] = [];
  const items: Item[] = [];
  flatten(children, 1, defs, items, "");
  const layers: Layer[] = [];
  for (const item of items) {
    const last = layers[layers.length - 1];
    if (item.kind === "static") {
      if (last?.kind === "static") last.nodes.push(item.node);
      else layers.push({ kind: "static", nodes: [item.node] });
    } else layers.push(item);
  }
  // Every layer is stacked on the same box (absolute), never laid out one under another.
  // A moving layer is drawn `pad` px bigger on every side, so whatever swings or drifts into
  // the box comes from real art; the only clip is the box itself, never a layer's own edge.
  const svg = (content: ReactNode, pad = 0) => (
    <Svg
      style={STACKED}
      width={width + pad * 2}
      height={height + pad * 2}
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      pointerEvents="none"
      opacity={opacity}
    >
      {defs}
      {content}
    </Svg>
  );
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }} pointerEvents="none">
      {layers.map((layer, index) => {
        if (layer.kind === "static") return <Fragment key={index}>{svg(layer.nodes)}</Fragment>;
        if (layer.kind === "overlay") return <Fragment key={index}>{layer.node}</Fragment>;
        const pad = layerPad(layer.motion, width, height);
        return (
          <MovingLayer key={index} motion={layer.motion} width={width} height={height} pad={pad}>
            {svg(layer.node, pad)}
          </MovingLayer>
        );
      })}
    </View>
  );
}

type LayerProps = { width: number; height: number; pad: number; children: ReactNode };

/** Farthest any point of the box can travel under this motion, plus a little slack. */
function layerPad(motion: PartMotion, width: number, height: number) {
  let reach = 0;
  if (motion.kind === "sway" || motion.kind === "pulse") {
    const far = Math.max(
      ...[
        [0, 0],
        [width, 0],
        [0, height],
        [width, height]
      ].map(([cx, cy]) => Math.hypot(cx - motion.x, cy - motion.y))
    );
    reach = motion.kind === "sway" ? far * Math.sin((Math.abs(motion.degrees) * Math.PI) / 180) : far * Math.abs((motion.scale ?? 1) - 1);
  } else if (motion.kind === "drift") reach = Math.max(Math.abs(motion.dx ?? 0), Math.abs(motion.dy ?? 0));
  else reach = Math.max(Math.abs(motion.dx), Math.abs(motion.dy)) / 2;
  return Math.ceil(reach) + 6;
}

function MovingLayer({ motion, ...rest }: LayerProps & { motion: PartMotion }) {
  switch (motion.kind) {
    case "sway":
      return <SwayLayer motion={motion} {...rest} />;
    case "pulse":
      return <PulseLayer motion={motion} {...rest} />;
    case "drift":
      return <DriftLayer motion={motion} {...rest} />;
    case "shoot":
      return <ShootLayer motion={motion} {...rest} />;
  }
}

/** The art's box grown by `pad` on every side; transforms pivot on (x, y) of the art. */
function layerStyle(width: number, height: number, pad: number, x = width / 2, y = height / 2) {
  const w = width + pad * 2;
  const h = height + pad * 2;
  return {
    position: "absolute" as const,
    left: -pad,
    top: -pad,
    width: w,
    height: h,
    transformOrigin: `${(((x + pad) / w) * 100).toFixed(2)}% ${(((y + pad) / h) * 100).toFixed(2)}%`
  };
}

function SwayLayer({ motion, width, height, pad, children }: LayerProps & { motion: Extract<PartMotion, { kind: "sway" }> }) {
  // A pendulum: one full swing (out, back, out the other way, back) per 2 x duration, starting
  // from the drawn position so turning animations on does not make it jump.
  const cycle = useSharedValue(0);
  const { degrees, duration, delay = 0 } = motion;
  useEffect(() => {
    cycle.value = withDelay(delay, withRepeat(withTiming(1, { duration: duration * 2, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(cycle);
  }, [cycle, delay, duration]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(cycle.value * Math.PI * 2) * degrees}deg` }] }));
  return <Animated.View style={[layerStyle(width, height, pad, motion.x, motion.y), style]}>{children}</Animated.View>;
}

function PulseLayer({ motion, width, height, pad, children }: LayerProps & { motion: Extract<PartMotion, { kind: "pulse" }> }) {
  const glow = usePingPong(motion.duration, motion.delay ?? 0);
  const scale = motion.scale ?? 1;
  const dim = motion.dim ?? 1;
  // Starts bright and full size (as the still art), then breathes.
  const style = useAnimatedStyle(() => ({
    opacity: 1 - (1 - dim) * glow.value,
    transform: [{ scale: 1 + (scale - 1) * glow.value }]
  }));
  return <Animated.View style={[layerStyle(width, height, pad, motion.x, motion.y), style]}>{children}</Animated.View>;
}

function DriftLayer({ motion, width, height, pad, children }: LayerProps & { motion: Extract<PartMotion, { kind: "drift" }> }) {
  const shift = usePingPong(motion.duration, motion.delay ?? 0);
  const dx = motion.dx ?? 0;
  const dy = motion.dy ?? 0;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value * dx }, { translateY: shift.value * dy }] }));
  return <Animated.View style={[layerStyle(width, height, pad), style]}>{children}</Animated.View>;
}

function ShootLayer({ motion, width, height, pad, children }: LayerProps & { motion: Extract<PartMotion, { kind: "shoot" }> }) {
  const progress = useSharedValue(0);
  const { dx, dy, flight, pause, delay = 0 } = motion;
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
  // Passes through its drawn spot half way, visible only while it flies.
  const style = useAnimatedStyle(() => ({
    opacity: progress.value <= 0 ? 0 : Math.sin(progress.value * Math.PI),
    transform: [{ translateX: (progress.value - 0.5) * dx }, { translateY: (progress.value - 0.5) * dy }]
  }));
  return <Animated.View style={[layerStyle(width, height, pad), { opacity: 0 }, style]}>{children}</Animated.View>;
}
