import { Pressable, Text, TextInput, View } from "react-native";
import { REPORT_GROUP_LABEL } from "../../../domain/reportGroup";
import { SmartNote, SmartNoteDraft, SmartParserSettings } from "../../../domain/types";
import {
  Card,
  EmptyState,
  Field,
  FocusFrame,
  Icon,
  IconButton,
  IconName,
  Pill,
  PrimaryButton,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectButton,
  StatRow,
  StatTile,
  useCommonStyles,
  useFieldFocus
} from "../../../shared/components";
import { formatSignedVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { categoryLabel } from "../../../domain/category";
import { t } from "../../../i18n";

type SmartNotesScreenProps = {
  notes: SmartNote[];
  text: string;
  settings: SmartParserSettings;
  accounts: string[];
  editingNoteId: number | null;
  busy: boolean;
  onBack: () => void;
  onTextChange: (text: string) => void;
  onSettingsChange: (settings: SmartParserSettings) => void;
  onParse: () => void;
  onReviewDraft: (draft: SmartNoteDraft) => void;
  onAcceptDraft: (draft: SmartNoteDraft) => void;
  onIgnoreDraft: (draft: SmartNoteDraft) => void;
  onIgnoreNote: (note: SmartNote) => void;
  onEditNote: (note: SmartNote) => void;
  onCancelEdit: () => void;
  onSoftDeleteNote: (note: SmartNote) => void;
  onHardDeleteNote: (note: SmartNote) => void;
  showBack?: boolean;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const PROVIDERS: SmartParserSettings["provider"][] = ["local", "online"];

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    titleRow: { flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.xs, marginBottom: space.md },
    title: { color: c.text, fontSize: type.size.display, fontFamily: f.display, letterSpacing: type.letterSpacing.tight },
    composerInput: {
      minHeight: 120,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceSoft,
      padding: space.md + 2,
      color: c.text,
      fontSize: type.size.bodyLarge,
      fontFamily: f.medium,
      lineHeight: 22,
      textAlignVertical: "top"
    },
    composerActions: { flexDirection: "row", gap: space.md },
    inbox: { gap: space.md },
    noteHeader: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    raw: { color: c.muted, fontSize: type.size.label, fontFamily: f.regular, fontStyle: "italic", marginTop: space.xs },
    manageRow: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
    manageButton: {
      minHeight: 32,
      borderRadius: radius.round,
      paddingHorizontal: space.md,
      backgroundColor: c.surfaceSoft,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs
    },
    manageText: { color: c.subtle, fontSize: type.size.label, fontFamily: f.bold },
    warningRow: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm + 2, borderRadius: radius.md, backgroundColor: c.warningSoft },
    warningText: { flex: 1, color: c.warning, fontSize: type.size.label, fontFamily: f.semiBold },
    drafts: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, overflow: "hidden" },
    draftRow: { minHeight: 64, paddingHorizontal: space.md, paddingVertical: space.sm + 2, flexDirection: "row", alignItems: "center", gap: space.sm },
    draftDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    draftTitleRow: { flexDirection: "row", alignItems: "center", gap: space.xs },
    duplicate: { color: c.warning, fontSize: type.size.label, fontFamily: f.semiBold, marginTop: 2 },
    draftActions: { flexDirection: "row", gap: space.xs },
    draftButton: { width: 34, height: 34, backgroundColor: c.surface }
  };
});

