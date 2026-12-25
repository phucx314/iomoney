import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from "react-native";
import Reanimated, {
  cancelAnimation,
  Easing,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { TabLabelFit, tabLabelFits, tabLabelTravel, tabSlots } from "../../domain/tabBarLayout";
import { Tab } from "../../domain/types";
import { makeStyles, opaqueColor, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { Icon, IconName } from "../icons/Icon";
import { IconButton } from "./buttons";
import { UserAvatar } from "./avatar";
import { FrostedFill } from "./frosted";
import { t } from "../../i18n";

/**
 * The four tabs in the tab bar. Only these show the app header (avatar, greeting, bell,
 * settings); every other page is a sub-page with its own back header (ScreenHeader).
 */
export const MAIN_TABS: Tab[] = ["dashboard", "transactions", "debts", "smartNotes"];

export function isMainTab(tab: Tab) {
  return MAIN_TABS.includes(tab);
}

const TAB_ITEMS: { tab: Tab; icon: IconName; label: () => string }[] = [
  { tab: "dashboard", icon: "grid", label: () => t("Home") },
  { tab: "transactions", icon: "list", label: () => t("Ledger") },
  // Debts: holds Debts and Contacts (switched inside the tab); labelled by its main use.
  { tab: "debts", icon: "debt", label: () => t("Debts") },
  { tab: "smartNotes", icon: "sprout", label: () => t("Notes") }
];
/** The bar's border, and the even room between it and the highlight (sides, top and bottom). */
const BAR_BORDER = 1;
const BAR_INSET = 6;
/**
 * The selected item is this many times as wide as each of the others (which share one width), so
 * at 360dp every label at the default font size shows whole in the highlight.
 */
const SELECTED_RATIO = 1.5;
/**
 * Room each side of a label inside its item: the selected one's keeps it clear of the highlight's
 * round ends; the others', of their neighbours. A longer label is cut there with faded ends.
 */
const ITEM_PAD = 8;
const OTHER_PAD = 4;
/** The highlight's slide and the items' move: short, with the standard easing. */
const TAB_MS = 220;
const TAB_EASING = Easing.bezier(0.4, 0, 0.2, 1);
/** Labels grow with the system font size up to this, so they keep fitting the bar's height. */
const LABEL_MAX_SCALE = 1.5;
/** A label too long for its item: how long the fade at each cut end is. */
const LABEL_FADE = 6;
/** Below this much of the label between its fades (in em, about three letters), the item shows its icon alone. */
const LABEL_MIN_EM = 2;
/** The selected item's cut label scrolls to its end and back: this fast, with these pauses, this many times. */
const MARQUEE_DP_PER_MS = 0.025;
const MARQUEE_PAUSE_MS = 1400;
const MARQUEE_TIMES = 3;

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  return {
    tabBar: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: space.lg,
      paddingTop: space.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md
    },
    tabPill: {
      flex: 1,
      height: sizing.tabBase,
      borderRadius: radius.round,
      borderWidth: BAR_BORDER,
      borderColor: c.tabBarBorder,
      flexDirection: "row",
      overflow: "hidden",
      alignItems: "center",
      paddingHorizontal: BAR_INSET,
      ...t.shadow.floating
    },
    // The selected item wider, the others of one width (until the bar is measured, all equal).
    tabButton: {
      height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center"
    },
    tabButtonEqual: { flex: 1 },
    // Icon over label; slides as one on a switch.
    tabContent: { maxWidth: "100%", alignItems: "center", gap: 3 },
    // Until the bar is measured, the selected item has its own highlight.
    tabButtonActive: { backgroundColor: c.tabActiveBackground },
    // The one highlight that slides: the selected item's width, the same room from the bar on every side.
    tabHighlight: {
      position: "absolute",
      top: BAR_INSET,
      left: 0,
      height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
      borderRadius: radius.round,
      backgroundColor: c.tabActiveBackground
    },
    // A tight line box (no Android font padding) so icon and label sit in the item's middle, with
    // room for Vietnamese marks up to the label's largest font scale.
    tabLabel: {
      color: c.tabInactive,
      fontSize: type.size.micro + 1,
      lineHeight: Math.round((type.size.micro + 1) * 1.3),
      includeFontPadding: false,
      ...markRoom(type.size.micro + 1, Math.round((type.size.micro + 1) * 1.3), undefined, LABEL_MAX_SCALE),
      fontFamily: f.bold
    },
    tabLabelActive: { color: c.tabActive },
    // A cut label: in a row as wide as the label and its fades, moved inside a clip that fades its ends.
    tabLabelRun: { flexDirection: "row", flexShrink: 0, paddingHorizontal: LABEL_FADE },
    tabLabelWhole: { flexShrink: 0 },
    // Off-screen copies of the labels, read for their natural widths.
    tabMeasure: { position: "absolute", left: 0, top: 0, width: 2000, flexDirection: "row", alignItems: "flex-start", opacity: 0 },
    addButton: {
      width: sizing.tabBase,
      height: sizing.tabBase,
      borderRadius: radius.round,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
      ...t.shadow.floating
    },
    header: { height: sizing.appHeader, paddingHorizontal: space.lg, flexDirection: "row", alignItems: "center", gap: space.md, overflow: "hidden" },
    headerArt: { ...StyleSheet.absoluteFillObject },
    avatarButton: { width: 46, height: 46, borderRadius: radius.round, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    greetingBox: { flex: 1, justifyContent: "center" },
    // Tight line boxes (no Android font padding) keep the greeting close to the name.
    greetingSmall: { color: c.muted, fontSize: type.size.label, lineHeight: 15, includeFontPadding: false, ...markRoom(type.size.label, 15), fontFamily: f.semiBold },
    greetingName: {
      color: c.text,
      fontSize: type.size.title + 1,
      lineHeight: 22,
      includeFontPadding: false,
      ...markRoom(type.size.title + 1, 22),
      fontFamily: f.extraBold,
      letterSpacing: type.letterSpacing.tight
    },
    headerActions: { flexDirection: "row", alignItems: "center", gap: space.sm },
    badge: {
      position: "absolute",
      top: -2,
      right: -2,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: radius.round,
      borderWidth: 2,
      borderColor: c.categoryStroke,
      backgroundColor: c.highlight,
      alignItems: "center",
      justifyContent: "center"
    },
    // Fixed line box without font padding so the digits sit in the middle of the dot on Android.
    badgeText: {
      color: c.onHighlight,
      fontSize: type.size.micro,
      lineHeight: Math.round(type.size.micro * 1.2),
      includeFontPadding: false,
      textAlign: "center",
      textAlignVertical: "center",
      fontFamily: f.extraBold
    }
  };
});

