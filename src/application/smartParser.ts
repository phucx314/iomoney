import { inferReportGroup, isReportGroup, normalizeReportGroup } from "../domain/reportGroup";
import { ReportGroup, SmartParseResult, SmartParserSettings } from "../domain/types";
import { todayCsvDate } from "../data/db";
import { CategoryIndex, guessCategoryFromHistory } from "../domain/categoryGuess";

type SmartParseContext = {
  categories: string[];
  accounts: string[];
  defaultAccount?: string;
  /** The user's own history (data/categoryHistory): asked before the keyword rules. */
  history?: CategoryIndex;
  /** Category for an expense nothing else explains (Settings > Defaults for new entries). */
  defaultCategory?: string;
};

const signOf = (amount: number): -1 | 0 | 1 => (amount < 0 ? -1 : amount > 0 ? 1 : 0);

export const DEFAULT_SMART_PARSER_SETTINGS: SmartParserSettings = {
  provider: "local",
  endpoint: "",
  apiKey: "",
  model: "",
  defaultAccount: ""
};

export async function parseSmartNote(text: string, settings: SmartParserSettings, context: SmartParseContext): Promise<SmartParseResult[]> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Smart note is empty.");
  if (settings.provider === "online") {
    try {
      return await parseWithOnlineProvider(trimmed, settings, context);
    } catch (error) {
      const fallback = parseWithLocalRules(trimmed, context);
      return [{
        ...fallback,
        warnings: [...fallback.warnings, `Online parser failed; used local parser. ${error instanceof Error ? error.message : ""}`.trim()]
      }];
    }
  }
  return [parseWithLocalRules(trimmed, context)];
}

function parseWithLocalRules(text: string, context: SmartParseContext): SmartParseResult {
  const normalized = normalizeText(text);
  const amount = extractSignedAmount(normalized);
  // The user's history first, then words in the note, then the default.
  const fromHistory = context.history ? guessCategoryFromHistory(context.history, text, signOf(amount)) : null;
  const category = fromHistory?.category ?? inferCategory(normalized, context.categories, amount, context.defaultCategory);
  const reportGroup = inferSmartReportGroup(normalized, amount, category);
  const account = inferAccount(normalized, context.accounts, context.defaultAccount);
  const date = inferDate(normalized);
  const warnings: string[] = [];
  if (amount === 0) warnings.push("No amount found, created a zero-amount note.");
  if (!context.categories.some((item) => item.toLowerCase() === category.toLowerCase())) warnings.push("Category was inferred locally.");
  return {
    note: text,
    amount,
    category,
    reportGroup,
    account,
    currency: "VND",
    date,
    event: "",
    excludeReport: false,
    important: /\b(important|urgent|quan trong|gấp|gap)\b/.test(normalized),
    confidence: Math.max(0.35, 0.86 - warnings.length * 0.18),
    source: "local",
    warnings
  };
}

