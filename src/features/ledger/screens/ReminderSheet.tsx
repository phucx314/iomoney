import * as Clipboard from "expo-clipboard";
import * as SMS from "expo-sms";
import { useEffect, useState } from "react";
import { Share, Text, TextInput, View } from "react-native";
import { getReminderTemplate, netOwedBy, renderReminder } from "../../../data/contactsRepository";
import { Counterparty, DebtSummary } from "../../../domain/types";
import { BottomSheetModal, Field, FocusFrame, PrimaryButton, SecondaryButton, useCommonStyles, useFieldFocus } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { ActionOption } from "../components/BulkActionsToolbar";
import { t } from "../../../i18n";

type ReminderSheetProps = {
  person: Counterparty | null;
  /** The person's name as shown in lists ("Minh · …286" when two people share the name). */
  displayName?: string;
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
export function ReminderSheet({ person, displayName, debts, onClose, onReminded, onPickPhoneFromContacts, onSavePhone, notify }: ReminderSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const messageFocus = useFieldFocus();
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
  // `debts` are all of this person's debts, so this is the real net (see canRemind).
  const { net } = netOwedBy(debts);
  const name = displayName ?? person.name;
  if (net <= 0) {
    // Nothing to ask for: they do not owe the user more than the user owes them.
    return (
      <BottomSheetModal visible title={t("Remind {{name}}", { name })} onClose={onClose}>
        <Text style={common.body}>
          {net < 0
            ? t("You owe {{name}} {{amount}} overall, so there is nothing to remind them about.", { name, amount: formatVnd(-net) })
            : t("{{name}} does not owe you anything right now.", { name })}
        </Text>
        <SecondaryButton icon="close" text={t("Close")} onPress={onClose} />
      </BottomSheetModal>
    );
  }

  const sendSms = async () => {
    try {
      await SMS.sendSMSAsync([person.phone], message);
      onReminded(person);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot open the SMS app"));
    }
  };
  const shareElsewhere = async () => {
    const result = await Share.share({ message });
    if (result.action === Share.sharedAction) onReminded(person);
  };
  const copy = async () => {
    await Clipboard.setStringAsync(message);
    notify(t("Message copied."));
    onReminded(person);
  };

  return (
    <BottomSheetModal visible title={t("Remind {{name}}", { name })} onClose={onClose}>
      <Text style={common.rowMeta}>
        {person.phone ? t("To {{phone}}", { phone: person.phone }) : t("No phone number yet")} · {t("owes you {{amount}}", { amount: formatVnd(net) })}
      </Text>
      <FocusFrame tone={messageFocus.tone} radius={theme.radius.lg}>
        <TextInput
          value={message}
          onChangeText={setMessage}
          onFocus={messageFocus.onFocus}
          onBlur={messageFocus.onBlur}
          multiline
          style={[styles.message, messageFocus.box(colors.surfaceSoft)]}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={t("Reminder message")}
        />
      </FocusFrame>
      {person.phone && smsAvailable ? (
        <PrimaryButton icon="bell" text={t("Send SMS")} onPress={sendSms} />
      ) : !person.phone ? (
        addingPhone ? (
          enteringPhone ? (
            <>
              <Field label={t("Phone number")} value={phoneText} onChangeText={setPhoneText} keyboardType="phone-pad" />
              <PrimaryButton
                icon="check"
                text={t("Save number")}
                disabled={phoneText.replace(/\D/g, "").length < 8}
                onPress={async () => {
                  await onSavePhone(person, phoneText);
                  setAddingPhone(false);
                }}
              />
            </>
          ) : (
            <>
              <ActionOption icon="people" text={t("Choose from contacts")} onPress={() => onPickPhoneFromContacts(person)} />
              <ActionOption icon="edit" text={t("Enter number")} onPress={() => setEnteringPhone(true)} />
            </>
          )
        ) : (
          <PrimaryButton icon="add" text={t("Add phone number")} onPress={() => setAddingPhone(true)} />
        )
      ) : null}
      <View style={[common.buttonRow, styles.gap]}>
        <View style={common.flex}>
          <SecondaryButton icon="share" text={t("Other app")} onPress={shareElsewhere} />
        </View>
        <View style={common.flex}>
          <SecondaryButton icon="copy" text={t("Copy")} onPress={copy} />
        </View>
      </View>
      <Text style={common.hint}>{t("Nothing is sent until you press send in the app that opens.")}</Text>
    </BottomSheetModal>
  );
}

/** "Reminded 3 days ago", or null when never reminded. */
export function remindedAgo(iso: string | null | undefined) {
  if (!iso) return null;
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return t("Reminded today");
  if (days === 1) return t("Reminded yesterday");
  return t("Reminded {{count}} days ago", { count: days });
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
