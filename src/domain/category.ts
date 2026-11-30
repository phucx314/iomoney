import { i18n, Language, t, tk } from "../i18n";
import { normalizeName } from "./people";
import { IconName, isIconName } from "../shared/icons/glyphs";
import { ReportGroup, Transaction, TransactionFilter } from "./types";

export type AppIcon = IconName;

/**
 * Older builds stored Ionicons names; map the ones that differ to our own glyphs.
 * ("pizza", "beer", "bus" and "book" are glyphs of their own now.)
 */
const LEGACY_ICON_ALIASES: Record<string, AppIcon> = {
  "restaurant-outline": "restaurant",
  "fast-food": "pizza",
  "fast-food-outline": "pizza",
  "cafe-outline": "cafe",
  "car-outline": "car",
  bicycle: "motorbike",
  "home-outline": "home",
  "flash-outline": "flash",
  "cart-outline": "cart",
  bag: "cart",
  "bag-handle": "cart",
  "medical-outline": "medical",
  medkit: "medical",
  "school-outline": "school",
  "cash-outline": "cash",
  "gift-outline": "gift",
  "game-controller-outline": "game-controller",
  "airplane-outline": "airplane",
  "card-outline": "card",
  "briefcase-outline": "briefcase",
  "pricetag-outline": "pricetag",
  pricetags: "pricetag",
  "people-outline": "people",
  "wallet-outline": "wallet",
  "refresh-circle-outline": "refresh-circle"
};

let categoryIconOverrides: Record<string, AppIcon> = {};

/**
 * Category names the app itself has created (now or in older versions). They are stored in
 * English and translated only when shown; a category the user typed is never translated, even
 * if it happens to equal a translation ("Ăn uống" typed by the user stays its own category).
 */
export const BUILT_IN_CATEGORIES = [
  // Fallbacks and system categories
  tk("Other"),
  tk("Other Expense"),
  tk("Other Income"),
  tk("Debt"),
  tk("Transfer"),
  tk("Bank transfers"),
  // Debt rows from versions before the debt rework
  tk("Debt - lent"),
  tk("Debt - borrowed"),
  tk("Debt - payment"),
  tk("Debt - repayment"),
  // Smart Notes local parser
  tk("Food & Beverage"),
  tk("Transportation"),
  tk("Salary & Allowance"),
  tk("Refund"),
  tk("Gifts/Support"),
  tk("Rent"),
  tk("Utilities"),
  tk("Medical Check-up"),
  tk("Shopping"),
  tk("Entertainment")
] as const;

const BUILT_IN_SET = new Set<string>(BUILT_IN_CATEGORIES);

export function isBuiltInCategory(name: string | null | undefined) {
  return Boolean(name && BUILT_IN_SET.has(name.trim()));
}

/** The name to show: built-in categories in the app's language (or `language`), anything else exactly as stored. */
export function categoryLabel(name: string | null | undefined, language?: Language): string {
  if (!name) return "";
  const clean = name.trim();
  if (!BUILT_IN_SET.has(clean)) return name;
  return language ? (i18n.t(clean, { lng: language }) as string) : t(clean);
}

/**
 * Built-in categories whose English name or shown label contains `query` (accents and case
 * ignored), so searching "ăn uống" also finds rows stored as "Food & Beverage".
 */
export function builtInCategoriesMatching(query: string): string[] {
  const needle = normalizeName(query);
  if (!needle) return [];
  return BUILT_IN_CATEGORIES.filter((name) => normalizeName(name).includes(needle) || normalizeName(categoryLabel(name)).includes(needle));
}

/** Search helper for lists filtered in memory: matches the stored name or the shown label. */
export function categoryMatchesQuery(name: string, query: string) {
  const needle = normalizeName(query);
  if (!needle) return true;
  return normalizeName(name).includes(needle) || normalizeName(categoryLabel(name)).includes(needle);
}


/** Category icons by theme, in the order the icon picker shows them (each group under its own small header). */
export const CATEGORY_ICON_GROUPS: { label: string; icons: AppIcon[] }[] = [
  { label: tk("Food & drink"), icons: ["restaurant", "cafe", "basket", "bubble-tea", "beer", "pizza"] },
  { label: tk("Transport"), icons: ["car", "fuel", "parking", "motorbike", "bus", "taxi"] },
  { label: tk("Home & bills"), icons: ["home", "key", "flash", "water", "wifi", "phone", "sofa", "wrench", "washing-machine"] },
  { label: tk("Shopping & personal"), icons: ["cart", "pricetag", "shirt", "scissors", "lipstick", "laptop"] },
  { label: tk("Health"), icons: ["medical", "pill", "tooth", "dumbbell", "shield"] },
  { label: tk("Leisure & travel"), icons: ["game-controller", "film", "music", "book", "ball", "airplane", "suitcase", "bed"] },
  { label: tk("Learning & work"), icons: ["school", "briefcase"] },
  { label: tk("Family & social"), icons: ["gift", "baby", "paw", "heart-hand", "party"] },
  { label: tk("Money"), icons: ["cash", "banknote", "award", "piggy-bank", "card", "percent", "landmark", "repeat", "refresh-circle", "hand-coins"] }
];

