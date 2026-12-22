import { Text, View } from "react-native";
import Animated, { Easing, FadeInDown, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { Challenge } from "../../../domain/challenges";
import { findBadge, RewardTheme } from "../../../domain/rewards";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { challengeTitle, rewardName, tierColor } from "./challengeText";

/** The medal's pop and each line's rise, short and once; nothing moves when the phone asks for less motion. */
const POP_MS = 420;
const LINE_MS = 260;
const LINE_STAGGER_MS = 90;
const MEDAL = 88;

const useStyles = makeStyles((theme) => {
  const { space, radius, colors: c, typography: type } = theme;
  return {
    body: { alignItems: "center", gap: space.md, paddingBottom: space.md },
    medal: { width: MEDAL, height: MEDAL, borderRadius: radius.round, alignItems: "center", justifyContent: "center", borderWidth: 3 },
    lines: { alignSelf: "stretch", gap: space.sm },
    line: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: c.surfaceSoft },
    lineIcon: { width: 32, height: 32, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    lead: { color: c.subtle, fontSize: type.size.body, fontFamily: type.fontFamily.medium, textAlign: "center" }
  };
});

/**
 * The small moment after a challenge is completed: what was completed and what it unlocked
 * (badges, reward themes), or opened again (a reward theme locked again for want of a challenge).
 * Shown once per run that found something new.
 */
export function RewardCelebration({
  completed,
  rewards,
  reopened = [],
  themes,
  onClose,
  onOpenBadges
}: {
  completed: Challenge[];
  rewards: string[];
  /** Reward themes this run opened again (ids). */
  reopened?: string[];
  themes: (RewardTheme & { name: string })[];
  onClose: () => void;
  onOpenBadges: () => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const reduceMotion = useReducedMotion();
  const firstBadge = rewards.map(findBadge).find((badge) => badge !== null) ?? null;
  const medalColor = firstBadge ? tierColor(firstBadge.tier, theme) : colors.income;
  const title = rewards.length > 0 ? t("Reward unlocked") : reopened.length > 0 ? t("Unlocked again") : t("Challenge completed");
  const lines = [
    ...completed.map((challenge) => ({ key: challenge.uid, icon: "check-circle" as const, color: colors.income, text: challengeTitle(challenge, formatVnd) })),
    ...rewards.map((rewardId) => {
      const badge = findBadge(rewardId);
      return {
        key: rewardId,
        icon: badge ? ("award" as const) : ("palette" as const),
        color: badge ? tierColor(badge.tier, theme) : colors.accent,
        text: badge ? t("New badge: {{name}}", { name: rewardName(rewardId, themes) }) : t("New theme: {{name}}", { name: rewardName(rewardId, themes) })
      };
    }),
    ...reopened.map((themeId) => ({
      key: `again:${themeId}`,
      icon: "palette" as const,
      color: colors.accent,
      text: t("Unlocked again: {{name}}", { name: rewardName(`theme:${themeId}`, themes) })
    }))
  ];

  return (
    <BottomSheetModal
      visible
      title={title}
      onClose={onClose}
      footer={
        <>
          {rewards.length > 0 || reopened.length > 0 ? <SecondaryButton icon="award" text={t("See badges")} onPress={onOpenBadges} /> : null}
          <PrimaryButton icon="check" text={t("Nice")} onPress={onClose} />
        </>
      }
    >
      <View style={styles.body}>
        <Animated.View
          entering={reduceMotion ? undefined : ZoomIn.duration(POP_MS).easing(Easing.out(Easing.back(1.6)))}
          style={[styles.medal, { backgroundColor: softTint(theme, medalColor, undefined, 1.6), borderColor: medalColor }]}
        >
          <Icon name={firstBadge ? "award" : "trophy"} size={44} color={medalColor} />
        </Animated.View>
        <Text style={styles.lead}>
          {rewards.length > 0
            ? t("Well done: badges are yours for good; a theme stays while you keep up its challenge.")
            : reopened.length > 0
              ? t("Welcome back: keep it with a challenge of its kind at least every 30 days.")
              : t("Well done: one more toward the next badge.")}
        </Text>
        <View style={styles.lines}>
          {lines.map((line, index) => (
            <Animated.View
              key={line.key}
              entering={reduceMotion ? undefined : FadeInDown.duration(LINE_MS).delay(POP_MS / 2 + index * LINE_STAGGER_MS)}
              style={styles.line}
            >
              <View style={[styles.lineIcon, { backgroundColor: softTint(theme, line.color) }]}>
                <Icon name={line.icon} size={18} color={line.color} />
              </View>
              <Text style={[common.rowTitle, common.flex]}>{line.text}</Text>
            </Animated.View>
          ))}
        </View>
      </View>
    </BottomSheetModal>
  );
}
