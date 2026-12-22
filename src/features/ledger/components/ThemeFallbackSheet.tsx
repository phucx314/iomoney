import { Text, View } from "react-native";
import { ThemeAccess } from "../../../domain/rewards";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import type { ThemeDefinition } from "../../../theme/types";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { eventLockedText, keepKind, unlockText } from "./challengeText";

const useStyles = makeStyles((theme) => {
  const { space, radius } = theme;
  return {
    body: { alignItems: "center", gap: space.md, paddingBottom: space.md },
    mark: { width: 64, height: 64, borderRadius: radius.round, alignItems: "center", justifyContent: "center" }
  };
});

/**
 * Once, when the theme in use could no longer be picked (its challenge not kept up, or it became a
 * reward theme): the app is back on the default look; this says why and how to get it back.
 */
export function ThemeFallbackSheet({
  theme: lost,
  access,
  onClose,
  onOpenChallenges
}: {
  theme: ThemeDefinition | null;
  access: ThemeAccess;
  onClose: () => void;
  onOpenChallenges: () => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const name = lost ? t(lost.name) : "";
  const relocked = access.state === "relocked";
  const event = access.state === "eventLocked";
  const how = event
    ? eventLockedText(access)
    : lost?.unlockedBy
      ? relocked
        ? t("Complete {{what}} to unlock it again", { what: keepKind(lost.unlockedBy) })
        : unlockText(lost.unlockedBy)
      : "";
  return (
    <BottomSheetModal
      visible
      title={t("Back to the default theme")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Got it")} onPress={onClose} />
          <PrimaryButton icon="trophy" text={t("See challenges")} onPress={onOpenChallenges} />
        </>
      }
    >
      <View style={styles.body}>
        <View style={[styles.mark, { backgroundColor: softTint(theme, theme.colors.accent) }]}>
          <Icon name="lock" size={30} color={theme.colors.accent} />
        </View>
        <Text style={[common.rowTitle, { textAlign: "center" }]}>
          {event
            ? t("{{theme}} is an event theme: it is open only around its event.", { theme: name })
            : relocked
              ? t("{{theme}} locked again: no challenge of its kind was completed in the last 30 days.", { theme: name })
              : t("{{theme}} is now a reward theme, earned in Spending challenges.", { theme: name })}
        </Text>
        {how ? <Text style={[common.hint, { textAlign: "center" }]}>{how}.</Text> : null}
      </View>
    </BottomSheetModal>
  );
}