async function parseWithOnlineProvider(text: string, settings: SmartParserSettings, context: SmartParseContext): Promise<SmartParseResult[]> {
  if (!settings.endpoint.trim()) throw new Error("Online endpoint is missing.");
  if (!settings.model.trim()) throw new Error("Online model is missing.");
  const response = await fetch(settings.endpoint.trim(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(settings.apiKey.trim() ? { Authorization: `Bearer ${settings.apiKey.trim()}` } : {})
    },
    body: JSON.stringify({
      model: settings.model.trim(),
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You convert natural-language personal finance notes into strict JSON. Return only JSON. If the note contains multiple records, return {\"transactions\":[...]}; otherwise return one transaction object. Every transaction must include a short note field such as \"ăn phở\", not the full raw input. Amount is a number in the transaction currency: 50k VND means 50000, 5tr VND means 5000000, 12.34 USD means 12.34. Expenses must be negative, income must be positive. Numeric values must not use thousands separators: use 2087000, never 2,087,000. Date must be dd/MM/yyyy. Account must be one of the provided accounts; if no account is mentioned, use defaultAccount when provided. Use one existing category when possible."
        },
        {
          role: "user",
          content: JSON.stringify({
            note: text,
            today: todayCsvDate(),
            categories: context.categories,
            accounts: context.accounts,
            defaultAccount: context.defaultAccount || null,
            schema: {
              note: "string",
              amount: "number",
              category: "string",
              reportGroup: "income|gift|refund|expense",
              account: "string",
              currency: "VND",
              date: "dd/MM/yyyy",
              event: "string",
              excludeReport: "boolean",
              important: "boolean",
              confidence: "0..1",
              warnings: "string[]"
            }
          })
        }
      ]
    })
  });
  const responseText = await response.text();
  logSmartParserDebug("online response", {
    status: response.status,
    ok: response.ok,
    body: responseText
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${truncateDebugText(responseText)}`);
  let payload: Record<string, any>;
  try {
    payload = JSON.parse(responseText);
  } catch (error) {
    throw new Error(`Online provider returned invalid JSON: ${error instanceof Error ? error.message : "parse failed"}`);
  }
  const content = payload?.choices?.[0]?.message?.content;
  logSmartParserDebug("online message content", content);
  const parsed = parseOnlineMessageContent(content);
  const parsedRows = Array.isArray(parsed.transactions) ? parsed.transactions : [parsed];
  if (parsedRows.length === 0) throw new Error("Online response has no transactions.");
  return dedupeSmartParseResults(parsedRows.map((row, index) => normalizeOnlineTransaction(row, text, context, index)));
}

function normalizeOnlineTransaction(row: unknown, text: string, context: SmartParseContext, index: number): SmartParseResult {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`Online transaction #${index + 1} is invalid.`);
  const parsed = row as Record<string, unknown>;
  const parsedAmount = Number(parsed.amount);
  if (!Number.isFinite(parsedAmount)) throw new Error(`Online transaction #${index + 1} amount is not a valid number.`);
  const fallbackNote = String(parsed.event || "").trim();
  const note = String(parsed.note || fallbackNote || text).trim();
  const textAmount = inferAmountForParsedItem(text, note);
  // A note the user has filed before, word for word, keeps their category over the model's guess.
  const fromHistory = context.history ? guessCategoryFromHistory(context.history, note, signOf(parsedAmount)) : null;
  const category =
    fromHistory?.match === "exact"
      ? fromHistory.category
      : normalizeKnownValue(String(parsed.category || inferCategory(normalizeText(text), context.categories, parsedAmount, context.defaultCategory)), context.categories);
  // Smart notes make plain income / expense rows; debts and transfers have their own forms.
  const parsedGroup = String(parsed.reportGroup);
  const reportGroup =
    isReportGroup(parsedGroup) && ["income", "gift", "refund", "expense"].includes(parsedGroup)
      ? (parsedGroup as ReportGroup)
      : normalizeReportGroup(parsedAmount, category);
  const amount = normalizeSignedAmount(textAmount ?? parsedAmount, reportGroup);
  const parsedAccount = String(parsed.account || "").trim();
  const inferredAccount = inferAccount(normalizeText(text), context.accounts, context.defaultAccount);
  const account = trustedParsedAccount(parsedAccount, text, inferredAccount, context.accounts) ?? inferredAccount;
  const warnings = Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : [];
  if (textAmount !== null && textAmount !== Math.abs(parsedAmount)) warnings.push("Amount was normalized from the raw note.");
  if (parsedAccount && account.toLowerCase() !== parsedAccount.toLowerCase()) warnings.push("Account was normalized to an existing account.");
  return {
    note,
    amount,
    category,
    reportGroup,
    account,
    currency: "VND",
    date: isDdMmYyyy(String(parsed.date)) ? String(parsed.date) : todayCsvDate(),
    event: String(parsed.event || ""),
    excludeReport: Boolean(parsed.excludeReport),
    important: Boolean(parsed.important),
    confidence: clamp(Number(parsed.confidence) || 0.75, 0, 1),
    source: "online",
    warnings
  };
}

function extractSignedAmount(normalized: string) {
  const amount = extractAmount(normalized);
  if (amount === 0) return 0;
  return isIncomeText(normalized) ? amount : -amount;
}

function extractAmount(normalized: string) {
  const compactMillionMatch = normalized.match(/(\d+)\s*(tr|trieu|m|million)\s*(\d{1,3})\b/);
  if (compactMillionMatch) {
    const whole = Number(compactMillionMatch[1]);
    const fraction = Number(compactMillionMatch[3]);
    const divisor = 10 ** compactMillionMatch[3].length;
    return Math.round((whole + fraction / divisor) * 1_000_000);
  }
  const compactThousandMatch = normalized.match(/(\d+)\s*(k|nghin|ngan)\s*(\d{1,3})\b/);
  if (compactThousandMatch) {
    const whole = Number(compactThousandMatch[1]);
    const fraction = Number(compactThousandMatch[3]);
    const divisor = 10 ** compactThousandMatch[3].length;
    return Math.round((whole + fraction / divisor) * 1_000);
  }
  const unitMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu|m|million|b|ty|ti|tỷ|t)\b/);
  if (unitMatch) {
    const value = Number(unitMatch[1].replace(",", "."));
    const unit = unitMatch[2];
    if (["k", "nghin", "ngan"].includes(unit)) return Math.round(value * 1_000);
    if (["tr", "trieu", "m", "million"].includes(unit)) return Math.round(value * 1_000_000);
    if (["b", "ty", "ti", "tỷ"].includes(unit)) return Math.round(value * 1_000_000_000);
    if (unit === "t") return Math.round(value * 1_000_000_000_000);
  }
  const rawMatch = normalized.match(/\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,}\b/);
  if (!rawMatch) return 0;
  return Number(rawMatch[0].replace(/[.,]/g, ""));
}

