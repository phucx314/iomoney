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
import { ActionOption } from "../components/BulkActionsToolbar";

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
      notify(error instanceof Error ? error.message : "Cannot load backups");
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
      notify(error instanceof Error ? error.message : "Backup action failed");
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
      title: "Move old backups?",
      message: `${count} backup${count === 1 ? " is" : "s are"} stored inside the app, where uninstalling deletes them. Move ${count === 1 ? "it" : "them"} to the new folder?`,
      confirmText: "Move",
      confirmIcon: "folder",
      onConfirm: () =>
        busyRun(async () => {
          const moved = await moveLegacySnapshotsToFolder();
          notify(`Moved ${moved} old backup${moved === 1 ? "" : "s"}.`);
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
      if (result?.status === "error") notify(`Backup failed: ${result.message}`);
      offerLegacyMove(state?.legacySandboxCount ?? 0);
    });

  const changeFolder = () =>
    busyRun(async () => {
      if (await chooseFolder()) notify("Backup folder changed.");
    });

  const backupNow = () =>
    busyRun(async () => {
      if (!state?.dirUri && !(await chooseFolder())) return;
      const result = await runBackup("manual");
      notify(result.status === "ok" ? `Backed up ${result.recordCount} records.` : `Backup failed: ${result.message}`);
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
      notify(error instanceof Error ? error.message : "Cannot read this file");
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
      title: "Replace your data?",
      message: `Your current data will be replaced by "${chosen.name}". A backup of what you have now is saved first.${
        chosen.info.invalidRows > 0 ? ` ${chosen.info.invalidRows} rows in the file cannot be read and will be left out.` : ""
      } Settings, budgets, accounts and recurring rules stay as they are.`,
      confirmText: "Restore",
      confirmIcon: "refresh",
      destructive: true,
      onConfirm: () =>
        busyRun(async () => {
          const result = await restoreFromBackupText(chosen.text, { acceptInvalidRows: true });
          setRestoreOpen(false);
          setPreview(null);
          notify(`Restored ${result.transactions} transactions and ${result.debts} debts.`);
        })
    });
  };

  const status = state?.lastStatus;
  const statusText = !status
    ? "No backup yet."
    : status.status === "error"
      ? `Error: ${status.message}`
      : `Last: ${formatWhen(status.at)}${status.status === "ok" ? ` · ${status.recordCount.toLocaleString("en-US")} records · Done` : status.status === "no_changes" ? " · No changes" : ""}`;

  return (
    <View style={common.content}>
      <ScreenHeader title="Backup" subtitle="A CSV copy of your data, every day" onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <Card>
          <CheckboxRow
            checked={Boolean(state?.enabled)}
            label="Back up every day"
            hint="Runs the first time you open the app each day, and skips days with no changes."
            onPress={busy ? () => undefined : toggleAuto}
          />
          <NavRow
            icon="folder"
            title={state?.dirName ?? "No folder chosen"}
            subtitle={Platform.OS === "ios" ? "In the Files app, On My iPhone > IOMoney" : "Tip: a folder such as Documents/IOMoney Backup, or a synced Google Drive folder"}
            onPress={busy ? undefined : changeFolder}
            trailing={<Text style={styles.link}>Change</Text>}
            last
          />
          <Text style={[styles.status, status?.status === "error" && { color: colors.expense }]}>{statusText}</Text>
          <Text style={common.hint}>Keeps the {BACKUP_KEEP} newest backups. Only files this app created are ever removed.</Text>
          <Text style={common.hint}>Backup files include phone numbers. Keep them somewhere safe.</Text>
          <View style={[common.buttonRow, styles.actions]}>
            <View style={common.flex}>
              <SecondaryButton icon="refresh" text="Restore..." onPress={openRestore} disabled={busy} />
            </View>
            <View style={common.flex}>
              <PrimaryButton icon="save" text="Back up now" onPress={backupNow} disabled={busy} />
            </View>
          </View>
        </Card>

        {status?.status === "error" ? (
          <SignalCard icon="warning" color={colors.warning} title="Backup needs attention" text={status.message} style={common.spaced} />
        ) : null}

        <SectionHeader title="Backups" subtitle="Newest first" />
        <ListCard>
          {backups.length === 0 ? <Text style={[common.muted, styles.empty]}>No backups yet.</Text> : null}
          {backups.map((backup, index) => (
            <View key={backup.id} style={[styles.row, index < backups.length - 1 && styles.rowDivider]}>
              <Text style={common.rowTitle} numberOfLines={1}>
                {backup.status === "error" ? "Failed" : backup.filename}
              </Text>
              <Text style={common.rowMeta} numberOfLines={2}>
                {formatWhen(backup.createdAt)} · {kindLabel(backup.kind)}
                {backup.status === "ok" ? ` · ${backup.recordCount.toLocaleString("en-US")} records` : ""}
                {backup.status === "lost" ? " · File missing" : ""}
                {backup.status === "error" ? ` · ${backup.note}` : ""}
              </Text>
            </View>
          ))}
        </ListCard>
      </ScrollScreen>

      <BottomSheetModal visible={restoreOpen} title={preview ? "Restore this backup?" : "Restore"} onClose={() => setRestoreOpen(false)}>
        {preview ? (
          <>
            <Text style={common.rowTitle}>{preview.name}</Text>
            <Text style={common.rowMeta}>
              {preview.info.transactions} transactions · {preview.info.debts} debts · {preview.info.counterparties} people
              {preview.info.invalidRows > 0 ? ` · ${preview.info.invalidRows} unreadable rows` : ""}
            </Text>
            {!preview.info.version ? <Text style={[common.hint, { color: colors.expense }]}>This is not an IOMoney backup file.</Text> : null}
            <Text style={[common.hint, styles.actions]}>Your current data will be replaced by this backup. What you have now is backed up first.</Text>
            <View style={[common.buttonRow, styles.actions]}>
              <View style={common.flex}>
                <SecondaryButton icon="chevron-left" text="Back" onPress={() => setPreview(null)} disabled={busy} />
              </View>
              <View style={common.flex}>
                <PrimaryButton icon="refresh" text="Restore" onPress={confirmRestore} disabled={busy || !preview.info.version || (preview.info.transactions === 0 && preview.info.debts === 0)} />
              </View>
            </View>
          </>
        ) : (
          <>
            {folderFiles.length === 0 ? <Text style={common.muted}>No backups found in the backup folder.</Text> : null}
            {folderFiles.map((file) => (
              <ActionOption key={file.uri} icon="document" text={file.name} onPress={() => pickForRestore(file.name, () => readBackupFile(file.uri))} />
            ))}
            <ActionOption icon="folder" text="Choose another file" onPress={pickOtherFile} />
          </>
        )}
      </BottomSheetModal>
    </View>
  );
}

function kindLabel(kind: string) {
  if (kind === "auto") return "Daily";
  if (kind === "pre_restore") return "Before restore";
  return "Manual";
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === today.toDateString()) return `Today ${time}`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${time}`;
}

const useStyles = makeStyles((t) => ({
  link: { color: t.colors.accent, fontSize: t.typography.size.label + 1, fontFamily: t.typography.fontFamily.bold },
  status: { color: t.colors.text, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.semiBold, marginTop: t.space.sm },
  actions: { marginTop: t.space.md },
  empty: { padding: t.space.lg },
  row: { paddingHorizontal: t.space.lg, paddingVertical: t.space.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: t.colors.divider }
}));
