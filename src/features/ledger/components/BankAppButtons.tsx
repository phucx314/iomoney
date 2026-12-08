import { useEffect, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { AppProbe, probeApp, setShareQrApp, shareQrApps } from "../../../application/appLauncher";
import { BANK_APP_ROW_LIMIT, BankApp, chosenBankApps, rememberBankApp } from "../../../domain/bankApps";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { BankMark } from "./BankMark";

/**
 * An app's button: "Open MB" with the bank's logo when it is the only app on the row, its short name
 * ("TCB") beside another one; without an app, "Open bank app" (to choose one).
 */
export function BankAppButton({ app, named, onPress }: { app: BankApp | null; named?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const text = app ? (named ? app.short : t("Open {{app}}", { app: app.short })) : t("Open bank app");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={app ? t("Open {{app}}", { app: app.name }) : text}
      style={({ pressed }) => [styles.button, named && styles.named, pressed && styles.pressed]}
      onPress={onPress}
    >
      {app ? <BankMark bankId={app.bankId} height={18} /> : <Icon name="open" size={17} color={colors.accent} />}
      {/* Android: a name too long for the row gets a little smaller rather than cut. */}
      <Text style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {text}
      </Text>
    </Pressable>
  );
}

/**
 * "Other…": opens another banking app on this phone (not one of the buttons beside it). Only its
 * text (the "…" says there is more), so the app names beside it have room. A long press shows what
 * each app accepts (BankAppCheckSheet), for testing on a phone.
 */
function OtherBankAppButton({ onPress, onLongPress }: { onPress: () => void; onLongPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("Open another bank app")}
      style={({ pressed }) => [styles.button, styles.compact, pressed && styles.pressed]}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <Text style={styles.buttonText} numberOfLines={1}>
        {t("Other…")}
      </Text>
    </Pressable>
  );
}

/**
 * The banking apps to pay with, on one row: the BANK_APP_ROW_LIMIT opened last (that are on this
 * phone), then "Other…" for the rest of the known apps on it. Opening one, from the row or from
 * "Other…", puts it first. With none remembered, "Open bank app", which asks for one. Nothing
 * without any known banking app.
 */
export function BankAppRow({
  installed,
  chosen,
  onOpen,
  onChoose
}: {
  /** The known banking apps on this phone (installedApps()). */
  installed: BankApp[];
  /** BankApp ids opened last, latest first (Settings > Defaults for new entries). */
  chosen: string[];
  onOpen: (app: BankApp) => void;
  /** The apps to remember after one was opened (latest first, see rememberBankApp). */
  onChoose: (ids: string[]) => void;
}) {
  const styles = useStyles();
  const [picking, setPicking] = useState(false);
  const [checking, setChecking] = useState(false);
  if (installed.length === 0) return null;
  const apps = chosenBankApps(chosen, installed).slice(0, BANK_APP_ROW_LIMIT);
  const others = installed.filter((app) => !apps.includes(app));
  const open = (app: BankApp) => {
    const ids = rememberBankApp(
      apps.map((shown) => shown.id),
      app.id
    );
    if (ids.join() !== chosen.join()) onChoose(ids);
    onOpen(app);
  };
  return (
    <>
      <View style={styles.apps}>
        {apps.length > 0 ? (
          apps.map((app) => <BankAppButton key={app.id} app={app} named={apps.length > 1} onPress={() => open(app)} />)
        ) : (
          <BankAppButton app={null} onPress={() => setPicking(true)} />
        )}
        {apps.length > 0 && others.length > 0 ? <OtherBankAppButton onPress={() => setPicking(true)} onLongPress={() => setChecking(true)} /> : null}
      </View>
      <BankAppPickSheet
        visible={picking}
        apps={apps.length > 0 ? others : installed}
        hint={apps.length > 0 ? t("The two apps you opened last are shown here. Choose them in Settings > Defaults for new entries.") : undefined}
        onClose={() => setPicking(false)}
        onPick={(app) => {
          setPicking(false);
          open(app);
        }}
      />
      <BankAppCheckSheet visible={checking} apps={installed} onClose={() => setChecking(false)} />
    </>
  );
}

