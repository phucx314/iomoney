import { useEffect, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { copyAccountNumber, shareQrCard, shareQrImage } from "../../../application/paymentQr";
import { findBank } from "../../../domain/banks";
import { PaymentQrCode } from "../../../domain/types";
import { hasPaymentQr } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, IconButton, PillButton, PrimaryButton, SecondaryButton, ShowMoreList, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { BankMark } from "./BankMark";
import { BankQrCard } from "./BankQrCard";
import { PaymentQrSheet, SaveQr } from "./PaymentQrSheet";
import { QrCode } from "./QrCode";

/** Codes shown before "show more": in a person's list, and when choosing an account to pay. */
const FIRST_CODES = 3;
const FIRST_ACCOUNTS = 5;

/** "Techcombank", "MoMo", the label the user gave, or just "Payment QR". */
export function paymentQrTitle(code: PaymentQrCode) {
  return findBank(code.bankId)?.shortName || code.label || (hasPaymentQr(code) ? t("Payment QR") : t("Account"));
}

/**
 * A person's payment QR codes and typed accounts. Tapping a QR opens it full screen, big enough to
 * scan from another phone, with copy and share; an account without one can be copied. With `onSave` etc. the list can also add, edit, reorder and delete
 * (contact page).
 */
export function PaymentQrList({
  codes,
  personName,
  holderName,
  onSave,
  onReadAgain,
  onMove,
  onDelete
}: {
  codes: PaymentQrCode[];
  personName: string;
  /** The plain contact name, see PaymentQrSheet. */
  holderName?: string;
  onSave?: SaveQr;
  /** Scan an old image again; false when it still cannot be read. */
  onReadAgain?: (code: PaymentQrCode) => Promise<boolean>;
  onMove?: (code: PaymentQrCode, step: -1 | 1) => void;
  onDelete?: (code: PaymentQrCode) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [openId, setOpenId] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ code: PaymentQrCode | null } | null>(null);
  const [shown, setShown] = useState(FIRST_CODES);
  const manage = Boolean(onSave);
  // A new code goes to the end of the list: make sure it is seen.
  const save: SaveQr = async (draft, code, replaceTyped) => {
    const result = onSave ? await onSave(draft, code, replaceTyped) : "error";
    if (result === "ok" && !code && codes.length >= FIRST_CODES) setShown(codes.length + 1);
    return result;
  };
  const open = codes.find((code) => code.id === openId) ?? null;

  return (
    <View>
      <Text style={common.fieldLabel}>{t("Accounts and payment QR")}</Text>
      {codes.length === 0 ? <Text style={[common.hint, styles.emptyHint]}>{manage ? t("Add their bank account or QR to pay them back quickly.") : t("No account or QR yet.")}</Text> : null}
      <ShowMoreList
        items={codes}
        first={FIRST_CODES}
        shown={shown}
        onShownChange={setShown}
        moreText={(count) => t("Show {{count}} more QR codes", { count })}
        renderItem={(code, index, last) => {
          const bank = findBank(code.bankId);
          const details = [code.accountNumber, code.accountName].filter(Boolean).join(" · ");
          return (
            <View key={code.id} style={[common.rowsCardRow, !last && common.rowDivider]}>
              <View style={styles.itemTop}>
                <Pressable
                  accessibilityRole={hasPaymentQr(code) ? "button" : undefined}
                  accessibilityLabel={hasPaymentQr(code) ? t("Show QR: {{name}}", { name: paymentQrTitle(code) }) : undefined}
                  disabled={!hasPaymentQr(code)}
                  onPress={() => setOpenId(code.id)}
                  style={styles.itemMain}
                >
                  <View style={[styles.thumbFrame, bank ? { borderColor: bank.color } : null]}>
                    {code.payload ? (
                      <QrCode value={code.payload} size={54} />
                    ) : code.imageUri ? (
                      <Image source={{ uri: code.imageUri }} style={styles.thumb} resizeMode="contain" />
                    ) : (
                      <BankMark bankId={code.bankId} height={24} />
                    )}
                  </View>
                  <View style={common.flex}>
                    <View style={styles.bankHead}>
                      <BankMark bankId={code.bankId} height={20} />
                      <Text style={[common.rowTitle, common.flex]} numberOfLines={1}>
                        {paymentQrTitle(code)}
                      </Text>
                    </View>
                    {details ? (
                      <Text style={common.rowMeta} numberOfLines={2}>
                        {details}
                      </Text>
                    ) : null}
                    {bank && code.label && code.label !== bank.shortName ? (
                      <Text style={common.rowMeta} numberOfLines={1}>
                        {code.label}
                      </Text>
                    ) : null}
                    {code.source === "typed" ? <Text style={common.rowMeta}>{code.payload ? t("Typed by hand.") : t("Typed by hand, no QR.")}</Text> : null}
                    {code.imageUri && !code.payload ? <Text style={common.rowMeta}>{code.unreadable ? t("Saved as a picture: add it again to copy the account.") : t("Saved as a picture.")}</Text> : null}
                  </View>
                </Pressable>
              </View>
              <View style={[styles.tools, !manage && styles.toolsIndent]}>
                <CopyAccountPill accountNumber={code.accountNumber} />
                {manage ? (
                  <View style={styles.manage}>
                    {index > 0 ? <IconButton icon="chevron-up" size={15} label={t("Move up")} onPress={() => onMove?.(code, -1)} /> : null}
                    {code.payload || code.source === "typed" ? <IconButton icon="edit" size={15} label={code.source === "typed" ? t("Edit account") : t("Edit QR details")} onPress={() => setSheet({ code })} /> : null}
                    <IconButton icon="trash" size={15} color={colors.danger} label={hasPaymentQr(code) ? t("Delete QR code") : t("Delete account")} onPress={() => onDelete?.(code)} />
                  </View>
                ) : null}
              </View>
            </View>
          );
        }}
      />
      {manage ? <SecondaryButton icon="add" text={t("Add account or QR")} onPress={() => setSheet({ code: null })} style={styles.stackButton} /> : null}
      <PaymentQrViewer code={open} personName={personName} onClose={() => setOpenId(null)} onReadAgain={onReadAgain} />
      {onSave ? <PaymentQrSheet visible={Boolean(sheet)} personName={personName} holderName={holderName ?? ""} code={sheet?.code ?? null} onClose={() => setSheet(null)} onSave={save} /> : null}
    </View>
  );
}

/** "Copied" for a moment after a copy. */
function useCopied() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async (accountNumber: string) => {
    await copyAccountNumber(accountNumber).catch(() => undefined);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2500);
  };
  return { copied, copy };
}

