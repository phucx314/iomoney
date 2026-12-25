import { useCallback, useEffect, useRef, useState } from "react";
import { usePageShown } from "../../../shared/ui/keepAlive";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import type { DashboardHeroMode } from "../../../domain/monthCalendar";
import { t } from "../../../i18n";
import { Icon, IconName } from "../../../shared/components";
import { SELECTED_FILL } from "../../../shared/ui/common";
import { FrostedFill } from "../../../shared/ui/frosted";
import { makeStyles, useTheme, withAlpha } from "../../../theme";

/** How long the labels stay after the switch appears or is used, before it folds to icons. */
const LABEL_HOLD_MS = 3000;
/** The fold and unfold. */
const LABEL_MS = 280;
/** A folded segment: a circle this wide, the switch's own height. */
const DOT = 28;
/** Touch slop: 44dp tall, and outward past the switch's ends (inward is the other segment). */
const FIRST_SLOP = { top: 8, bottom: 8, left: 8 };
const LAST_SLOP = { top: 8, bottom: 8, right: 8 };

const MODES: { mode: DashboardHeroMode; icon: IconName; label: () => string; a11y: () => string }[] = [
  { mode: "numbers", icon: "chart-bar", label: () => t("Totals"), a11y: () => t("Show totals") },
  { mode: "calendar", icon: "calendar", label: () => t("Calendar"), a11y: () => t("Show month calendar") }
];

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  const f = type.fontFamily;
  return {
    // Right end of the hero's top row: it folds toward the right, so nothing else in the row moves.
    // No overflow clip (FrostedFill rounds itself), so the segments' slop reaches past the ends.
    wrap: { flexDirection: "row", flexShrink: 0, marginLeft: "auto", padding: 2, borderRadius: radius.round },
    segment: {
      flexDirection: "row",
      height: DOT,
      minWidth: DOT,
      borderRadius: radius.round,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center"
    },
    /** Until the label's width is known: as wide as the label and its padding. */
    unmeasured: { paddingHorizontal: space.sm },
    selected: { backgroundColor: withAlpha(c.onHero, SELECTED_FILL) },
    icon: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
    text: { flexShrink: 0, color: c.onHeroMuted, fontSize: type.size.label, fontFamily: f.bold },
    textActive: { color: c.onHero }
  };
});

/**
 * The Home hero's Totals | Calendar switch. Words only when it appears (Home shown again counts:
 * Home is kept mounted while other tabs show) and after every switch; after
 * LABEL_HOLD_MS each segment folds to an icon in a circle (width, with the words fading out and the
 * icon in), which leaves the top row's room to the period. Each segment is 44dp tall to the touch
 * and keeps its full name for screen readers; reduce-motion swaps at once.
 */
export function HeroModeSwitch({
  mode,
  onChange,
  solidBase,
  iconsOnly = false
}: {
  mode: DashboardHeroMode;
  onChange: (mode: DashboardHeroMode) => void;
  solidBase: string;
  /** Icons only, with no words phase: the top row has no room for them (the "This month" button is out). */
  iconsOnly?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  /** 1: words, 0: icons. */
  const shown = useSharedValue(iconsOnly ? 0 : 1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iconsOnlyRef = useRef(iconsOnly);
  iconsOnlyRef.current = iconsOnly;
  const pageShown = usePageShown();

  // Where the segments are headed. Showing Home again asks for the words, which a hidden switch
  // already has out: no timing then. A run from 1 to 1 still set the segments' width on every
  // frame for LABEL_MS, and on Android each width set is a layout pass on the UI thread, right in
  // the tab bar's slide.
  const target = useRef(iconsOnly ? 0 : 1);
  const move = useCallback(
    (to: number) => {
      if (target.current === to) return;
      target.current = to;
      shown.value = reduceMotion ? to : withTiming(to, { duration: LABEL_MS, easing: Easing.out(Easing.cubic) });
    },
    [reduceMotion, shown]
  );

  // On mount, when Home shows again and on every switch (from here or elsewhere): words back,
  // then fold after the hold; icons right away while iconsOnly. Hidden, it waits with its words
  // out, so it shows again just as a newly built one would.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (iconsOnlyRef.current) {
      move(0);
      return;
    }
    if (!pageShown) {
      target.current = 1;
      shown.value = 1;
      return;
    }
    move(1);
    timer.current = setTimeout(() => move(0), LABEL_HOLD_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [mode, move, pageShown, shown]);
  // Room taken mid-hold: fold now. Room given back: stay folded (no words for nothing being switched).
  useEffect(() => {
    if (!iconsOnly) return;
    if (timer.current) clearTimeout(timer.current);
    move(0);
  }, [iconsOnly, move]);

  return (
    <View style={styles.wrap}>
      <FrostedFill tint={colors.heroFrosted} solidBase={solidBase} />
      {MODES.map((item, index) => (
        <FoldingSegment
          key={item.mode}
          icon={item.icon}
          label={item.label()}
          a11y={item.a11y()}
          active={mode === item.mode}
          shown={shown}
          slop={index === 0 ? FIRST_SLOP : LAST_SLOP}
          onPress={() => mode !== item.mode && onChange(item.mode)}
        />
      ))}
    </View>
  );
}

/**
 * One segment: its words, or its icon in a DOT circle. The words' width is read once while they are
 * shown (the switch starts with words), then the segment's width runs between the two.
 */
function FoldingSegment({
  icon,
  label,
  a11y,
  active,
  shown,
  slop,
  onPress
}: {
  icon: IconName;
  label: string;
  a11y: string;
  active: boolean;
  shown: SharedValue<number>;
  slop: typeof FIRST_SLOP | typeof LAST_SLOP;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { colors, space } = useTheme();
  const [textWidth, setTextWidth] = useState<number | null>(null);
  // Read again when the words change (the language).
  useEffect(() => setTextWidth(null), [label]);
  const full = textWidth === null ? null : textWidth + space.sm * 2;
  const segmentStyle = useAnimatedStyle(() => (full === null ? {} : { width: DOT + (full - DOT) * shown.value }));
  const textStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const iconStyle = useAnimatedStyle(() => ({ opacity: 1 - shown.value }));
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={a11y} hitSlop={slop} onPress={onPress}>
      <Animated.View style={[styles.segment, full === null && styles.unmeasured, active && styles.selected, segmentStyle]}>
        <Animated.Text
          style={[styles.text, active && styles.textActive, textWidth !== null && { width: textWidth }, textStyle]}
          numberOfLines={1}
          onLayout={(event) => {
            if (textWidth === null) setTextWidth(Math.ceil(event.nativeEvent.layout.width));
          }}
        >
          {label}
        </Animated.Text>
        <Animated.View style={[styles.icon, iconStyle]} pointerEvents="none">
          <Icon name={icon} size={15} color={active ? colors.onHero : colors.onHeroMuted} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
