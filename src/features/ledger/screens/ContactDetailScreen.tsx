import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { ContactSnapshot, PersonDetails } from "../../../data/contactsRepository";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { categoryLabel } from "../../../domain/category";
import { canRemind, nameDisambiguators, netOwedBy, normalizePhone, personLabel } from "../../../domain/people";
import { Counterparty, DebtSummary, PaymentQrCode } from "../../../domain/types";
import { t } from "../../../i18n";
import {
  Card,
  CounterpartyIcon,
  DangerButton,
  DetailRow,
  Field,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SelectButton,
  ShowMoreList,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd, formatVndMaybe } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";
import { PaymentQrList } from "../components/PaymentQr";
import type { SaveQrResult } from "../components/PaymentQrSheet";
import { remindedAgo } from "./ReminderSheet";

/** Rows shown before "show more". */
const FIRST_EMAILS = 3;
const FIRST_DEBTS = 5;

type ContactDetailScreenProps = {
  person: Counterparty | null;
  people: Counterparty[];
  /** All debts (this page picks the person's own). */
  debts: DebtSummary[];
  /** Fresh details of the linked contact (read when the page opens), or null. */
  contact: ContactSnapshot | null;
  qrCodes: PaymentQrCode[];
  busy: boolean;
  onBack: () => void;
  onSave: (person: Counterparty, details: PersonDetails) => Promise<boolean>;
  onDelete: (person: Counterparty) => void;
  onRefreshFromPhone: (person: Counterparty) => void;
  onLinkContact: (person: Counterparty) => void;
  onUnlinkContact: (person: Counterparty) => void;
  onChoosePhone: (person: Counterparty, phone: string) => void;
  onRemind: (person: Counterparty) => void;
  onMerge: (from: Counterparty, into: Counterparty) => void;
  onOpenDebt: (debt: DebtSummary) => void;
  onNewDebt: (counterpartyId: number) => void;
  onSaveQr: (person: Counterparty, draft: PaymentQrDraft, code: PaymentQrCode | null, replaceTyped?: boolean) => Promise<SaveQrResult>;
  onReadQrAgain: (code: PaymentQrCode) => Promise<boolean>;
  onMoveQr: (code: PaymentQrCode, step: -1 | 1) => void;
  onDeleteQr: (code: PaymentQrCode) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/**
 * One person in the contact book: details (call, SMS, email), payment QR codes, the debts
 * with them, and editing / linking / merging / removing the person.
 */
export function ContactDetailScreen({
  person,
  people,
  debts,
  contact,
  qrCodes,
  busy,
  onBack,
  onSave,
  onDelete,
  onRefreshFromPhone,
  onLinkContact,
  onUnlinkContact,
  onChoosePhone,
  onRemind,
  onMerge,
  onOpenDebt,
  onNewDebt,
  onSaveQr,
  onReadQrAgain,
  onMoveQr,
  onDeleteQr,
  scrollOffset,
  onScrollOffsetChange
}: ContactDetailScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PersonDetails>({ name: "", phone: "", email: "", note: "" });
  const [choosingPhone, setChoosingPhone] = useState(false);
  const [merging, setMerging] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");

  useEffect(() => {
    setEditing(false);
    setChoosingPhone(false);
    setMerging(false);
    setMergeTarget("");
  }, [person?.id]);

  if (!person) {
    return (
      <View style={common.content}>
        <ScreenHeader title={t("Contact")} onBack={onBack} />
      </View>
    );
  }

  const extras = nameDisambiguators(people);
  const label = (item: Counterparty) => personLabel(item, extras);
  const mine = debts.filter((debt) => debt.counterpartyId === person.id && !debt.deletedAt);
  const open = mine.filter((debt) => debt.status !== "settled");
  const settledCount = mine.length - open.length;
  const { net } = netOwedBy(mine);
  const others = people.filter((item) => item.id !== person.id && !item.deletedAt);
  const phones = contact?.phones ?? [];
  const emails = [person.email, ...(person.otherEmails ?? [])].filter(Boolean);
  const reminded = remindedAgo(person.lastRemindedAt);
  const startEdit = () => {
    setForm({ name: person.name, phone: person.phone, email: person.email, note: person.note });
    setEditing(true);
  };
  const open_ = (url: string) => Linking.openURL(url).catch(() => undefined);

  return (
    <View style={common.content}>
      <ScreenHeader title={label(person)} subtitle={person.contactId ? t("Linked to your phone contacts") : t("Saved in IOMoney only")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        <Card>
          <View style={styles.hero}>
            <CounterpartyIcon type={person.type} color={colors.accent} size={72} photoUri={person.avatarUri} name={person.name} />
            <View style={common.flex}>
              <Text style={styles.name}>{label(person)}</Text>
              <Text style={[styles.net, { color: net > 0 ? colors.debtReceivable : net < 0 ? colors.debtPayable : colors.muted }]}>
                {net > 0 ? t("Owes you {{amount}}", { amount: formatVnd(net) }) : net < 0 ? t("You owe {{amount}}", { amount: formatVnd(-net) }) : t("All settled")}
              </Text>
              {reminded ? <Text style={common.rowMeta}>{reminded}</Text> : null}
            </View>
          </View>
          {person.note ? <Text style={common.hint}>{person.note}</Text> : null}
        </Card>

        <SectionHeader title={t("Details")} actionText={editing ? undefined : t("Edit")} actionIcon="edit" onAction={editing ? undefined : startEdit} />
        <Card style={editing ? undefined : common.rowsCard}>
          {editing ? (
            <View style={styles.form}>
              <Field label={t("Name")} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
              <Field label={t("Phone number")} value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" />
              <Field label={t("Email")} value={form.email} onChangeText={(email) => setForm({ ...form, email })} keyboardType="email-address" />
              <Field label={t("Note")} value={form.note} onChangeText={(note) => setForm({ ...form, note })} />
              <View style={common.buttonRow}>
                <View style={common.flex}>
                  <SecondaryButton icon="close" text={t("Cancel")} onPress={() => setEditing(false)} />
                </View>
                <View style={common.flex}>
                  <PrimaryButton
                    icon="save"
                    text={t("Save")}
                    disabled={busy || !form.name.trim()}
                    onPress={async () => {
                      if (await onSave(person, form)) setEditing(false);
                    }}
                  />
                </View>
              </View>
            </View>
          ) : (
            <>
              {person.phone ? (
                <View style={[common.rowsCardRow, styles.contactRow, common.rowDivider]}>
                  <View style={common.flex}>
                    <Text style={common.fieldLabel}>{t("Phone")}</Text>
                    <Text style={styles.value}>{person.phone}</Text>
                  </View>
                  <Pressable hitSlop={6} accessibilityLabel={t("Call {{name}}", { name: person.name })} style={styles.roundButton} onPress={() => open_(`tel:${normalizePhone(person.phone)}`)}>
                    <Text style={styles.roundText}>{t("Call")}</Text>
                  </Pressable>
                  <Pressable hitSlop={6} accessibilityLabel={t("Text {{name}}", { name: person.name })} style={styles.roundButton} onPress={() => open_(`sms:${normalizePhone(person.phone)}`)}>
                    <Text style={styles.roundText}>SMS</Text>
                  </Pressable>
                </View>
              ) : (
                <DetailRow label={t("Phone")} value={t("None")} />
              )}
              {phones.length >= 2 ? (
                <View style={[common.rowsCardRow, common.rowDivider]}>
                  {choosingPhone ? (
                    <SelectButton
                      title={t("Number for messages")}
                      options={phones.map((phone) => phone.number)}
                      value={phones.find((phone) => normalizePhone(phone.number) === normalizePhone(person.phone))?.number ?? phones[0].number}
                      onChange={(phone) => {
                        onChoosePhone(person, phone);
                        setChoosingPhone(false);
                      }}
                      label={(number) => {
                        const phoneLabel = phones.find((phone) => phone.number === number)?.label;
                        return phoneLabel ? `${number} (${phoneLabel})` : number;
                      }}
                    />
                  ) : (
                    <ActionOption icon="edit" text={t("Number for messages: {{phone}} (change)", { phone: person.phone || t("none") })} onPress={() => setChoosingPhone(true)} />
                  )}
                </View>
              ) : null}
              {emails.length === 0 ? <DetailRow label={t("Email")} value={t("None")} last /> : null}
              <ShowMoreList
                key={person.id}
                items={emails}
                first={FIRST_EMAILS}
                moreText={(count) => t("Show {{count}} more emails", { count })}
                renderItem={(email, index, last) => (
                  <Pressable key={email} style={[common.rowsCardRow, styles.contactRow, !last && common.rowDivider]} onPress={() => open_(`mailto:${email}`)} accessibilityLabel={t("Email {{address}}", { address: email })}>
                    <View style={common.flex}>
                      <Text style={common.fieldLabel}>{index === 0 ? t("Email") : t("Other emails")}</Text>
                      <Text style={styles.value}>{email}</Text>
                    </View>
                  </Pressable>
                )}
              />
            </>
          )}
        </Card>

        <Card style={common.spaced}>
          <PaymentQrList
            key={person.id}
            codes={qrCodes}
            personName={label(person)}
            holderName={person.name}
            onSave={(draft, code, replaceTyped) => onSaveQr(person, draft, code, replaceTyped)}
            onReadAgain={onReadQrAgain}
            onMove={onMoveQr}
            onDelete={onDeleteQr}
          />
        </Card>

        <SectionHeader title={t("Debts")} actionText={t("New debt")} actionIcon="add" onAction={() => onNewDebt(person.id)} />
        <Card style={common.rowsCard}>
          {open.length === 0 ? <Text style={[common.muted, common.rowsCardRow]}>{settledCount > 0 ? t("No open debts. {{count}} settled.", { count: settledCount }) : t("No debts with this person yet.")}</Text> : null}
          <ShowMoreList
            key={person.id}
            items={open}
            first={FIRST_DEBTS}
            moreText={(count) => t("Show {{count}} more debts", { count })}
            renderItem={(debt, _index, last) => {
              const theyOwe = debt.direction === "they_owe_me";
              return (
                <Pressable key={debt.id} style={[common.rowsCardRow, styles.debtRow, !last && common.rowDivider]} onPress={() => onOpenDebt(debt)}>
                  <View style={common.flex}>
                    <Text style={common.rowTitle} numberOfLines={1}>
                      {debt.note || categoryLabel(debt.category) || t("Debt")}
                    </Text>
                    <Text style={common.rowMeta}>
                      {debt.date} · {theyOwe ? t("Owes me") : t("I owe them")}
                      {debt.dueDate ? ` · ${t("Due {{date}}", { date: debt.dueDate })}` : ""}
                    </Text>
                  </View>
                  <Text style={[common.amountNeutral, { color: theyOwe ? colors.debtReceivable : colors.debtPayable }]}>
                    {formatVndMaybe(debt.remainingAmount, debt.amountUncertain)}
                  </Text>
                </Pressable>
              );
            }}
          />
          {(open.length > 0 && settledCount > 0) || canRemind(person.id, debts) ? (
            <View style={common.rowsCardFooter}>
              {open.length > 0 && settledCount > 0 ? <Text style={[common.hint, styles.settledHint]}>{t("{{count}} settled debts are in the Debts tab.", { count: settledCount })}</Text> : null}
              {canRemind(person.id, debts) ? <ActionOption icon="bell" text={t("Remind to pay")} onPress={() => onRemind(person)} /> : null}
            </View>
          ) : null}
        </Card>

        <SectionHeader title={t("Phone contacts")} />
        <Card>
          {person.contactId ? <ActionOption icon="refresh" text={t("Refresh from phone")} onPress={() => onRefreshFromPhone(person)} /> : null}
          <ActionOption icon="people" text={person.contactId ? t("Link a different contact") : t("Choose from contacts")} onPress={() => onLinkContact(person)} />
          {person.contactId ? <ActionOption icon="close" text={t("Unlink contact")} onPress={() => onUnlinkContact(person)} /> : null}
          {others.length > 0 ? (
            merging ? (
              <View style={styles.form}>
                <SelectButton
                  title={t("Merge {{name}} into", { name: label(person) })}
                  options={["", ...others.map((item) => String(item.id))]}
                  value={mergeTarget}
                  onChange={setMergeTarget}
                  label={(id) => {
                    const other = id ? others.find((item) => String(item.id) === id) : null;
                    return other ? label(other) : t("Choose a person");
                  }}
                />
                <Text style={common.hint}>{t("Their debts move to that person and {{name}} goes to Trash. You can undo it.", { name: label(person) })}</Text>
                <SecondaryButton
                  icon="check"
                  text={t("Merge")}
                  disabled={!mergeTarget}
                  onPress={() => {
                    const target = others.find((item) => String(item.id) === mergeTarget);
                    if (target) onMerge(person, target);
                  }}
                />
              </View>
            ) : (
              <ActionOption icon="swap" text={t("Merge with another person")} onPress={() => setMerging(true)} />
            )
          ) : null}
        </Card>

        <View style={styles.danger}>
          <DangerButton icon="trash" text={t("Delete contact")} onPress={() => onDelete(person)} disabled={busy} />
          {mine.length > 0 ? <Text style={common.hint}>{t("A person with debts cannot be deleted: merge them into another person, or delete their debts first.")}</Text> : null}
        </View>
      </ScrollScreen>
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    hero: { flexDirection: "row", alignItems: "center", gap: space.md },
    name: { color: c.text, fontSize: type.size.title + 2, includeFontPadding: false, fontFamily: f.extraBold },
    net: { fontSize: type.size.bodyLarge, includeFontPadding: false, fontFamily: f.bold, marginTop: 2 },
    form: { gap: space.sm },
    contactRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    value: { color: c.text, fontSize: type.size.bodyLarge, includeFontPadding: false, fontFamily: f.bold },
    roundButton: {
      minHeight: 36,
      paddingHorizontal: space.md,
      borderRadius: radius.round,
      borderWidth: 1,
      borderColor: c.accent,
      alignItems: "center",
      justifyContent: "center"
    },
    roundText: { color: c.accent, fontSize: type.size.label, includeFontPadding: false, fontFamily: f.bold },
    debtRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    settledHint: { marginTop: 0 },
    danger: { marginTop: space.lg, gap: space.xs }
  };
});
