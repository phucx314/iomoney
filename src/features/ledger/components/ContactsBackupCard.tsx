import { useState } from "react";
import { Text, View } from "react-native";
import { exportContacts, importContacts, pickContactsBackup } from "../../../application/contactsBackup";
import type { ContactsImportEntry, ContactsImportResult } from "../../../data/contactsBackupRepository";
import { undoItem } from "../../../data/db";
import { t } from "../../../i18n";
import { BottomSheetModal, Card, CheckboxRow, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { HINT_LINE } from "../../../shared/ui/common";

/**
 * Settings > Backup > Contacts: the contact book with photos and payment QR codes as one file, and
 * importing such a file. People only known by the same name are asked about before merging.
 */
export function ContactsBackupCard({ onChanged }: { onChanged: () => Promise<void> }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState<ContactsImportEntry[] | null>(null);
  /** Same name only: uids the user does not want merged. */
  const [separate, setSeparate] = useState<string[]>([]);
  const [result, setResult] = useState<ContactsImportResult | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("Backup action failed"));
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const done = await exportContacts();
      setMessage(
        [
          t("{{people}} contacts, {{photos}} photos and {{codes}} QR codes in the file.", { people: done.people, photos: done.photos, codes: done.codes }),
          done.skippedImages > 0 ? t("{{count}} pictures were too large or missing and were left out.", { count: done.skippedImages }) : ""
        ]
          .filter(Boolean)
          .join(" ")
      );
    });

  const doPick = () =>
    run(async () => {
      const picked = await pickContactsBackup();
      if (!picked) return;
      if (picked.length === 0) throw new Error(t("This file has no contacts."));
      setSeparate([]);
      setResult(null);
      setEntries(picked);
    });

  const doImport = () =>
    run(async () => {
      if (!entries) return;
      const chosen = entries.map((entry) => (entry.match === "name" && separate.includes(entry.person.uid) ? { ...entry, match: "new" as const, existing: null } : entry));
      setResult(await importContacts(chosen));
      await onChanged();
    });

  const doUndo = () =>
    run(async () => {
      if (result?.undoId) await undoItem(result.undoId);
      await onChanged();
      close();
      setMessage(t("Import undone."));
    });

  const close = () => {
    setEntries(null);
    setResult(null);
  };

  const sure = entries?.filter((entry) => entry.match === "uid" || entry.match === "phone").length ?? 0;
  const byName = entries?.filter((entry) => entry.match === "name") ?? [];
  const fresh = entries?.filter((entry) => entry.match === "new").length ?? 0;

  return (
    <>
      <Card>
        <Text style={common.hint}>{t("One file with every contact, their photos and payment QR codes. Debts and transactions are in the backups above.")}</Text>
        <View style={styles.stack}>
          <SecondaryButton icon="upload" text={t("Export contacts")} onPress={doExport} disabled={busy} style={styles.stackButton} />
          <SecondaryButton icon="download" text={t("Import contacts")} onPress={doPick} disabled={busy} style={styles.stackButton} />
        </View>
        {message && !entries ? <Text style={[common.hint, styles.message]}>{message}</Text> : null}
      </Card>

      <BottomSheetModal
        visible={Boolean(entries)}
        title={result ? t("Contacts imported") : t("Import contacts?")}
        onClose={close}
        footer={
          result ? (
            <>
              {result.undoId ? <SecondaryButton icon="undo" text={t("Undo")} onPress={doUndo} disabled={busy} /> : null}
              <PrimaryButton icon="check" text={t("Done")} onPress={close} disabled={busy} />
            </>
          ) : (
            <>
              <SecondaryButton icon="close" text={t("Cancel")} onPress={close} disabled={busy} />
              <PrimaryButton icon="download" text={t("Import")} onPress={doImport} disabled={busy} />
            </>
          )
        }
      >
        {message && entries ? <Text style={[common.hint, styles.problem]}>{message}</Text> : null}
        {result ? (
          <Text style={common.rowTitle}>
            {result.undoId
              ? t("{{created}} added, {{updated}} updated, {{codes}} QR codes.", { created: result.created, updated: result.updated, codes: result.codes })
              : t("Everything in this file is already here.")}
          </Text>
        ) : (
          <View style={styles.stack}>
            <Text style={common.rowTitle}>{t("{{count}} contacts in this file", { count: entries?.length ?? 0 })}</Text>
            <Text style={common.hint}>{t("{{count}} new", { count: fresh })}</Text>
            <Text style={common.hint}>{t("{{count}} already here: only what they lack is added, nothing is overwritten.", { count: sure })}</Text>
            {byName.length > 0 ? <Text style={common.fieldLabel}>{t("Same name: are they the same person?")}</Text> : null}
            {byName.map((entry) => {
              const merge = !separate.includes(entry.person.uid);
              return (
                <CheckboxRow
                  key={entry.person.uid}
                  checked={merge}
                  label={t("Merge with {{name}}", { name: entry.existing?.name ?? "" })}
                  hint={[
                    t("In the file: {{details}}", { details: entry.person.phone || t("no phone") }),
                    t("Here: {{details}}", { details: entry.existing?.phone || t("no phone") })
                  ].join(" · ")}
                  onPress={() => setSeparate(merge ? [...separate, entry.person.uid] : separate.filter((uid) => uid !== entry.person.uid))}
                />
              );
            })}
          </View>
        )}
      </BottomSheetModal>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  stack: { gap: t.space.sm, marginTop: t.space.sm },
  // Buttons flex in rows by default; in this column they size to their content.
  stackButton: { flex: 0, flexBasis: "auto" },
  message: { ...markMargins(t.typography.size.label, HINT_LINE, { top: t.space.sm }) },
  problem: { color: t.colors.danger, ...markMargins(t.typography.size.label, HINT_LINE, { bottom: t.space.sm }) }
}));
