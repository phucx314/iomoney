import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ContactSnapshot, nameDisambiguators, netOwedBy, normalizePhone, personLabel } from "../../../data/contactsRepository";
import { Counterparty, DebtSummary, PaymentQrCode } from "../../../domain/types";
import { BottomSheetModal, CounterpartyIcon, DetailRow, Field, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { PaymentQrList } from "../components/PaymentQr";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";
import { remindedAgo } from "./ReminderSheet";
import { t } from "../../../i18n";

type PersonSheetProps = {
  person: Counterparty | null;
  people: Counterparty[];
  debts: DebtSummary[];
  /** Fresh details of the linked contact (read when the sheet opens), or null if gone / unlinked. */
  contact: ContactSnapshot | null;
  onClose: () => void;
  onLinkContact: (person: Counterparty) => void;
  onUnlinkContact: (person: Counterparty) => void;
  onChoosePhone: (person: Counterparty, phone: string) => void;
  onRemind: (person: Counterparty) => void;
  onMerge: (from: Counterparty, into: Counterparty) => void;
  onSaveEmail: (person: Counterparty, email: string) => void;
  /** This person's payment QR codes, in order. */
  qrCodes: PaymentQrCode[];
  onAddQr: (person: Counterparty, source: "library" | "camera") => void;
  onRenameQr: (code: PaymentQrCode, label: string) => void;
  onMoveQr: (code: PaymentQrCode, step: -1 | 1) => void;
  onDeleteQr: (code: PaymentQrCode) => void;
};

/** One person: contact details, which number reminders go to, remind, merge. */
export function PersonSheet({
  person,
  people,
  debts,
  contact,
  onClose,
  onLinkContact,
  onUnlinkContact,
  onChoosePhone,
  onRemind,
  onMerge,
  onSaveEmail,
  qrCodes,
  onAddQr,
  onRenameQr,
  onMoveQr,
  onDeleteQr
}: PersonSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [choosingPhone, setChoosingPhone] = useState(false);
  const [merging, setMerging] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailText, setEmailText] = useState("");

  useEffect(() => {
    setChoosingPhone(false);
    setMerging(false);
    setMergeTarget("");
    setEditingEmail(false);
  }, [person?.id]);

  if (!person) return null;
  const mine = debts.filter((debt) => debt.counterpartyId === person.id);
  const { net } = netOwedBy(mine);
  const others = people.filter((item) => item.id !== person.id);
  // Two people called Minh read "Minh · …286" / "Minh · …517" in the title and the merge picker.
  const extras = nameDisambiguators(people);
  const label = (item: Counterparty) => personLabel(item, extras);
  const phones = contact?.phones ?? [];
  const reminded = remindedAgo(person.lastRemindedAt);

  return (
    <BottomSheetModal visible title={label(person)} onClose={onClose}>
      <View style={styles.head}>
        <CounterpartyIcon type={person.type} color={colors.accent} size={56} photoUri={person.avatarUri} name={person.name} />
        <View style={common.flex}>
          <Text style={common.rowTitle}>{net > 0 ? t("Owes you {{amount}}", { amount: formatVnd(net) }) : net < 0 ? t("You owe {{amount}}", { amount: formatVnd(-net) }) : t("All settled")}</Text>
          <Text style={common.rowMeta}>
            {t("{{count}} debts", { count: mine.length })}
            {reminded ? ` · ${reminded}` : ""}
          </Text>
        </View>
      </View>

      <DetailRow label={t("Phone")} value={person.phone || t("None")} />
      {editingEmail ? (
        <View style={styles.merge}>
          <Field label={t("Email")} value={emailText} onChangeText={setEmailText} keyboardType="email-address" />
          <SecondaryButton
            icon="check"
            text={t("Save email")}
            onPress={() => {
              onSaveEmail(person, emailText);
              setEditingEmail(false);
            }}
          />
        </View>
      ) : (
        <ActionOption
          icon="edit"
          text={person.email ? t("Email: {{email}} (change)", { email: person.email }) : t("Add email")}
          onPress={() => {
            setEmailText(person.email);
            setEditingEmail(true);
          }}
        />
      )}
      {(person.otherEmails ?? []).length > 0 ? <DetailRow label={t("Other emails")} value={(person.otherEmails ?? []).join(", ")} /> : null}
      <DetailRow label={t("Contact")} value={person.contactId ? t("Linked") : t("Not linked")} />

      {phones.length >= 2 ? (
        choosingPhone ? (
          <SelectButton
            title={t("Number for messages")}
            options={phones.map((phone) => phone.number)}
            value={phones.find((phone) => normalizePhone(phone.number) === normalizePhone(person.phone))?.number ?? phones[0].number}
            onChange={(phone) => {
              onChoosePhone(person, phone);
              setChoosingPhone(false);
            }}
            label={(number) => {
              const label = phones.find((phone) => phone.number === number)?.label;
              return label ? `${number} (${label})` : number;
            }}
          />
        ) : (
          <ActionOption icon="edit" text={t("Number for messages: {{phone}} (change)", { phone: person.phone || t("none") })} onPress={() => setChoosingPhone(true)} />
        )
      ) : null}

      <PaymentQrList
        codes={qrCodes}
        personName={label(person)}
        onAdd={(source) => onAddQr(person, source)}
        onRename={onRenameQr}
        onMove={onMoveQr}
        onDelete={onDeleteQr}
      />

      {net > 0 ? <ActionOption icon="bell" text={t("Remind to pay")} onPress={() => onRemind(person)} /> : null}
      <ActionOption icon="people" text={person.contactId ? t("Link a different contact") : t("Choose from contacts")} onPress={() => onLinkContact(person)} />
      {person.contactId ? <ActionOption icon="close" text={t("Unlink contact")} onPress={() => onUnlinkContact(person)} /> : null}

      {others.length > 0 ? (
        merging ? (
          <View style={styles.merge}>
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
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => ({
  head: { flexDirection: "row", alignItems: "center", gap: t.space.md, marginBottom: t.space.md },
  merge: { gap: t.space.sm, marginTop: t.space.sm }
}));
