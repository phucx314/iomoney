import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, PixelRatio, Text, ToastAndroid, useWindowDimensions, View } from "react-native";
import { installedApps, isAppInstalled, launchApp, openStorePage, shareQrToApp } from "../../../application/appLauncher";
import { canSaveToGallery } from "../../../application/gallery";
import { copyAccountNumber, shareQrCard } from "../../../application/paymentQr";
import { BankApp, launchBankApp } from "../../../domain/bankApps";
import { findBank } from "../../../domain/banks";
import { withPayCode } from "../../../domain/payCode";
import { fillTransferNote, quickPayStartAmount, shouldAskTransferred } from "../../../domain/quickPay";
import { DebtSummary, PaymentQrCode } from "../../../domain/types";
import { buildVietQrWithAmount, cleanTransferNote, groupAccountNumber, hasPaymentQr, quickPayAccount, TRANSFER_NOTE_MAX } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { AmountField, BottomSheetModal, Field, Icon, PillButton, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { BankAppRow } from "./BankAppButtons";
import { BankMark } from "./BankMark";
import { BankQrCard } from "./BankQrCard";
import { PaymentQrViewer } from "./PaymentQr";
import { paymentQrTitle } from "./paymentQrInfo";
import { galleryProblemText, useSaveQrImage } from "./SaveQrImage";

export type QuickPayTarget = {
  code: PaymentQrCode;
  /** As shown in the app ("Minh · …286"). */
  personName: string;
  /** The plain name, for "{to}" in the transfer note. */
  toName: string;
  /** The debt a transfer pays, or null (nothing owed to this person). */
  debt: DebtSummary | null;
  /** Experimental: a code added to the transfer note, so the bank's notification can be recognised. */
  payCode: string | null;
  /** The amount to start with (a part payment being typed); otherwise what is left of the debt. */
  amount?: number;
  /** Open this banking app at once (tapped in the Debts tab's pay sheet), as its button here does. */
  launch?: BankApp;
  /**
   * Opened from the settle sheet: the transfer is that settle (see quickPayRecording), `amount` what
   * it pays, and `date` and `account` what its Pay button would record with.
   */
  settle?: { amount: number; date: string; account: string };
};

/** The card in the sheet: at least its full layout (BankQrCard draws a thumbnail below 200). */
const CARD_MIN = 220;
const CARD_MAX = 264;
/** Width of the shared picture's card, in real pixels (as saved images). */
const SHARE_WIDTH = 1080;

/**
 * Pay someone back by bank transfer: their account, the amount (what is left of the debt) and the
 * transfer note, and a QR with both inside for the bank app. An account no QR can be made for (a
 * wallet, an unknown bank) can only be copied. After a share, save or copy, when the user comes back
 * to the app, `onAskTransferred` is called once to ask whether the money went out.
 */
export function QuickPaySheet({
  target,
  template,
  myName,
  onClose,
  onAskTransferred,
  onPayCodeChange,
  bankApps,
  onBankAppsChange
}: {
  target: QuickPayTarget | null;
  /** The transfer note template (Settings), see fillTransferNote. */
  template: string;
  myName: string;
  onClose: () => void;
  /** `note`: the transfer note without the pay code. */
  onAskTransferred: (debt: DebtSummary, amount: number, note: string) => void;
  /** With a pay code: the amount and note it stands for, whenever they change (and before a bank app opens). */
  onPayCodeChange?: (amount: number, note: string) => void | Promise<void>;
  /** Banking apps to offer (BankApp ids, Settings); see launchBankApp. */
  bankApps: string[];
  /** The app picked when none was chosen, remembered for next time. */
  onBankAppsChange: (ids: string[]) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [amountText, setAmountText] = useState("");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState<"account" | "note" | null>(null);
  const [message, setMessage] = useState("");
  const [showSaved, setShowSaved] = useState(false);
  const [installed, setInstalled] = useState<BankApp[]>([]);
  /** target.launch, opened once the amount and note are filled in. */
  const [autoApp, setAutoApp] = useState<BankApp | null>(null);
  /** An app that could not be opened: offered on the Play Store. */
  const [storeOffer, setStoreOffer] = useState<BankApp | null>(null);
  const card = useRef<View>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Did you transfer?": armed by share / save / copy, asked at most once per opening.
  const session = useRef({ acted: false, asked: false, awayAt: 0 });

  const code = target?.code ?? null;
  const account = code ? quickPayAccount(code) : null;
  const baseNote = cleanTransferNote(note);
  const matchCode = target?.payCode ?? null;
  const sentNote = matchCode ? withPayCode(baseNote, matchCode) : baseNote;
  const payload = useMemo(() => (account ? buildVietQrWithAmount(account.bin, account.account, amount, sentNote) : ""), [account?.bin, account?.account, amount, sentNote]);
  // The code as saved or shared: this payment's QR, with the amount and note on the card.
  const payCode = useMemo(
    () => (code && payload ? { ...code, payload, label: [amount > 0 ? formatVnd(amount) : "", sentNote].filter(Boolean).join(" · ") } : null),
    [code, payload, amount, sentNote]
  );
  const image = useSaveQrImage(payCode ? { ...payCode, id: -1 } : null, { replacePrevious: true });

  useEffect(() => {
    session.current = { acted: false, asked: false, awayAt: 0 };
    setMessage("");
    setCopied(null);
    setShowSaved(false);
    setStoreOffer(null);
    setAutoApp(null);
    if (!target) return;
    setInstalled(installedApps());
    const start = quickPayStartAmount(target);
    setAmount(start);
    setAmountText(start > 0 ? formatMoneyInput(start) : "");
    setNote(fillTransferNote(template, { name: myName, to: target.toName }));
    setAutoApp(target.launch ?? null);
  }, [target]);

  // After the render with this target's amount and note, so the saved QR carries them.
  useEffect(() => {
    if (!autoApp) return;
    setAutoApp(null);
    void openApp(autoApp);
  }, [autoApp]);

  // The latest values for the AppState listener.
  const latest = useRef({ amount, note: baseNote, target, onAskTransferred });
  latest.current = { amount, note: baseNote, target, onAskTransferred };

  // The pay code's record follows the amount and note (after a pause in typing).
  useEffect(() => {
    if (!matchCode || !target?.debt || !onPayCodeChange) return;
    const timer = setTimeout(() => onPayCodeChange(amount, baseNote), 400);
    return () => clearTimeout(timer);
  }, [matchCode, amount, baseNote]);

  useEffect(() => {
    if (!target) return;
    const subscription = AppState.addEventListener("change", (state) => {
      const now = Date.now();
      const s = session.current;
      if (state === "background") {
        if (s.acted) s.awayAt = now;
        return;
      }
      if (state !== "active" || !s.awayAt) return;
      const awayMs = now - s.awayAt;
      s.awayAt = 0;
      const { amount: paid, note: paidNote, target: shown, onAskTransferred: ask } = latest.current;
      if (!shown?.debt || !shouldAskTransferred({ acted: s.acted, awayMs, asked: s.asked, amount: paid, debtId: shown.debt.id })) return;
      s.asked = true;
      ask(shown.debt, paid, paidNote);
    });
    return () => subscription.remove();
  }, [target]);

  useEffect(() => {
    if (image.state === "saved") session.current.acted = true;
  }, [image.state]);
  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
  }, []);

  const copy = async (what: "account" | "note", text: string) => {
    await copyAccountNumber(text).catch(() => undefined);
    session.current.acted = true;
    setCopied(what);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(null), 2500);
  };

  const share = async () => {
    if (!target || !payCode) return;
    setMessage("");
    session.current.acted = true;
    try {
      await shareQrCard(card, t("Pay {{name}}", { name: target.personName }));
    } catch {
      setMessage(t("Could not share the QR code."));
    }
  };

  /**
   * One tap into the banking app: the QR picture is put in the gallery (once per amount and note;
   * the app scans it from there), the transfer note copied, then the app opened at its main screen,
   * or sent the picture where that was turned on (see shareQrToApp).
   */
  const openApp = async (app: BankApp) => {
    setMessage("");
    setStoreOffer(null);
    session.current.acted = true;
    // The pay code's record is saved now: the debounced save may not run while the bank app is open.
    if (matchCode && target?.debt && onPayCodeChange) await Promise.resolve(onPayCodeChange(amount, baseNote)).catch(() => undefined);
    const result = await launchBankApp(app, {
      saveImage: () => (payCode ? image.place() : Promise.resolve("")),
      copyNote: async () => {
        if (sentNote) await copyAccountNumber(sentNote).catch(() => undefined);
      },
      isInstalled: isAppInstalled,
      // Not into the payee's own wallet where it refuses that QR (MoMo to a MoMo wallet): only started.
      share: (bankApp, uri) => shareQrToApp(bankApp, uri, code?.bankId ?? null),
      launch: launchApp
    });
    if (result === "shared") {
      ToastAndroid.show(t("QR sent to {{app}}. The transfer note is copied.", { app: app.short }), ToastAndroid.LONG);
    } else if (result === "opened") {
      ToastAndroid.show(payCode ? t("QR saved to your gallery. In the app, choose Scan QR, then Photo.") : t("Transfer note copied. Paste it in the app."), ToastAndroid.LONG);
    } else if (result === "not_installed" || result === "failed") {
      setStoreOffer(app);
    }
  };

  const bank = code ? findBank(code.bankId) : null;
  const shareWidth = SHARE_WIDTH / PixelRatio.get();
  // Big enough for the card's full layout (not its thumbnail), small enough for a 360dp sheet.
  const cardSize = Math.max(CARD_MIN, Math.min(CARD_MAX, windowWidth - 96));
  const footer = payCode ? (
    canSaveToGallery ? (
      <>
        <SecondaryButton icon="share" text={t("Share")} onPress={share} />
        <PrimaryButton
          icon={image.state === "saved" ? "check" : "download"}
          text={image.state === "saving" ? t("Saving image...") : image.state === "saved" ? t("Saved to gallery") : t("Save image")}
          disabled={image.state !== "idle"}
          onPress={image.save}
        />
      </>
    ) : (
      <PrimaryButton icon="share" text={t("Share or save")} onPress={share} />
    )
  ) : undefined;

  return (
    <BottomSheetModal visible={Boolean(target)} title={target ? t("Pay {{name}}", { name: target.personName }) : ""} onClose={onClose} footer={footer}>
      {code ? (
        <View style={styles.body}>
          <View style={styles.account}>
            <BankMark bankId={code.bankId} height={26} />
            <View style={common.flex}>
              <Text style={common.rowTitle} numberOfLines={1}>
                {code.accountName || paymentQrTitle(code)}
              </Text>
              {code.accountNumber ? (
                <Text style={styles.number} selectable>
                  {groupAccountNumber(code.accountNumber)}
                </Text>
              ) : null}
            </View>
          </View>

          <AmountField
            label={t("Amount")}
            value={amountText}
            hint={target?.settle ? t("Left to pay: {{amount}}", { amount: formatVnd(target.settle.amount) }) : target?.debt ? t("Left to pay: {{amount}}", { amount: formatVnd(target.debt.remainingAmount) }) : undefined}
            onChangeText={(value) => {
              setAmountText(value);
              setAmount(Math.abs(parseMoneyInput(value)));
            }}
            onBlur={() => setAmountText(amount > 0 ? formatMoneyInput(amount) : "")}
            calculatorValue={amount}
            onCalculatorApply={(value) => {
              setAmount(value);
              setAmountText(value > 0 ? formatMoneyInput(value) : "");
            }}
          />
          <Field
            label={t("Transfer note")}
            value={note}
            onChangeText={setNote}
            hint={
              sentNote
                ? sentNote === note.trim() && !matchCode
                  ? t("{{count}}/{{max}} characters", { count: sentNote.length, max: TRANSFER_NOTE_MAX })
                  : t("Sent as: {{note}} · {{count}}/{{max}}", { note: sentNote, count: sentNote.length, max: TRANSFER_NOTE_MAX })
                : t("No transfer note")
            }
          />

          <BankAppRow installed={installed} chosen={bankApps} onOpen={(app) => void openApp(app)} onChoose={onBankAppsChange} />
          {storeOffer ? (
            <View style={styles.storeOffer}>
              <Text style={styles.hintText}>{t("{{app}} is not installed on this phone, or could not be opened.", { app: storeOffer.name })}</Text>
              <PillButton icon="download" text={t("Get it on Google Play")} onPress={() => void openStorePage(storeOffer.androidPackage)} />
            </View>
          ) : null}

          {payload ? (
            <View style={styles.qrArea}>
              {/* The same bank card as the full-screen QR (and the saved picture), sized to fit the sheet. */}
              <BankQrCard
                bank={bank}
                payload={payload}
                accountNumber={code.accountNumber}
                accountName={code.accountName}
                label={payCode?.label}
                size={cardSize}
                onCopyNumber={code.accountNumber ? () => void copy("account", code.accountNumber) : undefined}
                numberCopied={copied === "account"}
              />
              <View style={styles.qrHint}>
                <Icon name="info" size={14} color={colors.muted} />
                <Text style={styles.hintText}>{t("Open your bank app and scan this QR from the gallery, or show it on another phone.")}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.qrHint}>
              <Icon name="info" size={14} color={colors.muted} />
              <Text style={styles.hintText}>{t("No QR can be made for this account. Copy the number and the note into your bank or wallet app.")}</Text>
            </View>
          )}

          <View style={styles.pills}>
            {/* With a QR card the number is copied from the card itself. */}
            {code.accountNumber && !payload ? (
              <PillButton icon={copied === "account" ? "check" : "copy"} text={copied === "account" ? t("Copied") : t("Copy account number")} onPress={() => void copy("account", code.accountNumber)} />
            ) : null}
            {sentNote ? <PillButton icon={copied === "note" ? "check" : "copy"} text={copied === "note" ? t("Copied") : t("Copy note")} onPress={() => void copy("note", sentNote)} /> : null}
            {!payload && hasPaymentQr(code) ? <PillButton icon="qr" text={t("Show QR")} onPress={() => setShowSaved(true)} /> : null}
          </View>

          {message ? <Text style={styles.hintText}>{message}</Text> : null}
          {image.problem ? <Text style={styles.hintText}>{galleryProblemText(image.problem)}</Text> : null}
          {image.problem === "blocked" ? <SecondaryButton icon="settings" text={t("Open Settings")} onPress={() => void Linking.openSettings().catch(() => undefined)} /> : null}

          {/* The shared picture: the bank card with this payment's QR, drawn off screen. */}
          {payCode ? (
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.offscreen, { left: -shareWidth * 4, width: shareWidth }]}>
              <BankQrCard ref={card} bank={bank} payload={payCode.payload} accountNumber={code.accountNumber} accountName={code.accountName} label={payCode.label} size={shareWidth} />
            </View>
          ) : null}
          {image.host}
          <PaymentQrViewer code={showSaved ? code : null} personName={target?.personName ?? ""} onClose={() => setShowSaved(false)} />
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    body: { gap: space.md },
    account: { flexDirection: "row", alignItems: "center", gap: space.md },
    number: { color: c.text, fontSize: type.size.title, lineHeight: Math.round(type.size.title * 1.3), fontFamily: f.extraBold, marginTop: 2 },
    qrArea: { alignItems: "center", gap: space.sm },
    qrHint: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs },
    hintText: { flexShrink: 1, color: c.muted, fontSize: type.size.caption, fontFamily: f.medium, textAlign: "center" },
    pills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.xs },
    storeOffer: { alignItems: "center", gap: space.xs },
    offscreen: { position: "absolute", top: 0 }
  };
});