function CopyAccountPill({ accountNumber }: { accountNumber: string }) {
  const { copied, copy } = useCopied();
  if (!accountNumber) return null;
  return <PillButton icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account")} onPress={() => copy(accountNumber)} />;
}

/** Full-screen QR: the card, big and plain enough for another phone or a bank app to scan. */
export function PaymentQrViewer({
  code,
  personName,
  onClose,
  onReadAgain
}: {
  code: PaymentQrCode | null;
  personName: string;
  onClose: () => void;
  onReadAgain?: (code: PaymentQrCode) => Promise<boolean>;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const { width } = useWindowDimensions();
  const card = useRef<View>(null);
  const { copied, copy } = useCopied();
  const [message, setMessage] = useState("");

  useEffect(() => setMessage(""), [code?.id]);

  const share = async () => {
    if (!code) return;
    try {
      const title = [personName, paymentQrTitle(code)].join(" · ");
      await (code.payload ? shareQrCard(card, title) : shareQrImage(code.imageUri, title));
    } catch {
      setMessage(t("Could not share the QR code."));
    }
  };

  return (
    <Modal visible={Boolean(code)} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.viewer, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.viewerHead}>
          <View style={styles.viewerTitles}>
            <Text style={styles.viewerName} numberOfLines={1}>
              {personName}
            </Text>
            {code ? (
              <Text style={styles.viewerLabel} numberOfLines={1}>
                {[paymentQrTitle(code), code.label].filter((item, index, list) => item && list.indexOf(item) === index).join(" · ")}
              </Text>
            ) : null}
          </View>
          <IconButton icon="close" label={t("Close")} onPress={onClose} bordered />
        </View>
        {code?.payload ? (
          <ScrollView contentContainerStyle={styles.cardArea}>
            {/* This view is captured as the shared picture. */}
            <BankQrCard
              ref={card}
              bank={findBank(code.bankId)}
              payload={code.payload}
              accountNumber={code.accountNumber}
              accountName={code.accountName}
              label={code.label}
              size={Math.min(width - space.lg * 2, 380)}
            />
          </ScrollView>
        ) : null}
        {code?.imageUri && !code.payload ? <Image source={{ uri: code.imageUri }} style={styles.viewerImage} resizeMode="contain" /> : null}
        {message ? <Text style={styles.viewerHint}>{message}</Text> : null}
        <View style={styles.viewerActions}>
          <Icon name="info" size={14} color={colors.muted} />
          <Text style={styles.viewerHint}>
            {code && !code.payload
              ? t("This QR is an old picture. Add it again to copy its account number.")
              : code?.source === "typed"
                ? t("Made from a typed account number: check the recipient's name before sending money.")
                : t("Turn your screen brightness up if the scan fails.")}
          </Text>
        </View>
        {code && !code.payload && onReadAgain ? (
          <SecondaryButton
            icon="refresh"
            text={t("Read this picture again")}
            style={styles.stackButton}
            onPress={async () => setMessage((await onReadAgain(code)) ? "" : t("No single payment QR could be read in this picture."))}
          />
        ) : null}
        {code?.accountNumber ? (
          <SecondaryButton icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account number")} style={styles.stackButton} onPress={() => copy(code.accountNumber)} />
        ) : null}
        {code ? <PrimaryButton icon="share" text={t("Share or save")} onPress={share} style={styles.stackButton} /> : null}
      </View>
    </Modal>
  );
}

