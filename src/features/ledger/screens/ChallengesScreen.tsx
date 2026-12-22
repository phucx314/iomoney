import { useState } from "react";
import { Text, View } from "react-native";
import { Challenge, ChallengeProgress, MAX_ACTIVE_CHALLENGES } from "../../../domain/challenges";
import { BADGES } from "../../../domain/rewards";
import { t } from "../../../i18n";
import { Card, EmptyState, Icon, IconButton, NavRow, PrimaryButton, ProgressBar, ScreenHeader, ScrollScreen, SectionHeader, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { HelpButton, HelpNote } from "../components/HelpTip";
import { challengeTitle, daysLeftText, endedText, kindIcon, kindName, progressColor, progressText, resultText } from "../components/challengeText";

const useStyles = makeStyles((theme) => {
  const { space, radius } = theme;
  return {
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    body: { flex: 1, gap: space.xs },
    metaLine: { flexDirection: "row", gap: space.sm },
    titleLine: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    // Small beside the title, 44dp to the touch with the button's own slop (as Planning's row actions).
    stop: { width: 34, height: 34, marginTop: -space.xs },
    // Room for the help button beside the header's title.
    headerHelp: { paddingHorizontal: space.sm }
  };
});

/**
 * Spending challenges: the running ones with their progress, the badges they earn, then the
 * finished ones. "New" opens the create sheet (owned by the app shell).
 */
export function ChallengesScreen({
  challenges,
  progress,
  unlocked,
  onBack,
  onNew,
  onGiveUp,
  onOpenBadges,
  scrollOffset,
  onScrollOffsetChange
}: {
  challenges: Challenge[];
  progress: Record<number, ChallengeProgress>;
  /** Unlocked reward ids. */
  unlocked: string[];
  onBack: () => void;
  onNew: () => void;
  onGiveUp: (challenge: Challenge) => void;
  onOpenBadges: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const [helpOpen, setHelpOpen] = useState(false);
  const active = challenges.filter((item) => item.status === "active");
  const completed = challenges.filter((item) => item.status === "completed");
  const notCompleted = challenges.filter((item) => item.status === "failed" || item.status === "cancelled");
  const badgeCount = BADGES.filter((badge) => unlocked.includes(badge.id)).length;
  const money = (value: number) => formatVnd(value);
  const canStart = active.length < MAX_ACTIVE_CHALLENGES;

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Spending challenges")}
        subtitle={t("Goals for your spending, with badges")}
        onBack={onBack}
        right={
          <View style={styles.headerHelp}>
            <HelpButton open={helpOpen} onPress={() => setHelpOpen((open) => !open)} label={t("How do challenges work?")} />
          </View>
        }
      />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader
          title={t("Running")}
          subtitle={t("{{count}} of {{max}} running", { count: active.length, max: MAX_ACTIVE_CHALLENGES })}
          actionText={canStart ? t("New") : undefined}
          onAction={canStart ? onNew : undefined}
          first
        />
        {active.length === 0 ? (
          <Card>
            <EmptyState variant="planning" size={96} title={t("No challenge running")} text={t("Pick a goal for a week or a month; the app follows it from your ledger.")}>
              <PrimaryButton icon="trophy" text={t("Start a challenge")} onPress={onNew} />
            </EmptyState>
          </Card>
        ) : (
          <Card style={common.rowsCard}>
            {active.map((challenge, index) => {
              const found = progress[challenge.id];
              const color = found ? progressColor(challenge.kind, found, colors) : colors.accent;
              return (
                <View key={challenge.uid} style={[common.rowsCardRow, styles.row, index < active.length - 1 && common.rowDivider]}>
                  <View style={[styles.icon, { backgroundColor: softTint(theme, color) }]}>
                    <Icon name={kindIcon(challenge.kind)} size={19} color={color} />
                  </View>
                  <View style={styles.body}>
                    <View style={styles.titleLine}>
                      <View style={common.flex}>
                        <Text style={common.rowTitle}>{challengeTitle(challenge, money)}</Text>
                        <Text style={common.rowMeta}>{kindName(challenge.kind)}</Text>
                      </View>
                      <IconButton icon="close" label={t("Stop challenge")} color={colors.muted} size={17} style={styles.stop} onPress={() => onGiveUp(challenge)} />
                    </View>
                    {found ? (
                      <>
                        <ProgressBar ratio={found.ratio} color={color} />
                        <View style={styles.metaLine}>
                          <Text style={[common.rowMeta, common.flex]}>{progressText(challenge.kind, found, money)}</Text>
                          <Text style={common.rowMeta}>{daysLeftText(found)}</Text>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </Card>
        )}

        <SectionHeader title={t("Rewards")} />
        <Card style={common.rowsCard}>
          <NavRow
            icon="award"
            title={t("Badges")}
            subtitle={t("{{count}} of {{total}} earned", { count: badgeCount, total: BADGES.length })}
            onPress={onOpenBadges}
            last
          />
        </Card>

        {completed.length > 0 ? <SectionHeader title={t("Completed")} /> : null}
        {completed.length > 0 ? <FinishedList items={completed} money={money} /> : null}
        {notCompleted.length > 0 ? <SectionHeader title={t("Not completed")} /> : null}
        {notCompleted.length > 0 ? <FinishedList items={notCompleted} money={money} /> : null}
      </ScrollScreen>
      {helpOpen ? (
        <HelpNote
          lines={[
            t("A challenge starts today and counts only transactions dated inside it."),
            t("Up to three run at once; progress updates as you add or edit transactions."),
            t("Completing one earns badges, and some badges unlock reward themes."),
            t("A badge you earned stays yours, even if old transactions change later."),
            t("A reward theme stays open while you complete a challenge of its kind at least every 30 days; if not, it locks again until your next one.")
          ]}
        />
      ) : null}
    </View>
  );
}

function FinishedList({ items, money }: { items: Challenge[]; money: (value: number) => string }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Card style={common.rowsCard}>
      {items.map((challenge, index) => {
        const done = challenge.status === "completed";
        const color = done ? colors.income : colors.muted;
        const result = resultText(challenge, money);
        return (
          <View key={challenge.uid} style={[common.rowsCardRow, styles.row, index < items.length - 1 && common.rowDivider]}>
            <View style={[styles.icon, { backgroundColor: softTint(theme, color) }]}>
              <Icon name={done ? "check-circle" : kindIcon(challenge.kind)} size={19} color={color} />
            </View>
            <View style={styles.body}>
              <Text style={common.rowTitle}>{challengeTitle(challenge, money)}</Text>
              <Text style={common.rowMeta}>{result ? `${endedText(challenge)} · ${result}` : endedText(challenge)}</Text>
            </View>
          </View>
        );
      })}
    </Card>
  );
}
