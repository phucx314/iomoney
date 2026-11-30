import { Children, isValidElement, ReactNode } from "react";
import { View } from "react-native";
import Svg from "react-native-svg";
import { useAmbienceRunning } from "./engine";

/**
 * The dashboard card's art with theme animations (Settings > Theme animations).
 *
 * The drawing itself never moves. An art component draws `<MovingArt>` where it would
 * draw `<Svg>`, and may add particle "overlays" as children (snow, petals, sand, ...,
 * see scenes.tsx). Still (toggle off, reduce motion, app in the background): exactly the
 * one Svg, overlays left out. Running: the same Svg with the particles over it, all
 * clipped to the art's box.
 */

/** Marks a component as an overlay: drawn only while animations run, as Views over the art. */
export function artOverlay<P>(component: (props: P) => ReactNode) {
  (component as unknown as { artOverlay: boolean }).artOverlay = true;
  return component;
}

function isOverlay(node: ReactNode) {
  return isValidElement(node) && typeof node.type === "function" && Boolean((node.type as unknown as { artOverlay?: boolean }).artOverlay);
}

export function MovingArt({ width, height, opacity, children }: { width: number; height: number; opacity?: number; children: ReactNode }) {
  const running = useAmbienceRunning();
  const all = Children.toArray(children);
  const art = all.filter((child) => !isOverlay(child));
  const overlays = all.filter(isOverlay);
  const still = (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={opacity}>
      {art}
    </Svg>
  );
  if (!running || overlays.length === 0) return still;
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden" }} pointerEvents="none">
      {still}
      {overlays}
    </View>
  );
}
