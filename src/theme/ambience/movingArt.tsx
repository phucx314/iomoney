import { Children, createElement, isValidElement, ReactElement, ReactNode } from "react";
import { View } from "react-native";
import Svg from "react-native-svg";
import { useAmbienceRunning, useAmbienceSettled } from "./engine";

/**
 * The dashboard card's art with theme animations (Settings > Theme animations).
 *
 * The drawing itself never moves. An art component draws `<MovingArt>` where it would
 * draw `<Svg>`, and lists its small loose pieces (snowflakes, petals, gulls, sparkles) as
 * overlays (see scenes.tsx). Still (toggle off, reduce motion, app in the background, its
 * page hidden or only just shown: useAmbienceSettled): one Svg, with each overlay's pieces drawn in place, exactly the still drawing. Running:
 * the Svg without those pieces, and the same pieces moving over it, all clipped to the
 * art's box.
 */

type Overlay<P> = ((props: P) => ReactNode) & { stillForm?: (props: P) => ReactNode };

/**
 * Marks a component as an overlay: drawn as moving Views over the art while animations
 * run; otherwise `still` (Svg elements, drawn inside the art's Svg) takes its place.
 */
export function artOverlay<P>(component: (props: P) => ReactNode, still: (props: P) => ReactNode) {
  (component as Overlay<P>).stillForm = still;
  return component;
}

function stillFormOf(node: ReactNode) {
  if (!isValidElement(node) || typeof node.type !== "function") return undefined;
  return (node.type as Overlay<unknown>).stillForm;
}

export function MovingArt({ width, height, opacity, children }: { width: number; height: number; opacity?: number; children: ReactNode }) {
  const settled = useAmbienceSettled();
  const running = useAmbienceRunning() && settled;
  const all = Children.toArray(children);
  const overlays = all.filter((child) => stillFormOf(child) !== undefined);
  const art = running
    ? all.filter((child) => stillFormOf(child) === undefined)
    : all.map((child) => {
        const still = stillFormOf(child);
        if (!still) return child;
        const element = child as ReactElement<object>;
        return createElement(still, { ...element.props, key: element.key ?? undefined });
      });
  const moving = running && overlays.length > 0;
  const drawing = (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none" opacity={moving ? undefined : opacity}>
      {art}
    </Svg>
  );
  if (!moving) return drawing;
  // The whole art's opacity moves to the box, so the moving pieces get it too.
  return (
    <View style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden", opacity }} pointerEvents="none">
      {drawing}
      {overlays}
    </View>
  );
}
