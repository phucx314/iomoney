import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { Linking, Modal, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dropCameraPicture, pickQrFromPhotos, PictureRead, QrScannerUnavailableError, readCameraPicture, readCopiedAccount } from "../../../application/paymentQr";
import { canReadText } from "../../../application/textReader";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { accountQrs, OneOffQr } from "../../../domain/accountFromQr";
import { AccountChoice, AccountTextRead, foundSomething } from "../../../domain/accountText";
import { BANKS, findBank } from "../../../domain/banks";
import { PaymentQrCode } from "../../../domain/types";
import {
  cleanAccountNumber,
  groupAccountNumber,
  isAccountNumber,
  ParsedQr,
  parsePaymentQr,
  paymentQrAmount,
  paymentQrDraft,
  typedQrPayload,
  withHolderName
} from "../../../domain/vietqr";
import { t } from "../../../i18n";
import {
  BottomSheetModal,
  DetailRow,
  Field,
  IconButton,
  PillButton,
  PrimaryButton,
  SecondaryButton,
  SelectButton,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles } from "../../../theme";
import { ActionOption } from "./BulkActionsToolbar";
import { bankLeading, BankMark } from "./BankMark";
import { FoundAccountsPicker } from "./FoundAccountsPicker";
import { QrCode } from "./QrCode";

/** "typed": a scan of an account that was typed before; saving again with `replaceTyped` takes its place. */
export type SaveQrResult = "ok" | "exists" | "typed" | "error";
export type SaveQr = (draft: PaymentQrDraft, code: PaymentQrCode | null, replaceTyped?: boolean) => Promise<SaveQrResult>;

type PaymentQrSheetProps = {
  visible: boolean;
  personName: string;
  /** The contact's own name, offered as account holder when a new QR names none. */
  holderName: string;
  /** A saved code to edit its details; null to add a new one. */
  code: PaymentQrCode | null;
  onClose: () => void;
  onSave: SaveQr;
  /** One of the user's own accounts (Settings): `holderName` is the profile name, and the messages speak of "your accounts". */
  own?: boolean;
};

const OTHER = "";
const BANK_OPTIONS = [...BANKS.map((bank) => bank.id), OTHER];
/** No bank chosen yet: never an option, so "Other" is a choice too. */
const NOT_CHOSEN = "?";
const bankLabel = (id: string) => (id === NOT_CHOSEN ? t("Choose a bank or wallet") : findBank(id)?.shortName ?? t("Other"));

/** Why a scanned or picked code made for one payment is not added as an account. */
export const oneOffQrProblem = (reason: OneOffQr) =>
  reason === "amount"
    ? t("This is a payment QR with a set amount, not an account QR: scan the account's receiving QR instead.")
    : t("This is a payment QR with a transfer note, not an account QR: scan the account's receiving QR instead.");

/**
 * Adds a payment QR: read from a photo or with the camera, check what it says, save. A VietQR
 * names its bank and account exactly, so those are not editable; other codes let the user choose
 * the bank or wallet. Nothing is saved when no code could be read. An account can also be typed:
 * bank and number are shown once more before saving, since a typo would pay someone else. A picture
 * without a usable QR, or copied text, fills the typed form with what its text seems to say.
 */
