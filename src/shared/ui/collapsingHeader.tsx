import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { t } from "../../i18n";
import { makeStyles, useTheme } from "../../theme";
import { nextReveal, REVEAL_START, showsBackToTop } from "../scrollReveal";
import { FrostedFill } from "./frosted";
import { Icon } from "../icons/Icon";
import { onModalOpen } from "./modalPresence";

/**
 * A list's top block (search, tabs, filter) that slides away while the list scrolls down and comes
 * back when it scrolls up (scrollReveal says when), plus the back-to-top button; one scroll handler
 * drives both. The block lies over the list, which pads its content top by `blockHeight`, so
 * nothing reflows when it moves. It snaps (it does not follow the finger) and always shows near the
 * top, while `forceVisible`, and when a sheet or dialog opens.
 */

const SLIDE_MS = 200;
const COVER_MS = 120;

export type ScrollChrome = {
  /** Give to the list's onScroll (with a scrollEventThrottle). */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** The block's measured height: the list's content top padding. */
  blockHeight: number;
  /** Shows the block again (after a jump to the top, for one). */
  reveal: () => void;
  hidden: boolean;
  /** The list has moved under the block, which then needs its own background. */
  covered: boolean;
  showBackToTop: boolean;
  onBlockLayout: (event: LayoutChangeEvent) => void;
};

/** `endGap`: the list's bottom padding, within which it counts as at its end (the button then hides). */
export function useScrollChrome({ endGap, forceVisible = false }: { endGap: number; forceVisible?: boolean }): ScrollChrome {
  const state = useRef(REVEAL_START);
  const height = useRef(0);
  const forced = useRef(forceVisible);
  forced.current = forceVisible;
  const [blockHeight, setBlockHeight] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [covered, setCovered] = useState(false);
  const [backToTop, setBackToTop] = useState(false);

  const reveal = useCallback(() => {
    state.current = { ...state.current, hidden: false, turnY: state.current.lastY };
    setHidden(false);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const y = Math.max(0, contentOffset.y);
      const next = nextReveal(state.current, y, height.current);
      state.current = forced.current ? { ...next, hidden: false } : next;
      setHidden(state.current.hidden);
      setCovered(y > 0);
      setBackToTop(showsBackToTop(y, contentSize.height - (y + layoutMeasurement.height) <= endGap));
    },
    [endGap]
  );

  const onBlockLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.height);
    height.current = measured;
    setBlockHeight(measured);
  }, []);

  useEffect(() => {
    if (forceVisible) reveal();
  }, [forceVisible, reveal]);
  useEffect(() => onModalOpen(reveal), [reveal]);

  return { onScroll, blockHeight, reveal, hidden, covered, showBackToTop: backToTop, onBlockLayout };
}

/** Moves an animated value to `to`: a short timing on the native driver, or at once with reduce motion on. */
function useMoveTo(value: Animated.Value, to: number, duration: number) {
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) {
      value.stopAnimation();
      value.setValue(to);
      return;
    }
    Animated.timing(value, { toValue: to, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [duration, reduceMotion, to, value]);
}

/**
 * The list (children) with `block` over its top and the back-to-top button over its bottom.
 * `onScrollToTop` scrolls the list; the block comes back with it. `bottomInset`: the safe-area
 * inset under the list.
 */
export function CollapsingHeader({
  chrome,
  block,
  onScrollToTop,
  bottomInset,
  children
}: {
  chrome: ScrollChrome;
  block: ReactNode;
  onScrollToTop: () => void;
  bottomInset: number;
  children: ReactNode;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const slide = useRef(new Animated.Value(0)).current;
  const cover = useRef(new Animated.Value(0)).current;
  useMoveTo(slide, chrome.hidden ? 1 : 0, SLIDE_MS);
  useMoveTo(cover, chrome.covered ? 1 : 0, COVER_MS);
  const toTop = () => {
    chrome.reveal();
    onScrollToTop();
  };
  return (
    <View style={styles.frame}>
      {children}
      <Animated.View
        onLayout={chrome.onBlockLayout}
        pointerEvents={chrome.hidden ? "none" : "box-none"}
        style={[
          styles.block,
          {
            opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -chrome.blockHeight] }) }]
          }
        ]}
      >
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: cover }]} />
        {block}
      </Animated.View>
      <BackToTopButton visible={chrome.showBackToTop} bottomInset={bottomInset} onPress={toTop} />
    </View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The floating "Top" button over the bottom of a long list. */
export function BackToTopButton({ visible, bottomInset, onPress }: { visible: boolean; bottomInset: number; onPress: () => void }) {
  const styles = useStyles();
  const theme = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    }).start();
  }, [progress, visible]);
  return (
    <AnimatedPressable
      pointerEvents={visible ? "auto" : "none"}
      style={[
        styles.topButton,
        { bottom: theme.space.pageBottom + bottomInset - theme.space.sm },
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }
          ]
        }
      ]}
      onPress={onPress}
    >
      <FrostedFill />
      <Icon name="arrow-up" size={16} color={theme.colors.accent} />
      <Text style={styles.topButtonText}>{t("Top")}</Text>
    </AnimatedPressable>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  return {
    frame: { flex: 1, overflow: "hidden" },
    block: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 3, paddingBottom: space.md },
    topButton: {
      position: "absolute",
      alignSelf: "center",
      minHeight: 40,
      borderRadius: radius.round,
      borderWidth: 1,
      borderColor: c.floatingBorder,
      overflow: "hidden",
      paddingHorizontal: space.md,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      zIndex: 4,
      ...theme.shadow.raised
    },
    topButtonText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: type.fontFamily.bold }
  };
});
