import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  ContactMatch,
  ContactSnapshot,
  defaultReminderTemplate,
  getReminderTemplate,
  matchContact,
  nameDisambiguators,
  normalizeName,
  personLabel,
  reminderVariables,
  renderReminder,
  setReminderTemplate
} from "../../../data/contactsRepository";
import { Counterparty, DebtSummary } from "../../../domain/types";
import { netOwedBy } from "../../../domain/people";
import { formatVnd } from "../../../shared/format";
import {
  Card,
  ChipGroup,
  CounterpartyIcon,
  Field,
  FocusFrame,
  NavRow,
  PageModal,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SearchBox,
  SecondaryButton,
  SectionHeader,
  SelectionMark,
  useCommonStyles,
  useFieldFocus
} from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { t, useI18n } from "../../../i18n";

/** One row of the bulk import: the contact, how it matches, and what to do with it. */
export type ImportChoice = { contact: ContactSnapshot; targetId: number | null };

type ContactsScreenProps = {
  people: Counterparty[];
  debts: DebtSummary[];
  busy: boolean;
  onBack: () => void;
  /** Reads the whole address book (asks for access first). Null when not allowed. */
  onLoadContacts: () => Promise<ContactSnapshot[] | null>;
  onImport: (choices: ImportChoice[]) => Promise<void>;
  onRefreshAll: () => void;
  onClearContactData: () => void;
  /** Opens a person's page in the contact book. */
  onOpenPerson: (counterpartyId: number) => void;
  /** Adds a person by hand; returns the new id, or null when it failed. */
  onAddPerson: (details: { name: string; phone: string; email: string; note: string }) => Promise<number | null>;
  notify: (message: string) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/** Settings > Contacts: the contact book (people, search, add, import) and the reminder message. */
export function ContactsScreen({
  people,
  debts,
  busy,
  onBack,
  onLoadContacts,
  onImport,
  onRefreshAll,
  onClearContactData,
  onOpenPerson,
  onAddPerson,
  notify,
  scrollOffset,
  onScrollOffsetChange
}: ContactsScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const templateFocus = useFieldFocus();
  const [template, setTemplate] = useState("");
  const [importing, setImporting] = useState<ContactSnapshot[] | null>(null);
  const linkedCount = people.filter((person) => person.contactId).length;
  const { language } = useI18n();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", phone: "", email: "", note: "" });
  const extras = useMemo(() => nameDisambiguators(people), [people]);
  // People A-Z with what they owe (net of what the user owes them), filtered by name / phone / email.
  const book = useMemo(() => {
    const needle = normalizeName(query);
    return people
      .filter((person) => !person.deletedAt)
      .filter(
        (person) =>
          !needle ||
          normalizeName(person.name).includes(needle) ||
          person.phone.replace(/\D/g, "").includes(query.replace(/\D/g, "") || "\u0000") ||
          [person.email, ...(person.otherEmails ?? [])].some((email) => email.toLowerCase().includes(query.trim().toLowerCase()))
      )
      .map((person) => ({ person, net: netOwedBy(debts.filter((debt) => debt.counterpartyId === person.id)).net }))
      .sort((a, b) => a.person.name.localeCompare(b.person.name, language === "vi" ? "vi" : "en", { sensitivity: "base" }));
  }, [people, debts, query, language]);
  const loadImport = async () => {
    const contacts = await onLoadContacts();
    if (contacts) setImporting(contacts);
  };

  // Reloaded when the language changes: an unchanged default follows the language.
  useEffect(() => {
    getReminderTemplate(language).then(setTemplate).catch(() => setTemplate(defaultReminderTemplate(language)));
  }, [language]);

  const sample: DebtSummary[] = useMemo(() => {
    const base = {
      uid: "",
      counterpartyId: 0,
      kind: "deferred" as const,
      category: "Food & Beverage",
      account: null,
      createdAt: "",
      updatedAt: "",
      deletedAt: null,
      counterpartyName: "Lan",
      counterpartyType: "person" as const,
      paidAmount: 0,
      status: "open" as const,
      paymentCount: 0,
      legacyPaymentCount: 0
    };
    return [
      { ...base, id: 1, direction: "they_owe_me", principal: 150000, remainingAmount: 150000, date: "02/12/2026", dueDate: "05/12/2026", note: t("Lunch") },
      { ...base, id: 2, direction: "they_owe_me", principal: 200000, remainingAmount: 200000, date: "28/11/2026", dueDate: "", note: t("Movie tickets") }
    ];
  }, [language]);

  const saveTemplate = async (next: string) => {
    setTemplate(next);
    await setReminderTemplate(next);
  };

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Contacts")} subtitle={t("Phone numbers for debt reminders")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        <SearchBox value={query} onChangeText={setQuery} placeholder={t("Search name, phone or email")} />
        <View style={[common.buttonRow, styles.bookActions]}>
          <View style={common.flex}>
            <SecondaryButton icon="add" text={t("Add contact")} onPress={() => setAdding((open) => !open)} />
          </View>
          <View style={common.flex}>
            <SecondaryButton icon="people" text={t("Import from phone")} onPress={() => (busy ? undefined : loadImport())} disabled={busy} />
          </View>
        </View>
        {adding ? (
          <Card style={common.spaced}>
            <Field label={t("Name")} value={newPerson.name} onChangeText={(name) => setNewPerson({ ...newPerson, name })} />
            <Field label={t("Phone number")} value={newPerson.phone} onChangeText={(phone) => setNewPerson({ ...newPerson, phone })} keyboardType="phone-pad" />
            <Field label={t("Email")} value={newPerson.email} onChangeText={(email) => setNewPerson({ ...newPerson, email })} keyboardType="email-address" />
            <PrimaryButton
              icon="save"
              text={t("Save contact")}
              disabled={busy || !newPerson.name.trim()}
              onPress={async () => {
                const id = await onAddPerson(newPerson);
                if (id === null) return;
                setNewPerson({ name: "", phone: "", email: "", note: "" });
                setAdding(false);
                onOpenPerson(id);
              }}
            />
          </Card>
        ) : null}

        <SectionHeader title={t("People")} subtitle={t("{{count}} people", { count: book.length })} />
        <Card style={common.rowsCard}>
          {book.length === 0 ? <Text style={[common.muted, common.rowsCardRow]}>{query.trim() ? t("No one matches this search.") : t("No contacts yet. Add one, or import from your phone.")}</Text> : null}
          {book.map(({ person, net }, index) => (
            <Pressable key={person.id} style={[common.rowsCardRow, styles.personRow, index < book.length - 1 && common.rowDivider]} onPress={() => onOpenPerson(person.id)}>
              <CounterpartyIcon type={person.type} color={colors.accent} size={40} photoUri={person.avatarUri} name={person.name} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={2}>
                  {personLabel(person, extras)}
                </Text>
                {person.phone || person.email ? (
                  <Text style={common.rowMeta} numberOfLines={1}>
                    {person.phone || person.email}
                  </Text>
                ) : null}
              </View>
              {net !== 0 ? (
                <Text style={[styles.personNet, { color: net > 0 ? colors.debtReceivable : colors.debtPayable }]} numberOfLines={2}>
                  {net > 0 ? t("owes you {{amount}}", { amount: formatVnd(net) }) : t("you owe {{amount}}", { amount: formatVnd(-net) })}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </Card>

        <SectionHeader title={t("Phone contacts")} />
        <Card style={common.rowsCard}>
          <NavRow
            icon="people"
            title={t("Import from contacts")}
            subtitle={t("{{count}} people are linked. Only people you tick are saved.", { count: linkedCount })}
            onPress={busy ? undefined : loadImport}
          />
          <NavRow icon="refresh" title={t("Refresh all")} subtitle={t("Update phone numbers, emails and photos from contacts")} onPress={busy ? undefined : onRefreshAll} />
          <NavRow icon="trash" title={t("Clear contact data")} subtitle={t("Remove phone numbers, emails and photos. Debts stay.")} onPress={busy ? undefined : onClearContactData} last />
          <Text style={[common.hint, styles.privacy]}>{t("Contact details stay on this phone. Nothing is uploaded.")}</Text>
        </Card>

        <SectionHeader title={t("Reminder message")} subtitle={t("Used by Remind to pay. Edit it freely, e.g. add your bank account.")} />
        <Card>
          <FocusFrame tone={templateFocus.tone} radius={theme.radius.lg}>
            <TextInput
              value={template}
              onChangeText={setTemplate}
              onFocus={templateFocus.onFocus}
              onBlur={templateFocus.onBlur}
              multiline
              style={[styles.template, templateFocus.box(colors.surfaceSoft)]}
              accessibilityLabel={t("Reminder message template")}
            />
          </FocusFrame>
          <View style={styles.chips}>
            {reminderVariables(language).map((variable) => (
              <Pressable key={variable} style={styles.chip} onPress={() => saveTemplate(`${template}${variable}`)}>
                <Text style={styles.chipText}>{variable}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={common.fieldLabel}>{t("Preview")}</Text>
          <Text style={styles.preview}>{renderReminder(template || defaultReminderTemplate(language), "Lan", sample)}</Text>
          <SecondaryButton
            icon="undo"
            text={t("Reset to default")}
            onPress={async () => {
              await saveTemplate(defaultReminderTemplate(language));
              notify(t("Reminder message reset."));
            }}
          />
        </Card>
      </ScrollScreen>

      {importing ? (
        <ContactImportModal
          contacts={importing}
          people={people}
          debts={debts}
          busy={busy}
          onClose={() => setImporting(null)}
          onImport={async (choices) => {
            await onImport(choices);
            setImporting(null);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * Address book with search and checkboxes. Sure matches start ticked; suggestions and new
 * people only when the user ticks them (no hundreds of people created by accident).
 */
function ContactImportModal({
  contacts,
  people,
  debts,
  busy,
  onClose,
  onImport
}: {
  contacts: ContactSnapshot[];
  people: Counterparty[];
  debts: DebtSummary[];
  busy: boolean;
  onClose: () => void;
  onImport: (choices: ImportChoice[]) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const linked = useMemo(() => new Set(people.map((person) => person.contactId).filter(Boolean)), [people]);
  const rows = useMemo(
    () =>
      contacts
        .filter((contact) => !linked.has(contact.id))
        .map((contact) => ({ contact, match: matchContact(contact, people) as ContactMatch })),
    [contacts, people, linked]
  );
  const [ticked, setTicked] = useState<Record<string, number | null | undefined>>(() =>
    Object.fromEntries(rows.filter((row) => row.match.status === "sure").map((row) => [row.contact.id, row.match.status === "sure" ? row.match.counterparty.id : null]))
  );
  const visible = query.trim() ? rows.filter((row) => normalizeName(row.contact.name).includes(normalizeName(query))) : rows;
  const debtCount = (id: number) => debts.filter((debt) => debt.counterpartyId === id).length;
  const extras = useMemo(() => nameDisambiguators(people), [people]);
  const label = (person: Counterparty) => personLabel(person, extras);
  const chosen = Object.entries(ticked).filter(([, target]) => target !== undefined);

  const toggle = (contactId: string, defaultTarget: number | null) =>
    setTicked((current) => {
      const next = { ...current };
      if (next[contactId] !== undefined) delete next[contactId];
      else next[contactId] = defaultTarget;
      return next;
    });

  return (
    <PageModal
      visible
      title={t("Import from contacts")}
      onClose={onClose}
      closeLabel={t("Close import")}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
          <PrimaryButton
            icon="check"
            text={t("Import {{count}}", { count: chosen.length })}
            disabled={busy || chosen.length === 0}
            onPress={() => onImport(chosen.map(([id, targetId]) => ({ contact: contacts.find((contact) => contact.id === id)!, targetId: targetId ?? null })))}
          />
        </>
      }
    >
      <SearchBox value={query} onChangeText={setQuery} placeholder={t("Search contacts")} />
      <Card style={common.rowsCard}>
        {visible.length === 0 ? <Text style={[common.muted, common.rowsCardRow]}>{t("No contacts to show.")}</Text> : null}
        {visible.slice(0, 300).map(({ contact, match }, index, shown) => {
          const target = ticked[contact.id];
          const isTicked = target !== undefined;
          // Same name but another phone: most likely someone else, so a new person unless the user picks.
          const defaultTarget =
            match.status === "sure" ? match.counterparty.id : match.status === "new" || (match.status === "suggest" && match.differentPhone) ? null : match.candidates[0].id;
          const status =
            match.status === "sure"
              ? t("Matches {{name}} ({{count}} debts)", { name: label(match.counterparty), count: debtCount(match.counterparty.id) })
              : match.status === "suggest" && match.differentPhone
                ? t("Same name as {{name}}, other phone: added as a new person", { name: label(match.candidates[0]) })
              : match.status === "suggest"
                ? t("Maybe {{names}}?", { names: match.candidates.map(label).join(" / ") })
                : match.status === "choose"
                  ? t("Several people with this name: choose one")
                  : t("New person");
          return (
            <View key={contact.id} style={[common.rowsCardRow, styles.row, index < shown.length - 1 && common.rowDivider]}>
              <Pressable style={styles.rowMain} onPress={() => toggle(contact.id, defaultTarget)}>
                <SelectionMark selected={isTicked} />
                <View style={common.flex}>
                  <Text style={common.rowTitle} numberOfLines={1}>
                    {contact.name}
                  </Text>
                  <Text style={[common.rowMeta, match.status === "sure" && { color: colors.income }]} numberOfLines={2}>
                    {status}
                    {contact.phones[0] ? ` · ${contact.phones[0].number}` : ""}
                  </Text>
                </View>
              </Pressable>
              {isTicked && (match.status === "suggest" || match.status === "choose") ? (
                <ChipGroup
                  options={[...match.candidates.map((item) => item.id), -1]}
                  value={target ?? -1}
                  onChange={(id) => setTicked((current) => ({ ...current, [contact.id]: id === -1 ? null : id }))}
                  label={(id) => {
                    const candidate = match.candidates.find((item) => item.id === id);
                    return id === -1 || !candidate ? t("New person") : label(candidate);
                  }}
                />
              ) : null}
            </View>
          );
        })}
      </Card>
    </PageModal>
  );
}

const useStyles = makeStyles((t) => ({
  bookActions: { marginTop: t.space.sm },
  personRow: { flexDirection: "row", alignItems: "center", gap: t.space.md },
  privacy: { marginTop: 0, paddingBottom: t.space.md },
  personNet: { maxWidth: 130, textAlign: "right", fontSize: t.typography.size.label, includeFontPadding: false, fontFamily: t.typography.fontFamily.bold },
  template: {
    minHeight: 140,
    textAlignVertical: "top",
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surfaceSoft,
    padding: t.space.md,
    color: t.colors.text,
    fontSize: t.typography.size.body,
    fontFamily: t.typography.fontFamily.medium,
    lineHeight: 20
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: t.space.xs, marginVertical: t.space.sm },
  chip: { paddingHorizontal: t.space.sm, paddingVertical: 4, borderRadius: t.radius.round, backgroundColor: t.colors.accentSoft },
  chipText: { color: t.colors.accent, fontSize: t.typography.size.label, fontFamily: t.typography.fontFamily.bold },
  preview: {
    color: t.colors.text,
    fontSize: t.typography.size.body,
    fontFamily: t.typography.fontFamily.medium,
    lineHeight: 20,
    padding: t.space.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceSoft,
    marginBottom: t.space.md
  },
  row: { gap: t.space.xs },
  rowMain: { flexDirection: "row", alignItems: "center", gap: t.space.md }
}));
