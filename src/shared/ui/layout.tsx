import { ReactNode, useEffect, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FIELD_KEYBOARD_GAP } from "../keyboard";
import { EmptyArtVariant, makeStyles, softTint, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { Icon, IconName } from "../icons/Icon";
import { PillButton } from "./buttons";
import { HINT_LINE, PRESSED_OPACITY, useCommonStyles } from "./common";
import { FitText } from "./fitText";
import { FrostedFill } from "./frosted";
import { PullRefreshControl } from "./pullRefresh";
import { t } from "../../i18n";

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  return {
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      marginTop: space.xxl,
      marginBottom: space.md
    },
    sectionHeaderFirst: { marginTop: space.sm },
    // No font padding + a fixed line height: Android then centers the glyphs in the box,
    // so the title lines up with the action pill next to it.
    sectionTitle: { color: c.text, fontSize: type.size.title + 1, lineHeight: 24, includeFontPadding: false, ...markRoom(type.size.title + 1, 24), fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    sectionSubtitle: { color: c.muted, fontSize: type.size.label, includeFontPadding: false, ...markRoom(type.size.label), fontFamily: f.medium },
    screenHeader: {
      height: sizing.secondaryHeader,
      paddingHorizontal: space.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      overflow: "hidden"
    },
    screenHeaderArt: { ...StyleSheet.absoluteFillObject },
    screenHeaderTitleBox: { flex: 1 },
    screenHeaderTitle: { color: c.text, fontSize: type.size.heading, lineHeight: 26, includeFontPadding: false, ...markRoom(type.size.heading, 26), fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    screenHeaderSubtitle: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, marginTop: 1 },
    backButton: {
      width: sizing.iconButton,
      height: sizing.iconButton,
      borderRadius: radius.round,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.floatingBorder,
      alignItems: "center",
      justifyContent: "center"
    },
    hintNote: { flexDirection: "row", alignItems: "flex-start", gap: space.xs },
    // Same top margin as the hint text beside it, and one hint line tall: the icon centres on line one.
    hintNoteIcon: { height: HINT_LINE, marginTop: space.xs, justifyContent: "center" },
    empty: { alignItems: "center", justifyContent: "center", paddingVertical: space.xl, paddingHorizontal: space.lg, gap: space.xs },
    emptyTitle: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.bold, textAlign: "center", marginTop: space.sm },
    emptyText: { color: c.muted, fontSize: type.size.label + 1, fontFamily: f.regular, textAlign: "center", lineHeight: 18, maxWidth: 260 },
    pill: {
      alignSelf: "flex-start",
      maxWidth: "100%",
      minHeight: 24,
      borderRadius: radius.round,
      paddingHorizontal: space.sm + 2,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs
    },
    pillText: { flexShrink: 1, fontSize: type.size.caption, fontFamily: f.bold },
    pillIcon: { flexShrink: 0 },
    progressTrack: { height: 8, borderRadius: radius.round, backgroundColor: c.control, overflow: "hidden", marginTop: space.sm },
    progressFill: { height: "100%", borderRadius: radius.round },
    // Leading icon at the top, level with the title, however long the subtitle; the trailing
    // chevron (or switch) stays centred on the whole row.
    navRow: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    navTrailing: { alignSelf: "center" },
    navIcon: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center"
    },
    statTile: {
      flexGrow: 1,
      flexBasis: "30%",
      minHeight: 72,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSoft,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
      justifyContent: "center",
      gap: 2
    },
    statValue: { color: c.text, fontSize: type.size.heading, fontFamily: f.numeric, fontVariant: ["lining-nums" as const], letterSpacing: type.letterSpacing.tight },
    // Fixed line box: a label FitText shrinks keeps the same height, so the values line up across tiles.
    statLabel: { color: c.muted, fontSize: type.size.caption, lineHeight: Math.round(type.size.caption * 1.35), includeFontPadding: false, ...markRoom(type.size.caption, Math.round(type.size.caption * 1.35)), fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    statRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    checkboxRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md },
    checkboxLabel: { color: c.text, fontSize: type.size.body, includeFontPadding: false, ...markRoom(type.size.body), fontFamily: f.bold },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: radius.xs + 1,
      borderWidth: 2,
      borderColor: c.borderStrong,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface
    },
    checkboxActive: { backgroundColor: c.accent, borderColor: c.accent },
    selectionMark: {
      width: 22,
      height: 22,
      borderRadius: radius.round,
      borderWidth: 2,
      borderColor: c.borderStrong,
      alignItems: "center",
      justifyContent: "center"
    },
    selectionMarkActive: { backgroundColor: c.accent, borderColor: c.accent },
    signal: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
      padding: space.lg,
      borderRadius: radius.card,
      borderWidth: 1
    },
    signalIcon: { width: 38, height: 38, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    signalTitle: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    signalText: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.regular, lineHeight: 18, marginTop: 2 },
    signalChevron: { alignSelf: "center" }
  };
});

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const common = useCommonStyles();
  return <View style={[common.card, style]}>{children}</View>;
}