export function PaymentQrSheet({ visible, personName, holderName, code, onClose, onSave, own = false }: PaymentQrSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const [draft, setDraft] = useState<PaymentQrDraft | null>(null);
  // The holder name that came from the contact, not from the QR.
  const [prefilledHolder, setPrefilledHolder] = useState("");
  const [choices, setChoices] = useState<ParsedQr[]>([]);
  const [problem, setProblem] = useState("");
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  // Typed accounts: the bank was picked ("Other" counts), and the check before saving.
  const [bankChosen, setBankChosen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  // This scan is for an account that was typed before.
  const [canReplace, setCanReplace] = useState(false);
  // The typed form was filled from a picture's text or copied text; what was found in it, to pick
  // from when nothing clearly stood out (and again later), with the bank for numbers without one.
  const [readFrom, setReadFrom] = useState<"picture" | "paste" | null>(null);
  const [found, setFound] = useState<AccountTextRead | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickBank, setPickBank] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setDraft(
      code ? { payload: code.payload, source: code.source, bankId: code.bankId, accountNumber: code.accountNumber, accountName: code.accountName, label: code.label } : null
    );
    setBankChosen(Boolean(code));
    setChecking(false);
    setShowErrors(false);
    setCanReplace(false);
    setReadFrom(null);
    setFound(null);
    setPicking(false);
    setPickBank(null);
    setPrefilledHolder("");
    setChoices([]);
    setProblem("");
    setScanning(false);
    setBusy(false);
  }, [visible, code]);

  const startDraft = (item: ParsedQr) => {
    const read = paymentQrDraft(item);
    if (!read) return;
    const next = withHolderName(read, holderName);
    setPrefilledHolder(next === read ? "" : next.accountName);
    setDraft(next);
  };

  const emptyTyped = () => withHolderName<PaymentQrDraft>({ payload: "", source: "typed", bankId: null, accountNumber: "", accountName: "", label: "" }, holderName);

  const startTyped = () => {
    const next = emptyTyped();
    setProblem("");
    setPrefilledHolder(next.accountName);
    setReadFrom(null);
    setPicking(false);
    setDraft(next);
  };

  /**
   * Fills the typed form; what was not found keeps what is there. `dropBank`: a bank left from an
   * earlier pick is not kept for a number without one.
   */
  const fillTyped = (bankId: string | null, accountNumber: string, accountName: string, dropBank = false) => {
    const current = draft?.source === "typed" ? draft : null;
    const base = current ?? emptyTyped();
    if (!current) {
      setPrefilledHolder(base.accountName);
      setBankChosen(false);
      setChecking(false);
      setShowErrors(false);
    }
    if (bankId) setBankChosen(true);
    else if (dropBank) setBankChosen(false);
    setDraft({ ...base, bankId: bankId ?? (dropBank ? null : base.bankId), accountNumber: accountNumber || base.accountNumber, accountName: accountName || base.accountName });
    setPicking(false);
    setCanReplace(false);
    setProblem("");
  };

  /** One clear account fills the form; otherwise the user picks from what was found. */
  const fillFromText = (read: AccountTextRead, from: "picture" | "paste") => {
    setReadFrom(from);
    setFound(read);
    setPickBank(null);
    if (read.clear) {
      fillTyped(read.bankId, read.accountNumber, read.accountName);
      return;
    }
    setPicking(true);
    setCanReplace(false);
    setProblem("");
  };

  // From a picture the form only holds an earlier pick; pasted text may go into the user's own form.
  const pickFound = (choice: AccountChoice) => fillTyped(choice.bankId ?? pickBank, choice.accountNumber, choice.accountName, readFrom === "picture");

  const noneFound = () => {
    if (draft?.source === "typed") setPicking(false);
    else startTyped();
  };

  const paste = async () => {
    try {
      const read = await readCopiedAccount();
      if (read && foundSomething(read)) fillFromText(read, "paste");
      else setProblem(read ? t("The copied text has no account number or bank in it.") : t("Nothing is copied. Copy the message with the account number first."));
    } catch {
      setProblem(t("The copied text could not be read."));
    }
  };

  const change = (part: Partial<PaymentQrDraft>) => {
    setDraft((current) => (current ? { ...current, ...part } : current));
    setCanReplace(false);
    setProblem("");
  };

  const takeRead = ({ codes, text, textLoading }: PictureRead) => {
    const usable = codes.filter((item) => item.kind !== "damaged");
    if (usable.length === 0 && text) {
      if (foundSomething(text)) {
        fillFromText(text, "picture");
      } else {
        startTyped();
        setProblem(t("No QR code or account number found in this picture. Type the account below."));
      }
      return;
    }
    if (usable.length === 0) {
      setProblem(
        codes.length > 0
          ? t("This QR code is damaged: its check digits do not match. Nothing was saved. Try a clearer picture.")
          : textLoading
            ? t("No QR code found, and the text reader is still downloading from Google Play. Try again in a few minutes.")
            : t("No QR code found in this picture. Nothing was saved. Try a clearer or closer one.")
      );
      return;
    }
    // A code made for one payment is not added; the sheet stays as it was.
    const { usable: accounts, blocked } = accountQrs(usable);
    if (accounts.length === 0 && blocked) {
      setProblem(oneOffQrProblem(blocked));
      return;
    }
    setProblem("");
    if (accounts.length === 1) startDraft(accounts[0]);
    else setChoices(accounts);
  };

  const fromPhotos = async () => {
    setBusy(true);
    try {
      const read = await pickQrFromPhotos();
      if (read) takeRead(read);
    } catch (error) {
      setProblem(
        error instanceof QrScannerUnavailableError
          ? t("This phone cannot read QR codes from pictures (Google Play services are missing).")
          : t("This picture could not be opened.")
      );
    } finally {
      setBusy(false);
    }
  };

  const fromCameraPicture = async (uri: string) => {
    setScanning(false);
    setBusy(true);
    try {
      takeRead(await readCameraPicture(uri));
    } catch {
      setProblem(t("This picture could not be opened."));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    // A name that only came from the contact does not replace the one given to the typed account.
    const taken = canReplace && prefilledHolder && draft.accountName === prefilledHolder ? { ...draft, accountName: "" } : draft;
    const result = await onSave(taken, code, canReplace);
    setBusy(false);
    if (result === "ok") {
      onClose();
      return;
    }
    setCanReplace(result === "typed");
    setProblem(
      result === "typed"
        ? t("You typed this account for {{name}} before. Replace it with the scanned code?", { name: personName })
        : result === "exists"
          ? own
            ? t("This account or QR code is already one of your receiving accounts.")
            : t("This account or QR code is already saved for {{name}}.", { name: personName })
          : t("Could not save the QR code.")
    );
  };

  const typed = draft?.source === "typed";
  const account = typed ? cleanAccountNumber(draft.accountNumber) : "";
  const typedPayload = typed ? typedQrPayload(draft.bankId, account) : "";
  const numberError = typed && !isAccountNumber(account) ? t("Enter letters and digits only, 40 at most.") : "";
  // The bank and number are checked by eye when they are new or were changed.
  const mustCheck = typed && (!code || code.bankId !== draft.bankId || code.accountNumber !== account);
  const toCheck = () => {
    setShowErrors(true);
    if (!bankChosen || numberError) return;
    change({ accountNumber: account });
    setChecking(true);
  };

  const parsed = draft && !typed ? parsePaymentQr(draft.payload) : null;
  // The bank and account of a VietQR come from the code itself.
  const exact = parsed?.kind === "vietqr";
  const bankLocked = exact && Boolean(parsed.bankId);
  const amount = draft ? paymentQrAmount(draft.payload) : null;
  const title = checking ? t("Check the account") : code ? (typed ? t("Account details") : t("QR details")) : t("Add account or QR");

  const detailFields = (item: PaymentQrDraft) => (
    <>
      <Field
        label={t("Account holder")}
        value={item.accountName}
        onChangeText={(accountName) => change({ accountName })}
        hint={prefilledHolder && item.accountName === prefilledHolder ? (own ? t("Taken from your profile, please check it.") : t("Taken from your contacts, please check it.")) : undefined}
      />
      <Field label={t("Label")} value={item.label} onChangeText={(label) => change({ label })} placeholder={t("Optional, e.g. salary account")} />
    </>
  );

  return (
    <BottomSheetModal
      visible={visible}
      title={title}
      onClose={onClose}
      footer={
        draft && !picking ? (
          <>
            {checking ? (
              <SecondaryButton
                icon="edit"
                text={t("Edit")}
                onPress={() => {
                  setChecking(false);
                  setProblem("");
                }}
              />
            ) : (
              <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
            )}
            {mustCheck && !checking ? (
              <PrimaryButton icon="check" text={t("Continue")} onPress={toCheck} />
            ) : (
              <PrimaryButton icon="save" text={canReplace ? t("Replace") : t("Save")} onPress={save} disabled={busy} />
            )}
          </>
        ) : undefined
      }
    >
      {problem ? <Text style={[common.hint, styles.problem]}>{problem}</Text> : null}

      {picking && found ? (
        <FoundAccountsPicker read={found} from={readFrom} bankId={pickBank} onBankChange={setPickBank} onPick={pickFound} onNone={noneFound} />
      ) : null}

      {!draft && !picking && choices.length === 0 ? (
        <View style={styles.stack}>
          <Text style={common.hint}>{t("Only what the QR says is saved, not the picture.")}</Text>
          <SecondaryButton icon="image" text={t("From photos")} onPress={fromPhotos} disabled={busy} style={styles.stackButton} />
          <SecondaryButton icon="search" text={t("Scan with camera")} onPress={() => setScanning(true)} disabled={busy} style={styles.stackButton} />
          <SecondaryButton icon="edit" text={t("Type the account number")} onPress={startTyped} disabled={busy} style={styles.stackButton} />
        </View>
      ) : null}

      {!draft && choices.length > 0 ? (
        <View style={styles.stack}>
          <Text style={common.hint}>{t("This picture has several QR codes. Choose the one to save.")}</Text>
          {choices.map((item) => (
            <ActionOption key={item.payload} icon="card" text={describe(item)} onPress={() => startDraft(item)} />
          ))}
        </View>
      ) : null}

      {draft && typed && checking ? (
        <View style={styles.stack}>
          <View style={styles.bankRow}>
            <BankMark bankId={draft.bankId} height={30} />
            <Text style={[common.rowTitle, common.flex]}>{findBank(draft.bankId)?.name ?? (draft.label || bankLabel(OTHER))}</Text>
          </View>
          <Text style={styles.bigNumber}>{groupAccountNumber(account)}</Text>
          {draft.accountName ? <Text style={common.rowMeta}>{draft.accountName}</Text> : null}
          <Text style={common.hint}>{t("IOMoney cannot check this with the bank. Before you send money, check the recipient's name in your banking app.")}</Text>
          {typedPayload ? (
            <View style={styles.preview}>
              <QrCode value={typedPayload} size={184} radius={18} />
            </View>
          ) : (
            <Text style={common.hint}>{t("No QR is made for wallets, other banks and numbers over 19 characters: this account can only be copied.")}</Text>
          )}
        </View>
      ) : null}

      {draft && typed && !checking && !picking ? (
        <View style={styles.stack}>
          {readFrom ? (
            <Text style={common.hint}>
              {readFrom === "picture"
                ? t("Read from the picture: check the bank, number and name before saving.")
                : t("Read from the copied text: check the bank, number and name before saving.")}
            </Text>
          ) : null}
          <View style={styles.pasteRow}>
            {found && !found.clear ? <PillButton icon="list" text={t("Choose another account found")} onPress={() => setPicking(true)} /> : null}
            <PillButton icon="copy" text={t("Paste account details")} onPress={paste} />
          </View>
          <SelectButton
            title={t("Bank or wallet")}
            options={BANK_OPTIONS}
            value={bankChosen ? draft.bankId ?? OTHER : NOT_CHOSEN}
            onChange={(id) => {
              setBankChosen(true);
              change({ bankId: id || null });
            }}
            label={bankLabel}
            leading={bankLeading}
          />
          {showErrors && !bankChosen ? <Text style={[common.hint, styles.problem]}>{t("Choose the bank or wallet first.")}</Text> : null}
          <Field
            label={findBank(draft.bankId)?.kind === "bank" ? t("Account number (not a card number)") : t("Account or phone number")}
            value={draft.accountNumber}
            onChangeText={(accountNumber) => change({ accountNumber })}
            error={showErrors && numberError ? numberError : undefined}
          />
          {detailFields(draft)}
        </View>
      ) : null}

      {draft && !typed ? (
        <View style={styles.stack}>
          <View style={styles.preview}>
            <QrCode value={draft.payload} size={184} radius={18} />
          </View>
          {/* Two detail rows share their divider; otherwise these are fields. */}
          <View style={bankLocked ? undefined : styles.stack}>
            {bankLocked ? (
              <DetailRow label={t("Bank")} value={bankLabel(draft.bankId ?? OTHER)} />
            ) : (
              <SelectButton title={t("Bank or wallet")} options={BANK_OPTIONS} value={draft.bankId ?? OTHER} onChange={(id) => change({ bankId: id || null })} label={bankLabel} leading={bankLeading} />
            )}
            {exact ? (
              <DetailRow label={t("Account number")} value={draft.accountNumber} last />
            ) : (
              <Field
                label={t("Account or phone number")}
                value={draft.accountNumber}
                onChangeText={(accountNumber) => change({ accountNumber })}
                hint={t("This QR does not say its account number. Type it to be able to copy it.")}
              />
            )}
          </View>
          {amount ? <Text style={common.hint}>{t("This QR asks for exactly {{amount}}: it may only work for one payment.", { amount: formatVnd(amount) })}</Text> : null}
          {detailFields(draft)}
        </View>
      ) : null}

      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onCode={(payload) => {
          setScanning(false);
          takeRead({ codes: [parsePaymentQr(payload)], text: null, textLoading: false });
        }}
        onPicture={fromCameraPicture}
      />
    </BottomSheetModal>
  );
}

