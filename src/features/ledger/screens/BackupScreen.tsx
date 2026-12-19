import * as DocumentPicker from "expo-document-picker";
import { Directory, Paths } from "expo-file-system";
import { useCallback, useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import {
  AutoBackupState,
  BACKUP_KEEP,
  BackupFileEntry,
  getAutoBackupState,
  listBackupFilesInFolder,
  listBackups,
  moveLegacySnapshotsToFolder,
  previewBackupText,
  readBackupFile,
  RestorePreview,
  restoreFromBackupText,
  runAutoBackupIfDue,
  runBackup,
  setAutoBackupDir,
  setAutoBackupEnabled
} from "../../../data/autoBackup";
import { syncBackgroundBackup } from "../../../application/backgroundBackup";
import { ConfirmDialogState } from "../../../application/confirmDialog";
import {
  BottomSheetModal,
  Card,
  CheckboxRow,
  ListCard,
  NavRow,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SignalCard,
  useCommonStyles
} from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { HINT_LINE } from "../../../shared/ui/common";
import { ActionOption } from "../components/BulkActionsToolbar";
import { ContactsBackupCard } from "../components/ContactsBackupCard";
import { formatNumber } from "../../../shared/format";
import { t } from "../../../i18n";

type Backup = Awaited<ReturnType<typeof listBackups>>[number];

type BackupScreenProps = {
  onBack: () => void;
  /** Reload app data after a restore, and the dashboard's backup banner. */
  onChanged: () => Promise<void>;
  notify: (message: string) => void;
  requestConfirmation: (dialog: ConfirmDialogState) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/** Settings > Backup: daily backup into a folder the user chooses, and restore. */
export function BackupScreen({ onBack, onChanged, notify, requestConfirmation, scrollOffset, onScrollOffsetChange }: BackupScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [state, setState] = useState<AutoBackupState | null>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [busy, setBusy] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [folderFiles, setFolderFiles] = useState<BackupFileEntry[]>([]);
  const [preview, setPreview] = useState<{ name: string; text: string; info: RestorePreview } | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextState, nextBackups] = await Promise.all([getAutoBackupState(), listBackups()]);
      setState(nextState);
      setBackups(nextBackups);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot load backups"));
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const busyRun = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Backup action failed"));
    } finally {
      setBusy(false);
      await load();
      await onChanged();
    }
  };

  /** Android: pick a folder outside the app (kept after uninstall). iOS: the app's Documents, visible in Files. */
  const chooseFolder = async () => {
    if (Platform.OS === "ios") {
      const folder = new Directory(Paths.document, "IOMoney Backup");
      if (!folder.exists) folder.create({ intermediates: true });
      await setAutoBackupDir(folder.uri);
      return true;
    }
    try {
      const folder = await Directory.pickDirectoryAsync();
      await setAutoBackupDir(folder.uri);
      return true;
    } catch {
      return false; // cancelled
    }
  };

  const offerLegacyMove = (count: number) => {
    if (count === 0) return;
    requestConfirmation({
      title: t("Move old backups?"),
      message: t("{{count}} backups are stored inside the app, where uninstalling deletes them. Move them to the new folder?", { count }),
      confirmText: t("Move"),
      confirmIcon: "folder",
      onConfirm: () =>
        busyRun(async () => {
          const moved = await moveLegacySnapshotsToFolder();
          notify(t("Moved {{count}} old backups.", { count: moved }));
        })
    });
  };

  const toggleAuto = () =>
    busyRun(async () => {
      if (state?.enabled) {
        await setAutoBackupEnabled(false);
        await syncBackgroundBackup(false);
        return;
      }
      if (!state?.dirUri && !(await chooseFolder())) return; // cancelled: stays off
      await setAutoBackupEnabled(true);
      await syncBackgroundBackup(true);
      const result = await runAutoBackupIfDue();
      if (result?.status === "error") notify(t("Backup failed: {{reason}}", { reason: result.message }));
      offerLegacyMove(state?.legacySandboxCount ?? 0);
    });

  const changeFolder = () =>
    busyRun(async () => {
      if (await chooseFolder()) notify(t("Backup folder changed."));
    });

  const backupNow = () =>
    busyRun(async () => {
      if (!state?.dirUri && !(await chooseFolder())) return;
      const result = await runBackup("manual");
      notify(result.status === "ok" ? t("Backed up {{count}} records.", { count: result.recordCount }) : t("Backup failed: {{reason}}", { reason: result.message }));
    });

  const openRestore = async () => {
    setPreview(null);
    setFolderFiles(await listBackupFilesInFolder().catch(() => []));
    setRestoreOpen(true);
  };

  const pickForRestore = async (name: string, readText: () => Promise<string>) => {
    try {
      const text = await readText();
      setPreview({ name, text, info: await previewBackupText(text) });
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot read this file"));
    }
  };

  const pickOtherFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain"], copyToCacheDirectory: true });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    await pickForRestore(asset.name, () => readBackupFile(asset.uri));
  };

  const confirmRestore = () => {
    if (!preview) return;
    const chosen = preview;
    requestConfirmation({
      title: t("Replace your data?"),
      message: [
        t('Your current data will be replaced by "{{name}}". A backup of what you have now is saved first.', { name: chosen.name }),
        chosen.info.invalidRows > 0 ? t("{{count}} rows in the file cannot be read and will be left out.", { count: chosen.info.invalidRows }) : "",
        t("Settings, budgets, accounts and recurring rules stay as they are.")
      ]
        .filter(Boolean)
        .join(" "),
      confirmText: t("Restore"),
      confirmIcon: "refresh",
      destructive: true,
      onConfirm: () =>
        busyRun(async () => {
          const result = await restoreFromBackupText(chosen.text, { acceptInvalidRows: true });
          setRestoreOpen(false);
          setPreview(null);
          notify(t("Restored {{transactions}} transactions and {{debts}} debts.", { transactions: result.transactions, debts: result.debts }));
        })
    });
  };

  const status = state?.lastStatus;
  const statusText = !status
    ? t("No backup yet.")
    : status.status === "error"
      ? t("Error: {{reason}}", { reason: status.message })
      : [
          t("Last: {{when}}", { when: formatWhen(status.at) }),
          ...(status.status === "ok" ? [t("{{count}} records", { count: formatNumber(status.recordCount) }), t("Done")] : status.status === "no_changes" ? [t("No changes")] : [])
        ].join(" · ");

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Backup")} subtitle={t("A CSV copy of your data, every day")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <Card style={common.rowsCard}>
          <View style={[common.rowsCardRow, common.rowDivider]}>
            <CheckboxRow
              checked={Boolean(state?.enabled)}
              label={t("Back up every day")}
              hint={t("Runs the first time you open the app each day, and skips days with no changes.")}
              onPress={busy ? () => undefined : toggleAuto}
            />
          </View>
          <NavRow
            icon="folder"
            title={state?.dirName ?? t("No folder chosen")}
            subtitle={Platform.OS === "ios" ? t("In the Files app, On My iPhone > IOMoney") : t("Tip: a folder such as Documents/IOMoney Backup, or a synced Google Drive folder")}
            onPress={busy ? undefined : changeFolder}
            trailing={<Text style={styles.link}>{t("Change")}</Text>}
          />
          <View style={[common.rowsCardRow, styles.statusBlock]}>
            <Text style={[styles.status, status?.status === "error" && { color: colors.expense }]}>{statusText}</Text>
            <Text style={common.hint}>{t("Keeps the {{count}} newest backups. Only files this app created are ever removed.", { count: BACKUP_KEEP })}</Text>
            <Text style={common.hint}>{t("Backup files include phone numbers and bank accounts. Keep them somewhere safe.")}</Text>
            {/* Stacked: side by side, "Sao lưu ngay" was cut off on 360dp phones. */}
            <View style={[styles.actions, styles.actionStack]}>
              <PrimaryButton icon="save" text={t("Back up now")} onPress={backupNow} disabled={busy} style={styles.stackButton} />
              <SecondaryButton icon="refresh" text={t("Restore...")} onPress={openRestore} disabled={busy} style={styles.stackButton} />
            </View>
          </View>
        </Card>

        {status?.status === "error" ? (
          <SignalCard icon="warning" color={colors.warning} title={t("Backup needs attention")} text={status.message} style={common.spaced} />
        ) : null}

        <SectionHeader title={t("Backups")} subtitle={t("Newest first")} />
        <ListCard>
          {backups.length === 0 ? <Text style={[common.muted, styles.empty]}>{t("No backups yet.")}</Text> : null}
          {backups.map((backup, index) => (
            <View key={backup.id} style={[common.rowsCardRow, styles.row, index < backups.length - 1 && common.rowDivider]}>
              <Text style={common.rowTitle} numberOfLines={1}>
                {backup.status === "error" ? t("Failed") : backup.filename}
              </Text>
              <Text style={common.rowMeta} numberOfLines={2}>
                {formatWhen(backup.createdAt)} · {kindLabel(backup.kind)}
                {backup.status === "ok" ? ` · ${t("{{count}} records", { count: formatNumber(backup.recordCount) })}` : ""}
                {backup.status === "lost" ? ` · ${t("File missing")}` : ""}
                {backup.status === "error" ? ` · ${backup.note}` : ""}
              </Text>
            </View>
          ))}
        </ListCard>

        <SectionHeader title={t("Contacts backup")} subtitle={t("With photos and payment QR")} />
        <ContactsBackupCard onChanged={onChanged} />
      </ScrollScreen>

      <BottomSheetModal visible={restoreOpen} title={preview ? t("Restore this backup?") : t("Restore")} onClose={() => setRestoreOpen(false)}>
        {preview ? (
          <>
            <Text style={common.rowTitle}>{preview.name}</Text>
            <Text style={common.rowMeta}>
              {t("{{transactions}} transactions · {{debts}} debts · {{people}} people", { transactions: preview.info.transactions, debts: preview.info.debts, people: preview.info.counterparties })}
              {preview.info.invalidRows > 0 ? ` · ${t("{{count}} unreadable rows", { count: preview.info.invalidRows })}` : ""}
            </Text>
            {!preview.info.version ? <Text style={[common.hint, { color: colors.expense }]}>{t("This is not an IOMoney backup file.")}</Text> : null}
            <Text style={[common.hint, styles.actionsHint]}>{t("Your current data will be replaced by this backup. What you have now is backed up first.")}</Text>
            <View style={[common.buttonRow, styles.actions]}>
              <View style={common.flex}>
                <SecondaryButton icon="chevron-left" text={t("Back")} onPress={() => setPreview(null)} disabled={busy} />
              </View>
              <View style={common.flex}>
                <PrimaryButton icon="refresh" text={t("Restore")} onPress={confirmRestore} disabled={busy || !preview.info.version || (preview.info.transactions === 0 && preview.info.debts === 0)} />
              </View>
            </View>
          </>
        ) : (
          <>
            {folderFiles.length === 0 ? <Text style={common.muted}>{t("No backups found in the backup folder.")}</Text> : null}
            {folderFiles.map((file) => (
              <ActionOption key={file.uri} icon="document" text={file.name} onPress={() => pickForRestore(file.name, () => readBackupFile(file.uri))} />
            ))}
            <ActionOption icon="folder" text={t("Choose another file")} onPress={pickOtherFile} />
          </>
        )}
      </BottomSheetModal>
    </View>
  );
}

function kindLabel(kind: string) {
  if (kind === "auto") return t("Daily");
  if (kind === "pre_restore") return t("Before restore");
  if (kind === "pre_migration") return t("Before update");
  return t("Manual");
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === today.toDateString()) return t("Today {{time}}", { time });
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${time}`;
}

const useStyles = makeStyles((t) => ({
  link: { color: t.colors.accent, fontSize: t.typography.size.label + 1, fontFamily: t.typography.fontFamily.bold },
  status: { color: t.colors.text, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.semiBold },
  statusBlock: { gap: t.space.xs },
  actions: { marginTop: t.space.md },
  // The same under a common.hint, keeping its room for Vietnamese marks.
  actionsHint: { ...markMargins(t.typography.size.label, HINT_LINE, { top: t.space.md }) },
  actionStack: { gap: t.space.sm },
  // Buttons flex in rows by default; in this column they size to their content.
  stackButton: { flex: 0, flexBasis: "auto" },
  // Its padding is room enough for the marks: no negative margins from common.muted.
  empty: { padding: t.space.lg, paddingTop: t.space.lg, paddingBottom: t.space.lg, marginTop: 0, marginBottom: 0 },
  row: { paddingHorizontal: t.space.lg }
}));
