import { Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Bank } from "../../../domain/banks";
import { t } from "../../../i18n";
import { makeStyles } from "../../../theme";

export type PaymentQrCardProps = {
  /** Null for an unknown bank or another kind of code. */
  bank: Bank | null;
  payload: string;
  accountNumber: string;
  accountName: string;
  label: string;
  /** Width of the card. */
  size: number;
};

/**
 * Plain card for a payment QR, used until the bank-branded card lands (same props). The code keeps
 * the library's black on white with a quiet zone, on every theme, so any phone can scan it.
 */
export function PaymentQrCard({ bank, payload, accountNumber, accountName, label, size }: PaymentQrCardProps) {
  const styles = useStyles();
  const title = bank?.shortName || label || t("Payment QR");
  return (
    <View style={[styles.card, { width: size }]}>
      <View style={[styles.stripe, bank ? { backgroundColor: bank.color } : null]} />
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {bank && label && label !== bank.shortName ? (
        <Text style={styles.meta} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
      <QrImage payload={payload} size={Math.round(size * 0.74)} />
      {accountName ? <Text style={styles.meta}>{accountName}</Text> : null}
      {accountNumber ? (
        <Text style={styles.account} selectable>
          {accountNumber}
        </Text>
      ) : null}
    </View>
  );
}

/** Only the code, black on white. Nothing is drawn when the text is too long for a QR. */
export function QrImage({ payload, size }: { payload: string; size: number }) {
  const quiet = Math.round(size / 16);
  return <QRCode value={payload} size={size - quiet * 2} quietZone={quiet} ecl="M" onError={() => undefined} />;
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    card: {
      alignItems: "center",
      gap: space.sm,
      paddingBottom: space.lg,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      overflow: "hidden"
    },
    stripe: { height: 10, alignSelf: "stretch", backgroundColor: c.accent },
    title: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold, paddingHorizontal: space.md },
    meta: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, textAlign: "center", paddingHorizontal: space.md },
    account: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold, paddingHorizontal: space.md, textAlign: "center" }
  };
});