export const CATEGORY_ICON_CHOICES: AppIcon[] = CATEGORY_ICON_GROUPS.flatMap((group) => group.icons);

export const FLOW_LABEL: Record<TransactionFilter["flow"], string> = {
  all: tk("All cashflow"),
  expense: tk("Cash out"),
  income: tk("Cash in")
};

export const LEDGER_SCOPE_LABEL: Record<TransactionFilter["scope"], string> = {
  all: tk("All"),
  operating: tk("Operating"),
  debt: tk("Debt")
};

export type TransactionFlowTone = "income" | "expense" | "debtReceivable" | "debtPayable" | "debtPayment";

export function flowLabel(flow: TransactionFilter["flow"], scope: TransactionFilter["scope"]) {
  if (scope === "debt") {
    if (flow === "all") return t("All debt");
    return flow === "income" ? t("Debt in") : t("Debt out");
  }
  return t(FLOW_LABEL[flow]);
}

export function flowFilterTitle(scope: TransactionFilter["scope"]) {
  return scope === "debt" ? t("Debt flow") : t("Cash flow");
}

/**
 * Colour of a row. Cash debt rows ("debt" group) use the debt colours: money lent out and
 * repayments received are "receivable", money borrowed is "payable", repaying it is
 * "payment". Payments of pay-later debts are plain income / expense.
 */
export function transactionFlowTone(transaction: Pick<Transaction, "amount" | "reportGroup" | "debtDirection">): TransactionFlowTone {
  if (transaction.reportGroup === "debt") {
    if (transaction.debtDirection === "they_owe_me") return "debtReceivable";
    if (transaction.debtDirection === "i_owe_them") return transaction.amount > 0 ? "debtPayable" : "debtPayment";
    return transaction.amount > 0 ? "debtReceivable" : "debtPayment";
  }
  return transaction.amount > 0 ? "income" : "expense";
}

const CATEGORY_ICON_RULES: Array<{ keys: string[]; icon: AppIcon }> = [
  { keys: ["food", "beverage", "restaurant", "eat", "meal", "coffee", "cafe"], icon: "restaurant" },
  { keys: ["transport", "taxi", "grab", "bus", "parking", "fuel", "gas"], icon: "car" },
  { keys: ["home", "rent", "house", "apartment", "room"], icon: "home" },
  { keys: ["bill", "utility", "electric", "water", "internet", "phone"], icon: "flash" },
  { keys: ["shopping", "clothes", "shirt", "mall"], icon: "cart" },
  { keys: ["health", "medical", "doctor", "medicine"], icon: "medical" },
  { keys: ["education", "school", "book", "course"], icon: "school" },
  { keys: ["salary", "income", "allowance", "payroll", "bonus", "phu cap", "luong"], icon: "cash" },
  { keys: ["refund", "deposit", "return"], icon: "refresh-circle" },
  { keys: ["entertainment", "game", "movie", "music"], icon: "game-controller" },
  { keys: ["travel", "flight", "hotel"], icon: "airplane" },
  { keys: ["gift", "donation", "support", "cho", "tang"], icon: "gift" },
  { keys: ["debt", "loan", "borrow", "lend", "lent", "vay", "no"], icon: "people" },
  { keys: ["fee", "bank", "card", "wallet"], icon: "card" },
  { keys: ["work", "business", "office"], icon: "briefcase" }
];

export function categoryIcon(category: string): AppIcon {
  const overridden = categoryIconOverrides[category.trim().toLowerCase()];
  if (overridden) return overridden;
  const normalized = category.toLowerCase();
  return CATEGORY_ICON_RULES.find((rule) => rule.keys.some((key) => normalized.includes(key)))?.icon ?? "pricetag";
}

export function normalizeAppIcon(icon: string): AppIcon {
  if (isIconName(icon)) return icon;
  return LEGACY_ICON_ALIASES[icon] ?? "pricetag";
}

export function setCategoryIconOverrides(overrides: Record<string, string>) {
  categoryIconOverrides = Object.fromEntries(Object.entries(overrides).map(([name, icon]) => [name.trim().toLowerCase(), normalizeAppIcon(icon)]));
}
