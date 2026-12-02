/**
 * Popular Vietnamese banks and wallets for payment QR cards. BINs are the NAPAS acquirer ids,
 * checked against VietQR's public bank list (api.vietqr.io/v2/banks).
 * `color` / `colorAlt` are approximate brand colors, mostly sampled from logos (data, not theme
 * colors): a bank card looks the same on every theme.
 */
export type Bank = {
  id: string;
  /** NAPAS acquirer id inside a VietQR payload; null when none is published (picked by hand only). */
  bin: string | null;
  shortName: string;
  name: string;
  kind: "bank" | "wallet";
  color: string;
  colorAlt: string;
};

export const BANKS: Bank[] = [
  { id: "vietcombank", bin: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại thương Việt Nam", kind: "bank", color: "#005030", colorAlt: "#8CC541" },
  { id: "vietinbank", bin: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công thương Việt Nam", kind: "bank", color: "#005992", colorAlt: "#D71149" },
  { id: "bidv", bin: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam", kind: "bank", color: "#006B68", colorAlt: "#FFC62F" },
  { id: "agribank", bin: "970405", shortName: "Agribank", name: "Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam", kind: "bank", color: "#AE1C3F", colorAlt: "#00874A" },
  { id: "techcombank", bin: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ thương Việt Nam", kind: "bank", color: "#ED1C24", colorAlt: "#000000" },
  { id: "mb", bin: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân đội", kind: "bank", color: "#141ED2", colorAlt: "#EB2D4B" },
  { id: "acb", bin: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu", kind: "bank", color: "#1F419B", colorAlt: "#00AEEF" },
  { id: "vpbank", bin: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng", kind: "bank", color: "#00B74F", colorAlt: "#E10600" },
  { id: "tpbank", bin: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong", kind: "bank", color: "#5E2E86", colorAlt: "#F58220" },
  { id: "sacombank", bin: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín", kind: "bank", color: "#0A5DA8", colorAlt: "#F58220" },
  { id: "hdbank", bin: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh", kind: "bank", color: "#C9252B", colorAlt: "#FFDD00" },
  { id: "vib", bin: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam", kind: "bank", color: "#0066B3", colorAlt: "#F7941D" },
  { id: "shb", bin: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội", kind: "bank", color: "#F7941E", colorAlt: "#2E3192" },
  { id: "seabank", bin: "970440", shortName: "SeABank", name: "Ngân hàng TMCP Đông Nam Á", kind: "bank", color: "#D71920", colorAlt: "#8A1116" },
  { id: "ocb", bin: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông", kind: "bank", color: "#008C44", colorAlt: "#E39717" },
  { id: "msb", bin: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải Việt Nam", kind: "bank", color: "#EC2028", colorAlt: "#F36F25" },
  { id: "eximbank", bin: "970431", shortName: "Eximbank", name: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam", kind: "bank", color: "#005D98", colorAlt: "#028FCE" },
  { id: "lpbank", bin: "970449", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát Việt Nam", kind: "bank", color: "#F5821F", colorAlt: "#8A4B16" },
  { id: "namabank", bin: "970428", shortName: "Nam A Bank", name: "Ngân hàng TMCP Nam Á", kind: "bank", color: "#0072BC", colorAlt: "#F7B32B" },
  { id: "bvbank", bin: "970454", shortName: "BVBank", name: "Ngân hàng TMCP Bản Việt", kind: "bank", color: "#003DA5", colorAlt: "#00A3E0" },
  { id: "timo", bin: "963388", shortName: "Timo", name: "Ngân hàng số Timo by BVBank", kind: "bank", color: "#553D80", colorAlt: "#FE9323" },
  { id: "cake", bin: "546034", shortName: "Cake", name: "Ngân hàng số Cake by VPBank", kind: "bank", color: "#FF37A5", colorAlt: "#8E2DE2" },
  { id: "momo", bin: "971025", shortName: "MoMo", name: "Ví điện tử MoMo", kind: "wallet", color: "#A50064", colorAlt: "#D82D8B" },
  { id: "zalopay", bin: "971101", shortName: "ZaloPay", name: "Ví điện tử ZaloPay", kind: "wallet", color: "#0033C9", colorAlt: "#00CF6A" },
  // Not in the public BIN list, and its codes carry no documented mark: never detected, only picked.
  { id: "shopeepay", bin: null, shortName: "ShopeePay", name: "Ví điện tử ShopeePay", kind: "wallet", color: "#EE4D2D", colorAlt: "#FF9A3C" }
];

const BY_ID = new Map(BANKS.map((bank) => [bank.id, bank]));
const BY_BIN = new Map(BANKS.flatMap((bank) => (bank.bin ? [[bank.bin, bank] as const] : [])));

export function findBank(id: string | null | undefined): Bank | null {
  return id ? BY_ID.get(id) ?? null : null;
}

export function bankByBin(bin: string | null | undefined): Bank | null {
  return bin ? BY_BIN.get(bin) ?? null : null;
}
