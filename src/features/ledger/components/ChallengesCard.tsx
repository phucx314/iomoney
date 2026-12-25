import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Challenge, ChallengeProgress } from "../../../domain/challenges";
import { t } from "../../../i18n";
import { Card, GhostButton, Icon, NavRow, ProgressBar, SectionHeader, useCommonStyles } from "../../../shared/components";
import { compactVnd, maskAmount } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { challengeTitle, daysLeftText, kindIcon, progressColor, progressText } from "./challengeText";

const useStyles = makeStyles((theme) => {
  const { space, radius } = theme;
  return {
    pressed: { opacity: PRESSED_OPACITY },
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    icon: { width: 36, height: 36, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    body: { flex: 1, gap: space.xs },
    metaLine: { flexDirection: "row", gap: space.sm },
    warning: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44 }
  };
});

/**
 * The Home section for spending challenges: the running ones with their progress, or a one-row
 * invite when none runs. `masked` (the header's eye button) hides the amounts in it.
 */
export const ChallengesCard = memo(function ChallengesCard({
  challenges,
  progress,
  masked = false,
  themeWarning = "",
  onOpen,
  onStart
}: {
  /** The running ones (at most three). */
  challenges: Challenge[];
  progress: Record<number, ChallengeProgress>;
  masked?: boolean;
  /** The theme in use locks again soon unless a challenge is completed: one gentle line ("" when not). */
  themeWarning?: string;
  onOpen: () => void;
  onStart: () => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const money = (value: number) => maskAmount(compactVnd(value), masked);
  const shown = challenges.filter((challenge) => progress[challenge.id]);

  return (
    <>
      <SectionHeader title={t("Spending challenges")} actionText={t("Open")} actionIcon="chevron-right" onAction={onOpen} />
      {themeWarning ? (
        <Pressable accessibilityRole="button" accessibilityLabel={themeWarning} style={({ pressed }) => [styles.warning, pressed && styles.pressed]} onPress={onOpen}>
          <Icon name="clock" size={16} color={colors.warning} />
          <Text style={[common.rowMeta, common.flex, { color: colors.warning }]}>{themeWarning}</Text>
        </Pressable>
      ) : null}
      {shown.length === 0 ? (
        <Card style={common.rowsCard}>
          <NavRow icon="trophy" title={t("Take on a spending challenge")} subtitle={t("Set a goal for a week or a month and earn badges.")} onPress={onOpen} last />
          <View style={common.rowsCardFooter}>
            <GhostButton icon="add" text={t("Start a challenge")} onPress={onStart} />
          </View>
        </Card>
      ) : (
        <Card style={common.rowsCard}>
          {shown.map((challenge, index) => {
            const found = progress[challenge.id];
            const color = progressColor(challenge.kind, found, colors);
            const title = challengeTitle(challenge, money);
            return (
              <Pressable
                key={challenge.uid}
                accessibilityRole="button"
                accessibilityLabel={title}
                style={({ pressed }) => [common.rowsCardRow, styles.row, index < shown.length - 1 && common.rowDivider, pressed && styles.pressed]}
                onPress={onOpen}
              >
                <View style={[styles.icon, { backgroundColor: softTint(theme, color) }]}>
                  <Icon name={kindIcon(challenge.kind)} size={18} color={color} />
                </View>
                <View style={styles.body}>
                  <Text style={common.rowTitle} numberOfLines={2}>
                    {title}
                  </Text>
                  <ProgressBar ratio={found.ratio} color={color} />
                  <View style={styles.metaLine}>
                    <Text style={[common.rowMeta, common.flex]} numberOfLines={1}>
                      {found.status === "failed" ? t("Over the limit") : progressText(challenge.kind, found, money)}
                    </Text>
                    <Text style={common.rowMeta} numberOfLines={1}>
                      {daysLeftText(found)}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
    </>
  );
});
