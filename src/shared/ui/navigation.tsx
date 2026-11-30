import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Tab } from "../../domain/types";
import { AmbientHeaderSway, makeStyles, opaqueColor, useTheme } from "../../theme";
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

/** The round icon button of each speed-dial row. */
const SPEED_ICON_SIZE = 52;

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
      borderWidth: 1,
      borderColor: c.tabBarBorder,
      flexDirection: "row",
      overflow: "hidden",
      alignItems: "center",
      paddingHorizontal: 6,
      ...t.shadow.floating
    },
    tabButton: { flex: 1, height: sizing.tabBase - 12, borderRadius: radius.round, alignItems: "center", justifyContent: "center", gap: 2 },
    tabButtonActive: { backgroundColor: c.tabActiveBackground },
    tabLabel: { color: c.tabInactive, fontSize: type.size.micro + 1, fontFamily: f.bold },
    tabLabelActive: { color: c.tabActive },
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
    greetingSmall: { color: c.muted, fontSize: type.size.label, lineHeight: 15, includeFontPadding: false, fontFamily: f.semiBold },
    greetingName: {
      color: c.text,
      fontSize: type.size.title + 1,
      lineHeight: 22,
      includeFontPadding: false,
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
    },
    speedOverlay: { flex: 1, backgroundColor: c.overlay },
    speedMenu: { position: "absolute", alignItems: "flex-end", gap: space.md },
    speedAction: { flexDirection: "row", alignItems: "center", gap: space.md },
    speedText: {
      borderRadius: radius.lg,
      backgroundColor: opaqueColor(c.floatingSurface, c.surface),
      borderWidth: 1,
      borderColor: c.floatingBorder,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.sm + 2,
      ...t.shadow.raised
    },
    speedTitle: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold, textAlign: "right" },
    speedSubtitle: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, textAlign: "right", marginTop: 1 },
    speedIcon: {
      width: SPEED_ICON_SIZE,
      height: SPEED_ICON_SIZE,
      borderRadius: radius.round,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
      ...t.shadow.raised
    }
  };
});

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
  const { space } = useTheme();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(space.md, bottomInset) }]} pointerEvents="box-none">
      <View style={styles.tabPill}>
        <FrostedFill intensity={50} live />
        <TabButton tab="dashboard" current={tab} setTab={setTab} icon="grid" label={t("Home")} />
        <TabButton tab="transactions" current={tab} setTab={setTab} icon="list" label={t("Ledger")} />
        <TabButton tab="debts" current={tab} setTab={setTab} icon="people" label={t("Debts")} />
        <TabButton tab="smartNotes" current={tab} setTab={setTab} icon="sprout" label={t("Notes")} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={addOpen ? t("Close add menu") : t("Open add menu")} style={styles.addButton} onPress={onAdd}>
        <TabAddIcon open={addOpen} />
      </Pressable>
    </View>
  );
}

function TabButton({ tab, current, setTab, icon, label }: { tab: Tab; current: Tab; setTab: (tab: Tab) => void; icon: IconName; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const active = tab === current;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={[styles.tabButton, active && styles.tabButtonActive]}
      onPress={() => setTab(tab)}
    >
      <Icon name={icon} size={21} color={active ? colors.tabActive : colors.tabInactive} strokeWidth={active ? 2.1 : undefined} />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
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
  onSettings
}: {
  displayName: string;
  unreadCount: number;
  onProfile: () => void;
  onNotifications: () => void;
  onSettings: () => void;
}) {
  const styles = useStyles();
  const { artwork: art, sizing } = useTheme();
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.header} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={styles.headerArt} pointerEvents="none">
          <AmbientHeaderSway>
            <art.HeaderArt width={width} height={sizing.appHeader} />
          </AmbientHeaderSway>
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

/** Widest a speed-dial card gets, so it does not stretch across a tablet. */
const SPEED_CARD_MAX = 320;

export function SpeedDialAction({ icon, title, subtitle, onPress }: { icon: IconName; title: string; subtitle: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors, space } = useTheme();
  const { width } = useWindowDimensions();
  // Every card gets the same width: the room left of the round button (page margins, button and gap
  // taken off), capped. Subtitles then sit on one line on normal phones and wrap only on narrow ones.
  const cardWidth = Math.min(SPEED_CARD_MAX, width - space.lg * 2 - SPEED_ICON_SIZE - space.md);
  return (
    <Pressable accessibilityRole="button" style={styles.speedAction} onPress={onPress}>
      <View style={[styles.speedText, { width: cardWidth }]}>
        <Text style={styles.speedTitle}>{title}</Text>
        <Text style={styles.speedSubtitle}>{subtitle}</Text>
      </View>
      <View style={styles.speedIcon}>
        <Icon name={icon} size={22} color={colors.onAccent} />
      </View>
    </Pressable>
  );
}

export function useSpeedDialStyles() {
  return useStyles();
}
