import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BankApp, chosenBankApps } from "../../../domain/bankApps";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { BankMark } from "./BankMark";

/** "Open MB" with the bank's logo; without an app, "Open bank app" (to choose one). */
export function BankAppButton({ app, onPress }: { app: BankApp | null; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const text = app ? t("Open {{app}}", { app: app.short }) : t("Open bank app");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={app ? t("Open {{app}}", { app: app.name }) : text} style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={onPress}>
      {app ? <BankMark bankId={app.bankId} height={18} /> : <Icon name="open" size={17} color={colors.accent} />}
      <Text style={styles.buttonText} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

/**
 * The banking apps to pay with: the ones chosen in Settings that are on this phone, or "Open bank
 * app", which asks for one (and remembers it). Nothing without any known banking app.
 */
export function BankAppRow({
  installed,
  chosen,
  onOpen,
  onChoose
}: {
  /** The known banking apps on this phone (installedApps()). */
  installed: BankApp[];
  /** BankApp ids, Settings > Defaults for new entries. */
  chosen: string[];
  onOpen: (app: BankApp) => void;
  /** The app picked when none was chosen, to remember (it is then opened). */
  onChoose: (ids: string[]) => void;
}) {
  const styles = useStyles();
  const [picking, setPicking] = useState(false);
  if (installed.length === 0) return null;
  const apps = chosenBankApps(chosen, installed);
  return (
    <>
      <View style={styles.apps}>
        {apps.length > 0 ? apps.map((app) => <BankAppButton key={app.id} app={app} onPress={() => onOpen(app)} />) : <BankAppButton app={null} onPress={() => setPicking(true)} />}
      </View>
      <BankAppPickSheet
        visible={picking}
        apps={installed}
        onClose={() => setPicking(false)}
        onPick={(app) => {
          setPicking(false);
          onChoose([app.id]);
          onOpen(app);
        }}
      />
    </>
  );
}

/** Choosing the app to open (the choice is remembered by the caller). */
export function BankAppPickSheet({ visible, apps, onPick, onClose }: { visible: boolean; apps: BankApp[]; onPick: (app: BankApp) => void; onClose: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  return (
    <BottomSheetModal visible={visible} title={t("Open with")} onClose={onClose}>
      <View>
        {apps.map((app, index) => (
          <Pressable
            key={app.id}
            accessibilityRole="button"
            style={({ pressed }) => [common.rowsCardRow, styles.row, index < apps.length - 1 && common.rowDivider, pressed && styles.pressed]}
            onPress={() => onPick(app)}
          >
            <BankMark bankId={app.bankId} height={24} />
            <Text style={[common.rowTitle, common.flex]} numberOfLines={1}>
              {app.name}
            </Text>
            <Icon name="chevron-right" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>
      <Text style={common.hint}>{t("IOMoney remembers this app. Change it in Settings > Defaults for new entries.")}</Text>
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  return {
    button: {
      flexGrow: 1,
      flexBasis: "40%",
      // As tall as the buttons beside them (PayAccountSheet), and spaced like a button row.
      minHeight: sizing.control,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space.sm,
      paddingHorizontal: space.md,
      borderRadius: radius.round,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised
    },
    buttonText: { flexShrink: 1, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    apps: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
    pressed: { opacity: 0.6 }
  };
});
