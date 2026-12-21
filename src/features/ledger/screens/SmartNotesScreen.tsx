import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { REPORT_GROUP_LABEL } from "../../../domain/reportGroup";
import { SmartNote, SmartNoteDraft, SmartParserSettings } from "../../../domain/types";
import {
  BottomSheetModal,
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
  useCommonStyles,
  useFieldFocus
} from "../../../shared/components";
import { ActionOption } from "../components/BulkActionsToolbar";
import { formatSignedVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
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
const FIRST_ACCOUNT = "__first__";

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  const titleLine = Math.round(type.size.body * 1.35);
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
    // One line under the text box: which parser and account a note goes through. Opens the settings.
    parserRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.sm },
    parserText: { flex: 1, color: c.subtle, fontSize: type.size.label, fontFamily: f.semiBold },
    composerActions: { flexDirection: "row", gap: space.md },
    sheetFields: { gap: space.md },
    inbox: { gap: space.md },
    noteHeader: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    noteText: { color: c.text, fontSize: type.size.body, lineHeight: titleLine, includeFontPadding: false, ...markRoom(type.size.body, titleLine), fontFamily: f.bold },
    noteMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, marginTop: space.sm },
    noteMetaText: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium },
    // 32dp, pulled up so its dots sit on the note's first line.
    moreButton: { width: 32, height: 32, marginTop: (titleLine - 32) / 2, marginRight: -space.xs },
    warningRow: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.sm + 2, borderRadius: radius.md, backgroundColor: c.warningSoft },
    warningText: { flex: 1, color: c.warning, fontSize: type.size.label, fontFamily: f.semiBold },
    drafts: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, overflow: "hidden" },
    draftRow: { padding: space.lg, gap: space.md },
    draftDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    draftMain: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    // As tall as the title's first line, so the status icon lines up with it.
    draftIcon: { height: titleLine, justifyContent: "center" },
    draftTitleRow: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    draftAmount: { lineHeight: titleLine, includeFontPadding: false },
    draftDone: { opacity: 0.6 },
    duplicate: { color: c.warning, fontSize: type.size.label, fontFamily: f.semiBold, marginTop: space.xs },
    draftActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: space.sm },
    draftAction: {
      minHeight: 32,
      borderRadius: radius.round,
      paddingHorizontal: space.md,
      backgroundColor: c.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs
    },
    draftActionPrimary: { backgroundColor: c.accent },
    draftActionText: { color: c.subtle, fontSize: type.size.label, fontFamily: f.bold }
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuNote, setMenuNote] = useState<SmartNote | null>(null);
  const pendingDrafts = notes.reduce((sum, note) => sum + note.drafts.filter((draft) => draft.status === "pending").length, 0);
  const duplicateNotes = notes.filter((note) => note.duplicateCount > 0).length;
  const accountOptions = [FIRST_ACCOUNT, ...accounts];
  const shownAccount = settings.defaultAccount && accounts.includes(settings.defaultAccount) ? settings.defaultAccount : FIRST_ACCOUNT;
  const parserSummary = [
    settings.provider === "online" ? settings.model || t("Online parser") : t("Local parser"),
    shownAccount === FIRST_ACCOUNT ? t("Use first account") : shownAccount
  ].join(" · ");
  const inboxSummary =
    notes.length > 0
      ? [
          t("{{count}} notes", { count: notes.length }),
          pendingDrafts > 0 ? t("{{count}} pending", { count: pendingDrafts }) : "",
          duplicateNotes > 0 ? t("{{count}} possible duplicates", { count: duplicateNotes }) : ""
        ]
          .filter(Boolean)
          .join(" · ")
      : undefined;

  // Close the menu first, then act: the delete actions open their own confirm dialog.
  const fromMenu = (action: (note: SmartNote) => void) => () => {
    const note = menuNote;
    setMenuNote(null);
    if (note) action(note);
  };
  const menuPending = menuNote ? menuNote.drafts.some((draft) => draft.status === "pending") : false;

  return (
    <>
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled" pullToRefresh>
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("Parser settings")}, ${parserSummary}`}
            style={({ pressed }) => [styles.parserRow, pressed && { opacity: 0.7 }]}
            onPress={() => setSettingsOpen(true)}
          >
            <Icon name="settings" size={18} color={colors.muted} />
            <Text style={styles.parserText} numberOfLines={2}>
              {parserSummary}
            </Text>
            <Icon name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
          <View style={styles.composerActions}>
            {editingNoteId ? <SecondaryButton icon="close" text={t("Cancel edit")} onPress={onCancelEdit} disabled={busy} /> : null}
            <PrimaryButton icon="sparkles" text={editingNoteId ? t("Update note") : t("Parse and save note")} onPress={onParse} disabled={busy || !text.trim()} />
          </View>
        </Card>

        <SectionHeader title={t("Inbox")} subtitle={inboxSummary} />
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
                onOpenMenu={setMenuNote}
              />
            ))}
          </View>
        )}
      </ScrollScreen>

      <BottomSheetModal visible={settingsOpen} title={t("Parser settings")} onClose={() => setSettingsOpen(false)}>
        <View style={styles.sheetFields}>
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
            value={shownAccount}
            onChange={(account) => onSettingsChange({ ...settings, defaultAccount: account === FIRST_ACCOUNT ? "" : account })}
            label={(account) => (account === FIRST_ACCOUNT ? t("Use first account") : account)}
          />
          {settings.provider === "online" ? (
            <>
              <Field label={t("Endpoint")} value={settings.endpoint} onChangeText={(endpoint) => onSettingsChange({ ...settings, endpoint })} />
              <Field label={t("Model")} value={settings.model} onChangeText={(model) => onSettingsChange({ ...settings, model })} />
              <Field label={t("API key")} value={settings.apiKey} onChangeText={(apiKey) => onSettingsChange({ ...settings, apiKey })} secureTextEntry />
            </>
          ) : null}
        </View>
      </BottomSheetModal>

      <BottomSheetModal visible={menuNote !== null} title={t("Note options")} onClose={() => setMenuNote(null)}>
        <ActionOption icon="edit" text={t("Edit raw")} onPress={fromMenu(onEditNote)} />
        {menuPending ? <ActionOption icon="check-done" text={t("Ignore remaining")} iconColor={colors.muted} onPress={fromMenu(onIgnoreNote)} /> : null}
        <ActionOption icon="trash" text={t("Delete")} iconColor={colors.muted} onPress={fromMenu(onSoftDeleteNote)} />
        <ActionOption icon="trash-forever" text={t("Hard delete")} iconColor={colors.danger} destructive onPress={fromMenu(onHardDeleteNote)} />
      </BottomSheetModal>
    </>
  );
}

/** One note: what the user wrote, its status, then the drafts parsed from it. */
function SmartNoteCard({
  note,
  onReviewDraft,
  onAcceptDraft,
  onIgnoreDraft,
  onOpenMenu
}: {
  note: SmartNote;
  onReviewDraft: (draft: SmartNoteDraft) => void;
  onAcceptDraft: (draft: SmartNoteDraft) => void;
  onIgnoreDraft: (draft: SmartNoteDraft) => void;
  onOpenMenu: (note: SmartNote) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const pendingCount = note.drafts.filter((draft) => draft.status === "pending").length;
  return (
    <Card>
      <View style={styles.noteHeader}>
        <View style={common.flex}>
          <Text style={styles.noteText} numberOfLines={3}>
            {note.content}
          </Text>
          <View style={styles.noteMeta}>
            <StatusPill status={note.status} pendingCount={pendingCount} />
            <Text style={styles.noteMetaText}>
              {note.parserProvider === "online" ? note.parserModel || t("Online parser") : t("Local parser")} ·{" "}
              {t("{{done}}/{{total}} converted", { done: note.convertedCount, total: note.parsedCount })}
            </Text>
          </View>
        </View>
        <IconButton icon="more-vertical" label={t("Note options")} color={colors.muted} size={18} style={styles.moreButton} onPress={() => onOpenMenu(note)} />
      </View>
      {note.duplicateCount > 0 ? (
        <View style={styles.warningRow}>
          <Icon name="copy" size={16} color={colors.warning} />
          <Text style={styles.warningText}>{t("Similar raw note exists {{count}} times.", { count: note.duplicateCount })}</Text>
        </View>
      ) : null}
      {note.drafts.length > 0 ? (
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
      ) : null}
    </Card>
  );
}

function DraftRow({ draft, last, onReview, onAccept, onIgnore }: { draft: SmartNoteDraft; last: boolean; onReview: () => void; onAccept: () => void; onIgnore: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const pending = draft.status === "pending";
  const status: { icon: IconName; color: string } = pending
    ? { icon: "sprout", color: colors.highlight }
    : draft.status === "converted"
      ? { icon: "check-circle", color: colors.accent }
      : { icon: "minus-circle", color: colors.muted };
  return (
    <Pressable style={[styles.draftRow, !last && styles.draftDivider]} onPress={pending ? onReview : undefined} disabled={!pending}>
      <View style={[styles.draftMain, draft.status === "ignored" && styles.draftDone]}>
        <View style={styles.draftIcon}>
          <Icon name={status.icon} size={18} color={status.color} />
        </View>
        <View style={common.flex}>
          <View style={styles.draftTitleRow}>
            <Text style={[common.rowTitle, common.flex]} numberOfLines={2}>
              {draft.payload.note}
            </Text>
            <Text style={[draft.payload.amount >= 0 ? common.amountIncome : common.amountExpense, styles.draftAmount]}>{formatSignedVnd(draft.payload.amount)}</Text>
          </View>
          <Text style={common.rowMeta} numberOfLines={1}>
            {draft.payload.date} · {categoryLabel(draft.payload.category)} · {t(REPORT_GROUP_LABEL[draft.payload.reportGroup])}
          </Text>
          {draft.duplicateCount > 0 ? (
            <Text style={styles.duplicate}>{t("Potential duplicate: {{count}} similar records", { count: draft.duplicateCount })}</Text>
          ) : null}
        </View>
      </View>
      {pending ? (
        <View style={styles.draftActions}>
          <DraftAction icon="minus-circle" text={t("Ignore")} label={t("Ignore draft")} onPress={onIgnore} />
          <DraftAction icon="edit" text={t("Edit")} label={t("Edit")} onPress={onReview} />
          <DraftAction icon="check" text={t("Accept")} label={t("Accept draft")} onPress={onAccept} primary />
        </View>
      ) : null}
    </Pressable>
  );
}

function DraftAction({ icon, text, label, onPress, primary }: { icon: IconName; text: string; label: string; onPress: () => void; primary?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color = primary ? colors.onAccent : colors.subtle;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.draftAction, primary && styles.draftActionPrimary, pressed && { opacity: 0.7 }]}
      onPress={onPress}
    >
      <Icon name={icon} size={15} color={color} />
      <Text style={[styles.draftActionText, { color }]}>{text}</Text>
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
