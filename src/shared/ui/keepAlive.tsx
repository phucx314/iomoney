import { createContext, memo, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Keyboard, LayoutChangeEvent, StyleSheet, View } from "react-native";

/** Far below the screen: a parked page keeps its size but is out of sight (and, on Android, detached). */
const PARKED_OFFSET = 30000;

const PageShownContext = createContext(true);

/**
 * False while the page around it is parked by KeptScreen (another tab shows), true otherwise. A
 * kept page is not rebuilt when it shows again, so what used to happen on mount (a sheet closed,
 * a label shown for a moment) can follow this instead.
 */
export function usePageShown() {
  return useContext(PageShownContext);
}

type KeptScreenProps = {
  /** Shown and interactive when true; parked off screen when false. */
  active: boolean;
  /**
   * Android: keep the page's views attached while parked (no removeClippedSubviews). For a page
   * with large Svg art (Home): react-native-svg throws its drawing away when its view is detached
   * and draws it again in software, on the UI thread, when it next shows, which was the first
   * frames of the tab bar's slide. Parked, it is still off screen and not drawn there; it keeps
   * its drawings in memory.
   */
  stayAttached?: boolean;
  children: ReactNode;
};

/**
 * Keeps a tab's page mounted while another tab shows, so coming back to it is instant: no
 * remount, the list keeps its rows and scroll position.
 *
 * Parked, the page moves far below the screen (the same approach as React Navigation's
 * resource-saving tabs): `removeClippedSubviews` then detaches its native views on Android, and
 * it takes no space in the layout. It keeps the size it last showed at, so its list does not lay
 * out again on every switch. It also stops re-rendering while parked; the props it missed arrive
 * in one render when it shows again.
 *
 * Render it where the page would sit in the screen's column: shown, it fills the rest (flex 1).
 *
 * The page sits in one inner view that always exists (`collapsable={false}`: Fabric never
 * flattens it away). Without it, layout-only views of the page are flattened, so the page's
 * buttons and cards are direct children of the clipping view. A page that changed while parked
 * (a Home card setting the Ledger's filter) shows the change in the same commit that un-parks
 * it, and Android mounts in this order: insert new views, then props, then layout. New views
 * were inserted while clipping was still on, with no size yet, so they counted as clipped;
 * turning clipping off then only put back views that had a size, and the new ones stayed
 * detached: an empty gap where the Filter button should be. With the inner view, new views are
 * inserted inside it (a plain view), and only the inner view, laid out long before, is clipped.
 *
 * No pointerEvents switch: a parked page is off screen, so touches cannot reach it anyway, and on
 * web switching that inherited style restyled every element of the page on each show and hide.
 */
export const KeptScreen = memo(
  function KeptScreen({ active, stayAttached, children }: KeptScreenProps) {
    const [height, setHeight] = useState<number | null>(null);
    // Read by the layout handler, which stays attached: on web a view only reports its size if
    // it had the handler when it mounted, and a page built ahead mounts parked.
    const activeRef = useRef(active);
    activeRef.current = active;
    // The page as it last showed. Parking renders it again unchanged, so React skips the page and
    // only what reads usePageShown updates (a page that is not memoized would render in full).
    const shownPage = useRef(children);
    if (active) shownPage.current = children;
    const wasActive = useRef(active);
    useEffect(() => {
      // Leaving the page: a focused field in it (the search box) would keep the keyboard open.
      if (wasActive.current && !active) Keyboard.dismiss();
      wasActive.current = active;
    }, [active]);

    return (
      <View
        collapsable={false}
        style={active ? styles.active : [styles.parked, height != null && { bottom: undefined, height }]}
        onLayout={(event: LayoutChangeEvent) => {
          if (!activeRef.current) return;
          const next = event.nativeEvent.layout.height;
          setHeight((current) => (current === next ? current : next));
        }}
        removeClippedSubviews={!active && !stayAttached}
        accessibilityElementsHidden={!active}
        importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      >
        <View collapsable={false} style={styles.page}>
          <PageShownContext.Provider value={active}>{shownPage.current}</PageShownContext.Provider>
        </View>
      </View>
    );
  },
  // Parked and still parked: skip the render, so the page's own (memoized) parts are not even compared.
  (prev, next) => !prev.active && !next.active
);

const styles = StyleSheet.create({
  active: { flex: 1 },
  page: { flex: 1 },
  parked: { ...StyleSheet.absoluteFillObject, top: PARKED_OFFSET, bottom: -PARKED_OFFSET }
});