function inferCategory(normalized: string, categories: string[], amount: number, defaultCategory?: string) {
  return (
    keywordCategory(normalized, categories) ??
    (amount >= 0 ? categories.find((category) => /salary|income|allowance/i.test(category)) ?? "Salary & Allowance" : defaultCategory?.trim() || "Other Expense")
  );
}

/**
 * A category from the words of a note: a category name in it, then the keyword rules; null when
 * nothing matches. `sign` (-1 expense, 1 income, 0 not known) skips rules for the other kind.
 */
export function keywordCategory(note: string, categories: string[], sign: -1 | 0 | 1 = 0): string | null {
  const normalized = normalizeText(note);
  const exact = categories.find((category) => normalized.includes(category.toLowerCase()));
  if (exact) return exact;
  // Specific rules first, broad ones last. `prefer`: older, broader categories the user may
  // already file these under (e.g. "Utilities"); if they have one, it keeps being used.
  // `income`: money in (true), or either way (null); money out otherwise.
  const rules: Array<{ keys: string[]; category: string; prefer?: string[]; income?: boolean | null }> = [
    // Food & drink
    { keys: ["di cho", "sieu thi", "grocer", " rau ", " thit ", "trai cay", "hoa qua", "winmart", "bach hoa"], category: "Groceries", prefer: ["Food & Beverage"] },
    { keys: ["cafe", "ca phe", "coffee", "tra sua", "highlands", "starbucks", "nuoc ep", "sinh to", "bubble tea"], category: "Coffee & drinks", prefer: ["Food & Beverage"] },
    { keys: ["pho", "bun", "com ", "an trua", "an toi", "an sang", "an uong", "nha hang", "lau", "banh mi", "restaurant", "lunch", "dinner"], category: "Eating out", prefer: ["Food & Beverage"] },
    // Transport
    { keys: ["xang", "fuel", "petrol", "do xang"], category: "Fuel", prefer: ["Transportation"] },
    { keys: ["gui xe", "parking", "ve xe thang"], category: "Parking", prefer: ["Transportation"] },
    { keys: ["grab", " be ", "xanh sm", "gojek", "taxi", "xe om"], category: "Ride-hailing & taxi", prefer: ["Transportation"] },
    { keys: ["xe buyt", " bus ", "metro", "tau dien", "ve tau"], category: "Public transport", prefer: ["Transportation"] },
    // Home & bills
    { keys: ["tien nha", "thue nha", "rent", "apartment", "phong tro"], category: "Rent" },
    { keys: ["nap tien", "nap the", "the cao", "top up", "topup", "cuoc dien thoai"], category: "Phone top-up", prefer: ["Utilities"] },
    { keys: ["dien thoai moi", "laptop", "tai nghe", "electronics", "dien may"], category: "Electronics", prefer: ["Shopping"] },
    { keys: ["sua chua", "sua xe", "sua dien", "sua nha", "repair", " tho "], category: "Repairs" },
    { keys: ["tien dien", " dien ", "electric", "evn"], category: "Electricity", prefer: ["Utilities"] },
    { keys: ["tien nuoc", "water bill"], category: "Water", prefer: ["Utilities"] },
    { keys: ["internet", "wifi", "cap quang", "fpt", "viettel net"], category: "Internet", prefer: ["Utilities"] },
    { keys: ["noi that", "furniture", "do gia dung", "ikea"], category: "Furniture & home" },
    { keys: ["giat ui", "giat say", "laundry"], category: "Laundry" },
    // Shopping & personal
    { keys: ["quan ao", " ao ", " giay", "shirt", "clothes", "shoes"], category: "Clothes", prefer: ["Shopping"] },
    { keys: ["cat toc", "goi dau", "spa", "nail", "haircut", "salon"], category: "Haircut & beauty" },
    { keys: ["my pham", " son moi", "kem duong", "skincare", "cosmetic"], category: "Cosmetics", prefer: ["Shopping"] },
    // Health
    { keys: ["thuoc", "nha thuoc", "pharmacy", "medicine"], category: "Medicine", prefer: ["Medical Check-up"] },
    { keys: ["nha khoa", " rang ", "nho rang", "dentist"], category: "Dentist", prefer: ["Medical Check-up"] },
    { keys: ["gym", "yoga", " boi ", "the thao", "sport", "cau long", "da bong"], category: "Gym & sports" },
    { keys: ["bao hiem", "insurance"], category: "Insurance" },
    // Leisure & travel
    { keys: ["xem phim", "rap phim", "cgv", "movie", "cinema", "concert", "ve show"], category: "Movies & shows", prefer: ["Entertainment"] },
    { keys: ["spotify", "music", "nhac"], category: "Music", prefer: ["Entertainment"] },
    { keys: ["sach", "book", "fahasa"], category: "Books" },
    { keys: ["khach san", "hotel", "homestay", "airbnb"], category: "Hotel" },
    { keys: ["du lich", "travel", "ve may bay", "flight", "tour"], category: "Travel" },
    // Family & social
    { keys: ["hoc phi", "sua bot", "ta bim", "do choi", " cho con", "cua con"], category: "Kids" },
    { keys: ["thu cung", "pet", "thuc an cho meo", "thu y"], category: "Pets" },
    { keys: ["tu thien", "quyen gop", "charity", "donate"], category: "Charity" },
    { keys: ["dam cuoi", "mung cuoi", "dam hoi", "sinh nhat", "wedding", "party"], category: "Weddings & events" },
    // Money out
    { keys: [" phi ", " fee", "phi chuyen", "phi rut"], category: "Fees & charges" },
    { keys: ["nop thue", "thue tncn", "tax"], category: "Taxes" },
    { keys: ["netflix", "youtube premium", "icloud", "subscription", "goi thang"], category: "Subscriptions", prefer: ["Entertainment"] },
    // Income
    { keys: ["thuong", "bonus"], category: "Bonus", prefer: ["Salary & Allowance"], income: true },
    { keys: ["ban do", "thanh ly", "ban lai", "selling"], category: "Selling items", income: true },
    { keys: [" lai ", "tiet kiem", "interest"], category: "Interest & savings", income: true },
    { keys: ["freelance", "lam them", "viec phu", "side"], category: "Side income", income: true },
    { keys: ["luong", "salary", "phu cap", "allowance"], category: "Salary & Allowance", income: true },
    { keys: ["hoan", "refund", "deposit", "coc"], category: "Refund", income: true },
    { keys: ["duoc tang", "mung tuoi", "li xi", "gift received"], category: "Gift received", prefer: ["Gifts/Support"], income: true },
    { keys: [" qua ", " tang ", "gift", "support"], category: "Gifts", prefer: ["Gifts/Support"], income: null },
    // Broad fallbacks (older categories)
    { keys: [" an ", " tra ", "banh", "food", "meal"], category: "Eating out", prefer: ["Food & Beverage"] },
    { keys: [" xe ", "transport"], category: "Transportation" },
    { keys: [" nha ", "room"], category: "Rent" },
    { keys: [" nuoc ", "bill"], category: "Utilities" },
    { keys: ["kham", "benh", "medical", "doctor"], category: "Medical Check-up" },
    { keys: [" mua ", "shopping"], category: "Shopping" },
    { keys: ["game", "entertainment"], category: "Entertainment" }
  ];
  const has = (name: string) => categories.find((category) => category.toLowerCase() === name.toLowerCase());
  const padded = ` ${normalized} `;
  const fitsSign = (rule: (typeof rules)[number]) => !sign || rule.income === null || (sign > 0) === Boolean(rule.income);
  const matched = rules.find((rule) => fitsSign(rule) && rule.keys.some((key) => padded.includes(key)));
  if (!matched) return null;
  for (const older of matched.prefer ?? []) {
    const found = has(older);
    if (found) return found;
  }
  return has(matched.category) ?? matched.category;
}

