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

/** "Other…": opens another banking app on this phone (not one of the buttons beside it). */
function OtherBankAppButton({ wide, onPress }: { wide: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("Open another bank app")}
      style={({ pressed }) => [styles.button, !wide && styles.compact, pressed && styles.pressed]}
      onPress={onPress}
    >
      <Icon name="more" size={17} color={colors.accent} />
      <Text style={styles.buttonText} numberOfLines={1}>
        {t("Other…")}
      </Text>
    </Pressable>
  );
}

/**
 * The banking apps to pay with: the ones chosen in Settings that are on this phone, then "Other…"
 * for the rest of the known apps on it (the one picked is added to the chosen ones). With none
 * chosen, "Open bank app", which asks for one (and remembers it). Nothing without any known
 * banking app.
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
  const others = installed.filter((app) => !apps.includes(app));
  return (
    <>
      <View style={styles.apps}>
        {apps.length > 0 ? apps.map((app) => <BankAppButton key={app.id} app={app} onPress={() => onOpen(app)} />) : <BankAppButton app={null} onPress={() => setPicking(true)} />}
        {/* Two buttons a row: after an odd number of apps it shares the last row (compact, the app
            button beside it widens); after an even number it has a row of its own (full width). */}
        {apps.length > 0 && others.length > 0 ? <OtherBankAppButton wide={apps.length % 2 === 0} onPress={() => setPicking(true)} /> : null}
      </View>
      <BankAppPickSheet
        visible={picking}
        apps={apps.length > 0 ? others : installed}
        hint={apps.length > 0 ? t("The app you pick is added to your apps. Change them in Settings > Defaults for new entries.") : undefined}
        onClose={() => setPicking(false)}
        onPick={(app) => {
          setPicking(false);
          onChoose(apps.length > 0 ? [...chosen.filter((id) => id !== app.id), app.id] : [app.id]);
          onOpen(app);
        }}
      />
    </>
  );
}

/** Choosing the app to open (the choice is remembered by the caller). */
export function BankAppPickSheet({
  visible,
  apps,
  hint,
  onPick,
  onClose
}: {
  visible: boolean;
  apps: BankApp[];
  /** Under the list; by default, that the app is remembered. */
  hint?: string;
  onPick: (app: BankApp) => void;
  onClose: () => void;
}) {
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
      <Text style={common.hint}>{hint ?? t("IOMoney remembers this app. Change it in Settings > Defaults for new entries.")}</Text>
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
    // "Other…" beside an app button: as wide as its text, the app button takes the rest.
    compact: { flexGrow: 0, flexBasis: "auto" },
    buttonText: { flexShrink: 1, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    apps: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
    pressed: { opacity: 0.6 }
  };
});