export function SmartNotesScreen({
  notes,
  text,
  settings,
  accounts,
  editingNoteId,
  busy,
  onBack,
  onTextChange,
  onSettingsChange,
  onParse,
  onReviewDraft,
  onAcceptDraft,
  onIgnoreDraft,
  onIgnoreNote,
  onEditNote,
  onCancelEdit,
  onSoftDeleteNote,
  onHardDeleteNote,
  showBack = true,
  scrollOffset,
  onScrollOffsetChange
}: SmartNotesScreenProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const noteFocus = useFieldFocus();
  const pendingDrafts = notes.reduce((sum, note) => sum + note.drafts.filter((draft) => draft.status === "pending").length, 0);
  const duplicateNotes = notes.filter((note) => note.duplicateCount > 0).length;
  const accountOptions = ["__first__", ...accounts];

  return (
    <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
      <View style={styles.titleRow}>
        {showBack ? <IconButton icon="chevron-left" label={t("Back")} onPress={onBack} bordered /> : null}
        <View style={common.flex}>
          <Text style={styles.title}>{t("Smart Notes")}</Text>
          <Text style={common.rowMeta}>{t("Capture first, review later")}</Text>
        </View>
      </View>

      <Card>
        <View style={common.field}>
          <Text style={[common.fieldLabel, noteFocus.label]}>{t("Natural note")}</Text>
          <FocusFrame tone={noteFocus.tone} radius={theme.radius.lg}>
            <TextInput
              value={text}
              onChangeText={onTextChange}
              onFocus={noteFocus.onFocus}
              onBlur={noteFocus.onBlur}
              multiline
              textAlignVertical="top"
              style={[styles.composerInput, noteFocus.box(colors.surfaceSoft)]}
              placeholder={t("e.g. salary 30M, pho 53k, hotel 3M")}
              placeholderTextColor={colors.placeholder}
            />
          </FocusFrame>
        </View>
        <SegmentedControl
          title={t("Parser")}
          options={PROVIDERS}
          value={settings.provider}
          onChange={(provider) => onSettingsChange({ ...settings, provider })}
          label={(provider) => (provider === "local" ? t("Local") : t("Online"))}
        />
        <SelectButton
          title={t("Default account")}
          options={accountOptions}
          value={settings.defaultAccount && accounts.includes(settings.defaultAccount) ? settings.defaultAccount : "__first__"}
          onChange={(account) => onSettingsChange({ ...settings, defaultAccount: account === "__first__" ? "" : account })}
          label={(account) => (account === "__first__" ? t("Use first account") : account)}
        />
        {settings.provider === "online" ? (
          <>
            <Field label={t("Endpoint")} value={settings.endpoint} onChangeText={(endpoint) => onSettingsChange({ ...settings, endpoint })} />
            <Field label={t("Model")} value={settings.model} onChangeText={(model) => onSettingsChange({ ...settings, model })} />
            <Field label={t("API key")} value={settings.apiKey} onChangeText={(apiKey) => onSettingsChange({ ...settings, apiKey })} secureTextEntry />
          </>
        ) : null}
        <View style={styles.composerActions}>
          {editingNoteId ? <SecondaryButton icon="close" text={t("Cancel edit")} onPress={onCancelEdit} disabled={busy} /> : null}
          <PrimaryButton icon="sparkles" text={editingNoteId ? t("Update note") : t("Parse and save note")} onPress={onParse} disabled={busy || !text.trim()} />
        </View>
      </Card>

      <StatRow style={common.spaced}>
        <StatTile label={t("Notes")} value={String(notes.length)} />
        <StatTile label={t("Pending")} value={String(pendingDrafts)} color={pendingDrafts > 0 ? colors.highlight : undefined} />
        <StatTile label={t("Duplicates")} value={String(duplicateNotes)} color={duplicateNotes > 0 ? colors.warning : undefined} />
      </StatRow>

      <SectionHeader title={t("Inbox")} subtitle={pendingDrafts > 0 ? t("{{count}} drafts waiting for review", { count: pendingDrafts }) : undefined} />
      {notes.length === 0 ? (
        <Card>
          <EmptyState variant="notes" title={t("No smart notes yet")} text={t("Write what you spent in plain words above. Drafts will sprout here for review.")} />
        </Card>
      ) : (
        <View style={styles.inbox}>
          {notes.map((note) => (
            <SmartNoteCard
              key={note.uid}
              note={note}
              onReviewDraft={onReviewDraft}
              onAcceptDraft={onAcceptDraft}
              onIgnoreDraft={onIgnoreDraft}
              onIgnoreNote={onIgnoreNote}
              onEditNote={onEditNote}
              onSoftDeleteNote={onSoftDeleteNote}
              onHardDeleteNote={onHardDeleteNote}
            />
          ))}
        </View>
      )}
    </ScrollScreen>
  );
}

