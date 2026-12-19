import { ReactNode, useEffect, useRef, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { ContactSnapshot, PersonDetails } from "../../../data/contactsRepository";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { categoryLabel } from "../../../domain/category";
import { canRemind, nameDisambiguators, netOwedBy, normalizePhone, personLabel } from "../../../domain/people";
import { Counterparty, DebtSummary, PaymentQrCode, PaymentQrUsage } from "../../../domain/types";
import { personRequestAmount } from "../../../domain/requestQr";
import { hasPaymentQr } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import {
  BottomSheetModal,
  Card,
  CounterpartyIcon,
  Field,
  FitText,
  Icon,
  IconButton,
  IconName,
  PillButton,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  ShowMoreList,
  useCommonStyles
} from "../../../shared/components";
import { daysBetweenCsvDates, pickerDateToCsvDate, shortCsvDate as shortDate } from "../../../shared/date";
import { approx, formatVnd, formatVndMaybe } from "../../../shared/format";
import { makeStyles, mixColor, softTint, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { ActionOption } from "../components/BulkActionsToolbar";
import { PaymentQrList, PaymentQrListHandle } from "../components/PaymentQr";
import type { SaveQrResult } from "../components/PaymentQrSheet";
import { MergePersonSheet } from "./MergePersonSheet";
import { remindedAgo } from "./ReminderSheet";

/** Rows shown before "show more". */
const FIRST_PHONES = 3;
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
  /** Often used / normal / no longer used. */
  onQrUsage: (code: PaymentQrCode, usage: PaymentQrUsage) => void;
  onDeleteQr: (code: PaymentQrCode) => void;
  /** Pay this person by QR with an amount and note. */
  onQuickPay: (code: PaymentQrCode) => void;
  /** Ask this person to pay back what they owe in all (a QR for one of my accounts). */
  onRequestQr: (person: Counterparty, amount: number) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/**
 * One person in the contact book: quick actions, the debts with them, their accounts as bank
 * cards, phone numbers and emails, and at the bottom linking / merging / removing the person.
 * What the person does not have is not shown; it can be added from one card.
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
  onQrUsage,
  onDeleteQr,
  onQuickPay,
  onRequestQr,
  scrollOffset,
  onScrollOffsetChange
}: ContactDetailScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const accounts = useRef<PaymentQrListHandle>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PersonDetails>({ name: "", phone: "", email: "", note: "" });
  const [phoneSheet, setPhoneSheet] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    setEditing(false);
    setPhoneSheet(null);
    setMerging(false);
  }, [person?.id]);

  if (!person) {
    return (
      <View style={common.content}>
        <ScreenHeader title={t("Contact info")} onBack={onBack} />
      </View>
    );
  }

  const extras = nameDisambiguators(people);
  const label = (item: Counterparty) => personLabel(item, extras);
  const mine = debts.filter((debt) => debt.counterpartyId === person.id && !debt.deletedAt);
  const open = mine.filter((debt) => debt.status !== "settled");
  const settledCount = mine.length - open.length;
  const { net, owed, offset } = netOwedBy(mine);
  const unsure = (direction?: DebtSummary["direction"]) => open.some((debt) => debt.amountUncertain && (!direction || debt.direction === direction));
  const netText =
    net > 0
      ? t("Owes you {{amount}}", { amount: approx(formatVnd(net), unsure()) })
      : net < 0
        ? t("You owe {{amount}}", { amount: approx(formatVnd(-net), unsure()) })
        : unsure()
          ? t("Amount not known yet")
          : t("You owe each other the same");
  const netColor = net > 0 ? colors.debtReceivable : net < 0 ? colors.debtPayable : colors.neutral;
  const others = people.filter((item) => item.id !== person.id && !item.deletedAt);
  const samePhone = (number: string) => normalizePhone(number) === normalizePhone(person.phone);
  const contactPhones = contact?.phones ?? [];
  // The number in use first, even when the phone's contact does not have it.
  const phones = person.phone && !contactPhones.some((phone) => samePhone(phone.number)) ? [{ label: "", number: person.phone }, ...contactPhones] : contactPhones;
  const mainPhone = person.phone || phones[0]?.number || "";
  const emails = [person.email, ...(person.otherEmails ?? [])].filter(Boolean);
  const hasInfo = phones.length + emails.length > 0;
  const reminded = remindedAgo(person.lastRemindedAt);
  const today = pickerDateToCsvDate(new Date());
  const startEdit = () => {
    setForm({ name: person.name, phone: person.phone, email: person.email, note: person.note });
    setEditing(true);
  };
  const open_ = (url: string) => Linking.openURL(url).catch(() => undefined);
  const call = (number: string) => open_(`tel:${normalizePhone(number)}`);
  const text = (number: string) => open_(`sms:${normalizePhone(number)}`);
  const canUsePhone = phoneSheet != null && contactPhones.length >= 2 && !samePhone(phoneSheet) && contactPhones.some((phone) => phone.number === phoneSheet);

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Contact info")} onBack={onBack} right={<IconButton icon="edit" size={18} bordered label={t("Edit contact")} onPress={startEdit} />} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        <Card>
          <View style={styles.hero}>
            <CounterpartyIcon type={person.type} color={colors.accent} size={64} photoUri={person.avatarUri} name={person.name} />
            <View style={common.flex}>
              <Text style={styles.name}>{label(person)}</Text>
              <Text style={common.rowMeta}>{person.contactId ? t("Linked to your phone contacts") : t("Saved in IOMoney only")}</Text>
            </View>
          </View>
          {hasInfo || qrCodes.some(hasPaymentQr) ? (
            <View style={styles.pills}>
              {mainPhone ? <HeroAction icon="call" text={t("Call")} label={t("Call {{name}}", { name: person.name })} onPress={() => call(mainPhone)} /> : null}
              {mainPhone ? <HeroAction icon="message" text={t("Message")} label={t("Text {{name}}", { name: person.name })} onPress={() => text(mainPhone)} /> : null}
              {emails.length ? <HeroAction icon="mail" text={t("Email")} label={t("Email {{address}}", { address: emails[0] })} onPress={() => open_(`mailto:${emails[0]}`)} /> : null}
              {qrCodes.some(hasPaymentQr) ? <HeroAction icon="qr" text="QR" label={t("Show QR")} onPress={() => accounts.current?.showQr()} /> : null}
            </View>
          ) : null}
          {person.note ? (
            <View style={styles.note}>
              <Icon name="note" size={16} color={colors.muted} style={styles.noteIcon} />
              <Text style={styles.noteText}>{person.note}</Text>
            </View>
          ) : null}
        </Card>

        <SectionHeader
          title={t("Debts")}
          subtitle={
            open.length > 0 ? [t("{{count}} open", { count: open.length }), settledCount > 0 ? t("{{count}} settled", { count: settledCount }) : ""].filter(Boolean).join(" · ") : undefined
          }
          actionText={t("New debt")}
          actionIcon="add"
          onAction={() => onNewDebt(person.id)}
        />
        {open.length > 0 ? (
          <Card style={[styles.netCard, { backgroundColor: softTint(theme, netColor, undefined, 0.7) }]}>
            <View style={styles.netTexts}>
              {/* Deeper than the amounts below: it sits on its own tint. One line on the card's full width,
                  a little smaller when it must, so an amount never breaks inside the number. */}
              <FitText
                text={netText}
                size={theme.typography.size.title}
                minSize={theme.typography.size.body}
                style={[styles.net, { color: theme.dark ? netColor : mixColor(netColor, colors.text, 0.62) }]}
              />
              {owed > 0 && offset > 0 ? (
                <Text style={styles.netMeta}>
                  {t("They owe {{amount}}", { amount: approx(formatVnd(owed), unsure("they_owe_me")) })}
                  {"\n"}
                  {t("You owe {{amount}}", { amount: approx(formatVnd(offset), unsure("i_owe_them")) })}
                </Text>
              ) : null}
              {reminded && net > 0 ? <Text style={styles.netMeta}>{reminded}</Text> : null}
            </View>
            {canRemind(person.id, debts) ? (
              <View style={styles.netActions}>
                <PrimaryButton compact icon="bell" text={t("Remind to pay")} style={styles.netAction} onPress={() => onRemind(person)} />
                <SecondaryButton compact icon="qr" text={t("Request with QR")} style={styles.netAction} onPress={() => onRequestQr(person, personRequestAmount(mine))} />
              </View>
            ) : null}
          </Card>
        ) : null}
        <Card style={[common.rowsCard, open.length > 0 && common.spaced]}>
          {open.length === 0 ? (
            <Text style={[common.muted, common.rowsCardRow]}>{settledCount > 0 ? t("No open debts. {{count}} settled.", { count: settledCount }) : t("No debts with this person yet.")}</Text>
          ) : null}
          <ShowMoreList
            key={person.id}
            items={open}
            first={FIRST_DEBTS}
            moreText={(count) => t("Show {{count}} more debts", { count })}
            renderItem={(debt, _index, last) => {
              const theyOwe = debt.direction === "they_owe_me";
              const tone = theyOwe ? colors.debtReceivable : colors.debtPayable;
              const late = debt.dueDate ? daysBetweenCsvDates(debt.dueDate, today) : 0;
              return (
                <Pressable
                  key={debt.id}
                  style={({ pressed }) => [common.rowsCardRow, styles.row, !last && common.rowDivider, pressed && styles.pressed]}
                  onPress={() => onOpenDebt(debt)}
                >
                  <RowDot color={tone} label={theyOwe ? t("Owes me") : t("I owe them")}>
                    <Icon name={theyOwe ? "owed-to-me" : "owed-by-me"} size={20} color={tone} />
                  </RowDot>
                  <View style={common.flex}>
                    <Text style={common.rowTitle}>{debt.note || categoryLabel(debt.category) || t("Debt")}</Text>
                    <Text style={common.rowMeta}>
                      {debt.date}
                      {debt.dueDate ? (
                        <Text style={late > 0 ? styles.late : null}>
                          {" · "}
                          {late > 0 ? t("{{count}} days overdue", { count: late }) : t("Due {{date}}", { date: shortDate(debt.dueDate, today) })}
                        </Text>
                      ) : null}
                    </Text>
                  </View>
                  <Text style={[common.amountNeutral, { color: tone }]}>{formatVndMaybe(debt.remainingAmount, debt.amountUncertain)}</Text>
                </Pressable>
              );
            }}
          />
        </Card>

        <PaymentQrList
          key={person.id}
          ref={accounts}
          codes={qrCodes}
          personName={label(person)}
          holderName={person.name}
          onSave={(draft, code, replaceTyped) => onSaveQr(person, draft, code, replaceTyped)}
          onReadAgain={onReadQrAgain}
          onMove={onMoveQr}
          onUsage={onQrUsage}
          onDelete={onDeleteQr}
          onPay={onQuickPay}
        />

        {hasInfo ? (
          <>
            <SectionHeader title={t("Information")} />
            <Card style={common.rowsCard}>
              <ShowMoreList
                key={`phones-${person.id}`}
                items={phones}
                first={FIRST_PHONES}
                moreText={(count) => t("Show {{count}} more phone numbers", { count })}
                renderItem={(phone, index, last) => (
                  <View key={`${phone.number}-${index}`} style={[common.rowsCardRow, styles.row, (!last || emails.length > 0) && common.rowDivider]}>
                    <Pressable style={({ pressed }) => [styles.row, common.flex, pressed && styles.pressed]} onPress={() => setPhoneSheet(phone.number)}>
                      {index === 0 ? (
                        <RowDot color={colors.accent} label={t("Phone")}>
                          <Icon name="call" size={19} color={colors.accent} />
                        </RowDot>
                      ) : (
                        <View style={styles.lead} />
                      )}
                      <View style={common.flex}>
                        <Text style={styles.value}>{phone.number}</Text>
                        {phone.label || (phones.length > 1 && samePhone(phone.number)) ? (
                          <View style={styles.tagRow}>
                            {phone.label ? <Text style={common.rowMeta}>{phone.label}</Text> : null}
                            {phones.length > 1 && samePhone(phone.number) ? (
                              <View style={styles.tag}>
                                <Text style={styles.tagText}>{t("Used for reminders")}</Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    </Pressable>
                    <View style={styles.rowButtons}>
                      <RowButton icon="message" label={`${t("Text {{name}}", { name: person.name })}, ${phone.number}`} onPress={() => text(phone.number)} />
                      <RowButton icon="call" label={`${t("Call {{name}}", { name: person.name })}, ${phone.number}`} onPress={() => call(phone.number)} />
                    </View>
                  </View>
                )}
              />
              {phones.length > FIRST_PHONES && emails.length > 0 ? <View style={common.rowDivider} /> : null}
              <ShowMoreList
                key={`emails-${person.id}`}
                items={emails}
                first={FIRST_EMAILS}
                moreText={(count) => t("Show {{count}} more emails", { count })}
                renderItem={(email, index, last) => (
                  <Pressable
                    key={email}
                    style={({ pressed }) => [common.rowsCardRow, styles.row, !last && common.rowDivider, pressed && styles.pressed]}
                    onPress={() => open_(`mailto:${email}`)}
                    accessibilityRole="button"
                    accessibilityLabel={t("Email {{address}}", { address: email })}
                  >
                    {index === 0 ? (
                      <RowDot color={colors.sync}>
                        <Icon name="mail" size={19} color={colors.sync} />
                      </RowDot>
                    ) : (
                      <View style={styles.lead} />
                    )}
                    <View style={styles.shrink}>
                      <Text style={styles.value}>{email}</Text>
                    </View>
                  </Pressable>
                )}
              />
            </Card>
          </>
        ) : null}

        {qrCodes.length === 0 || !hasInfo ? (
          <>
            <SectionHeader title={t("Not added yet")} />
            <Card style={common.rowsCard}>
              {qrCodes.length === 0 ? (
                <AddRow icon="qr" title={t("Add account or QR")} text={t("From a photo, the camera or typed")} last={hasInfo} onPress={() => accounts.current?.add()} />
              ) : null}
              {hasInfo ? null : <AddRow icon="call" title={t("Add a phone number or email")} text={t("To call, text and remind quickly")} last onPress={startEdit} />}
            </Card>
          </>
        ) : null}

        <SectionHeader title={t("Manage contact")} />
        <Card style={common.rowsCard}>
          {person.contactId ? <ManageRow icon="refresh" text={t("Refresh from phone")} onPress={() => onRefreshFromPhone(person)} /> : null}
          <ManageRow icon="people" text={person.contactId ? t("Link a different contact") : t("Link to phone contacts")} onPress={() => onLinkContact(person)} />
          {person.contactId ? <ManageRow icon="close" text={t("Unlink contact")} onPress={() => onUnlinkContact(person)} /> : null}
          {others.length > 0 ? <ManageRow icon="swap" text={t("Merge with another person")} onPress={() => setMerging(true)} /> : null}
          <ManageRow
            icon="trash"
            text={t("Delete contact")}
            hint={mine.length > 0 ? t("A person with debts cannot be deleted: merge them into another person, or delete their debts first.") : undefined}
            danger
            disabled={busy}
            last
            onPress={() => onDelete(person)}
          />
        </Card>
      </ScrollScreen>

      <BottomSheetModal
        visible={editing}
        title={t("Edit contact")}
        onClose={() => setEditing(false)}
        footer={
          <>
            <SecondaryButton icon="close" text={t("Cancel")} onPress={() => setEditing(false)} />
            <PrimaryButton
              icon="save"
              text={t("Save")}
              disabled={busy || !form.name.trim()}
              onPress={async () => {
                if (await onSave(person, form)) setEditing(false);
              }}
            />
          </>
        }
      >
        <Field label={t("Name")} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
        <Field label={t("Phone number")} value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" />
        <Field label={t("Email")} value={form.email} onChangeText={(email) => setForm({ ...form, email })} keyboardType="email-address" />
        <Field label={t("Note")} value={form.note} onChangeText={(note) => setForm({ ...form, note })} />
      </BottomSheetModal>

      <BottomSheetModal visible={phoneSheet != null} title={phoneSheet ?? ""} onClose={() => setPhoneSheet(null)}>
        <View style={styles.options}>
          <ActionOption icon="call" text={t("Call")} onPress={() => call(phoneSheet ?? "")} />
          <ActionOption icon="message" text={t("Message")} onPress={() => text(phoneSheet ?? "")} />
          {canUsePhone ? (
            <ActionOption
              icon="bell"
              text={t("Use for reminders")}
              onPress={() => {
                onChoosePhone(person, phoneSheet ?? "");
                setPhoneSheet(null);
              }}
            />
          ) : null}
        </View>
      </BottomSheetModal>

      <MergePersonSheet visible={merging} personName={label(person)} people={others} label={label} onClose={() => setMerging(false)} onMerge={(target) => onMerge(person, target)} />
    </View>
  );
}

function HeroAction({ icon, text, label, onPress }: { icon: IconName; text: string; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.pill, pressed && styles.pressed]} onPress={onPress}>
      <Icon name={icon} size={18} color={colors.accent} />
      <Text style={styles.pillText}>{text}</Text>
    </Pressable>
  );
}

