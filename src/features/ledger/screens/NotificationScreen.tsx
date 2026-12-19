import { useEffect, useRef } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, SectionList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppNotification } from "../../../domain/types";
import { EmptyState, Icon, IconName, ScreenHeader, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles, ThemeTokens, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { t } from "../../../i18n";

type NotificationScreenProps = {
  onBack: () => void;
  notifications: AppNotification[];
  onClear: () => void;
  onOpenNotification: (notification: AppNotification) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

function notificationMeta(theme: ThemeTokens, type: AppNotification["type"]): { icon: IconName; color: string; backgroundColor: string } {
  const c = theme.colors;
  const meta: Record<AppNotification["type"], { icon: IconName; color: string; backgroundColor: string }> = {
    success: { icon: "check-circle", color: c.income, backgroundColor: c.incomeSoft },
    warning: { icon: "warning", color: c.warning, backgroundColor: c.warningSoft },
    danger: { icon: "trash", color: c.danger, backgroundColor: c.dangerSoft },
    sync: { icon: "swap", color: c.sync, backgroundColor: c.syncSoft },
    system: { icon: "info", color: c.subtle, backgroundColor: c.neutralSoft }
  };
  return meta[type];
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    header: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, flexDirection: "row", alignItems: "center", gap: space.md },
    title: { flex: 1, color: c.text, fontSize: type.size.display, includeFontPadding: false, ...markRoom(type.size.display), fontFamily: f.display, letterSpacing: type.letterSpacing.tight },
    list: { paddingHorizontal: space.lg, gap: space.sm },
    sectionTitle: {
      color: c.muted,
      fontSize: type.size.caption,
      fontFamily: f.bold,
      textTransform: "uppercase",
      letterSpacing: type.letterSpacing.wide,
      marginTop: space.lg,
      marginBottom: space.xs
    },
    item: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
      padding: space.md + 2,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      ...t.shadow.card
    },
    unread: { borderColor: c.accent, backgroundColor: c.selection },
    icon: { width: 40, height: 40, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    message: { color: c.text, fontSize: type.size.body, fontFamily: f.semiBold, lineHeight: 20 },
    time: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, marginTop: space.xs },
    cta: { minHeight: 30, paddingHorizontal: space.sm + 2, borderRadius: radius.round, backgroundColor: c.accentSoft, flexDirection: "row", alignItems: "center", gap: space.xs },
    ctaText: { color: c.accent, fontSize: type.size.label, fontFamily: f.bold }
  };
});

export function NotificationScreen({ onBack, notifications, onClear, onOpenNotification, scrollOffset, onScrollOffsetChange }: NotificationScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const listRef = useRef<SectionList<AppNotification>>(null);
  const sections = notificationSections(notifications);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScrollOffsetChange(event.nativeEvent.contentOffset.y);
  };

  useEffect(() => {
    if (sections.length === 0) return;
    const timeout = setTimeout(() => listRef.current?.scrollToLocation({ sectionIndex: 0, itemIndex: 0, viewOffset: -scrollOffset, animated: false }), 0);
    return () => clearTimeout(timeout);
  }, [scrollOffset, sections.length]);

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Notifications")}
        subtitle={t("Reminders and alerts")}
        onBack={onBack}
        right={notifications.length ? <SecondaryButton icon="trash" text={t("Clear")} onPress={onClear} compact /> : undefined}
      />
      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(item, index) => `${item.id}:${item.createdAt}:${index}`}
        contentContainerStyle={[styles.list, { paddingBottom: theme.space.pageBottom + insets.bottom }]}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        renderItem={({ item }) => {
          const meta = notificationMeta(theme, item.type);
          return (
            <Pressable style={[styles.item, !item.readAt && styles.unread]} onPress={() => item.targetType && onOpenNotification(item)}>
              <View style={[styles.icon, { backgroundColor: meta.backgroundColor }]}>
                <Icon name={meta.icon} size={20} color={meta.color} />
              </View>
              <View style={common.flex}>
                <Text style={styles.message}>{item.message}</Text>
                <Text style={styles.time}>{formatNotificationTime(item.createdAt)}</Text>
              </View>
              {item.targetType ? (
                <Pressable style={styles.cta} onPress={() => onOpenNotification(item)}>
                  <Icon name="open" size={13} color={theme.colors.accent} />
                  <Text style={styles.ctaText}>{t("Open")}</Text>
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={<EmptyState variant="notifications" title={t("All quiet in the canopy")} text={t("Reminders, imports and budget warnings will bloom here.")} />}
      />
    </View>
  );
}

function notificationSections(notifications: AppNotification[]) {
  const buckets = [
    { title: t("Today"), data: [] as AppNotification[] },
    { title: t("This week"), data: [] as AppNotification[] },
    { title: t("This month"), data: [] as AppNotification[] },
    { title: t("Older"), data: [] as AppNotification[] }
  ];
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = startOfToday - now.getDay() * 24 * 60 * 60 * 1000;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  for (const notification of notifications) {
    const time = new Date(notification.createdAt).getTime();
    if (time >= startOfToday) buckets[0].data.push(notification);
    else if (time >= startOfWeek) buckets[1].data.push(notification);
    else if (time >= startOfMonth) buckets[2].data.push(notification);
    else buckets[3].data.push(notification);
  }
  return buckets.filter((bucket) => bucket.data.length > 0);
}

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  // Same day-first style as the rest of the app; toLocaleString showed "11/30/2026, 11:37:57 AM" even in Vietnamese.
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
