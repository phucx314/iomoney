import { useEffect, useRef, useState } from "react";
import { copyAccountNumber } from "../../../application/paymentQr";
import { findBank } from "../../../domain/banks";
import { PaymentQrCode } from "../../../domain/types";
import { hasPaymentQr } from "../../../domain/vietqr";
import { t } from "../../../i18n";

/** "Techcombank", "MoMo", the label the user gave, or just "Payment QR". */
export function paymentQrTitle(code: PaymentQrCode) {
  return findBank(code.bankId)?.shortName || code.label || (hasPaymentQr(code) ? t("Payment QR") : t("Account"));
}

/** The user's label, unless the title says it already. */
export function paymentQrLabel(code: PaymentQrCode) {
  const bank = findBank(code.bankId);
  return bank && code.label !== bank.shortName ? code.label : "";
}

/** How it was saved: typed by hand, or an old picture. "" for a scanned code. */
export function paymentQrNote(code: PaymentQrCode) {
  if (code.source === "typed") return code.payload ? t("Typed by hand.") : t("Typed by hand, no QR.");
  if (code.imageUri && !code.payload) return code.unreadable ? t("Saved as a picture: add it again to copy the account.") : t("Saved as a picture.");
  return "";
}

/** What the face of a card says about how it was saved: only that an old picture must be added again. */
export function paymentQrCardNote(code: PaymentQrCode) {
  return code.imageUri && !code.payload && code.unreadable ? t("Picture only: add it again to copy.") : "";
}

/** "Often used" / "No longer used"; "" for a normal account. */
export function paymentQrUsageText(code: Pick<PaymentQrCode, "usage">) {
  return code.usage === "favourite" ? t("Often used") : code.usage === "unused" ? t("No longer used") : "";
}

/** "Copied" for a moment after a copy. */
export function useCopied() {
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
