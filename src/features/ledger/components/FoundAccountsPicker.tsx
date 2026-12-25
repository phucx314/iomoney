import { Pressable, Text, View } from "react-native";
import { AccountChoice, AccountTextRead } from "../../../domain/accountText";
import { findBank } from "../../../domain/banks";
import { groupAccountNumber } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { ChipGroup, SecondaryButton, ShowMoreList, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { BankMark } from "./BankMark";
import { useSelectionStyles } from "./BulkActionsToolbar";

/** Rows shown at first, and added per "Show more". */
const PAGE = 5;
/** "No bank" in the bank choices: never a bank id. */
const NO_BANK = "-";

/**
 * The accounts found in a picture's text or copied text, when one does not clearly stand out: the
 * likely ones first, phone and card numbers behind "Show more". A number written without a clear
 * bank takes the bank picked above the list, or none.
 */
export function FoundAccountsPicker({
  read,
  from,
  bankId,
  onBankChange,
  onPick,
  onNone
}: {
  read: AccountTextRead;
  from: "picture" | "paste" | null;
  /** The bank for numbers without one; null: no bank. */
  bankId: string | null;
  onBankChange: (bankId: string | null) => void;
  onPick: (choice: AccountChoice) => void;
  onNone: () => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const likely = read.choices.filter((choice) => choice.likely).length;
  const needsBank = read.banks.length > 1 && read.choices.some((choice) => !choice.bankId);
  return (
    <View style={styles.stack}>
      <Text style={common.hint}>
        {from === "paste"
          ? t("The copied text has several accounts or banks. Choose the account to add.")
          : t("This picture has several accounts or banks. Choose the account to add.")}
      </Text>
      {needsBank ? (
        <View style={common.field}>
          <Text style={common.fieldLabel}>{t("Bank for a number without one")}</Text>
          <ChipGroup
            options={[...read.banks, NO_BANK]}
            value={bankId ?? NO_BANK}
            onChange={(id) => onBankChange(id === NO_BANK ? null : id)}
            label={(id) => (id === NO_BANK ? t("No bank") : findBank(id)?.shortName ?? id)}
          />
        </View>
      ) : null}
      <View style={styles.list}>
        <ShowMoreList
          items={read.choices}
          first={Math.min(likely > 0 ? likely : read.choices.length, PAGE)}
          step={PAGE}
          moreText={(count) => t("Show {{count}} more numbers", { count })}
          note={(hidden) => (hidden.every((choice) => !choice.likely) ? t("Less likely: phone, card or sender numbers.") : "")}
          renderItem={(choice) => <FoundAccountRow key={choice.accountNumber} choice={choice} bankId={choice.bankId ?? bankId} onPress={() => onPick(choice)} />}
        />
      </View>
      <SecondaryButton icon="edit" text={t("None of these, type it")} onPress={onNone} style={styles.stackButton} />
    </View>
  );
}

function FoundAccountRow({ choice, bankId, onPress }: { choice: AccountChoice; bankId: string | null; onPress: () => void }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const select = useSelectionStyles();
  const meta = [findBank(bankId)?.shortName ?? t("Bank not known"), choice.accountName].filter(Boolean).join(" · ");
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [select.option, styles.row, pressed && styles.pressed]} onPress={onPress}>
      <BankMark bankId={bankId} height={28} />
      <View style={styles.rowText}>
        <Text style={styles.number}>{groupAccountNumber(choice.accountNumber)}</Text>
        <Text style={common.rowMeta} numberOfLines={1}>
          {meta}
        </Text>
        <Text style={styles.context} numberOfLines={2}>
          {t("Found in: {{line}}", { line: choice.context })}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  return {
    stack: { gap: space.sm },
    list: { gap: space.sm },
    // Buttons flex in rows by default; in this column they size to their content.
    stackButton: { flex: 0, flexBasis: "auto" },
    row: { justifyContent: "flex-start", paddingVertical: space.sm },
    rowText: { flex: 1 },
    number: { color: c.text, fontSize: type.size.body, fontFamily: type.fontFamily.extraBold, letterSpacing: 0.5, includeFontPadding: false },
    context: { color: c.muted, fontSize: type.size.label, fontFamily: type.fontFamily.regular, includeFontPadding: false, ...markRoom(type.size.label, undefined, { top: 2 }) },
    pressed: { opacity: 0.75 }
  };
});