function inferSmartReportGroup(normalized: string, amount: number, category: string) {
  if (amount < 0) return "expense";
  if (/\b(cho|tang|gift|support|ho tro)\b/.test(normalized)) return "gift";
  if (/\b(hoan|refund|coc|deposit)\b/.test(normalized)) return "refund";
  if (/\b(chuyen|transfer)\b/.test(normalized)) return "transfer";
  return inferReportGroup(amount, category);
}

function inferAmountForParsedItem(text: string, label: string): number | null {
  const normalizedText = normalizeText(text);
  const normalizedLabel = normalizeText(label);
  const labelIndex = normalizedLabel ? normalizedText.indexOf(normalizedLabel) : -1;
  if (labelIndex >= 0) {
    const nextSeparator = normalizedText.slice(labelIndex).search(/[,;\n]/);
    const segment = normalizedText.slice(labelIndex, nextSeparator >= 0 ? labelIndex + nextSeparator : labelIndex + 80);
    const amount = extractAmount(segment);
    if (amount > 0) return amount;
  }

  const mainToken = normalizedLabel.split(/\s+/).find((token) => token.length >= 3);
  if (mainToken) {
    const tokenIndex = normalizedText.indexOf(mainToken);
    if (tokenIndex >= 0) {
      const nextSeparator = normalizedText.slice(tokenIndex).search(/[,;\n]/);
      const segment = normalizedText.slice(tokenIndex, nextSeparator >= 0 ? tokenIndex + nextSeparator : tokenIndex + 80);
      const amount = extractAmount(segment);
      if (amount > 0) return amount;
    }
  }

  return null;
}

