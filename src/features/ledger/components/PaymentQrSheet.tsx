import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { Linking, Modal, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pickQrFromPhotos, QrScannerUnavailableError } from "../../../application/paymentQr";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { BANKS, findBank } from "../../../domain/banks";
import { PaymentQrCode } from "../../../domain/types";
import { ParsedQr, parsePaymentQr, paymentQrAmount, paymentQrDraft, withHolderName } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { BottomSheetModal, DetailRow, Field, IconButton, PrimaryButton, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { makeStyles } from "../../../theme";
import { ActionOption } from "./BulkActionsToolbar";
import { bankLeading } from "./BankMark";
import { QrCode } from "./QrCode";

export type SaveQrResult = "ok" | "exists" | "error";

type PaymentQrSheetProps = {
  visible: boolean;
  personName: string;
  /** The contact's own name, offered as account holder when a new QR names none. */
  holderName: string;
  /** A saved code to edit its details; null to add a new one. */
  code: PaymentQrCode | null;
  onClose: () => void;
  onSave: (draft: PaymentQrDraft, code: PaymentQrCode | null) => Promise<SaveQrResult>;
};

const OTHER = "";
const BANK_OPTIONS = [...BANKS.map((bank) => bank.id), OTHER];
const bankLabel = (id: string) => findBank(id)?.shortName ?? t("Other");

/**
 * Adds a payment QR: read from a photo or with the camera, check what it says, save. A VietQR
 * names its bank and account exactly, so those are not editable; other codes let the user choose
 * the bank or wallet. Nothing is saved when no code could be read.
 */
export function PaymentQrSheet({ visible, personName, holderName, code, onClose, onSave }: PaymentQrSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const [draft, setDraft] = useState<PaymentQrDraft | null>(null);
  // The holder name that came from the contact, not from the QR.
  const [prefilledHolder, setPrefilledHolder] = useState("");
  const [choices, setChoices] = useState<ParsedQr[]>([]);
  const [problem, setProblem] = useState("");
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(code ? { payload: code.payload, bankId: code.bankId, accountNumber: code.accountNumber, accountName: code.accountName, label: code.label } : null);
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

  const takeCodes = (codes: ParsedQr[]) => {
    const usable = codes.filter((item) => item.kind !== "damaged");
    if (usable.length === 0) {
      setProblem(
        codes.length > 0
          ? t("This QR code is damaged: its check digits do not match. Nothing was saved. Try a clearer picture.")
          : t("No QR code found in this picture. Nothing was saved. Try a clearer or closer one.")
      );
      return;
    }
    setProblem("");
    if (usable.length === 1) startDraft(usable[0]);
    else setChoices(usable);
  };

  const fromPhotos = async () => {
    setBusy(true);
    try {
      const codes = await pickQrFromPhotos();
      if (codes) takeCodes(codes);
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

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const result = await onSave(draft, code);
    setBusy(false);
    if (result === "ok") onClose();
    else setProblem(result === "exists" ? t("This QR code is already saved for {{name}}.", { name: personName }) : t("Could not save the QR code."));
  };

  const parsed = draft ? parsePaymentQr(draft.payload) : null;
  // The bank and account of a VietQR come from the code itself.
  const exact = parsed?.kind === "vietqr";
  const bankLocked = exact && Boolean(parsed.bankId);
  const amount = draft ? paymentQrAmount(draft.payload) : null;
  const title = code ? t("QR details") : t("Add payment QR");

  return (
    <BottomSheetModal
      visible={visible}
      title={title}
      onClose={onClose}
      footer={
        draft ? (
          <>
            <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
            <PrimaryButton icon="save" text={t("Save")} onPress={save} disabled={busy} />
          </>
        ) : undefined
      }
    >
      {problem ? <Text style={[common.hint, styles.problem]}>{problem}</Text> : null}

      {!draft && choices.length === 0 ? (
        <View style={styles.stack}>
          <Text style={common.hint}>{t("Only what the QR says is saved, not the picture.")}</Text>
          <SecondaryButton icon="image" text={t("From photos")} onPress={fromPhotos} disabled={busy} style={styles.stackButton} />
          <SecondaryButton icon="search" text={t("Scan with camera")} onPress={() => setScanning(true)} disabled={busy} style={styles.stackButton} />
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

      {draft ? (
        <View style={styles.stack}>
          <View style={styles.preview}>
            <QrCode value={draft.payload} size={184} radius={18} />
          </View>
          {/* Two detail rows share their divider; otherwise these are fields. */}
          <View style={bankLocked ? undefined : styles.stack}>
            {bankLocked ? (
              <DetailRow label={t("Bank")} value={bankLabel(draft.bankId ?? OTHER)} />
            ) : (
              <SelectButton title={t("Bank or wallet")} options={BANK_OPTIONS} value={draft.bankId ?? OTHER} onChange={(id) => setDraft({ ...draft, bankId: id || null })} label={bankLabel} leading={bankLeading} />
            )}
            {exact ? (
              <DetailRow label={t("Account number")} value={draft.accountNumber} last />
            ) : (
              <Field
                label={t("Account or phone number")}
                value={draft.accountNumber}
                onChangeText={(accountNumber) => setDraft({ ...draft, accountNumber })}
                hint={t("This QR does not say its account number. Type it to be able to copy it.")}
              />
            )}
          </View>
          {amount ? <Text style={common.hint}>{t("This QR asks for exactly {{amount}}: it may only work for one payment.", { amount: formatVnd(amount) })}</Text> : null}
          <Field
            label={t("Account holder")}
            value={draft.accountName}
            onChangeText={(accountName) => setDraft({ ...draft, accountName })}
            hint={prefilledHolder && draft.accountName === prefilledHolder ? t("Taken from your contacts, please check it.") : undefined}
          />
          <Field label={t("Label")} value={draft.label} onChangeText={(label) => setDraft({ ...draft, label })} placeholder={t("Optional, e.g. salary account")} />
        </View>
      ) : null}

      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onCode={(payload) => {
          setScanning(false);
          takeCodes([parsePaymentQr(payload)]);
        }}
      />
    </BottomSheetModal>
  );
}

function describe(item: ParsedQr) {
  if (item.kind === "vietqr") return [findBank(item.bankId)?.shortName ?? item.bin, item.accountNumber].join(" · ");
  if (item.kind === "wallet") return [findBank(item.bankId)?.shortName, item.accountNumber].filter(Boolean).join(" · ");
  return item.payload.length > 48 ? `${item.payload.slice(0, 48)}...` : item.payload;
}

/** Full-screen live scanner. Reports the first QR it sees. */
function QrScanner({ visible, onClose, onCode }: { visible: boolean; onClose: () => void; onCode: (payload: string) => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const done = useRef(false);

  useEffect(() => {
    if (!visible) return;
    done.current = false;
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
          <Text style={styles.scannerText}>{t("Point the camera at the QR code.")}</Text>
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
    preview: { alignItems: "center", paddingVertical: space.sm },
    scanner: { flex: 1, backgroundColor: c.background, paddingHorizontal: space.lg, gap: space.md },
    scannerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
    scannerTitle: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold },
    cameraFrame: { flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: c.surfaceRaised },
    camera: { flex: 1 },
    scannerText: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, textAlign: "center" }
  };
});