function SmartNoteCard({
  note,
  onReviewDraft,
  onAcceptDraft,
  onIgnoreDraft,
  onIgnoreNote,
  onEditNote,
  onSoftDeleteNote,
  onHardDeleteNote
}: {
  note: SmartNote;
  onReviewDraft: (draft: SmartNoteDraft) => void;
  onAcceptDraft: (draft: SmartNoteDraft) => void;
  onIgnoreDraft: (draft: SmartNoteDraft) => void;
  onIgnoreNote: (note: SmartNote) => void;
  onEditNote: (note: SmartNote) => void;
  onSoftDeleteNote: (note: SmartNote) => void;
  onHardDeleteNote: (note: SmartNote) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const pendingCount = note.drafts.filter((draft) => draft.status === "pending").length;
  const draftTitle = note.drafts.map((draft) => draft.payload.note).slice(0, 3).join(", ");
  return (
    <Card>
      <View style={styles.noteHeader}>
        <View style={common.flex}>
          <Text style={common.rowTitle} numberOfLines={2}>
            {draftTitle || note.content}
          </Text>
          <Text style={common.rowMeta}>
            {note.parserProvider === "online" ? note.parserModel || t("Online parser") : t("Local parser")} / {t("{{done}}/{{total}} converted", { done: note.convertedCount, total: note.parsedCount })}
          </Text>
          <Text style={styles.raw} numberOfLines={2}>
            {note.content}
          </Text>
        </View>
        <StatusPill status={note.status} pendingCount={pendingCount} />
      </View>
      <View style={styles.manageRow}>
        <ManageButton icon="edit" text={t("Edit raw")} color={colors.accent} onPress={() => onEditNote(note)} />
        <ManageButton icon="trash" text={t("Delete")} color={colors.muted} onPress={() => onSoftDeleteNote(note)} />
        <ManageButton icon="trash-forever" text={t("Hard delete")} color={colors.danger} onPress={() => onHardDeleteNote(note)} />
      </View>
      {note.duplicateCount > 0 ? (
        <View style={styles.warningRow}>
          <Icon name="copy" size={16} color={colors.warning} />
          <Text style={styles.warningText}>
            {t("Similar raw note exists {{count}} times.", { count: note.duplicateCount })}
          </Text>
        </View>
      ) : null}
      <View style={styles.drafts}>
        {note.drafts.map((draft, index) => (
          <DraftRow
            key={draft.uid}
            draft={draft}
            last={index === note.drafts.length - 1}
            onReview={() => onReviewDraft(draft)}
            onAccept={() => onAcceptDraft(draft)}
            onIgnore={() => onIgnoreDraft(draft)}
          />
        ))}
      </View>
      {pendingCount > 0 ? (
        <View style={styles.composerActions}>
          <SecondaryButton icon="check-done" text={t("Ignore remaining")} onPress={() => onIgnoreNote(note)} />
        </View>
      ) : null}
    </Card>
  );
}

function ManageButton({ icon, text, color, onPress }: { icon: IconName; text: string; color: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable style={({ pressed }) => [styles.manageButton, pressed && { opacity: 0.7 }]} onPress={onPress}>
      <Icon name={icon} size={15} color={color} />
      <Text style={styles.manageText}>{text}</Text>
    </Pressable>
  );
}

function DraftRow({ draft, last, onReview, onAccept, onIgnore }: { draft: SmartNoteDraft; last: boolean; onReview: () => void; onAccept: () => void; onIgnore: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const pending = draft.status === "pending";
  return (
    <Pressable style={[styles.draftRow, !last && styles.draftDivider]} onPress={pending ? onReview : undefined}>
      <View style={common.flex}>
        <View style={styles.draftTitleRow}>
          <Text style={[common.rowTitle, { flexShrink: 1 }]} numberOfLines={1}>
            {draft.payload.note}
          </Text>
          {draft.duplicateCount > 0 ? <Icon name="copy" size={14} color={colors.warning} /> : null}
        </View>
        <Text style={common.rowMeta} numberOfLines={1}>
          {draft.payload.date} / {categoryLabel(draft.payload.category)} / {t(REPORT_GROUP_LABEL[draft.payload.reportGroup])}
        </Text>
        {draft.duplicateCount > 0 ? (
          <Text style={styles.duplicate}>
            Potential duplicate: {draft.duplicateCount} similar record{draft.duplicateCount === 1 ? "" : "s"}
          </Text>
        ) : null}
      </View>
      <Text style={draft.payload.amount >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(draft.payload.amount)}</Text>
      {pending ? (
        <View style={styles.draftActions}>
          <IconButton icon="check" label={t("Accept draft")} color={colors.accent} size={17} style={styles.draftButton} onPress={onAccept} />
          <IconButton icon="minus-circle" label={t("Ignore draft")} color={colors.muted} size={17} style={styles.draftButton} onPress={onIgnore} />
        </View>
      ) : (
        <Icon name={draft.status === "converted" ? "check-circle" : "minus-circle"} size={18} color={draft.status === "converted" ? colors.accent : colors.muted} />
      )}
    </Pressable>
  );
}

function StatusPill({ status, pendingCount }: { status: SmartNote["status"]; pendingCount: number }) {
  const { colors } = useTheme();
  if (status === "converted") return <Pill text={t("Done")} icon="check" color={colors.income} background={colors.incomeSoft} />;
  if (status === "ignored") return <Pill text={t("Ignored")} color={colors.muted} background={colors.neutralSoft} />;
  if (pendingCount > 0) return <Pill text={t("{{count}} pending", { count: pendingCount })} icon="sprout" color={colors.highlight} background={colors.highlightSoft} />;
  return <Pill text={t("Parsed")} color={colors.sync} background={colors.syncSoft} />;
}