/** A screen class without its package: "com.bank.ui.ScanActivity" -> "ui.ScanActivity" for com.bank. */
function screenName(name: string | null, androidPackage: string) {
  if (!name) return null;
  return name.startsWith(androidPackage + ".") ? name.slice(androidPackage.length + 1) : name;
}

/**
 * For testing on a phone (long press on "Other…"): what each banking app on it accepts, as Android
 * reports it, and whether quick pay sends it the QR picture instead of only opening it.
 */
function BankAppCheckSheet({ visible, apps, onClose }: { visible: boolean; apps: BankApp[]; onClose: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [probes, setProbes] = useState<Record<string, AppProbe | null>>({});
  const [sharing, setSharing] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!visible) return;
    setProbes(Object.fromEntries(apps.map((app) => [app.id, probeApp(app.androidPackage)])));
    void shareQrApps().then((ids) => setSharing(new Set(ids)));
  }, [visible]);
  const toggle = (app: BankApp, on: boolean) => {
    setSharing((ids) => {
      const next = new Set(ids);
      if (on) next.add(app.id);
      else next.delete(app.id);
      return next;
    });
    void setShareQrApp(app.id, on);
  };
  const line = (label: string, value: string | null) => `${label}: ${value ?? t("no")}`;
  const switchColors = { trackColor: { false: colors.controlStrong, true: colors.accent }, thumbColor: colors.surfaceRaised, ios_backgroundColor: colors.controlStrong };
  return (
    <BottomSheetModal visible={visible} title={t("Bank app check")} onClose={onClose}>
      <Text style={common.hint}>{t("What each banking app on this phone accepts, as Android reports it. Nothing is sent anywhere.")}</Text>
      <View>
        {apps.map((app, index) => {
          const probe = probes[app.id];
          return (
            <View key={app.id} style={[common.rowsCardRow, styles.check, index < apps.length - 1 && common.rowDivider]}>
              <View style={styles.row}>
                <BankMark bankId={app.bankId} height={20} />
                <View style={common.flex}>
                  <Text style={common.rowTitle} numberOfLines={1}>
                    {app.name}
                  </Text>
                  <Text style={common.rowMeta} selectable>
                    {app.androidPackage}
                  </Text>
                </View>
              </View>
              {probe ? (
                <Text style={common.rowMeta} selectable>
                  {[
                    line(t("Start screen"), screenName(probe.main, app.androidPackage)),
                    line(t("Takes a shared picture"), screenName(probe.sendImage, app.androidPackage)),
                    line(t("Takes shared text"), screenName(probe.sendText, app.androidPackage)),
                    line(t("Opens a picture"), screenName(probe.viewImage, app.androidPackage))
                  ].join("\n")}
                </Text>
              ) : (
                <Text style={common.rowMeta}>{t("This version cannot check apps.")}</Text>
              )}
              {probe?.sendImage ? (
                <View style={styles.row}>
                  <Text style={[common.rowMeta, common.flex]}>{t("Send the QR picture to it when opening")}</Text>
                  <Switch value={sharing.has(app.id)} onValueChange={(on) => toggle(app, on)} {...switchColors} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <Text style={common.hint}>{t("Turn sending on only for an app that then shows its transfer with the account filled in. Otherwise the app is only opened, as before.")}</Text>
    </BottomSheetModal>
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
      flexShrink: 1,
      flexBasis: "auto",
      // As tall as the buttons beside them (PayAccountSheet), and spaced like a button row.
      minHeight: sizing.control,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space.sm,
      // Room for "MoMo", "TCB", "Agribank" beside a second app and "Other…" on a 360dp phone.
      paddingHorizontal: space.sm,
      borderRadius: radius.round,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised
    },
    // Two apps on the row: each as wide as its logo and name (a short name leaves room for a long one).
    named: { gap: space.xs },
    // "Other…" beside the app buttons: as wide as its text, the app buttons share the rest.
    compact: { flexGrow: 0, flexShrink: 0, paddingHorizontal: space.md },
    buttonText: { flexShrink: 1, color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    // One row: at most two apps and "Other…" (short names fit a 360dp phone).
    apps: { flexDirection: "row", gap: space.sm },
    check: { gap: space.sm },
    pressed: { opacity: 0.6 }
  };
});
