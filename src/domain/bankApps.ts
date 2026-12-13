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
  /**
   * On buttons ("MB", "Open MB"): the name people call it by, short enough for two app buttons and
   * "Other…" on one row of a 360dp phone (Techcombank -> TCB, VietinBank -> VTB).
   */
  short: string;
  /** Android package name. */
  androidPackage: string;
  /** The bank in banks.ts, for its logo; null when it has none. */
  bankId: string | null;
  /**
   * Quick pay sends it the QR picture (its share screen) instead of only starting it, unless turned
   * off in the check sheet: set only for apps seen on a phone to open their transfer with the
   * account filled in from a shared QR picture.
   */
  shareQrByDefault?: boolean;
};

export const BANK_APPS: BankApp[] = [
  { id: "vcb", name: "VCB Digibank", short: "VCB", androidPackage: "com.VCB", bankId: "vietcombank" }, // "VCB Digibank"
  { id: "mb", name: "MB Bank", short: "MB", androidPackage: "com.mbmobile", bankId: "mb" }, // "MB Bank"
  { id: "tcb", name: "Techcombank", short: "TCB", androidPackage: "vn.com.techcombank.bb.app", bankId: "techcombank", shareQrByDefault: true }, // "Techcombank Mobile"
  { id: "bidv", name: "BIDV SmartBanking", short: "BIDV", androidPackage: "com.vnpay.bidv", bankId: "bidv" }, // "BIDV SmartBanking"
  { id: "icb", name: "VietinBank iPay", short: "VTB", androidPackage: "com.vietinbank.ipay", bankId: "vietinbank" }, // "VietinBank iPay"
  { id: "acb", name: "ACB ONE", short: "ACB", androidPackage: "mobile.acb.com.vn", bankId: "acb" }, // "ACB ONE"
  { id: "tpb", name: "TPBank Mobile", short: "TPBank", androidPackage: "com.tpb.mb.gprsandroid", bankId: "tpbank" }, // "TPBank Mobile"
  { id: "vpb", name: "VPBank NEO", short: "VPBank", androidPackage: "com.vnpay.vpbankonline", bankId: "vpbank" }, // "VPBank NEO"
  { id: "stb", name: "Sacombank Pay", short: "STB", androidPackage: "com.sacombank.ewallet", bankId: "sacombank" }, // "SACOMBANK PAY"
  { id: "vba", name: "Agribank Plus", short: "Agribank", androidPackage: "com.vnpay.Agribank3g", bankId: "agribank" }, // "Agribank Plus"
  { id: "momo", name: "MoMo", short: "MoMo", androidPackage: "com.mservice.momotransfer", bankId: "momo", shareQrByDefault: true }, // "MoMo-Trợ Thủ Tài Chính với AI"
  { id: "zalopay", name: "Zalopay", short: "Zalopay", androidPackage: "vn.com.vng.zalopay", bankId: "zalopay", shareQrByDefault: true }, // "Zalopay-Thanh toán & Tài chính"
  { id: "cake", name: "Cake", short: "Cake", androidPackage: "xyz.be.cake", bankId: "cake" }, // "CAKE - Digital Banking"
  { id: "timo", name: "Timo", short: "Timo", androidPackage: "io.lifestyle.plus", bankId: "timo" }, // "Timo" (BVBank)
  { id: "vib", name: "MyVIB", short: "VIB", androidPackage: "com.vib.myvib2", bankId: "vib" }, // "MyVIB"
  { id: "hdb", name: "HDBank", short: "HDBank", androidPackage: "com.vnpay.hdbank", bankId: "hdbank" }, // "HDBank"
  { id: "shb", name: "SHB SAHA", short: "SHB", androidPackage: "vn.shb.saha.mbanking", bankId: "shb" }, // "SHB SAHA"
  { id: "ocb", name: "OCB OMNI", short: "OCB", androidPackage: "vn.com.ocb.awe", bankId: "ocb" }, // "OCB OMNI"
  { id: "msb", name: "MSB mBank", short: "MSB", androidPackage: "vn.com.msb.smartBanking", bankId: "msb" }, // "MSB mBank"
  { id: "seab", name: "SeAMobile", short: "SeABank", androidPackage: "vn.com.seabank.mb1", bankId: "seabank" }, // "SeAMobile"
  { id: "lpb", name: "LPBank Plus", short: "LPBank", androidPackage: "vn.com.lpbank.digibank", bankId: "lpbank" }, // "LPBank Plus"
  { id: "eib", name: "Eximbank EDigi", short: "EIB", androidPackage: "com.vnpay.EximBankOmni", bankId: "eximbank" }, // "Eximbank EDigi"
  { id: "nab", name: "Nam A Bank Open Banking", short: "Nam A", androidPackage: "ops.namabank.com.vn", bankId: "namabank" }, // "Nam A Bank Open Banking"
  { id: "shinhan", name: "Shinhan SOL", short: "Shinhan", androidPackage: "com.shinhan.global.vn.bank", bankId: null } // "Shinhan SOL Viet Nam"
];

export function findBankApp(id: string) {
  return BANK_APPS.find((app) => app.id === id) ?? null;
}

/** The apps on this phone, in the list's order. */
export function installedBankApps(isInstalled: (androidPackage: string) => boolean, apps: BankApp[] = BANK_APPS) {
  return apps.filter((app) => isInstalled(app.androidPackage));
}

