import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Reanimated, { Easing, SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { tabHighlight, tabItemWidths } from "../../domain/tabBarLayout";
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
  { tab: "debts", icon: "people", label: () => t("Debts") },
  { tab: "smartNotes", icon: "sprout", label: () => t("Notes") }
];
/** The bar's border, and the even room between it and the highlight (sides, top and bottom). */
const BAR_BORDER = 1;
const BAR_INSET = 6;
/** Room each side of the selected label inside its highlight; of the others, so they never touch. */
const ROOM = { selectedPad: 14, otherPad: 8, min: 40 };
/** The highlight's slide and the items' move: short, with the standard easing. */
const TAB_MS = 220;
const TAB_EASING = Easing.bezier(0.4, 0, 0.2, 1);
/** The highlight's middle piece, stretched (scaleX) to the width between its round ends. */
const HIGHLIGHT_MIDDLE = 100;
/** Labels grow with the system font size up to this, so they keep fitting the bar's height. */
const LABEL_MAX_SCALE = 1.5;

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
    // Until the labels are measured: equal widths, each item with its own highlight.
    tabButton: {
      height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
      paddingHorizontal: 4,
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center"
    },
    tabButtonEqual: { flex: 1 },
    // Icon over label; slides as one on a switch.
    tabContent: { maxWidth: "100%", alignItems: "center", gap: 3 },
    tabButtonActive: { backgroundColor: c.tabActiveBackground },
    // The one highlight that slides: as tall as an item, the same room from the bar on every side.
    // Three pieces moved by transforms only: two round ends and a middle stretched between them.
    tabHighlight: { position: "absolute", top: BAR_INSET, left: 0, height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET) },
    tabHighlightEnd: {
      position: "absolute",
      top: 0,
      left: 0,
      width: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
      height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
      borderRadius: radius.round,
      backgroundColor: c.tabActiveBackground
    },
    tabHighlightMiddle: {
      position: "absolute",
      top: 0,
      left: 0,
      width: HIGHLIGHT_MIDDLE,
      height: sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET),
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
 * The bottom bar: the four tabs in a rounded bar, and the separate + button. The selected tab is as
 * wide as its label and room each side inside the highlight; the others share the rest (their labels
 * cut first when the font is very large).
 *
 * A switch, without layout work per frame: the bar shows the new tab at once (its own state) and
 * starts its animation; the screen changes on the next frame, so its render does not hold the bar
 * back (it used to wait for the new screen's whole render before it moved).
 * The items take their new widths in one go while their icons and labels slide from where they
 * were; the highlight (two round ends and a stretched middle) slides and resizes. Only transforms
 * animate, on the UI thread (Reanimated); reduce motion jumps to the end.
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
  const { space, sizing } = useTheme();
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
  const selected = TAB_ITEMS.findIndex((item) => item.tab === shown);
  const itemHeight = sizing.tabBase - 2 * (BAR_BORDER + BAR_INSET);
  const inner = barWidth - 2 * (BAR_BORDER + BAR_INSET);
  const measured = selected >= 0 && inner > 0 && labelWidths.every((width) => width !== null);
  const widths = measured ? tabItemWidths(inner, labelWidths as number[], selected, { ...ROOM, selectedMin: itemHeight }) : null;
  // Where everything is going: the items' centres, then the highlight's x and width.
  const target = widths ? layoutOf(widths, selected) : null;
  const targetKey = target ? target.map((value) => value.toFixed(1)).join(",") : "";

  // The animation runs between two layouts, `from` and `to`, by `progress` 0 -> 1.
  const from = useSharedValue<number[]>([]);
  const to = useSharedValue<number[]>([]);
  const progress = useSharedValue(1);
  const [ready, setReady] = useState(false);
  const targetRef = useRef(target);
  targetRef.current = target;
  useEffect(() => {
    const next = targetRef.current;
    if (!next) return;
    if (reduceMotion || from.value.length !== next.length) {
      // First layout, or reduce motion: straight to the end.
      from.value = next;
      to.value = next;
      progress.value = 1;
      setReady(true);
      return;
    }
    // Interrupted mid-way: start from where everything is now.
    const at = progress.value;
    from.value = from.value.map((value, index) => value + ((to.value[index] ?? value) - value) * at);
    to.value = next;
    progress.value = 0;
    progress.value = withTiming(1, { duration: TAB_MS, easing: TAB_EASING });
    // Only when the layout itself changes (a switch, the bar's width, the labels' widths).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, reduceMotion]);

  const startStyle = useAnimatedStyle(() => highlightPiece("start", from.value, to.value, progress.value, itemHeight));
  const middleStyle = useAnimatedStyle(() => highlightPiece("middle", from.value, to.value, progress.value, itemHeight));
  const endStyle = useAnimatedStyle(() => highlightPiece("end", from.value, to.value, progress.value, itemHeight));
  const live = ready && widths !== null;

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
        {live ? (
          <View style={styles.tabHighlight} pointerEvents="none">
            <Reanimated.View style={[styles.tabHighlightEnd, startStyle]} />
            <Reanimated.View style={[styles.tabHighlightMiddle, middleStyle]} />
            <Reanimated.View style={[styles.tabHighlightEnd, endStyle]} />
          </View>
        ) : null}
        {TAB_ITEMS.map((item, index) => (
          <TabButton
            key={item.tab}
            index={index}
            tab={item.tab}
            current={shown}
            onPick={pick}
            icon={item.icon}
            label={labels[index]}
            width={live && widths ? widths[index] : null}
            layout={live ? { from, to, progress } : null}
          />
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={addOpen ? t("Close add menu") : t("Open add menu")} style={styles.addButton} onPress={onAdd}>
        <TabAddIcon open={addOpen} />
      </Pressable>
    </View>
  );
}

/**
 * One piece of the highlight at `progress` between two layouts: the round ends move, the middle
 * moves and stretches between them (transforms only, so no layout per frame).
 */
function highlightPiece(piece: "start" | "middle" | "end", from: number[], to: number[], progress: number, height: number) {
  "worklet";
  const count = to.length;
  if (count < 2 || from.length !== count) return { opacity: 0 };
  const x = from[count - 2] + (to[count - 2] - from[count - 2]) * progress;
  const width = Math.max(height, from[count - 1] + (to[count - 1] - from[count - 1]) * progress);
  if (piece === "start") return { opacity: 1, transform: [{ translateX: x }] };
  if (piece === "end") return { opacity: 1, transform: [{ translateX: x + width - height }] };
  const middle = width - height;
  return {
    opacity: 1,
    transform: [{ translateX: x + height / 2 + middle / 2 - HIGHLIGHT_MIDDLE / 2 }, { scaleX: Math.max(0.001, middle / HIGHLIGHT_MIDDLE) }]
  };
}

/** The items' centres followed by the highlight's x and width: one array the animation runs on. */
function layoutOf(widths: number[], selected: number) {
  const highlight = tabHighlight(widths, selected, BAR_INSET);
  const centres = widths.map((width, index) => tabHighlight(widths, index, BAR_INSET).x + width / 2);
  return [...centres, highlight.x, highlight.width];
}

type TabLayout = { from: SharedValue<number[]>; to: SharedValue<number[]>; progress: SharedValue<number> };

function TabButton({
  index,
  tab,
  current,
  onPick,
  icon,
  label,
  width,
  layout
}: {
  index: number;
  tab: Tab;
  current: Tab;
  onPick: (tab: Tab) => void;
  icon: IconName;
  label: string;
  /** Its width once the labels are measured (set at once on a switch); null: equal widths. */
  width: number | null;
  /** The animation, for its icon and label to slide from where they were; null: its own highlight. */
  layout: TabLayout | null;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const active = tab === current;
  // Where its centre was, less where it is now: the content starts there and slides to 0.
  const slideStyle = useAnimatedStyle(() => {
    if (!layout || layout.to.value.length <= index) return {};
    const start = layout.from.value[index];
    const end = layout.to.value[index];
    return { transform: [{ translateX: (start - end) * (1 - layout.progress.value) }] };
  });
  return (
    <View style={width === null ? styles.tabButtonEqual : { width }}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={label}
        style={[styles.tabButton, !layout && active && styles.tabButtonActive]}
        onPress={() => onPick(tab)}
      >
        <Reanimated.View style={[styles.tabContent, slideStyle]}>
          <Icon name={icon} size={21} color={active ? colors.tabActive : colors.tabInactive} strokeWidth={active ? 2.1 : undefined} />
          <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1} maxFontSizeMultiplier={LABEL_MAX_SCALE}>
            {label}
          </Text>
        </Reanimated.View>
      </Pressable>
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
