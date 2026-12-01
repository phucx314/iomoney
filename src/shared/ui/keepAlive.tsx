import { memo, ReactNode, useEffect, useRef, useState } from "react";
import { Keyboard, LayoutChangeEvent, StyleSheet, View } from "react-native";

/** Far below the screen: a parked page keeps its size but is out of sight (and, on Android, detached). */
const PARKED_OFFSET = 30000;

type KeptScreenProps = {
  /** Shown and interactive when true; parked off screen when false. */
  active: boolean;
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
 */
export const KeptScreen = memo(
  function KeptScreen({ active, children }: KeptScreenProps) {
    const [height, setHeight] = useState<number | null>(null);
    // Read by the layout handler, which stays attached: on web a view only reports its size if
    // it had the handler when it mounted, and a page built ahead mounts parked.
    const activeRef = useRef(active);
    activeRef.current = active;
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
        pointerEvents={active ? "auto" : "none"}
        removeClippedSubviews={!active}
        accessibilityElementsHidden={!active}
        importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      >
        {children}
      </View>
    );
  },
  // Parked and still parked: skip the render, so the page's own (memoized) parts are not even compared.
  (prev, next) => !prev.active && !next.active
);

const styles = StyleSheet.create({
  active: { flex: 1 },
  parked: { ...StyleSheet.absoluteFillObject, top: PARKED_OFFSET, bottom: -PARKED_OFFSET }
});