/** Quick pay shows this many app buttons (the ones opened last), then "Other…" for the rest. */
export const BANK_APP_ROW_LIMIT = 2;

/** The remembered apps after opening `id`: it goes first, and only the latest BANK_APP_ROW_LIMIT are kept. */
export function rememberBankApp(ids: string[], id: string): string[] {
  return [id, ...ids.filter((other) => other !== id)].slice(0, BANK_APP_ROW_LIMIT);
}

/**
 * Settings' choice of apps (ticked in a list): an app just ticked goes first, unticked ones are
 * dropped, and past BANK_APP_ROW_LIMIT the oldest ones make room.
 */
export function chooseBankApps(before: string[], after: string[]): string[] {
  const added = after.filter((id) => !before.includes(id)).reverse();
  return [...added, ...before.filter((id) => after.includes(id))].slice(0, BANK_APP_ROW_LIMIT);
}

/** The chosen apps that are still installed, in the order they were chosen; unknown ids are skipped. */
export function chosenBankApps(ids: string[], installed: BankApp[]) {
  return ids.map((id) => installed.find((app) => app.id === id)).filter((app): app is BankApp => Boolean(app));
}

/** Play Store page of an app: the store app first, the web page if there is no store app. */
export function storeLinks(androidPackage: string) {
  return { market: `market://details?id=${androidPackage}`, web: `https://play.google.com/store/apps/details?id=${androidPackage}` };
}

/** Sending the QR picture, turned on or off per app in the check sheet (app id -> on). */
export type ShareQrChoices = Record<string, boolean>;

/**
 * The stored choices. Each one is kept, off as well as on, so turning off an app that sends by
 * default sticks. 2.22.1 stored only the ids turned on (an array): read as those turned on.
 */
export function parseShareQrChoices(raw: string | null | undefined): ShareQrChoices {
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch {
    value = null;
  }
  const choices: ShareQrChoices = {};
  if (Array.isArray(value)) {
    for (const id of value) if (typeof id === "string") choices[id] = true;
  } else if (value && typeof value === "object") {
    for (const [id, on] of Object.entries(value)) if (typeof on === "boolean") choices[id] = on;
  }
  return choices;
}

/** Whether quick pay sends the app the QR picture: its choice in the check sheet, else its default. */
export function sharesQr(app: Pick<BankApp, "id" | "shareQrByDefault">, choices: ShareQrChoices): boolean {
  return choices[app.id] ?? app.shareQrByDefault === true;
}

/**
 * Wallets that refuse a VietQR for an account of their own: MoMo reads it as a transfer out to
 * another bank and says the account is not supported. Add a wallet here once seen on a phone.
 */
export const WALLETS_REFUSING_OWN_QR: readonly string[] = ["momo"];

/**
 * Whether the QR picture can go to the app for this payee (`payeeBankId`: the bank of the account
 * paid). False when the app is the payee's own wallet and that wallet refuses its own QR: the app
 * is then only started (the note still copied, the picture still in the gallery).
 */
export function qrSuitsApp(app: Pick<BankApp, "bankId">, payeeBankId: string | null | undefined): boolean {
  return !(app.bankId && app.bankId === payeeBankId && WALLETS_REFUSING_OWN_QR.includes(app.bankId));
}

/**
 * Whether to send the picture now: it is turned on for the app, the picture is in the gallery
 * (content://, which another app can be let read), and Android says the app on this phone takes a
 * shared picture (`takesPicture`: the probe's sendImage). Otherwise the app is only started, so
 * another version of it that no longer takes pictures still opens.
 */
export function canShareQr(wanted: boolean, uri: string, takesPicture: string | null | undefined): boolean {
  return wanted && uri.startsWith("content://") && Boolean(takesPicture);
}

export type BankAppLaunchSteps = {
  /**
   * Puts the QR picture in the gallery (once: a picture already there is not saved again). Where
   * it is ("" when unknown, or when there is no QR), or null when it could not be saved.
   */
  saveImage: () => Promise<string | null>;
  copyNote: () => Promise<void>;
  isInstalled: (androidPackage: string) => boolean;
  /** Sends the saved picture to the app, where that was turned on; false to only start the app. */
  share?: (app: BankApp, uri: string) => Promise<boolean>;
  /** Starts the app; false when it could not be started. */
  launch: (androidPackage: string) => boolean;
};

export type BankAppLaunchResult = "opened" | "shared" | "not_saved" | "not_installed" | "failed";

/**
 * Opening a banking app from quick pay, in this order: save the QR picture (the bank app scans it
 * from the gallery), copy the transfer note, then send the picture to the app (where turned on) or
 * start it. Nothing is started when the picture could not be saved; an app that is not installed
 * (any more) is reported before anything is saved.
 */
export async function launchBankApp(app: BankApp, steps: BankAppLaunchSteps): Promise<BankAppLaunchResult> {
  if (!steps.isInstalled(app.androidPackage)) return "not_installed";
  const uri = await steps.saveImage();
  if (uri === null) return "not_saved";
  await steps.copyNote();
  if (uri && steps.share && (await steps.share(app, uri))) return "shared";
  return steps.launch(app.androidPackage) ? "opened" : "failed";
}
