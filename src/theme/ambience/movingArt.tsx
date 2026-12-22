import { Children, createElement, isValidElement, ReactElement, ReactNode, useMemo } from "react";
import { View } from "react-native";
import Svg from "react-native-svg";
import { useAmbienceRunning, useAmbienceSettled } from "./engine";

/**
 * The dashboard card's art with theme animations (Settings > Theme animations).
 *
 * The drawing itself never moves. An art component draws `<MovingArt>` where it would
 * draw `<Svg>`, and lists its small loose pieces (snowflakes, petals, gulls, sparkles) as
 * overlays (see scenes.tsx). Still (toggle off, reduce motion, app in the background, its
 * page hidden or only just shown: useAmbienceSettled): the Svg with each overlay's pieces
 * drawn in place, exactly the still drawing. Running: the same Svg without those pieces, and
 * the same pieces moving over it, all clipped to the art's box.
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
  // The page showing or hiding re-renders this (useAmbienceSettled), and so does its timer; most
  // of those renders change nothing drawn (always, with animations off). The same elements come
  // back then, so React leaves the Svg alone. On Android any prop update on an Svg element makes
  // react-native-svg throw the whole drawing away and draw it again in software, on the UI
  // thread: new still pieces on every show were a full redraw of the card's art in the tab bar's
  // slide.
  return useMemo(() => {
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
    // One tree for both: starting or stopping only changes the Svg's pieces and adds or removes
    // the moving ones. A different root (the bare Svg while still) made React build a new Svg view
    // each time, which Android then drew again from scratch just after a switch to Home. The art's
    // opacity is on the box, so the moving pieces get it too; over one Svg it shows the same as
    // the Svg's own opacity.
    return (
      <View style={{ width, height, overflow: "hidden", opacity }} pointerEvents="none">
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
          {art}
        </Svg>
        {moving ? overlays : null}
      </View>
    );
  }, [children, running, width, height, opacity]);
}