export function ListCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const common = useCommonStyles();
  return <View style={[common.listCard, style]}>{children}</View>;
}

export function SectionHeader({
  title,
  subtitle,
  actionText,
  actionIcon = "add",
  onAction,
  first
}: {
  title: string;
  subtitle?: string;
  actionText?: string;
  actionIcon?: IconName;
  onAction?: () => void;
  first?: boolean;
}) {
  const styles = useStyles();
  const { artwork: art } = useTheme();
  return (
    <View style={[styles.sectionHeader, first && styles.sectionHeaderFirst]}>
      <art.SectionOrnament size={20} />
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {actionText && onAction ? <PillButton icon={actionIcon} text={actionText} onPress={onAction} /> : null}
    </View>
  );
}

/** Header for pages reached from another page (has a back button). */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  const styles = useStyles();
  const { artwork: art, colors } = useTheme();
  const [width, setWidth] = useState(0);
  const height = useTheme().sizing.secondaryHeader;
  return (
    <View style={styles.screenHeader} onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={styles.screenHeaderArt} pointerEvents="none">
          <art.PageHeaderArt width={width} height={height} />
        </View>
      ) : null}
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t("Back")} hitSlop={6} style={styles.backButton} onPress={onBack}>
          <FrostedFill />
          <Icon name="chevron-left" size={20} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={styles.screenHeaderTitleBox}>
        <Text style={styles.screenHeaderTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.screenHeaderSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function EmptyState({
  title,
  text,
  variant = "generic",
  size = 120,
  children
}: {
  title: string;
  text?: string;
  variant?: EmptyArtVariant;
  size?: number;
  children?: ReactNode;
}) {
  const styles = useStyles();
  const { artwork: art } = useTheme();
  return (
    <View style={styles.empty}>
      <art.EmptyArt size={size} variant={variant} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
      {children}
    </View>
  );
}

/**
 * A small icon beside a hint. The icon sits in a box as tall as one line of the hint, so it is centred
 * on the first line and stays there when the text wraps to more lines.
 */
export function HintNote({ icon, text, color, iconSize = 14, style }: { icon: IconName; text: string; color?: string; iconSize?: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.hintNote, style]}>
      <View style={styles.hintNoteIcon}>
        <Icon name={icon} size={iconSize} color={color ?? colors.muted} />
      </View>
      <Text style={[common.hint, common.flex]}>{text}</Text>
    </View>
  );
}

export function Pill({ text, color, background, icon }: { text: string; color: string; background: string; icon?: IconName }) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      {icon ? <Icon name={icon} size={12} color={color} style={styles.pillIcon} /> : null}
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

export function ProgressBar({ ratio, color, style }: { ratio: number; color: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const width = `${Math.max(0, Math.min(100, ratio * 100))}%` as const;
  return (
    <View style={[styles.progressTrack, style]}>
      <View style={[styles.progressFill, { width, backgroundColor: color }]} />
    </View>
  );
}

/** Tappable row of a `rowsCard` Card. */
export function NavRow({
  icon,
  title,
  subtitle,
  onPress,
  onLongPress,
  tint,
  last,
  trailing,
  accessibilityLabel
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  tint?: string;
  last?: boolean;
  trailing?: ReactNode;
  /** When the tap does something other than the title says (e.g. "Check Netflix renewal"). */
  accessibilityLabel?: string;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const color = tint ?? colors.accent;
  return (
    <Pressable
      style={({ pressed }) => [common.rowsCardRow, styles.navRow, !last && common.rowDivider, pressed && onPress && { opacity: 0.7 }]}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.navIcon, { backgroundColor: softTint(theme, color) }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={common.flex}>
        <Text style={common.rowTitle}>{title}</Text>
        {subtitle ? <Text style={common.rowMeta}>{subtitle}</Text> : null}
      </View>
      {trailing || onPress ? <View style={styles.navTrailing}>{trailing ?? <Icon name="chevron-right" size={18} color={colors.muted} />}</View> : null}
    </Pressable>
  );
}

export function StatTile({ label, value, color }: { label: string; value: string; color?: string }) {
  const styles = useStyles();
  const { typography: type } = useTheme();
  return (
    <View style={styles.statTile}>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1}>
        {value}
      </Text>
      {/* Three tiles in an inset card leave ~70dp: a long label ("CATEGORIES") shrinks a little instead of ending in "…". */}
      <FitText text={label} size={type.size.caption} minSize={9} letterSpacing={type.letterSpacing.wide} style={styles.statLabel} />
    </View>
  );
}

export function StatRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.statRow, style]}>{children}</View>;
}

