import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, PixelRatio, Text, useWindowDimensions, View } from "react-native";
import { askToSaveToGallery, canSaveToGallery, GalleryError, GalleryProblem, saveToGallery } from "../../../application/gallery";
import { captureQrCard, copyAccountNumber, dropQrCapture, shareQrCard } from "../../../application/paymentQr";
import { findBank } from "../../../domain/banks";
import { qrImageName } from "../../../domain/qrImageName";
import { defaultMyAccount, myAccountAsCode, owedAfter, requestNote, requestPayee, requestQrPayload, wholeAmount } from "../../../domain/requestQr";
import { withPayCode } from "../../../domain/payCode";
import { MyAccount } from "../../../domain/types";
import { cleanTransferNote, TRANSFER_NOTE_MAX } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { AmountField, BottomSheetModal, Field, Icon, PillButton, PrimaryButton, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { BankMark } from "./BankMark";
import { BankQrCard } from "./BankQrCard";
import { paymentQrTitle } from "./paymentQrInfo";
import { galleryProblemText } from "./SaveQrImage";

export type RequestQrTarget = {
  /** As shown in the app ("Minh · …286"). */
  personName: string;
  /** The plain name, for the transfer note. */
  toName: string;
  /** What they owe now (one debt, or the person's total): the amount the QR starts with. */
  owed: number;
  counterpartyId: number;
  /** The debt asked about; null for everything the person owes. */
  debtId: number | null;
  /** A code put in the transfer note, so the bank's notification of the money coming in can be recognised; null when that is off. */
  payCode: string | null;
};

/** The card fills the sheet's width up to its own full size: big enough to scan from the screen. */
const CARD_MAX = 320;
/** Width of the shared picture, in real pixels (as saved QR images). */
const SHARE_WIDTH = 1080;
/** How long "Saved to gallery" shows. */
const SAVED_FOR = 2500;
/** "Copied" on the copy button. */
const COPIED_FOR = 2500;
/** Height of the bank's mark in the account picker. */
const MARK_HEIGHT = 28;
/** A pause in typing before the code's amount and note are saved. */
const SAVE_CODE_AFTER = 400;

/**
 * Ask someone to pay back: one of my accounts as a QR with the amount they owe and a transfer note
 * in it, to scan from this screen or to share as a picture. The amount can be lowered for a part
 * payment. Nothing is recorded here: the payment is recorded when the money comes in.
 */
export function RequestQrSheet({
  target,
  accounts,
  myName,
  notifyHint,
  onClose,
  onPayCodeChange
}: {
  target: RequestQrTarget | null;
  accounts: MyAccount[];
  myName: string;
  /** This build can notice money coming in, but it is off or not allowed: one line says where to turn it on. */
  notifyHint: boolean;
  onClose: () => void;
  /** With a pay code: the amount and note (without the code) it stands for, whenever they change. */
  onPayCodeChange?: (amount: number, note: string) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors, space } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [accountUid, setAccountUid] = useState("");
  const [amountText, setAmountText] = useState("");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<GalleryProblem | null>(null);
  const [copied, setCopied] = useState(false);
  const picture = useRef<View>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    setMessage("");
    setProblem(null);
    setSaving("idle");
    setCopied(false);
    if (!target) return;
    const start = wholeAmount(target.owed);
    setAmount(start);
    setAmountText(start > 0 ? formatMoneyInput(start) : "");
    setNote(requestNote(target.toName));
    setAccountUid(defaultMyAccount(accounts)?.uid ?? "");
  }, [target]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (run: () => void, ms: number) => timers.current.push(setTimeout(run, ms));

  const account = accounts.find((item) => item.uid === accountUid) ?? defaultMyAccount(accounts);
  const baseNote = cleanTransferNote(note);
  const payCode = target?.payCode ?? null;
  // The code is kept whole; the note before it is cut to make room (withPayCode).
  const sentNote = payCode ? withPayCode(baseNote, payCode) : baseNote;
  // The code's record follows the amount and note (after a pause in typing).
  useEffect(() => {
    if (!payCode || !onPayCodeChange) return;
    const timer = setTimeout(() => onPayCodeChange(amount, baseNote), SAVE_CODE_AFTER);
    return () => clearTimeout(timer);
  }, [payCode, amount, baseNote]);
  const payload = useMemo(() => (account ? requestQrPayload(account, amount, sentNote) : ""), [account?.uid, account?.payload, account?.bankId, account?.accountNumber, amount, sentNote]);
  const code = account ? myAccountAsCode(account) : null;
  const bank = account ? findBank(account.bankId) : null;
  const shown = formatVnd(amount);
  // What they still owe once they pay this QR, as the amount is typed.
  const after = owedAfter(target?.owed ?? 0, amount);
  // Under the code on the card (and in the picture): what is asked for, and what the transfer says.
  const cardLabel = [amount > 0 ? shown : "", sentNote].filter(Boolean).join(" · ");
  const payee = account ? requestPayee(myName, account) : "";
  const caption = payee ? t("Scan to pay {{amount}} to {{name}}", { amount: shown, name: payee }) : t("Scan to pay {{amount}}", { amount: shown });

  const title = useCallback((uid: string) => {
    const item = accounts.find((one) => one.uid === uid);
    if (!item) return "";
    const tail = item.accountNumber.slice(-4);
    return [paymentQrTitle(myAccountAsCode(item)), tail ? `…${tail}` : ""].filter(Boolean).join(" ");
  }, [accounts]);
  const leading = useCallback((uid: string, size: number) => <BankMark bankId={accounts.find((one) => one.uid === uid)?.bankId ?? null} height={size} />, [accounts]);

  const share = async () => {
    if (!target || !payload) return;
    setMessage("");
    try {
      await shareQrCard(picture, t("Request from {{name}}", { name: target.personName }));
    } catch {
      setMessage(t("Could not share the QR code."));
    }
  };

  const save = async () => {
    if (!code || !payload || saving !== "idle") return;
    setSaving("saving");
    setProblem(null);
    let uri = "";
    try {
      await askToSaveToGallery();
      uri = await captureQrCard(picture);
      await saveToGallery(uri, qrImageName(code));
      setSaving("saved");
      later(() => setSaving("idle"), SAVED_FOR);
    } catch (error) {
      setSaving("idle");
      setProblem(error instanceof GalleryError ? error.problem : "failed");
    } finally {
      if (uri) dropQrCapture(uri);
    }
  };

  const copy = async () => {
    if (!account?.accountNumber) return;
    await copyAccountNumber(account.accountNumber).catch(() => undefined);
    setCopied(true);
    later(() => setCopied(false), COPIED_FOR);
  };

  const cardSize = Math.min(CARD_MAX, windowWidth - space.xl * 2);
  const shareWidth = SHARE_WIDTH / PixelRatio.get();
  const footer = payload ? (
    canSaveToGallery ? (
      <>
        <SecondaryButton icon="share" text={t("Share")} onPress={share} />
        <PrimaryButton
          icon={saving === "saved" ? "check" : "download"}
          text={saving === "saving" ? t("Saving image...") : saving === "saved" ? t("Saved to gallery") : t("Save image")}
          disabled={saving !== "idle"}
          onPress={save}
        />
      </>
    ) : (
      <PrimaryButton icon="share" text={t("Share or save")} onPress={share} />
    )
  ) : undefined;

  return (
    <BottomSheetModal visible={Boolean(target)} title={target ? t("Request from {{name}}", { name: target.personName }) : ""} onClose={onClose} footer={footer}>
      {target && account && code ? (
        <View style={styles.body}>
          <View style={styles.ask}>
            <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
              {shown}
            </Text>
            <Text style={styles.who} numberOfLines={2}>
              {t("{{name}} pays you back", { name: target.personName })}
            </Text>
          </View>

          {payload ? (
            <View style={styles.qrArea}>
              <BankQrCard bank={bank} payload={payload} accountNumber={account.accountNumber} accountName={account.accountName} label={cardLabel} size={cardSize} onCopyNumber={account.accountNumber ? () => void copy() : undefined} numberCopied={copied} />
              <View style={styles.hintRow}>
                <Icon name="info" size={14} color={colors.muted} />
                <Text style={styles.hintText}>{t("Let {{name}} scan this QR in their bank app, or share it.", { name: target.toName || target.personName })}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.hintRow}>
              <Icon name="info" size={14} color={colors.muted} />
              <Text style={styles.hintText}>
                {amount <= 0 ? t("Enter an amount to make the QR.") : t("No QR can be made for this account. Choose a bank account, or copy the number.")}
              </Text>
            </View>
          )}
          {!payload && amount > 0 && account.accountNumber ? (
            <View style={styles.pills}>
              <PillButton icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account number")} onPress={() => void copy()} />
            </View>
          ) : null}

          {accounts.length > 1 ? (
            <SelectButton title={t("Into account")} options={accounts.map((item) => item.uid)} value={account.uid} onChange={setAccountUid} label={title} leading={leading} />
          ) : null}
          <AmountField
            label={t("Amount")}
            value={amountText}
            hint={
              after.kind === "over"
                ? t("More than {{name}} owes you ({{amount}}).", { name: target.personName, amount: formatVnd(wholeAmount(target.owed)) })
                : after.amount === 0
                  ? t("Pays it off in full")
                  : t("Left after this: {{amount}}", { amount: formatVnd(after.amount) })
            }
            onChangeText={(value) => {
              setAmountText(value);
              setAmount(wholeAmount(Math.abs(parseMoneyInput(value))));
            }}
            onBlur={() => setAmountText(amount > 0 ? formatMoneyInput(amount) : "")}
            calculatorValue={amount}
            onCalculatorApply={(value) => {
              const whole = wholeAmount(value);
              setAmount(whole);
              setAmountText(whole > 0 ? formatMoneyInput(whole) : "");
            }}
          />
          <Field
            label={t("Transfer note")}
            value={note}
            onChangeText={setNote}
            hint={
              sentNote
                ? sentNote === note.trim() && !payCode
                  ? t("{{count}}/{{max}} characters", { count: sentNote.length, max: TRANSFER_NOTE_MAX })
                  : t("Sent as: {{note}} · {{count}}/{{max}}", { note: sentNote, count: sentNote.length, max: TRANSFER_NOTE_MAX })
                : t("No transfer note")
            }
          />

          {payCode ? (
            <View style={styles.hintRow}>
              <Icon name="bell" size={14} color={colors.muted} />
              <Text style={styles.hintText}>{t("{{code}} in the note lets IOMoney notice the money coming in. It asks you before recording it.", { code: payCode })}</Text>
            </View>
          ) : notifyHint ? (
            <View style={styles.hintRow}>
              <Icon name="bell" size={14} color={colors.muted} />
              <Text style={styles.hintText}>{t("Turn on reading bank notifications in Settings, and IOMoney notices when this money comes in.")}</Text>
            </View>
          ) : null}
          {message ? <Text style={styles.hintText}>{message}</Text> : null}
          {problem ? <Text style={styles.hintText}>{galleryProblemText(problem)}</Text> : null}
          {problem === "blocked" ? <SecondaryButton icon="settings" text={t("Open Settings")} onPress={() => void Linking.openSettings().catch(() => undefined)} /> : null}

          {/* The shared picture: the card with this request's QR and what it asks for, drawn off screen. */}
          {payload ? (
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.offscreen, { left: -shareWidth * 4, width: shareWidth }]}>
              <View ref={picture} collapsable={false} style={styles.picture}>
                <BankQrCard bank={bank} payload={payload} accountNumber={account.accountNumber} accountName={account.accountName} label={cardLabel} size={shareWidth - space.lg * 2} />
                <Text allowFontScaling={false} style={styles.caption}>
                  {caption}
                </Text>
                {sentNote ? (
                  <Text allowFontScaling={false} style={styles.captionNote}>
                    {t("Transfer note: {{note}}", { note: sentNote })}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={common.hint}>{t("Add one of your accounts in Settings first.")}</Text>
      )}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  const f = type.fontFamily;
  return {
    body: { gap: space.md },
    ask: { alignItems: "center", gap: space.xxs },
    amount: { color: c.debtReceivable, fontSize: type.size.hero, fontFamily: f.extraBold, includeFontPadding: false },
    who: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, textAlign: "center" },
    qrArea: { alignItems: "center", gap: space.sm },
    hintRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs },
    hintText: { flexShrink: 1, color: c.muted, fontSize: type.size.caption, fontFamily: f.medium, textAlign: "center" },
    pills: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.xs },
    offscreen: { position: "absolute", top: 0 },
    picture: { backgroundColor: c.surface, padding: space.lg, gap: space.sm },
    caption: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold, textAlign: "center" },
    captionNote: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, textAlign: "center" }
  };
});
