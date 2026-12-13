import { Text, View } from "react-native";
import { changelogDate, ChangelogEntry } from "../../../domain/changelog";
import { useI18n } from "../../../i18n";
import { BottomSheetModal, PrimaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";

/**
 * "What's new": each version as "2.15.0 · 6 Dec 2026" and its changes in the chosen language.
 * After an update it ends with "Got it"; from Settings (the whole history) only the close button.
 */
export function WhatsNewSheet({ entries, afterUpdate, onClose }: { entries: ChangelogEntry[] | null; afterUpdate: boolean; onClose: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { t, language } = useI18n();
  return (
    <BottomSheetModal
      visible={Boolean(entries)}
      title={t("What's new")}
      onClose={onClose}
      footer={afterUpdate ? <PrimaryButton icon="check" text={t("Got it")} onPress={onClose} /> : undefined}
    >
      {(entries ?? []).map((entry) => (
        <View key={entry.version} style={styles.version}>
          <Text style={common.rowTitle}>{`${entry.version} · ${changelogDate(entry.date, language)}`}</Text>
          {entry.items.map((item, index) => (
            <View key={index} style={styles.item}>
              <View style={styles.bullet} />
              <Text style={[common.body, styles.itemText]}>{item[language]}</Text>
            </View>
          ))}
        </View>
      ))}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors: c, space } = theme;
  return {
    version: { gap: space.sm },
    item: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    // Centered on the body text's first line (lineHeight 20).
    bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7, backgroundColor: c.accent },
    itemText: { flex: 1 }
  };
});