/**
 * The bottom bar: the four tabs in a rounded bar, and the separate + button. The selected item is
 * wider than the others, which share one width; the widths depend only on which item is selected,
 * never on the labels. A label too long for its item is cut with faded ends, and the selected one
 * scrolls to its end and back a few times; when only a few letters would show in an item that is
 * not selected, every item shows its icon alone.
 *
 * A switch, without layout work per frame: the bar shows the new tab at once (its own state) and
 * starts its animation; the screen changes on the next frame, so its render does not hold the bar
 * back. The items take their new widths in one go while their icons and labels slide from where
 * they were, and the highlight slides; only transforms animate, on the UI thread. Reduce motion:
 * everything jumps and no label scrolls.
 */
export function TabBar({
  tab,
  setTab,
  bottomInset,
  onAdd,
  addOpen
}: {
  tab: Tab;
  setTab: (tab: Tab) => void;
  bottomInset: number;
  onAdd: () => void;
  addOpen?: boolean;
}) {
  const styles = useStyles();
  const { space, typography: type } = useTheme();
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const labels = TAB_ITEMS.map((item) => item.label());
  const [barWidth, setBarWidth] = useState(0);
  const [labelWidths, setLabelWidths] = useState<(number | null)[]>(() => TAB_ITEMS.map(() => null));
  // The tab the bar shows: the tapped one right away; the app's own otherwise (Back, links).
  const [shown, setShown] = useState(tab);
  useEffect(() => setShown(tab), [tab]);
  // The bar first (a small render that starts its animation), the screen one frame later.
  const pick = (next: Tab) => {
    setShown(next);
    requestAnimationFrame(() => setTab(next));
  };
  const count = TAB_ITEMS.length;
  const selected = TAB_ITEMS.findIndex((item) => item.tab === shown);
  const inner = barWidth - 2 * (BAR_BORDER + BAR_INSET);
  const slots = inner > 0 ? tabSlots(inner, count, selected, BAR_INSET, SELECTED_RATIO) : null;
  const rooms = slots ? slots.map((slot, index) => slot.width - 2 * (index === selected ? ITEM_PAD : OTHER_PAD)) : [];
  // The room of an item that is not selected, whichever is: icons alone or not never changes on a switch.
  const narrow = inner > 0 ? tabSlots(inner, count, 0, BAR_INSET, SELECTED_RATIO)[1].width - 2 * OTHER_PAD : 0;
  const fontPx = (type.size.micro + 1) * Math.min(fontScale || 1, LABEL_MAX_SCALE);
  const measured = slots !== null && labelWidths.every((width) => width !== null);
  const fits = measured ? tabLabelFits(labelWidths as number[], rooms, narrow, LABEL_FADE, fontPx, LABEL_MIN_EM) : null;
  const highlight = slots && selected >= 0 ? slots[selected] : null;

  // The animation runs between two layouts, `from` and `to` (the items' centres, then the
  // highlight's x), by `progress` 0 -> 1.
  const target = slots ? [...slots.map((slot) => slot.x + slot.width / 2), highlight ? highlight.x : 0] : null;
  const targetKey = target ? target.map((value) => value.toFixed(1)).join(",") : "";
  const from = useSharedValue<number[]>([]);
  const to = useSharedValue<number[]>([]);
  const progress = useSharedValue(1);
  const [ready, setReady] = useState(false);
  const targetRef = useRef(target);
  targetRef.current = target;
  const placed = useRef(0);
  // Before the frame with the new widths is drawn, so the content never shows at its new place first.
  useLayoutEffect(() => {
    const next = targetRef.current;
    if (!next) return;
    if (reduceMotion || from.value.length !== next.length || placed.current !== inner) {
      // First layout, a new bar width, or reduce motion: straight to the end.
      cancelAnimation(progress);
      from.value = next;
      to.value = next;
      progress.value = 1;
    } else {
      // Interrupted mid-way: start from where everything is now. A new withTiming replaces the old.
      const at = progress.value;
      from.value = from.value.map((value, index) => value + ((to.value[index] ?? value) - value) * at);
      to.value = next;
      progress.value = 0;
      progress.value = withTiming(1, { duration: TAB_MS, easing: TAB_EASING });
    }
    placed.current = inner;
    setReady(true);
    // Only when the layout itself changes (a switch, the bar's width).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, reduceMotion]);
  const highlightStyle = useAnimatedStyle(() => {
    const at = to.value.length - 1;
    if (at < 0 || from.value.length !== to.value.length) return { opacity: 0 };
    return { opacity: 1, transform: [{ translateX: from.value[at] + (to.value[at] - from.value[at]) * progress.value }] };
  });
  const live = ready && slots !== null;

  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(space.md, bottomInset) }]} pointerEvents="box-none">
      <View style={styles.tabPill} onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}>
        <FrostedFill intensity={50} live />
        <View style={styles.tabMeasure} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {labels.map((label, index) => (
            <Text
              key={TAB_ITEMS[index].tab}
              style={styles.tabLabel}
              maxFontSizeMultiplier={LABEL_MAX_SCALE}
              onLayout={(event) => {
                const width = Math.ceil(event.nativeEvent.layout.width);
                setLabelWidths((old) => (old[index] === width ? old : old.map((value, at) => (at === index ? width : value))));
              }}
            >
              {label}
            </Text>
          ))}
        </View>
        {live && highlight ? <Reanimated.View style={[styles.tabHighlight, { width: highlight.width }, highlightStyle]} pointerEvents="none" /> : null}
        {TAB_ITEMS.map((item, index) => {
          const fit = fits ? fits[index] : null;
          const active = index === selected;
          return (
            <TabButton
              key={item.tab}
              index={index}
              tab={item.tab}
              active={active}
              onPick={pick}
              icon={item.icon}
              label={labels[index]}
              width={live && slots ? slots[index].width : null}
              pad={active ? ITEM_PAD : OTHER_PAD}
              layout={live ? { from, to, progress } : null}
              fit={fit}
              room={rooms[index] ?? 0}
              labelWidth={labelWidths[index] ?? 0}
              scroll={fit === "scroll" && active && !reduceMotion}
            />
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={addOpen ? t("Close add menu") : t("Open add menu")} style={styles.addButton} onPress={onAdd}>
        <TabAddIcon open={addOpen} />
      </Pressable>
    </View>
  );
}

type TabLayout = { from: SharedValue<number[]>; to: SharedValue<number[]>; progress: SharedValue<number> };

function TabButton({
  index,
  tab,
  active,
  onPick,
  icon,
  label,
  width,
  pad,
  layout,
  fit,
  room,
  labelWidth,
  scroll
}: {
  index: number;
  tab: Tab;
  active: boolean;
  onPick: (tab: Tab) => void;
  icon: IconName;
  label: string;
  /** Its width once the bar is measured (set at once on a switch); null: equal widths. */
  width: number | null;
  /** Room each side of its label. */
  pad: number;
  /** The animation, for its icon and label to slide from where they were; null: its own highlight. */
  layout: TabLayout | null;
  /** How its label shows (null until measured: whole, cut with an ellipsis if need be). */
  fit: TabLabelFit | null;
  /** The width inside the item, and the label's natural width. */
  room: number;
  labelWidth: number;
  /** Scroll the cut label to its end and back (the selected item, without reduce motion). */
  scroll: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const labelStyle = [styles.tabLabel, active && styles.tabLabelActive];
  // Where its centre was, less where it is now: the content starts there and slides to 0.
  const slideStyle = useAnimatedStyle(() => {
    if (!layout || layout.to.value.length <= index || layout.from.value.length !== layout.to.value.length) return { transform: [{ translateX: 0 }] };
    return { transform: [{ translateX: (layout.from.value[index] - layout.to.value[index]) * (1 - layout.progress.value) }] };
  });
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={[styles.tabButton, width === null ? styles.tabButtonEqual : { width }, { paddingHorizontal: pad }, !layout && active && styles.tabButtonActive]}
      onPress={() => onPick(tab)}
    >
      <Reanimated.View style={[styles.tabContent, slideStyle]}>
        <Icon name={icon} size={21} color={active ? colors.tabActive : colors.tabInactive} strokeWidth={active ? 2.1 : undefined} />
        {fit === "icon" ? null : fit === "scroll" ? (
          <FadeClip width={room}>
            <LabelRun width={labelWidth} travel={tabLabelTravel(labelWidth, room, LABEL_FADE)} scroll={scroll}>
              {/* Its whole natural width, never cut with an ellipsis: the clip's fades cut it. */}
              <Text style={[labelStyle, styles.tabLabelWhole, { width: labelWidth + 1 }]} maxFontSizeMultiplier={LABEL_MAX_SCALE}>
                {label}
              </Text>
            </LabelRun>
          </FadeClip>
        ) : (
          <Text style={labelStyle} numberOfLines={1} maxFontSizeMultiplier={LABEL_MAX_SCALE}>
            {label}
          </Text>
        )}
      </Reanimated.View>
    </Pressable>
  );
}

/**
 * A cut label and its fades, moved left by `travel` and back: after the highlight has slid, a pause,
 * to the end, a pause, back; a few times, then it rests at its start. A transform on the UI thread.
 */
function LabelRun({ width, travel, scroll, children }: { width: number; travel: number; scroll: boolean; children: ReactNode }) {
  const styles = useStyles();
  const shift = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(shift);
    if (!scroll || travel <= 0) {
      shift.value = withTiming(0, { duration: TAB_MS, easing: TAB_EASING });
      return;
    }
    const leg = Math.max(600, travel / MARQUEE_DP_PER_MS);
    const easing = Easing.inOut(Easing.quad);
    shift.value = withDelay(
      TAB_MS,
      withRepeat(
        withSequence(
          withDelay(MARQUEE_PAUSE_MS, withTiming(-travel, { duration: leg, easing })),
          withDelay(MARQUEE_PAUSE_MS, withTiming(0, { duration: leg, easing }))
        ),
        MARQUEE_TIMES
      )
    );
    return () => cancelAnimation(shift);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scroll, travel]);
  const runStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
  return <Reanimated.View style={[styles.tabLabelRun, { width: width + 1 + 2 * LABEL_FADE }, runStyle]}>{children}</Reanimated.View>;
}

