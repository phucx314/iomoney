import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { canRequestInto, myAccountAsCode } from "../../../domain/requestQr";
import { MyAccount } from "../../../domain/types";
import { groupAccountNumber } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { BottomSheetModal, Card, EmptyState, Icon, IconButton, PrimaryButton, ScreenHeader, ScrollScreen, useCommonStyles } from "../../../shared/components";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { BankMark } from "../components/BankMark";
import { ActionOption } from "../components/BulkActionsToolbar";
import { PaymentQrViewer } from "../components/PaymentQr";
import { PaymentQrSheet, SaveQrResult } from "../components/PaymentQrSheet";
import { paymentQrLabel, paymentQrTitle } from "../components/paymentQrInfo";

/** Height of the bank's mark at the start of a row. */
const MARK_HEIGHT = 26;
/** Line box of the small tag text: roomy enough for Vietnamese tone marks. */
const TAG_LINE = 1.35;

type MyAccountsScreenProps = {
  accounts: MyAccount[];
  /** The profile name, offered as the holder of a new account whose QR names none. */
  displayName: string;
  /** Opened from a "Request with QR" button: the add sheet opens at once, and this says who the QR is for. */
  requestFor: string | null;
  onBack: () => void;
  onSave: (draft: PaymentQrDraft, account: MyAccount | null) => Promise<SaveQrResult>;
  onSetDefault: (account: MyAccount) => void;
  onDelete: (account: MyAccount) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/**
 * Settings > My receiving accounts: the user's own bank accounts, for QR codes that ask someone to
 * pay back (RequestQrSheet). Added like a person's account (scan, photo or typed), but kept in a
 * list of their own: nothing here goes into the contact book.
 */
export function MyAccountsScreen({ accounts, displayName, requestFor, onBack, onSave, onSetDefault, onDelete, scrollOffset, onScrollOffsetChange }: MyAccountsScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  /** The add sheet (null account) or the edit sheet; undefined when closed. */
  const [editing, setEditing] = useState<MyAccount | null | undefined>(undefined);
  const [chosen, setChosen] = useState<MyAccount | null>(null);
  const [shown, setShown] = useState<MyAccount | null>(null);

  useEffect(() => {
    if (requestFor !== null) setEditing(null);
  }, [requestFor]);

  const act = (run: () => void) => {
    setChosen(null);
    run();
  };

  return (
    <View style={common.content}>
      <ScreenHeader
        // Short enough beside the back and add buttons at 360dp; Settings names it in full.
        title={t("Receiving accounts")}
        subtitle={t("Yours, for people to pay you back into")}
        onBack={onBack}
        right={accounts.length > 0 ? <IconButton icon="add" size={18} bordered label={t("Add my account")} onPress={() => setEditing(null)} /> : undefined}
      />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        {requestFor !== null ? <Text style={[common.hint, styles.lead]}>{t("Add the account {{name}} should pay into. The QR opens after you save it.", { name: requestFor })}</Text> : null}
        {accounts.length === 0 ? (
          <Card>
            <EmptyState title={t("No receiving accounts yet")} text={t("Add your own bank account to show a QR with the amount owed, for people to scan and pay you back.")}>
              <PrimaryButton icon="add" text={t("Add my account")} onPress={() => setEditing(null)} />
            </EmptyState>
          </Card>
        ) : (
          <Card style={common.rowsCard}>
            {accounts.map((account, index) => {
              const code = myAccountAsCode(account);
              const label = paymentQrLabel(code);
              const meta = [account.accountNumber ? groupAccountNumber(account.accountNumber) : "", label].filter(Boolean).join(" · ");
              return (
                <Pressable
                  key={account.id}
                  accessibilityRole="button"
                  accessibilityLabel={[paymentQrTitle(code), account.accountName, account.accountNumber, account.isDefault ? t("Default") : ""].filter(Boolean).join(", ")}
                  accessibilityHint={t("Show, edit or delete")}
                  style={({ pressed }) => [common.rowsCardRow, styles.row, index < accounts.length - 1 && common.rowDivider, pressed && styles.pressed]}
                  onPress={() => setChosen(account)}
                >
                  <BankMark bankId={account.bankId} height={MARK_HEIGHT} />
                  <View style={common.flex}>
                    <Text style={common.rowTitle} numberOfLines={1}>
                      {account.accountName || paymentQrTitle(code)}
                    </Text>
                    {meta ? (
                      <Text style={common.rowMeta} numberOfLines={1}>
                        {meta}
                      </Text>
                    ) : null}
                    {account.isDefault || !canRequestInto(account) ? (
                      <View style={styles.tagRow}>
                        {account.isDefault ? (
                          <View style={styles.tag}>
                            <Text style={styles.tagText}>{t("Default")}</Text>
                          </View>
                        ) : null}
                        {!canRequestInto(account) ? <Text style={common.rowMeta}>{t("No QR: can only be copied")}</Text> : null}
                      </View>
                    ) : null}
                  </View>
                  <Icon name="more-vertical" size={18} color={colors.muted} />
                </Pressable>
              );
            })}
          </Card>
        )}
        <View style={styles.note}>
          <Icon name="info" size={14} color={colors.muted} />
          <Text style={[common.hint, common.flex]}>{t("Only for receiving money. These accounts are not added to your contacts, and never leave this phone except in a QR you share.")}</Text>
        </View>
      </ScrollScreen>

      <BottomSheetModal visible={Boolean(chosen)} title={chosen ? chosen.accountName || paymentQrTitle(myAccountAsCode(chosen)) : ""} onClose={() => setChosen(null)}>
        {chosen ? (
          <>
            {chosen.payload ? <ActionOption icon="qr" text={t("Show QR")} onPress={() => act(() => setShown(chosen))} /> : null}
            <ActionOption icon="edit" text={t("Edit")} onPress={() => act(() => setEditing(chosen))} />
            {!chosen.isDefault ? <ActionOption icon="star" text={t("Use as default")} onPress={() => act(() => onSetDefault(chosen))} /> : null}
            <ActionOption icon="trash" text={t("Delete")} destructive onPress={() => act(() => onDelete(chosen))} />
          </>
        ) : null}
      </BottomSheetModal>

      <PaymentQrSheet
        visible={editing !== undefined}
        own
        personName={displayName}
        holderName={displayName}
        code={editing ? myAccountAsCode(editing) : null}
        onClose={() => setEditing(undefined)}
        onSave={(draft) => onSave(draft, editing ?? null)}
      />
      <PaymentQrViewer code={shown ? myAccountAsCode(shown) : null} personName={t("Me")} onClose={() => setShown(null)} />
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    lead: { marginBottom: space.sm },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    pressed: { opacity: PRESSED_OPACITY },
    tagRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm, marginTop: space.xxs },
    tag: { paddingHorizontal: space.sm, borderRadius: radius.round, backgroundColor: c.accentSoft },
    tagText: { color: c.accent, fontSize: type.size.caption, lineHeight: Math.round(type.size.caption * TAG_LINE), fontFamily: f.bold },
    note: { flexDirection: "row", alignItems: "flex-start", gap: space.xs, marginTop: space.md }
  };
});
