import { useState } from "react";
import { Text, View } from "react-native";
import { deleteSplitGroup, renameSplitGroup } from "../../../data/db";
import { SavedSplitGroup } from "../../../domain/debtSplit";
import { BottomSheetModal, ConfirmDialog, Field, IconButton, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Saved groups of people ("Room 4B"): rename one, or delete it after a confirmation. Only the
 * group goes; the people and their debts stay.
 */
export function SplitGroupsSheet({
  visible,
  groups,
  nameOf,
  onClose,
  onChanged
}: {
  visible: boolean;
  groups: SavedSplitGroup[];
  nameOf: (counterpartyId: number) => string;
  onClose: () => void;
  /** A group was renamed or deleted: read the groups again. */
  onChanged: () => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [renaming, setRenaming] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<SavedSplitGroup | null>(null);

  const startRename = (group: SavedSplitGroup) => {
    setRenaming(group.name);
    setName(group.name);
    setError("");
  };
  const stopRename = () => {
    setRenaming("");
    setError("");
  };
  const saveRename = async () => {
    try {
      await renameSplitGroup(renaming, name);
      stopRename();
      onChanged();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    const group = deleting;
    setDeleting(null);
    await deleteSplitGroup(group.name);
    if (renaming.toLowerCase() === group.name.toLowerCase()) stopRename();
    onChanged();
  };
  const close = () => {
    stopRename();
    onClose();
  };

  return (
    <BottomSheetModal visible={visible} title={t("Saved groups")} onClose={close}>
      {groups.length === 0 ? <Text style={common.hint}>{t("No saved groups.")}</Text> : null}
      {groups.map((group, index) => {
        const people = group.counterpartyIds.map(nameOf).filter(Boolean).join(", ");
        const editing = renaming === group.name;
        return (
          <View key={group.name} style={[styles.row, index < groups.length - 1 && styles.divider]}>
            {editing ? (
              <>
                <Field label={t("Group name")} value={name} onChangeText={(value) => {
                    setName(value);
                    setError("");
                  }} error={error || undefined} />
                <View style={styles.renameActions}>
                  <SecondaryButton text={t("Cancel")} icon="close" compact onPress={stopRename} />
                  <PrimaryButton text={t("Save")} icon="save" compact onPress={saveRename} disabled={!name.trim()} />
                </View>
              </>
            ) : (
              <View style={styles.line}>
                <View style={common.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {group.name}
                  </Text>
                  <Text style={styles.people} numberOfLines={2}>
                    {t("{{count}} people", { count: group.counterpartyIds.length })}
                    {people ? `: ${people}` : ""}
                  </Text>
                </View>
                <IconButton icon="edit" label={t("Rename {{name}}", { name: group.name })} color={colors.accent} onPress={() => startRename(group)} />
                <IconButton icon="trash" label={t("Delete {{name}}", { name: group.name })} color={colors.dangerText} onPress={() => setDeleting(group)} />
              </View>
            )}
          </View>
        );
      })}
      <ConfirmDialog
        visible={Boolean(deleting)}
        title={t("Delete the group {{name}}?", { name: deleting?.name ?? "" })}
        message={t("The people and their debts stay; only the group goes.")}
        confirmText={t("Delete")}
        confirmIcon="trash"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors: c, space, typography: type } = theme;
  return {
    row: { paddingVertical: space.md, gap: space.sm },
    divider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    line: { flexDirection: "row", alignItems: "center", gap: space.xs },
    name: { color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.bold },
    people: { marginTop: 2, color: c.muted, fontSize: type.size.label, fontFamily: type.fontFamily.medium, lineHeight: Math.round(type.size.label * 1.35) },
    renameActions: { flexDirection: "row", justifyContent: "flex-end", gap: space.sm }
  };
});
