/**
 * Banking and wallet apps quick pay can open (Android only): the app is started by its package name,
 * after the QR picture is saved and the transfer note copied. No link service is involved.
 *
 * Package names were checked one by one on Google Play on 2026-12-07, the ones after Zalopay on
 * 2026-12-08 (https://play.google.com/store/apps/details?id=<package>: page found, its title is the
 * app's name, shown next to each, and its developer is the bank). VietQR's public list (api.vietqr.io/v2/android-app-deeplinks) has the
 * apps' names but no package names, so it was only used to pick the common ones. Add an app only
 * after checking its package the same way; it also needs a <queries> entry in
 * modules/app-launcher/android/src/main/AndroidManifest.xml, or Android 11+ will not see it.
 */
export type BankApp = {
  id: string;
  name: string;
  /** On buttons: "Open MB". */
  short: string;
  /** Android package name. */
  androidPackage: string;
  /** The bank in banks.ts, for its logo; null when it has none. */
  bankId: string | null;
};

export const BANK_APPS: BankApp[] = [
  { id: "vcb", name: "VCB Digibank", short: "VCB", androidPackage: "com.VCB", bankId: "vietcombank" }, // "VCB Digibank"
  { id: "mb", name: "MB Bank", short: "MB", androidPackage: "com.mbmobile", bankId: "mb" }, // "MB Bank"
  { id: "tcb", name: "Techcombank", short: "Techcombank", androidPackage: "vn.com.techcombank.bb.app", bankId: "techcombank" }, // "Techcombank Mobile"
  { id: "bidv", name: "BIDV SmartBanking", short: "BIDV", androidPackage: "com.vnpay.bidv", bankId: "bidv" }, // "BIDV SmartBanking"
  { id: "icb", name: "VietinBank iPay", short: "VietinBank", androidPackage: "com.vietinbank.ipay", bankId: "vietinbank" }, // "VietinBank iPay"
  { id: "acb", name: "ACB ONE", short: "ACB", androidPackage: "mobile.acb.com.vn", bankId: "acb" }, // "ACB ONE"
  { id: "tpb", name: "TPBank Mobile", short: "TPBank", androidPackage: "com.tpb.mb.gprsandroid", bankId: "tpbank" }, // "TPBank Mobile"
  { id: "vpb", name: "VPBank NEO", short: "VPBank", androidPackage: "com.vnpay.vpbankonline", bankId: "vpbank" }, // "VPBank NEO"
  { id: "stb", name: "Sacombank Pay", short: "Sacombank", androidPackage: "com.sacombank.ewallet", bankId: "sacombank" }, // "SACOMBANK PAY"
  { id: "vba", name: "Agribank Plus", short: "Agribank", androidPackage: "com.vnpay.Agribank3g", bankId: "agribank" }, // "Agribank Plus"
  { id: "momo", name: "MoMo", short: "MoMo", androidPackage: "com.mservice.momotransfer", bankId: "momo" }, // "MoMo-Trợ Thủ Tài Chính với AI"
  { id: "zalopay", name: "Zalopay", short: "Zalopay", androidPackage: "vn.com.vng.zalopay", bankId: "zalopay" }, // "Zalopay-Thanh toán & Tài chính"
  { id: "cake", name: "Cake", short: "Cake", androidPackage: "xyz.be.cake", bankId: "cake" }, // "CAKE - Digital Banking"
  { id: "timo", name: "Timo", short: "Timo", androidPackage: "io.lifestyle.plus", bankId: "timo" }, // "Timo" (BVBank)
  { id: "vib", name: "MyVIB", short: "MyVIB", androidPackage: "com.vib.myvib2", bankId: "vib" }, // "MyVIB"
  { id: "hdb", name: "HDBank", short: "HDBank", androidPackage: "com.vnpay.hdbank", bankId: "hdbank" }, // "HDBank"
  { id: "shb", name: "SHB SAHA", short: "SHB", androidPackage: "vn.shb.saha.mbanking", bankId: "shb" }, // "SHB SAHA"
  { id: "ocb", name: "OCB OMNI", short: "OCB", androidPackage: "vn.com.ocb.awe", bankId: "ocb" }, // "OCB OMNI"
  { id: "msb", name: "MSB mBank", short: "MSB", androidPackage: "vn.com.msb.smartBanking", bankId: "msb" }, // "MSB mBank"
  { id: "seab", name: "SeAMobile", short: "SeABank", androidPackage: "vn.com.seabank.mb1", bankId: "seabank" }, // "SeAMobile"
  { id: "lpb", name: "LPBank Plus", short: "LPBank", androidPackage: "vn.com.lpbank.digibank", bankId: "lpbank" }, // "LPBank Plus"
  { id: "eib", name: "Eximbank EDigi", short: "Eximbank", androidPackage: "com.vnpay.EximBankOmni", bankId: "eximbank" }, // "Eximbank EDigi"
  { id: "nab", name: "Nam A Bank Open Banking", short: "Nam A Bank", androidPackage: "ops.namabank.com.vn", bankId: "namabank" }, // "Nam A Bank Open Banking"
  { id: "shinhan", name: "Shinhan SOL", short: "Shinhan", androidPackage: "com.shinhan.global.vn.bank", bankId: null } // "Shinhan SOL Viet Nam"
];

export function findBankApp(id: string) {
  return BANK_APPS.find((app) => app.id === id) ?? null;
}

/** The apps on this phone, in the list's order. */
export function installedBankApps(isInstalled: (androidPackage: string) => boolean, apps: BankApp[] = BANK_APPS) {
  return apps.filter((app) => isInstalled(app.androidPackage));
}

/** The chosen apps that are still installed, in the order they were chosen; unknown ids are skipped. */
export function chosenBankApps(ids: string[], installed: BankApp[]) {
  return ids.map((id) => installed.find((app) => app.id === id)).filter((app): app is BankApp => Boolean(app));
}

/** Play Store page of an app: the store app first, the web page if there is no store app. */
export function storeLinks(androidPackage: string) {
  return { market: `market://details?id=${androidPackage}`, web: `https://play.google.com/store/apps/details?id=${androidPackage}` };
}

export type BankAppLaunchSteps = {
  /** Saves the QR picture to the gallery; false when it could not be saved. */
  saveImage: () => Promise<boolean>;
  copyNote: () => Promise<void>;
  isInstalled: (androidPackage: string) => boolean;
  /** Starts the app; false when it could not be started. */
  launch: (androidPackage: string) => boolean;
};

export type BankAppLaunchResult = "opened" | "not_saved" | "not_installed" | "failed";

/**
 * Opening a banking app from quick pay, in this order: save the QR picture (the bank app scans it
 * from the gallery), copy the transfer note, then start the app. Nothing is started when the
 * picture could not be saved; an app that is not installed (any more) is reported before anything
 * is saved.
 */
export async function launchBankApp(app: BankApp, steps: BankAppLaunchSteps): Promise<BankAppLaunchResult> {
  if (!steps.isInstalled(app.androidPackage)) return "not_installed";
  if (!(await steps.saveImage())) return "not_saved";
  await steps.copyNote();
  return steps.launch(app.androidPackage) ? "opened" : "failed";
}