/** Web: a CSS mask (fadingEdgeLength is Android's). */
const WEB_FADE = {
  maskImage: `linear-gradient(to right, transparent, #000 ${LABEL_FADE}px, #000 calc(100% - ${LABEL_FADE}px), transparent)`,
  WebkitMaskImage: `linear-gradient(to right, transparent, #000 ${LABEL_FADE}px, #000 calc(100% - ${LABEL_FADE}px), transparent)`
} as unknown as ViewStyle;

/**
 * A clip whose two ends fade out over LABEL_FADE, whatever is behind (the bar's live blur): on
 * Android a still horizontal ScrollView's fading edges, which are drawn at a fixed strength.
 */
function FadeClip({ width, children }: { width: number; children: ReactNode }) {
  if (Platform.OS === "web") return <View style={[{ width, overflow: "hidden" }, WEB_FADE]}>{children}</View>;
  return (
    <View style={{ width }} pointerEvents="none">
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} fadingEdgeLength={LABEL_FADE} style={{ width }}>
        {children}
      </ScrollView>
    </View>
  );
}

function TabAddIcon({ open }: { open?: boolean }) {
  const { colors } = useTheme();
  const motion = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(motion, { toValue: open ? 1 : 0, damping: 18, stiffness: 260, mass: 0.7, useNativeDriver: true }).start();
  }, [motion, open]);
  return (
    <Animated.View style={{ transform: [{ rotate: motion.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] }) }] }}>
      <Icon name="add" size={28} strokeWidth={2.4} color={colors.onAccent} />
    </Animated.View>
  );
}