function normalizeSignedAmount(amount: number, reportGroup: ReportGroup) {
  const absolute = Math.abs(amount);
  if (reportGroup === "expense") return -absolute;
  return absolute;
}

function normalizeKnownValue(value: string, knownValues: string[]) {
  const known = knownValues.find((item) => item.toLowerCase() === value.toLowerCase());
  return known ?? value;
}

function knownAccount(value: string, accounts: string[]) {
  return accounts.find((account) => account.toLowerCase() === value.toLowerCase()) ?? null;
}

function trustedParsedAccount(value: string, text: string, inferredAccount: string, accounts: string[]) {
  const known = knownAccount(value, accounts);
  if (!known) return null;
  if (known.toLowerCase() === inferredAccount.toLowerCase()) return known;
  if (normalizeText(text).includes(normalizeText(known))) return known;
  return null;
}

function dedupeSmartParseResults(results: SmartParseResult[]) {
  const seen = new Set<string>();
  return results.filter((result) => {
    const key = [
      normalizeText(result.note),
      result.amount,
      normalizeText(result.category),
      result.date
    ].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function inferAccount(normalized: string, accounts: string[], defaultAccount?: string) {
  const exact = accounts.find((account) => normalized.includes(account.toLowerCase()));
  if (exact) return exact;
  const fallback = fallbackAccount(accounts, defaultAccount);
  if (/\b(momo|zalopay|wallet)\b/.test(normalized)) return accounts.find((account) => /momo|wallet/i.test(account)) ?? fallback;
  if (/\b(bank|vcb|mb|tech|bidv|card|the)\b/.test(normalized)) return accounts.find((account) => /bank|card|vcb|mb|tech|bidv/i.test(account)) ?? fallback;
  return fallback;
}

function fallbackAccount(accounts: string[], defaultAccount?: string) {
  return knownAccount(defaultAccount ?? "", accounts) ?? accounts[0] ?? "Cash";
}

function inferDate(normalized: string) {
  const explicit = normalized.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (explicit) {
    const today = new Date();
    const year = explicit[3] ? Number(explicit[3].length === 2 ? `20${explicit[3]}` : explicit[3]) : today.getFullYear();
    return csvDate(new Date(year, Number(explicit[2]) - 1, Number(explicit[1])));
  }
  if (/\b(hom qua|yesterday)\b/.test(normalized)) return offsetCsvDate(-1);
  if (/\b(hom nay|today)\b/.test(normalized)) return todayCsvDate();
  if (/\b(mai|tomorrow)\b/.test(normalized)) return offsetCsvDate(1);
  return todayCsvDate();
}

function offsetCsvDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return csvDate(date);
}

function csvDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

function normalizeText(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function isIncomeText(normalized: string) {
  return /\b(thu|nhan|luong|salary|allowance|phu cap|bonus|thuong|hoan|refund|duoc cho|gift|support)\b/.test(normalized);
}

function parseOnlineMessageContent(content: unknown): Record<string, unknown> {
  if (content && typeof content === "object" && !Array.isArray(content)) return content as Record<string, unknown>;
  if (typeof content !== "string") throw new Error("Online response has no message content.");
  const json = repairCommonJsonMistakes(extractJsonObject(content));
  try {
    return JSON.parse(json);
  } catch (error) {
    throw new Error(`Invalid JSON from online parser: ${error instanceof Error ? error.message : "parse failed"}`);
  }
}

function extractJsonObject(content: string) {
  const clean = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = clean.indexOf("{");
  if (start < 0) throw new Error("Online response is not JSON.");

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < clean.length; index += 1) {
    const character = clean[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (character === "\"") {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (character === "{") depth += 1;
    if (character === "}") {
      depth -= 1;
      if (depth === 0) return clean.slice(start, index + 1);
    }
  }

  throw new Error("Online response JSON object is incomplete.");
}

function repairCommonJsonMistakes(json: string) {
  return json
    .replace(/("amount"\s*:\s*)(-?\d{1,3}(?:,\d{3})+)(?=\s*[,}])/g, (_match, prefix: string, value: string) => {
      return `${prefix}${value.replace(/,/g, "")}`;
    })
    .replace(/,\s*([}\]])/g, "$1");
}

function truncateDebugText(value: string) {
  return value.length > 240 ? `${value.slice(0, 240)}...` : value;
}

function logSmartParserDebug(label: string, value: unknown) {
  if (__DEV__) console.log(`[SmartParser] ${label}`, value);
}

function isDdMmYyyy(value: string) {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
