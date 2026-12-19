import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Image, Linking, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { installedApps } from "../../../application/appLauncher";
import { canSaveToGallery } from "../../../application/gallery";
import { copyAccountNumber, shareQrCard, shareQrImage } from "../../../application/paymentQr";
import { BankApp } from "../../../domain/bankApps";
import { findBank } from "../../../domain/banks";
import { accountToCopy, firstShown } from "../../../domain/paymentQrUsage";
import { PaymentQrCode, PaymentQrUsage } from "../../../domain/types";
import { hasPaymentQr, quickPayAccount } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, IconButton, PillButton, PrimaryButton, SecondaryButton, SectionHeader, ShowMoreList, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { HINT_LINE } from "../../../shared/ui/common";
import { AccountActionsSheet, AccountCards } from "./AccountCards";
import { BankAppRow } from "./BankAppButtons";
import { BankMark } from "./BankMark";
import { BankQrCard } from "./BankQrCard";
import { paymentQrLabel, paymentQrNote, paymentQrTitle, paymentQrUsageText, useCopied } from "./paymentQrInfo";
import { PaymentQrSheet, SaveQr } from "./PaymentQrSheet";
import { QrCode } from "./QrCode";
import { galleryProblemText, useSaveQrImage } from "./SaveQrImage";

/** Codes shown before "show more": in a person's list, and when choosing an account to pay. */
const FIRST_CODES = 3;
const FIRST_ACCOUNTS = 5;

/** For the contact page's own buttons. */
export type PaymentQrListHandle = {
  /** Add an account or QR. */
  add: () => void;
  /** The only QR, or a choice of accounts. */
  showQr: () => void;
};

type PaymentQrListProps = {
  codes: PaymentQrCode[];
  personName: string;
  /** The plain contact name, see PaymentQrSheet. */
  holderName?: string;
  onSave?: SaveQr;
  /** Scan an old image again; false when it still cannot be read. */
  onReadAgain?: (code: PaymentQrCode) => Promise<boolean>;
  onMove?: (code: PaymentQrCode, step: -1 | 1) => void;
  /** Mark as often used, normal, or no longer used. */
  onUsage?: (code: PaymentQrCode, usage: PaymentQrUsage) => void;
  onDelete?: (code: PaymentQrCode) => void;
  /** Pay by QR with an amount and note (QuickPaySheet): tapping an account a QR can be made for. */
  onPay?: (code: PaymentQrCode) => void;
  /** Without `onSave` (the settle sheet): each account's banking-app buttons, see BankAppRow. */
  onOpenApp?: (code: PaymentQrCode, app: BankApp) => void;
  bankApps?: string[];
  onBankAppsChange?: (ids: string[]) => void;
};

/**
 * A person's payment QR codes and typed accounts. Tapping a QR opens it full screen, big enough to
 * scan from another phone, with copy and share; an account without one can be copied. With
 * `onSave` etc. (contact page) it is a section of bank cards that can also be added to, edited,
 * reordered and deleted; it shows nothing while there are no accounts.
 */
