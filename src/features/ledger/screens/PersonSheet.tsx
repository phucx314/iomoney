import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ContactSnapshot, netOwedBy, normalizePhone } from "../../../data/contactsRepository";
import { Counterparty, DebtSummary } from "../../../domain/types";
import { BottomSheetModal, CounterpartyIcon, DetailRow, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";
import { remindedAgo } from "./ReminderSheet";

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
};

/** One person: contact details, which number reminders go to, remind, merge. */
export function PersonSheet({ person, people, debts, contact, onClose, onLinkContact, onUnlinkContact, onChoosePhone, onRemind, onMerge }: PersonSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [choosingPhone, setChoosingPhone] = useState(false);
  const [merging, setMerging] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");

  useEffect(() => {
    setChoosingPhone(false);
    setMerging(false);
    setMergeTarget("");
  }, [person?.id]);

  if (!person) return null;
  const mine = debts.filter((debt) => debt.counterpartyId === person.id);
  const { net } = netOwedBy(mine);
  const others = people.filter((item) => item.id !== person.id);
  const phones = contact?.phones ?? [];
  const reminded = remindedAgo(person.lastRemindedAt);

  return (
    <BottomSheetModal visible title={person.name} onClose={onClose}>
      <View style={styles.head}>
        <CounterpartyIcon type={person.type} color={colors.accent} size={56} photoUri={person.avatarUri} name={person.name} />
        <View style={common.flex}>
          <Text style={common.rowTitle}>{net > 0 ? `Owes you ${formatVnd(net)}` : net < 0 ? `You owe ${formatVnd(-net)}` : "All settled"}</Text>
          <Text style={common.rowMeta}>
            {mine.length} debt{mine.length === 1 ? "" : "s"}
            {reminded ? ` · ${reminded}` : ""}
          </Text>
        </View>
      </View>

      <DetailRow label="Phone" value={person.phone || "None"} />
      {person.email ? <DetailRow label="Email" value={person.email} /> : null}
      <DetailRow label="Contact" value={person.contactId ? "Linked" : "Not linked"} />

      {phones.length >= 2 ? (
        choosingPhone ? (
          <SelectButton
            title="Number for messages"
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
          <ActionOption icon="edit" text={`Number for messages: ${person.phone || "none"} (change)`} onPress={() => setChoosingPhone(true)} />
        )
      ) : null}

      {net > 0 ? <ActionOption icon="bell" text="Remind to pay" onPress={() => onRemind(person)} /> : null}
      <ActionOption icon="people" text={person.contactId ? "Link a different contact" : "Choose from contacts"} onPress={() => onLinkContact(person)} />
      {person.contactId ? <ActionOption icon="close" text="Unlink contact" onPress={() => onUnlinkContact(person)} /> : null}

      {others.length > 0 ? (
        merging ? (
          <View style={styles.merge}>
            <SelectButton
              title={`Merge ${person.name} into`}
              options={["", ...others.map((item) => String(item.id))]}
              value={mergeTarget}
              onChange={setMergeTarget}
              label={(id) => (id ? others.find((item) => String(item.id) === id)?.name ?? "" : "Choose a person")}
            />
            <Text style={common.hint}>Their debts move to that person and {person.name} goes to Trash. You can undo it.</Text>
            <SecondaryButton
              icon="check"
              text="Merge"
              disabled={!mergeTarget}
              onPress={() => {
                const target = others.find((item) => String(item.id) === mergeTarget);
                if (target) onMerge(person, target);
              }}
            />
          </View>
        ) : (
          <ActionOption icon="swap" text="Merge with another person" onPress={() => setMerging(true)} />
        )
      ) : null}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => ({
  head: { flexDirection: "row", alignItems: "center", gap: t.space.md, marginBottom: t.space.md },
  merge: { gap: t.space.sm, marginTop: t.space.sm }
}));