export function AppHeader({
  displayName,
  unreadCount,
  onProfile,
  onNotifications,
  onSettings,
  amountsHidden,
  onToggleAmounts
}: {
  displayName: string;
  unreadCount: number;
  onProfile: () => void;
  onNotifications: () => void;
  onSettings: () => void;
  /** Tabs with totals (Home, Ledger, Debts): whether the totals are hidden, and the eye button that switches it. */
  amountsHidden?: boolean;
  onToggleAmounts?: () => void;
}) {
  const styles = useStyles();
  const { artwork: art, sizing } = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.header} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={styles.headerArt} pointerEvents="none">
          <art.HeaderArt width={width} height={sizing.appHeader} />
        </View>
      ) : null}
      <Pressable accessibilityLabel={t("Edit profile")} style={styles.avatarButton} onPress={onProfile}>
        <UserAvatar size={46} />
      </Pressable>
      <View style={styles.greetingBox}>
        <Text style={styles.greetingSmall} numberOfLines={1}>
          {greetingForNow()}
        </Text>
        <Text style={styles.greetingName} numberOfLines={1}>
          {displayName || t("my friend")}
        </Text>
      </View>
      <View style={styles.headerActions}>
        {onToggleAmounts ? (
          <IconButton icon={amountsHidden ? "eye-off" : "eye"} onPress={onToggleAmounts} label={amountsHidden ? t("Show amounts") : t("Hide amounts")} bordered />
        ) : null}
        <View>
          <IconButton icon="bell" onPress={onNotifications} label={t("Notifications")} bordered />
          {unreadCount > 0 ? (
            <View style={styles.badge} pointerEvents="none">
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          ) : null}
        </View>
        <IconButton icon="settings" onPress={onSettings} label={t("Settings")} bordered />
      </View>
    </View>
  );
}

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 5) return t("Good night,");
  if (hour < 12) return t("Good morning,");
  if (hour < 18) return t("Good afternoon,");
  return t("Good evening,");
}