export const PaymentQrList = forwardRef<PaymentQrListHandle, PaymentQrListProps>(function PaymentQrList(
  { codes, personName, holderName, onSave, onReadAgain, onMove, onUsage, onDelete, onPay, onOpenApp, bankApps = [], onBankAppsChange },
  ref
) {
  const common = useCommonStyles();
  const styles = useStyles();
  const [openId, setOpenId] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ code: PaymentQrCode | null } | null>(null);
  const [actionsId, setActionsId] = useState<number | null>(null);
  const [choosing, setChoosing] = useState<{ personName: string; codes: PaymentQrCode[] } | null>(null);
  const installed = useInstalledApps(Boolean(onOpenApp));
  const open = codes.find((code) => code.id === openId) ?? null;
  // A card always opens its QR full screen (the bank art); paying by QR is a button there and in "...".
  const openCode = (code: PaymentQrCode) => setOpenId(code.id);
  useImperativeHandle(ref, () => ({
    add: () => setSheet({ code: null }),
    showQr: () => {
      if (codes.length === 1 && hasPaymentQr(codes[0])) setOpenId(codes[0].id);
      else setChoosing({ personName, codes });
    }
  }));

  if (onSave)
    return (
      <>
        {codes.length > 0 ? (
          <>
            <SectionHeader title={t("Accounts and QR")} subtitle={t("{{count}} accounts", { count: codes.length })} actionText={t("Add")} onAction={() => setSheet({ code: null })} />
            <AccountCards codes={codes} focusId={actionsId} onOpen={openCode} onMore={(code) => setActionsId(code.id)} />
          </>
        ) : null}
        <AccountActionsSheet
          codes={codes}
          code={codes.find((code) => code.id === actionsId) ?? null}
          onClose={() => setActionsId(null)}
          onOpen={openCode}
          onPay={onPay}
          onEdit={(code) => setSheet({ code })}
          onMove={onMove}
          onUsage={onUsage}
          onDelete={onDelete}
        />
        <PayAccountSheet target={choosing} title={t("Accounts and payment QR")} onClose={() => setChoosing(null)} onPay={onPay} />
        <PaymentQrViewer code={open} personName={personName} onClose={() => setOpenId(null)} onReadAgain={onReadAgain} onPay={onPay} />
        <PaymentQrSheet visible={Boolean(sheet)} personName={personName} holderName={holderName ?? ""} code={sheet?.code ?? null} onClose={() => setSheet(null)} onSave={onSave} />
      </>
    );

  return (
    <View>
      <Text style={common.fieldLabel}>{t("Accounts and payment QR")}</Text>
      {codes.length === 0 ? <Text style={[common.hint, styles.emptyHint]}>{t("No account or QR yet.")}</Text> : null}
      <ShowMoreList
        items={codes}
        first={FIRST_CODES}
        moreText={(count) => t("Show {{count}} more QR codes", { count })}
        renderItem={(code, _index, last) => {
          const bank = findBank(code.bankId);
          const details = [code.accountNumber, code.accountName].filter(Boolean).join(" · ");
          const label = [paymentQrUsageText(code), paymentQrLabel(code)].filter(Boolean).join(" · ");
          const note = paymentQrNote(code);
          return (
            <View key={code.id} style={[common.rowsCardRow, !last && common.rowDivider]}>
              <View style={styles.itemTop}>
                <Pressable
                  accessibilityRole={hasPaymentQr(code) ? "button" : undefined}
                  accessibilityLabel={hasPaymentQr(code) ? t("Show QR: {{name}}", { name: paymentQrTitle(code) }) : undefined}
                  disabled={!hasPaymentQr(code)}
                  onPress={() => openCode(code)}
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
                    {label ? (
                      <Text style={common.rowMeta} numberOfLines={1}>
                        {label}
                      </Text>
                    ) : null}
                    {note ? <Text style={common.rowMeta}>{note}</Text> : null}
                  </View>
                </Pressable>
              </View>
              <View style={[styles.tools, styles.toolsIndent]}>
                <CopyAccountPill accountNumber={code.accountNumber} />
              </View>
              {onOpenApp && installed.length > 0 ? (
                <View style={styles.accountApps}>
                  <BankAppRow installed={installed} chosen={bankApps} onChoose={(ids) => onBankAppsChange?.(ids)} onOpen={(app) => onOpenApp(code, app)} />
                </View>
              ) : null}
            </View>
          );
        }}
      />
      <PaymentQrViewer code={open} personName={personName} onClose={() => setOpenId(null)} onReadAgain={onReadAgain} onPay={onPay} />
    </View>
  );
});

/** The known banking apps on this phone, looked up when `wanted` turns on ([] otherwise). */
function useInstalledApps(wanted: boolean) {
  const [installed, setInstalled] = useState<BankApp[]>([]);
  useEffect(() => setInstalled(wanted ? installedApps() : []), [wanted]);
  return installed;
}

