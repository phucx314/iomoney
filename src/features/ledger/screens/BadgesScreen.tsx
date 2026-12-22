import { Text, View } from "react-native";
import { CHALLENGE_KINDS, ChallengeKind } from "../../../domain/challenges";
import { BADGES, canUseTheme, isThemeLocked, nextBadge, RewardUnlock, ThemeAccess } from "../../../domain/rewards";
import { t } from "../../../i18n";
import { Card, Icon, ScreenHeader, ScrollScreen, SectionHeader, useCommonStyles } from "../../../shared/components";
import { DIMMED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { keepText, kindIcon, kindName, relockedText, tierColor, tierName, unlockText } from "../components/challengeText";

const MEDAL = 48;

const useStyles = makeStyles((theme) => {
  const { space, radius, colors: c, typography: type } = theme;
  return {
    tiles: { flexDirection: "row", gap: space.sm },
    tile: { flex: 1, alignItems: "center", gap: space.xs, paddingVertical: space.md, borderRadius: radius.lg, backgroundColor: c.surfaceSoft },
    medal: { width: MEDAL, height: MEDAL, borderRadius: radius.round, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
    locked: { opacity: DIMMED_OPACITY },
    tierName: { color: c.text, fontSize: type.size.label, fontFamily: type.fontFamily.bold },
    need: { color: c.muted, fontSize: type.size.caption, fontFamily: type.fontFamily.medium, textAlign: "center" },
    themeRow: { flexDirection: "row", alignItems: "center", gap: space.md }
  };
});

/**
 * Every badge, earned or not: one row of bronze, silver and gold for each challenge kind, then the
 * reward themes (only when a theme has one).
 */
export function BadgesScreen({
  unlocked,
  completed,
  rewardThemes,
  access,
  onBack,
  scrollOffset,
  onScrollOffsetChange
}: {
  unlocked: string[];
  /** Completed challenges by kind. */
  completed: Partial<Record<ChallengeKind, number>>;
  /** Themes that are rewards (they have `unlockedBy`). */
  rewardThemes: { id: string; name: string; unlockedBy?: RewardUnlock }[];
  /** Each theme's access today (domain/rewards.themeAccess). */
  access?: Record<string, ThemeAccess>;
  onBack: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const have = new Set(unlocked);
  const earnedCount = BADGES.filter((badge) => have.has(badge.id)).length;

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Badges")} subtitle={t("{{count}} of {{total}} earned", { count: earnedCount, total: BADGES.length })} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        {CHALLENGE_KINDS.map((kind, index) => {
          const count = completed[kind] ?? 0;
          const next = nextBadge(kind, count);
          return (
            <View key={kind}>
              <SectionHeader
                title={kindName(kind)}
                subtitle={
                  next
                    ? t("Completed {{count}} times · {{more}} more for {{tier}}", { count, more: next.more, tier: tierName(next.tier) })
                    : t("Completed {{count}} times · every badge earned", { count })
                }
                first={index === 0}
              />
              <Card>
                <View style={styles.tiles}>
                  {BADGES.filter((badge) => badge.kind === kind).map((badge) => {
                    const earned = have.has(badge.id);
                    const color = tierColor(badge.tier, theme);
                    return (
                      <View
                        key={badge.id}
                        style={styles.tile}
                        accessible
                        accessibilityLabel={`${kindName(kind)} · ${tierName(badge.tier)}: ${earned ? t("Badge earned") : t("Not earned yet")}`}
                      >
                        {/* An earned medal gets its metal's ring. */}
                        <View style={[styles.medal, earned ? { backgroundColor: softTint(theme, color, undefined, 1.6), borderColor: color } : { backgroundColor: colors.surfaceSunken }, !earned && styles.locked]}>
                          <Icon name={earned ? kindIcon(kind) : "lock"} size={22} color={earned ? color : colors.subtle} />
                        </View>
                        <Text style={[styles.tierName, !earned && styles.locked]}>{tierName(badge.tier)}</Text>
                        <Text style={styles.need}>{earned ? t("Badge earned") : t("{{count}} completions", { count: badge.completions })}</Text>
                      </View>
                    );
                  })}
                </View>
              </Card>
            </View>
          );
        })}

        {rewardThemes.length > 0 ? <SectionHeader title={t("Reward themes")} /> : null}
        {rewardThemes.length > 0 ? (
          <Card style={common.rowsCard}>
            {rewardThemes.map((item, index) => {
              const state = access?.[item.id] ?? (isThemeLocked(item, have) ? ({ state: "locked" } as const) : ({ state: "open" } as const));
              const locked = !canUseTheme(state);
              const atRisk = state.state === "unlocked" && state.atRisk;
              const line = !item.unlockedBy
                ? t("Unlocked: pick it in Settings")
                : state.state === "relocked"
                  ? relockedText(item.unlockedBy)
                  : state.state === "locked"
                    ? unlockText(item.unlockedBy)
                    : state.state === "unlocked" && state.atRisk
                      ? keepText(item.unlockedBy, state.daysLeft)
                      : t("Unlocked: pick it in Settings");
              return (
                <View key={item.id} style={[common.rowsCardRow, styles.themeRow, index < rewardThemes.length - 1 && common.rowDivider]}>
                  <Icon name={locked ? "lock" : atRisk ? "clock" : "palette"} size={20} color={locked ? colors.subtle : atRisk ? colors.warning : colors.accent} />
                  <View style={common.flex}>
                    <Text style={common.rowTitle}>{t(item.name)}</Text>
                    <Text style={[common.rowMeta, atRisk && { color: colors.warning }]}>{line}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        ) : null}
      </ScrollScreen>
    </View>
  );
}
