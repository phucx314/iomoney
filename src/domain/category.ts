import { i18n, Language, t, tk } from "../i18n";
import { normalizeName } from "./people";
import { IconName, isIconName } from "../shared/icons/glyphs";
import { ReportGroup, Transaction, TransactionFilter } from "./types";
import { searchMatches } from "../shared/search";

/**
 * Categories every user starts with (new users, and existing users for the ones they do not
 * have yet). Stored by these English names, shown translated (categoryLabel). Names that
 * existed before (Rent, Refund, Salary & Allowance, Other Expense / Income) are reused.
 */
export const DEFAULT_CATEGORIES: { name: string; icon: IconName; group: ReportGroup }[] = [
  // Food & drink
  { name: tk("Groceries"), icon: "basket", group: "expense" },
  { name: tk("Coffee & drinks"), icon: "bubble-tea", group: "expense" },
  { name: tk("Eating out"), icon: "restaurant", group: "expense" },
  // Transport
  { name: tk("Fuel"), icon: "fuel", group: "expense" },
  { name: tk("Parking"), icon: "parking", group: "expense" },
  { name: tk("Ride-hailing & taxi"), icon: "taxi", group: "expense" },
  { name: tk("Public transport"), icon: "bus", group: "expense" },
  // Home & bills
  { name: tk("Rent"), icon: "key", group: "expense" },
  { name: tk("Electricity"), icon: "flash", group: "expense" },
  { name: tk("Water"), icon: "water", group: "expense" },
  { name: tk("Internet"), icon: "wifi", group: "expense" },
  { name: tk("Phone top-up"), icon: "phone", group: "expense" },
  { name: tk("Furniture & home"), icon: "sofa", group: "expense" },
  { name: tk("Repairs"), icon: "wrench", group: "expense" },
  { name: tk("Laundry"), icon: "washing-machine", group: "expense" },
  // Shopping & personal
  { name: tk("Clothes"), icon: "shirt", group: "expense" },
  { name: tk("Haircut & beauty"), icon: "scissors", group: "expense" },
  { name: tk("Cosmetics"), icon: "lipstick", group: "expense" },
  { name: tk("Electronics"), icon: "laptop", group: "expense" },
  // Health
  { name: tk("Medicine"), icon: "pill", group: "expense" },
  { name: tk("Dentist"), icon: "tooth", group: "expense" },
  { name: tk("Gym & sports"), icon: "dumbbell", group: "expense" },
  { name: tk("Insurance"), icon: "shield", group: "expense" },
  // Leisure & travel
  { name: tk("Movies & shows"), icon: "film", group: "expense" },
  { name: tk("Music"), icon: "music", group: "expense" },
  { name: tk("Books"), icon: "book", group: "expense" },
  { name: tk("Travel"), icon: "suitcase", group: "expense" },
  { name: tk("Hotel"), icon: "bed", group: "expense" },
  // Family & social
  { name: tk("Kids"), icon: "baby", group: "expense" },
  { name: tk("Pets"), icon: "paw", group: "expense" },
  { name: tk("Charity"), icon: "heart-hand", group: "expense" },
  { name: tk("Weddings & events"), icon: "party", group: "expense" },
  { name: tk("Gifts"), icon: "gift", group: "expense" },
  // Money out
  { name: tk("Fees & charges"), icon: "percent", group: "expense" },
  { name: tk("Taxes"), icon: "landmark", group: "expense" },
  { name: tk("Subscriptions"), icon: "repeat", group: "expense" },
  { name: tk("Other Expense"), icon: "pricetag", group: "expense" },
  // Income
  { name: tk("Salary & Allowance"), icon: "cash", group: "income" },
  { name: tk("Bonus"), icon: "award", group: "income" },
  { name: tk("Side income"), icon: "hand-coins", group: "income" },
  { name: tk("Interest & savings"), icon: "piggy-bank", group: "income" },
  { name: tk("Selling items"), icon: "banknote", group: "income" },
  { name: tk("Refund"), icon: "refresh-circle", group: "refund" },
  { name: tk("Gift received"), icon: "gift", group: "gift" },
  { name: tk("Other Income"), icon: "cash", group: "income" }
];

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
export const BUILT_IN_CATEGORIES: string[] = [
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
  tk("Entertainment"),
  // Default categories (DEFAULT_CATEGORIES)
  ...DEFAULT_CATEGORIES.map((item) => item.name)
];

const BUILT_IN_SET = new Set<string>(BUILT_IN_CATEGORIES);

export function isBuiltInCategory(name: string | null | undefined) {
  return Boolean(name && BUILT_IN_SET.has(name.trim()));
}

/** The name to show: built-in categories in the app's language (or `language`), anything else exactly as stored. */
/**
 * Whether a category is what the user is searching for: its label as shown (in Vietnamese, say) or
 * its stored name, without marks ("an ngoai" and "eating" both find "Eating out" / "Ăn ngoài").
 */
export function categoryMatches(query: string, name: string) {
  return searchMatches(query, categoryLabel(name), name);
}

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
  return [...BUILT_IN_SET].filter((name) => normalizeName(name).includes(needle) || normalizeName(categoryLabel(name)).includes(needle));
}

/**
 * The category a debt starts with, from its direction and kind, matching how the app books it:
 * - pay later, I owe them: each payment is an expense -> "Debt - payment";
 * - pay later, they owe me: each payment is income -> "Debt - repayment";
 * - money moved (cash), they owe me: money lent -> "Debt - lent";
 * - money moved (cash), I owe them: money borrowed -> "Debt - borrowed".
 * (Cash debts book their rows under "Debt"; the stored category only labels the debt.)
 */
export function debtAutoCategory(direction: "they_owe_me" | "i_owe_them", kind: "cash" | "deferred") {
  if (kind === "deferred") return direction === "i_owe_them" ? "Debt - payment" : "Debt - repayment";
  return direction === "they_owe_me" ? "Debt - lent" : "Debt - borrowed";
}

const DEBT_AUTO_CATEGORIES = new Set(["Debt - payment", "Debt - repayment", "Debt - lent", "Debt - borrowed"]);

/** True for a category debtAutoCategory sets (so it may be switched when the toggles change). */
export function isDebtAutoCategory(name: string) {
  return DEBT_AUTO_CATEGORIES.has(name.trim());
}

/** Category names in the order a person reads them: by the shown label, in the app's language. */
export function sortCategoriesByLabel(names: string[]): string[] {
  const compare = labelCompare(i18n.language === "vi" ? "vi" : "en");
  return names
    .map((name) => ({ name, label: categoryLabel(name) }))
    .sort((a, b) => compare(a.label, b.label))
    .map((item) => item.name);
}

const labelCollators = new Map<string, Intl.Collator>();

/**
 * The same order as `a.localeCompare(b, locale, { sensitivity: "base" })`, with one collator kept
 * per locale: localeCompare with a locale sets up a new one on every call, hundreds per sort.
 */
function labelCompare(locale: string) {
  let collator = labelCollators.get(locale);
  if (!collator) labelCollators.set(locale, (collator = new Intl.Collator(locale, { sensitivity: "base" })));
  return collator.compare;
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