/** Tinted icon in front of a row. */
function RowDot({ color, label, children }: { color: string; label?: string; children: ReactNode }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={[styles.dot, { backgroundColor: softTint(theme, color) }]} accessible={Boolean(label)} accessibilityLabel={label}>
      {children}
    </View>
  );
}

function RowButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 4, bottom: 4 }} style={({ pressed }) => [styles.rowButton, pressed && styles.pressed]} onPress={onPress}>
      <Icon name={icon} size={20} color={colors.accent} />
    </Pressable>
  );
}

function AddRow({ icon, title, text, last, onPress }: { icon: IconName; title: string; text: string; last?: boolean; onPress: () => void }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [common.rowsCardRow, styles.row, !last && common.rowDivider, pressed && styles.pressed]} onPress={onPress}>
      <RowDot color={colors.accent}>
        <Icon name={icon} size={19} color={colors.accent} />
      </RowDot>
      <View style={common.flex}>
        <Text style={common.rowTitle}>{title}</Text>
        <Text style={common.rowMeta}>{text}</Text>
      </View>
      <Icon name="add" size={19} color={colors.accent} />
    </Pressable>
  );
}

function ManageRow({ icon, text, hint, danger, disabled, last, onPress }: { icon: IconName; text: string; hint?: string; danger?: boolean; disabled?: boolean; last?: boolean; onPress: () => void }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [common.rowsCardRow, styles.row, styles.manageRow, !last && common.rowDivider, disabled && common.disabled, pressed && styles.pressed]}
      onPress={onPress}
    >
      <Icon name={icon} size={19} color={danger ? colors.danger : colors.muted} />
      <View style={common.flex}>
        <Text style={[styles.manageText, danger && styles.manageDanger]}>{text}</Text>
        {hint ? <Text style={common.rowMeta}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  // Fixed line boxes without Android's font padding, as in common.ts.
  const line = (fontSize: number, ratio = 1.35, margin?: { top?: number }) => ({
    fontSize,
    lineHeight: Math.round(fontSize * ratio),
    includeFontPadding: false,
    ...markRoom(fontSize, Math.round(fontSize * ratio), margin)
  });
  return {
    hero: { flexDirection: "row", alignItems: "center", gap: space.md },
    name: { color: c.text, ...line(type.size.title + 1), fontFamily: f.extraBold },
    // Wraps on narrow screens or with large text.
    pills: { flexDirection: "row", flexWrap: "wrap", gap: space.xs + 2 },
    pill: {
      flexGrow: 1,
      flexBasis: "21%",
      minHeight: 50,
      borderRadius: radius.lg,
      paddingHorizontal: space.xs,
      paddingVertical: space.xs + 2,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
      backgroundColor: c.accentSoft
    },
    pillText: { color: c.text, ...line(type.size.caption), fontFamily: f.bold, textAlign: "center" },
    note: { flexDirection: "row", gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.surfaceSoft },
    noteIcon: { marginTop: 1 },
    noteText: { flex: 1, color: c.subtle, ...line(type.size.label + 1), fontFamily: f.medium },
    // The total and its lines take the card's full width; Remind / Request with QR go on a row under
    // them (side by side, wrapping with large text), so they never squeeze the amount.
    netCard: { gap: space.md },
    netTexts: { alignSelf: "stretch" },
    netActions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    // Each fills its share of the row: side by side when both fit, full width each when they wrap.
    netAction: { flexGrow: 1 },
    net: { ...line(type.size.title, 1.4), fontFamily: f.extraBold },
    netMeta: { color: c.subtle, ...line(type.size.label, undefined, { top: 2 }), fontFamily: f.medium },
    // Leading dot or avatar at the top, level with the title (amount on the title line); the
    // call / text buttons stay centred on the row (rowButtons).
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    pressed: { opacity: 0.6 },
    dot: { width: 38, height: 38, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    late: { color: c.dangerText },
    lead: { width: 38 },
    value: { color: c.text, ...line(type.size.bodyLarge), fontFamily: f.bold },
    shrink: { flex: 1, minWidth: 0 },
    tagRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm },
    tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.round, marginTop: 2, backgroundColor: c.accentSoft },
    tagText: { color: c.subtle, ...line(type.size.caption), fontFamily: f.bold },
    // The icons line up with the amounts above.
    rowButtons: { flexDirection: "row", marginRight: -10, alignSelf: "center" },
    rowButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    manageRow: { minHeight: 48 },
    manageText: { color: c.text, ...line(type.size.body), fontFamily: f.semiBold },
    manageDanger: { color: c.dangerText },
    options: { gap: space.sm }
  };
});