/** Kept for older call sites: a small stat with value over label. */
export function MiniStat({ label, value }: { label: string; value: string }) {
  return <StatTile label={label} value={value} />;
}

export function DetailRow({ label, value, valueStyle, last }: { label: string; value: string; valueStyle?: StyleProp<any>; last?: boolean }) {
  const common = useCommonStyles();
  return (
    <View style={[common.detailRow, last && common.detailRowLast]}>
      <Text style={common.detailLabel}>{label}</Text>
      <Text style={[common.detailValue, valueStyle]}>{value}</Text>
    </View>
  );
}

export function Checkbox({ checked }: { checked: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.checkbox, checked && styles.checkboxActive]}>
      {checked ? <Icon name="check" size={16} strokeWidth={2.6} color={colors.onAccent} /> : null}
    </View>
  );
}

export function CheckboxRow({ checked, label, hint, onPress }: { checked: boolean; label: string; hint?: string; onPress: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.checkboxRow} onPress={onPress}>
      <Checkbox checked={checked} />
      <View style={common.flex}>
        <Text style={styles.checkboxLabel}>{label}</Text>
        {hint ? <Text style={common.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Round selection marker used by multi-select lists. */
export function SelectionMark({ selected }: { selected: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.selectionMark, selected && styles.selectionMarkActive]}>
      {selected ? <Icon name="check" size={13} strokeWidth={2.6} color={colors.onAccent} /> : null}
    </View>
  );
}

/**
 * A selected row's leading mark (photo, icon), turned into a check of the same size and place:
 * selection then shows in one spot on every row and on nested rows (smaller marks, quieter).
 */
export function SelectedMark({ size }: { size: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
      <Icon name="check" size={Math.round(size * 0.45)} strokeWidth={2.6} color={colors.onAccent} />
    </View>
  );
}

/** Tinted insight card with an icon, used for spending signals and tips. */
export function SignalCard({
  icon,
  color,
  title,
  text,
  style,
  onPress
}: {
  icon: IconName;
  color: string;
  title: string;
  text: string;
  style?: StyleProp<ViewStyle>;
  /**
   * A callout that needs an answer (a renewal to confirm): tappable, with a trailing chevron, named
   * after its title and text for screen readers.
   */
  onPress?: () => void;
}) {
  const styles = useStyles();
  const theme = useTheme();
  // Solid colors: a translucent card would let the backdrop art show through.
  const background = softTint(theme, color, theme.colors.surface, 0.75);
  const card = { backgroundColor: background, borderColor: softTint(theme, color, theme.colors.surface, 2) };
  const body = (
    <>
      <View style={[styles.signalIcon, { backgroundColor: softTint(theme, color, background, 1.4) }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.signalTitle}>{title}</Text>
        <Text style={styles.signalText}>{text}</Text>
      </View>
    </>
  );
  if (!onPress) return <View style={[styles.signal, card, style]}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      onPress={onPress}
      style={({ pressed }) => [styles.signal, card, style, pressed && { opacity: PRESSED_OPACITY }]}
    >
      {body}
      <Icon name="chevron-right" size={18} color={theme.colors.muted} style={styles.signalChevron} />
    </Pressable>
  );
}

/** Restores and reports a ScrollView offset, so tabs keep their position. */
export function useRestoredScroll(scrollOffset: number, onScrollOffsetChange: (offset: number) => void) {
  const ref = useRef<ScrollView>(null);
  useEffect(() => {
    const timeout = setTimeout(() => ref.current?.scrollTo({ y: scrollOffset, animated: false }), 0);
    return () => clearTimeout(timeout);
  }, [scrollOffset]);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => onScrollOffsetChange(event.nativeEvent.contentOffset.y);
  return { ref, onScroll };
}

/** Scrollable page body with theme padding and room for the floating tab bar. */
export function ScrollScreen({
  scrollOffset,
  onScrollOffsetChange,
  children,
  contentStyle,
  keyboardShouldPersistTaps,
  pullToRefresh
}: {
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: "always" | "handled" | "never";
  /** Pull down at the top to refresh (see PullRefreshControl): for the main tabs. */
  pullToRefresh?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const common = useCommonStyles();
  const { space } = useTheme();
  const { ref, onScroll } = useRestoredScroll(scrollOffset, onScrollOffsetChange);
  return (
    // Scrolls a focused field above the keyboard (the tab bar hides behind the keyboard meanwhile).
    <KeyboardAwareScrollView
      ref={ref}
      style={common.content}
      contentContainerStyle={[common.contentPad, { paddingBottom: space.pageBottom + insets.bottom }, contentStyle]}
      onScroll={onScroll}
      scrollEventThrottle={100}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps ?? "handled"}
      bottomOffset={FIELD_KEYBOARD_GAP}
      refreshControl={pullToRefresh ? <PullRefreshControl /> : undefined}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