/**
 * Pay someone back by transfer: their accounts, each with copy and show QR. With one account the
 * number is copied as soon as it opens.
 */
export function PayAccountSheet({ target, onClose }: { target: { personName: string; codes: PaymentQrCode[] } | null; onClose: () => void }) {
  const common = useCommonStyles();
  const styles = useStyles();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [open, setOpen] = useState<PaymentQrCode | null>(null);

  useEffect(() => {
    setCopiedId(null);
    setOpen(null);
    const accounts = target?.codes.filter((code) => code.accountNumber) ?? [];
    if (accounts.length !== 1) return;
    copyAccountNumber(accounts[0].accountNumber)
      .then(() => setCopiedId(accounts[0].id))
      .catch(() => undefined);
  }, [target]);

  if (!target) return null;
  return (
    <BottomSheetModal visible title={t("Pay {{name}}", { name: target.personName })} onClose={onClose}>
      <View>
        <ShowMoreList
          items={target.codes}
          first={FIRST_ACCOUNTS}
          moreText={(count) => t("Show {{count}} more accounts", { count })}
          renderItem={(code, index, last) => {
            const copied = copiedId === code.id;
            return (
              <View key={code.id} style={[common.rowsCardRow, index === 0 && styles.accountFirst, !last && common.rowDivider]}>
                <View style={[styles.bankHead, styles.accountHead]}>
                  <BankMark bankId={code.bankId} height={26} />
                  <Text style={[common.rowTitle, common.flex]}>{paymentQrTitle(code)}</Text>
                </View>
                {code.accountNumber ? (
                  <Text style={styles.accountNumber} selectable>
                    {code.accountNumber}
                  </Text>
                ) : null}
                {code.accountName ? <Text style={common.rowMeta}>{code.accountName}</Text> : null}
                <View style={[common.buttonRow, styles.accountActions]}>
                  {code.accountNumber ? (
                    <View style={common.flex}>
                      <PrimaryButton
                        icon={copied ? "check" : "copy"}
                        text={copied ? t("Copied") : t("Copy account")}
                        onPress={() => {
                          copyAccountNumber(code.accountNumber)
                            .then(() => setCopiedId(code.id))
                            .catch(() => undefined);
                        }}
                      />
                    </View>
                  ) : null}
                  {hasPaymentQr(code) ? (
                    <View style={common.flex}>
                      <SecondaryButton icon="grid" text={t("Show QR")} onPress={() => setOpen(code)} />
                    </View>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
      </View>
      <PaymentQrViewer code={open} personName={target.personName} onClose={() => setOpen(null)} />
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    emptyHint: { marginBottom: space.md },
    bankHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
    itemTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
    itemMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md },
    thumbFrame: {
      width: 58,
      height: 58,
      borderRadius: radius.md,
      borderWidth: 2,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center"
    },
    thumb: { width: 52, height: 52 },
    // Wraps on narrow screens, so the buttons never cover each other.
    tools: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.xs, marginTop: space.xs },
    toolsIndent: { marginLeft: 58 + space.md },
    manage: { flexDirection: "row", gap: 2, marginLeft: "auto" },
    // Buttons flex in rows by default; in this column they size to their content.
    stackButton: { flex: 0, flexBasis: "auto" },
    viewer: { flex: 1, backgroundColor: c.background, paddingHorizontal: space.lg, gap: space.md },
    viewerHead: { flexDirection: "row", alignItems: "center", gap: space.md },
    viewerTitles: { flex: 1 },
    viewerName: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold },
    viewerLabel: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium },
    viewerImage: { flex: 1, width: "100%", borderRadius: radius.lg, backgroundColor: c.surfaceRaised },
    cardArea: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
    viewerActions: { flexDirection: "row", alignItems: "center", gap: space.xs, justifyContent: "center" },
    viewerHint: { flexShrink: 1, color: c.muted, fontSize: type.size.caption, fontFamily: f.medium, textAlign: "center" },
    accountFirst: { paddingTop: 0 },
    accountHead: { marginBottom: space.xs },
    accountNumber: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold, marginTop: 2 },
    accountActions: { marginTop: space.sm }
  };
});