function CopyAccountPill({ accountNumber }: { accountNumber: string }) {
  const { copied, copy } = useCopied();
  if (!accountNumber) return null;
  return <PillButton icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account")} onPress={() => copy(accountNumber)} />;
}

/** Waits until a state change has been drawn (two frames), e.g. before capturing a view. */
function nextFrames() {
  return new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
}

/** Full-screen QR: the card, big and plain enough for another phone or a bank app to scan. */
export function PaymentQrViewer({
  code,
  personName,
  onClose,
  onReadAgain,
  onPay
}: {
  code: PaymentQrCode | null;
  personName: string;
  onClose: () => void;
  onReadAgain?: (code: PaymentQrCode) => Promise<boolean>;
  /** Pay by QR with an amount and note (the viewer closes first); only for accounts a QR can be made for. */
  onPay?: (code: PaymentQrCode) => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors, space } = useTheme();
  const { width } = useWindowDimensions();
  const common = useCommonStyles();
  const card = useRef<View>(null);
  const { copied, copy } = useCopied();
  const image = useSaveQrImage(code);
  const [message, setMessage] = useState("");
  // The on-screen card is the shared picture: its copy button is hidden while it is captured.
  const [capturing, setCapturing] = useState(false);

  useEffect(() => setMessage(""), [code?.id]);

  const share = async () => {
    if (!code) return;
    try {
      const title = [personName, paymentQrTitle(code)].join(" · ");
      if (code.payload) {
        setCapturing(true);
        await nextFrames();
        await shareQrCard(card, title);
      } else await shareQrImage(code.imageUri, title);
    } catch {
      setMessage(t("Could not share the QR code."));
    } finally {
      setCapturing(false);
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
              onCopyNumber={code.accountNumber ? () => copy(code.accountNumber) : undefined}
              numberCopied={copied}
              copyHidden={capturing}
            />
          </ScrollView>
        ) : null}
        {code?.imageUri && !code.payload ? <Image source={{ uri: code.imageUri }} style={styles.viewerImage} resizeMode="contain" /> : null}
        {message ? <Text style={styles.viewerHint}>{message}</Text> : null}
        {image.problem ? <Text style={styles.viewerHint}>{galleryProblemText(image.problem)}</Text> : null}
        {image.problem === "blocked" ? (
          <SecondaryButton icon="settings" text={t("Open Settings")} style={styles.stackButton} onPress={() => void Linking.openSettings().catch(() => undefined)} />
        ) : null}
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
        {/* An old picture has no card to copy from: the number gets its own button. */}
        {code?.accountNumber && !code.payload ? (
          <SecondaryButton icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account number")} style={styles.stackButton} onPress={() => copy(code.accountNumber)} />
        ) : null}
        {code && onPay && quickPayAccount(code) ? (
          <SecondaryButton
            icon="hand-coins"
            text={t("Pay by QR")}
            style={styles.stackButton}
            onPress={() => {
              onClose();
              onPay(code);
            }}
          />
        ) : null}
        {code && canSaveToGallery ? (
          <View style={common.buttonRow}>
            <SecondaryButton icon="share" text={t("Share")} onPress={share} />
            <PrimaryButton
              icon={image.state === "saved" ? "check" : "download"}
              text={image.state === "saving" ? t("Saving image...") : image.state === "saved" ? t("Saved to gallery") : t("Save image")}
              disabled={image.state !== "idle"}
              onPress={image.save}
            />
          </View>
        ) : code ? (
          <PrimaryButton icon="share" text={t("Share or save")} onPress={share} style={styles.stackButton} />
        ) : null}
        {image.host}
      </View>
    </Modal>
  );
}

/**
 * Pay someone back by transfer: their accounts, each with copy and show QR, favourites first. With
 * one account in use the number is copied as soon as it opens; accounts no longer used wait behind
 * "Show more" when others are in use, and are never copied by themselves. With `onOpenApp`, each
 * account also has the chosen banking apps' buttons ("Open MB"), straight into the app with the QR
 * saved (when one can be made) and the note copied (see QuickPaySheet).
 */
