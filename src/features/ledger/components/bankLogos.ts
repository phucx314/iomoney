import type { ImageSourcePropType } from "react-native";

/**
 * Bundled logos (assets/bank-logos, from VietQR's public list, blank margins trimmed) with their
 * pixel width. Only bankLogo reads this, so where logos come from can change here alone.
 */
const LOGOS: Record<string, { source: ImageSourcePropType; width: number }> = {
  vietcombank: { source: require("../../../../assets/bank-logos/vietcombank.png"), width: 420 },
  vietinbank: { source: require("../../../../assets/bank-logos/vietinbank.png"), width: 420 },
  bidv: { source: require("../../../../assets/bank-logos/bidv.png"), width: 420 },
  agribank: { source: require("../../../../assets/bank-logos/agribank.png"), width: 420 },
  techcombank: { source: require("../../../../assets/bank-logos/techcombank.png"), width: 420 },
  mb: { source: require("../../../../assets/bank-logos/mb.png"), width: 355 },
  acb: { source: require("../../../../assets/bank-logos/acb.png"), width: 370 },
  vpbank: { source: require("../../../../assets/bank-logos/vpbank.png"), width: 420 },
  tpbank: { source: require("../../../../assets/bank-logos/tpbank.png"), width: 420 },
  sacombank: { source: require("../../../../assets/bank-logos/sacombank.png"), width: 420 },
  hdbank: { source: require("../../../../assets/bank-logos/hdbank.png"), width: 409 },
  vib: { source: require("../../../../assets/bank-logos/vib.png"), width: 245 },
  shb: { source: require("../../../../assets/bank-logos/shb.png"), width: 413 },
  seabank: { source: require("../../../../assets/bank-logos/seabank.png"), width: 419 },
  ocb: { source: require("../../../../assets/bank-logos/ocb.png"), width: 416 },
  msb: { source: require("../../../../assets/bank-logos/msb.png"), width: 420 },
  eximbank: { source: require("../../../../assets/bank-logos/eximbank.png"), width: 420 },
  lpbank: { source: require("../../../../assets/bank-logos/lpbank.png"), width: 420 },
  namabank: { source: require("../../../../assets/bank-logos/namabank.png"), width: 420 },
  bvbank: { source: require("../../../../assets/bank-logos/bvbank.png"), width: 420 },
  timo: { source: require("../../../../assets/bank-logos/timo.png"), width: 327 },
  cake: { source: require("../../../../assets/bank-logos/cake.png"), width: 392 },
  // Redrawn as vectors and exported large (the list's MoMo was 93px wide; it has no ShopeePay).
  momo: { source: require("../../../../assets/bank-logos/momo.png"), width: 930 },
  zalopay: { source: require("../../../../assets/bank-logos/zalopay.png"), width: 420 },
  shopeepay: { source: require("../../../../assets/bank-logos/shopeepay.png"), width: 937 }
};

/**
 * A bank's logo, or null to draw its monogram: it has none, or the picture is too small to be
 * drawn `width` wide without blurring.
 */
export function bankLogo(bankId: string, width = 0): ImageSourcePropType | null {
  const logo = LOGOS[bankId];
  return logo && logo.width >= width * 1.3 ? logo.source : null;
}
