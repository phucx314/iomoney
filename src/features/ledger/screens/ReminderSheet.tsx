import * as Clipboard from "expo-clipboard";
import * as SMS from "expo-sms";
import { useEffect, useState } from "react";
import { Share, Text, TextInput, View } from "react-native";
import { getReminderTemplate, netOwedBy, renderReminder } from "../../../data/contactsRepository";
import { Counterparty, DebtSummary } from "../../../domain/types";
import { BottomSheetModal, Field, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";

type ReminderSheetProps = {
  person: Counterparty | null;
  debts: DebtSummary[];
  onClose: () => void;
  /** After the SMS app opened / the message was shared or copied. */
  onReminded: (person: Counterparty) => void;
  onPickPhoneFromContacts: (person: Counterparty) => void;
  onSavePhone: (person: Counterparty, phone: string) => Promise<void>;
  notify: (message: string) => void;
};

/**
 * Preview of a friendly "please pay me back" message. The SMS app opens with it filled in
 * and the user sends it themselves; it can also go through any other app (Zalo,
 * Messenger...) or be copied.
 */
export function ReminderSheet({ person, debts, onClose, onReminded, onPickPhoneFromContacts, onSavePhone, notify }: ReminderSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [message, setMessage] = useState("");
  const [smsAvailable, setSmsAvailable] = useState(false);
  const [addingPhone, setAddingPhone] = useState(false);
  const [enteringPhone, setEnteringPhone] = useState(false);
  const [phoneText, setPhoneText] = useState("");

  useEffect(() => {
    if (!person) return;
    setAddingPhone(false);
    setEnteringPhone(false);
    setPhoneText("");
    getReminderTemplate()
      .then((template) => setMessage(renderReminder(template, person.name, debts)))
      .catch(() => setMessage(""));
    SMS.isAvailableAsync()
      .then(setSmsAvailable)
      .catch(() => setSmsAvailable(false));
  }, [person?.id]);

  if (!person) return null;
  const { net } = netOwedBy(debts);

  const sendSms = async () => {
    try {
      await SMS.sendSMSAsync([person.phone], message);
      onReminded(person);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Cannot open the SMS app");
    }
  };
  const shareElsewhere = async () => {
    const result = await Share.share({ message });
    if (result.action === Share.sharedAction) onReminded(person);
  };
  const copy = async () => {
    await Clipboard.setStringAsync(message);
    notify("Message copied.");
    onReminded(person);
  };

  return (
    <BottomSheetModal visible title={`Remind ${person.name}`} onClose={onClose}>
      <Text style={common.rowMeta}>
        {person.phone ? `To ${person.phone}` : "No phone number yet"} · owes you {formatVnd(net)}
      </Text>
      <TextInput
        value={message}
        onChangeText={setMessage}
        multiline
        style={styles.message}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel="Reminder message"
      />
      {person.phone && smsAvailable ? (
        <PrimaryButton icon="bell" text="Send SMS" onPress={sendSms} />
      ) : !person.phone ? (
        addingPhone ? (
          enteringPhone ? (
            <>
              <Field label="Phone number" value={phoneText} onChangeText={setPhoneText} keyboardType="phone-pad" />
              <PrimaryButton
                icon="check"
                text="Save number"
                disabled={phoneText.replace(/\D/g, "").length < 8}
                onPress={async () => {
                  await onSavePhone(person, phoneText);
                  setAddingPhone(false);
                }}
              />
            </>
          ) : (
            <>
              <ActionOption icon="people" text="Choose from contacts" onPress={() => onPickPhoneFromContacts(person)} />
              <ActionOption icon="edit" text="Enter number" onPress={() => setEnteringPhone(true)} />
            </>
          )
        ) : (
          <PrimaryButton icon="add" text="Add phone number" onPress={() => setAddingPhone(true)} />
        )
      ) : null}
      <View style={[common.buttonRow, styles.gap]}>
        <View style={common.flex}>
          <SecondaryButton icon="share" text="Other app" onPress={shareElsewhere} />
        </View>
        <View style={common.flex}>
          <SecondaryButton icon="copy" text="Copy" onPress={copy} />
        </View>
      </View>
      <Text style={common.hint}>Nothing is sent until you press send in the app that opens.</Text>
    </BottomSheetModal>
  );
}

/** "Reminded 3 days ago", or null when never reminded. */
export function remindedAgo(iso: string | null | undefined) {
  if (!iso) return null;
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "Reminded today";
  if (days === 1) return "Reminded yesterday";
  return `Reminded ${days} days ago`;
}

const useStyles = makeStyles((t) => ({
  message: {
    minHeight: 150,
    textAlignVertical: "top",
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surfaceSoft,
    padding: t.space.md,
    marginVertical: t.space.md,
    color: t.colors.text,
    fontSize: t.typography.size.body,
    fontFamily: t.typography.fontFamily.medium,
    lineHeight: 20
  },
  gap: { marginTop: t.space.sm }
}));