export function PayAccountSheet({
  target,
  title,
  onClose,
  onPay,
  bankApps = [],
  onBankAppsChange,
  onOpenApp
}: {
  target: { personName: string; codes: PaymentQrCode[] } | null;
  /** Instead of "Pay ...": only looking at the accounts, so nothing is copied by itself. */
  title?: string;
  onClose: () => void;
  /** Pay by QR with an amount and note, for accounts a QR can be made for (this sheet closes first). */
  onPay?: (code: PaymentQrCode) => void;
  /** Banking apps to offer (BankApp ids, Settings). */
  bankApps?: string[];
  /** The app picked when none was chosen, remembered for next time. */
  onBankAppsChange?: (ids: string[]) => void;
  /** Pay into this account in a banking app (this sheet closes first); also a wallet or a bank no QR can be made for (the note is copied). */
  onOpenApp?: (code: PaymentQrCode, app: BankApp) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [open, setOpen] = useState<PaymentQrCode | null>(null);
  const [installed, setInstalled] = useState<BankApp[]>([]);

  useEffect(() => {
    setCopiedId(null);
    setOpen(null);
    setInstalled(target && onOpenApp ? installedApps() : []);
    const only = target ? accountToCopy(target.codes) : null;
    if (title || !only) return;
    copyAccountNumber(only.accountNumber)
      .then(() => setCopiedId(only.id))
      .catch(() => undefined);
  }, [target]);

  if (!target) return null;
  return (
    <BottomSheetModal visible title={title ?? t("Pay {{name}}", { name: target.personName })} onClose={onClose}>
      <View>
        <ShowMoreList
          items={target.codes}
          first={firstShown(target.codes, FIRST_ACCOUNTS)}
          moreText={(count) => t("Show {{count}} more accounts", { count })}
          note={(hidden) => (hidden.every((code) => code.usage === "unused") ? t("Accounts no longer used") : "")}
          renderItem={(code, index, last) => {
            const copied = copiedId === code.id;
            const usage = paymentQrUsageText(code);
            return (
              <View key={code.id} style={[common.rowsCardRow, index === 0 && styles.accountFirst, !last && common.rowDivider]}>
                <View style={[styles.bankHead, styles.accountHead]}>
                  {/* Only the logo fades: the text keeps its contrast. */}
                  <View style={code.usage === "unused" && styles.faded}>
                    <BankMark bankId={code.bankId} height={26} />
                  </View>
                  <Text style={[common.rowTitle, common.flex]}>{paymentQrTitle(code)}</Text>
                  {code.usage === "favourite" ? <Icon name="star-filled" size={16} color={colors.accent} /> : null}
                </View>
                {usage ? <Text style={common.rowMeta}>{usage}</Text> : null}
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
                  {onPay && quickPayAccount(code) ? (
                    <View style={common.flex}>
                      <SecondaryButton
                        icon="qr"
                        text={t("Pay by QR")}
                        onPress={() => {
                          onClose();
                          onPay(code);
                        }}
                      />
                    </View>
                  ) : hasPaymentQr(code) ? (
                    <View style={common.flex}>
                      <SecondaryButton icon="qr" text={t("Show QR")} onPress={() => setOpen(code)} />
                    </View>
                  ) : null}
                </View>
                {onOpenApp && installed.length > 0 ? (
                  <View style={styles.accountApps}>
                    <BankAppRow
                      installed={installed}
                      chosen={bankApps}
                      onChoose={(ids) => onBankAppsChange?.(ids)}
                      onOpen={(app) => {
                        onClose();
                        onOpenApp(code, app);
                      }}
                    />
                  </View>
                ) : null}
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
    emptyHint: { ...markMargins(type.size.label, HINT_LINE, { bottom: space.md }) },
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
    faded: { opacity: 0.4 },
    accountHead: { marginBottom: space.xs },
    accountNumber: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold, marginTop: 2 },
    accountActions: { marginTop: space.sm },
    accountApps: { marginTop: space.sm }
  };
});
