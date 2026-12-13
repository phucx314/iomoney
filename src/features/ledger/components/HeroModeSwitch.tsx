import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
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
/** Icon to label. */
const LABEL_GAP = 4;
/** A 28dp segment, 44dp tall to the touch. */
const SEGMENT_SLOP = { top: 8, bottom: 8 };

const MODES: { mode: DashboardHeroMode; icon: IconName; label: () => string; a11y: () => string }[] = [
  { mode: "numbers", icon: "chart-bar", label: () => t("Totals"), a11y: () => t("Show totals") },
  { mode: "calendar", icon: "calendar", label: () => t("Calendar"), a11y: () => t("Show month calendar") }
];

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  const f = type.fontFamily;
  return {
    // Right end of the hero's top row: it folds toward the right, so nothing else in the row moves.
    wrap: { flexDirection: "row", flexShrink: 0, marginLeft: "auto", padding: 2, borderRadius: radius.round, overflow: "hidden" },
    segment: {
      flexDirection: "row",
      minHeight: 28,
      minWidth: 44,
      paddingHorizontal: space.sm,
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center"
    },
    selected: { backgroundColor: withAlpha(c.onHero, SELECTED_FILL) },
    clip: { overflow: "hidden" },
    text: { color: c.onHeroMuted, fontSize: type.size.label, fontFamily: f.bold },
    textActive: { color: c.onHero }
  };
});

/**
 * The Home hero's Totals | Calendar switch. Labelled when it appears and after every switch, then
 * after LABEL_HOLD_MS it folds to icons (width and fade), which leaves room in the top row. Each
 * icon keeps a 44dp target and its full name for screen readers; reduce-motion folds at once.
 */
export function HeroModeSwitch({ mode, onChange, solidBase }: { mode: DashboardHeroMode; onChange: (mode: DashboardHeroMode) => void; solidBase: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  /** 1: labelled, 0: icons only. */
  const shown = useSharedValue(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const move = useCallback(
    (to: number) => {
      shown.value = reduceMotion ? to : withTiming(to, { duration: LABEL_MS, easing: Easing.out(Easing.cubic) });
    },
    [reduceMotion, shown]
  );

  // On mount and on every switch (from here or elsewhere): labels back, then fold after the hold.
  useEffect(() => {
    move(1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => move(0), LABEL_HOLD_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [mode, move]);

  return (
    <View style={styles.wrap}>
      <FrostedFill tint={colors.heroFrosted} solidBase={solidBase} />
      {MODES.map((item) => {
        const active = mode === item.mode;
        return (
          <Pressable
            key={item.mode}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.a11y()}
            hitSlop={SEGMENT_SLOP}
            style={[styles.segment, active && styles.selected]}
            onPress={() => !active && onChange(item.mode)}
          >
            <Icon name={item.icon} size={15} color={active ? colors.onHero : colors.onHeroMuted} />
            <FoldingLabel text={item.label()} shown={shown} active={active} />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The label beside a segment's icon. Its own width is read once while it is shown in full (the
 * switch starts labelled), then the clip's width and opacity follow `shown`.
 */
function FoldingLabel({ text, shown, active }: { text: string; shown: SharedValue<number>; active: boolean }) {
  const styles = useStyles();
  const [width, setWidth] = useState<number | null>(null);
  // Read again when the text changes (the language).
  useEffect(() => setWidth(null), [text]);
  const clipStyle = useAnimatedStyle(() =>
    width === null ? { opacity: shown.value } : { width: width * shown.value, marginLeft: LABEL_GAP * shown.value, opacity: shown.value }
  );
  return (
    <Animated.View style={[styles.clip, width === null && { marginLeft: LABEL_GAP }, clipStyle]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text
        style={[styles.text, active && styles.textActive, width !== null && { width }]}
        numberOfLines={1}
        onLayout={(event) => {
          if (width === null) setWidth(Math.ceil(event.nativeEvent.layout.width));
        }}
      >
        {text}
      </Text>
    </Animated.View>
  );
}
