import { memo, useEffect } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Tab } from "../../domain/types";
import { t } from "../../i18n";
import { makeStyles, opaqueColor, useBlurEnabled, useTheme } from "../../theme";
import { Icon, IconName } from "../icons/Icon";
import { useModalBackdrop } from "./frosted";
import { TabBar } from "./navigation";

/**
 * The menu behind the tab bar's + button: one compact panel anchored just above
 * the button, one row per kind of entry. It grows out of the button's corner
 * (scale and fade on the UI thread) while the button turns into an X.
 */

/** Widest the panel gets (tablets). On phones it hugs its rows, inside the page margins. */
const PANEL_MAX = 340;
const ROW_ICON = 36;

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  const f = type.fontFamily;
  return {
    overlay: { flex: 1 },
    panel: {
      position: "absolute",
      borderRadius: radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.floatingBorder,
      overflow: "hidden",
      transformOrigin: "100% 100%",
      ...theme.shadow.floating
    },
    row: {
      minHeight: 60,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.sm + 2
    },
    rowPressed: { backgroundColor: c.selection },
    iconWrap: {
      width: ROW_ICON,
      height: ROW_ICON,
      borderRadius: radius.round,
      backgroundColor: c.accentSoft,
      alignItems: "center",
      justifyContent: "center"
    },
    rowText: { flexShrink: 1 },
    title: { color: c.text, fontSize: type.size.bodyLarge, lineHeight: 20, fontFamily: f.extraBold },
    subtitle: { color: c.muted, fontSize: type.size.label, lineHeight: 16, fontFamily: f.medium, marginTop: 1 },
    // Starts under the text, iOS style, so the icons read as one column.
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: c.divider, marginLeft: space.md + 2 + ROW_ICON + space.md }
  };
});

type Entry = { key: string; icon: IconName; title: string; subtitle: string; onPress: () => void };

function MenuRow({ entry }: { entry: Entry }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={entry.title}
      accessibilityHint={entry.subtitle}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={entry.onPress}
    >
      <View style={styles.iconWrap}>
        <Icon name={entry.icon} size={19} color={colors.accent} strokeWidth={2.1} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.title} numberOfLines={1}>
          {entry.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={2}>
          {entry.subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

/** Mounted only while the modal is open, so every open replays the entrance. */
function MenuPanel({ entries, bottom }: { entries: Entry[]; bottom: number }) {
  const styles = useStyles();
  const theme = useTheme();
  const blur = useBlurEnabled();
  const { width } = useWindowDimensions();
  const grow = useSharedValue(0);
  const fade = useSharedValue(0);
  useEffect(() => {
    grow.value = withSpring(1, { damping: 20, stiffness: 320, mass: 0.6 });
    fade.value = withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) });
  }, [grow, fade]);
  const motion = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ scale: 0.7 + 0.3 * grow.value }]
  }));
  // With blur on, the app behind the modal is already blurred, so a see-through tint reads as frosted glass.
  const backgroundColor = blur ? theme.colors.floatingSurface : opaqueColor(theme.colors.floatingSurface, theme.colors.surface);
  return (
    <Animated.View
      accessibilityRole="menu"
      style={[styles.panel, { right: theme.space.lg, bottom, maxWidth: Math.min(PANEL_MAX, width - theme.space.lg * 2), backgroundColor }, motion]}
    >
      {entries.map((entry, index) => (
        <View key={entry.key}>
          {index > 0 ? <View style={styles.separator} /> : null}
          <MenuRow entry={entry} />
        </View>
      ))}
    </Animated.View>
  );
}

function AddMenu({
  open,
  tab,
  bottomInset,
  onClose,
  setTab,
  onTransaction,
  onTransfer,
  onDebt,
  onSubscription,
  onNote
}: {
  open: boolean;
  tab: Tab;
  bottomInset: number;
  onClose: () => void;
  setTab: (tab: Tab) => void;
  onTransaction: () => void;
  onTransfer: () => void;
  onDebt: () => void;
  onSubscription: () => void;
  onNote: () => void;
}) {
  const styles = useStyles();
  const { space, sizing } = useTheme();
  const backdrop = useModalBackdrop(open);
  const entries: Entry[] = [
    { key: "transaction", icon: "receipt", title: t("Transaction"), subtitle: t("Regular income or expense"), onPress: onTransaction },
    { key: "transfer", icon: "swap", title: t("Transfer"), subtitle: t("Between your own accounts"), onPress: onTransfer },
    { key: "debt", icon: "people", title: t("Debt / loan"), subtitle: t("Money owed to you or by you"), onPress: onDebt },
    { key: "subscription", icon: "repeat", title: t("Subscription"), subtitle: t("A plan that renews on its own"), onPress: onSubscription },
    { key: "note", icon: "sprout", title: t("Note"), subtitle: t("Capture first, review later"), onPress: onNote }
  ];
  // Same bottom padding as the tab bar, then the + button, then a small gap.
  const bottom = Math.max(space.md, bottomInset) + sizing.tabBase + space.sm + 2;
  return (
    <Modal visible={open} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.overlay, { backgroundColor: backdrop }]} onPress={onClose} accessibilityLabel={t("Close add menu")}>
        {open ? <MenuPanel entries={entries} bottom={bottom} /> : null}
        {/* The tab bar again, above the backdrop, so it stays visible and usable while the menu is open. */}
        <TabBar
          tab={tab}
          setTab={(next) => {
            onClose();
            setTab(next);
          }}
          bottomInset={bottomInset}
          onAdd={onClose}
          addOpen
        />
      </Pressable>
    </Modal>
  );
}

/** Its handler props should be stable (useStableHandlers), so it only renders when `open` or `tab` change. */
export const MemoAddMenu = memo(AddMenu);
