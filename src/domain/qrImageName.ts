import { findBank } from "./banks";
import type { PaymentQrCode } from "./types";

/** "IOMoney-QR-MBBank-6789": file name of a saved QR picture, without its extension. */
export function qrImageName(code: Pick<PaymentQrCode, "bankId" | "accountNumber">) {
  const plain = (text: string) => text.replace(/[^0-9A-Za-z]/g, "");
  const bank = plain(findBank(code.bankId)?.shortName ?? "");
  return ["IOMoney-QR", bank, plain(code.accountNumber).slice(-4)].filter(Boolean).join("-");
}