function describe(item: ParsedQr) {
  if (item.kind === "vietqr") return [findBank(item.bankId)?.shortName ?? item.bin, item.accountNumber].join(" · ");
  if (item.kind === "wallet") return [findBank(item.bankId)?.shortName, item.accountNumber].filter(Boolean).join(" · ");
  return item.payload.length > 48 ? `${item.payload.slice(0, 48)}...` : item.payload;
}

/**
 * Full-screen live scanner. Reports the first QR it sees, or a photo taken to read the account
 * details written on screen or paper when there is no QR.
 */
export function QrScanner({
  visible,
  onClose,
  onCode,
  onPicture
}: {
  visible: boolean;
  onClose: () => void;
  onCode: (payload: string) => void;
  onPicture: (uri: string) => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const done = useRef(false);
  const camera = useRef<CameraView>(null);
  const [taking, setTaking] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const takePhoto = async () => {
    if (done.current || taking) return;
    setTaking(true);
    setPhotoFailed(false);
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9, shutterSound: false });
      if (!photo?.uri) throw new Error("no photo");
      // A QR seen while the photo was taken already won.
      if (done.current) dropCameraPicture(photo.uri);
      else {
        done.current = true;
        onPicture(photo.uri);
      }
    } catch {
      setPhotoFailed(true);
    } finally {
      setTaking(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    done.current = false;
    setPhotoFailed(false);
    if (permission && !permission.granted && permission.canAskAgain) requestPermission().catch(() => undefined);
    // Asked once per opening; the answer arrives through `permission`.
  }, [visible, Boolean(permission)]);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.scanner, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.scannerHead}>
          <Text style={styles.scannerTitle}>{t("Scan payment QR")}</Text>
          <IconButton icon="close" label={t("Close")} onPress={onClose} bordered />
        </View>
        {visible && permission?.granted ? (
          <View style={styles.cameraFrame}>
            <CameraView
              ref={camera}
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (done.current || !data) return;
                done.current = true;
                onCode(data);
              }}
            />
          </View>
        ) : null}
        {permission && !permission.granted ? (
          <View style={styles.stack}>
            <Text style={styles.scannerText}>{t("Camera access is off. Allow it in the phone's Settings, or pick the QR from your photos.")}</Text>
            <PrimaryButton
              icon="settings"
              text={permission.canAskAgain ? t("Allow camera") : t("Open Settings")}
              onPress={() => {
                if (permission.canAskAgain) requestPermission().catch(() => undefined);
                else Linking.openSettings().catch(() => undefined);
              }}
              style={styles.stackButton}
            />
          </View>
        ) : (
          <View style={styles.stack}>
            <Text style={styles.scannerText}>{t("Point the camera at the QR code.")}</Text>
            {canReadText && permission?.granted ? (
              <SecondaryButton icon="image" text={t("No QR? Photograph the account details")} onPress={takePhoto} disabled={taking} style={styles.stackButton} />
            ) : null}
            {photoFailed ? <Text style={[styles.scannerText, styles.problem]}>{t("The photo could not be taken. Try again.")}</Text> : null}
          </View>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    problem: { color: c.danger, marginBottom: space.sm },
    stack: { gap: space.sm },
    // Buttons flex in rows by default; in this column they size to their content.
    stackButton: { flex: 0, flexBasis: "auto" },
    // Under the hint, like a chip group: a pill that wraps keeps a gap below the one above.
    pasteRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    bankRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    bigNumber: { color: c.text, fontSize: type.size.heading, fontFamily: f.extraBold, letterSpacing: 1 },
    preview: { alignItems: "center", paddingVertical: space.sm },
    scanner: { flex: 1, backgroundColor: c.background, paddingHorizontal: space.lg, gap: space.md },
    scannerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
    scannerTitle: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold },
    cameraFrame: { flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: c.surfaceRaised },
    camera: { flex: 1 },
    scannerText: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, textAlign: "center" }
  };
});
