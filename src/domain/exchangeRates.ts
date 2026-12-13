import type { Rates } from "./subscriptions";

/**
 * Exchange rates fetched from the network, for estimates and prefills only: a rate never becomes a
 * ledger amount by itself (amounts are always the VND the user or the bank says). Fetched rates are
 * kept apart from the rates the user typed, and a typed rate always wins. Pure functions.
 */

/** Vietcombank's public rate list (XML). A plain GET: nothing about the user is sent. */
export const VIETCOMBANK_RATES_URL = "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
export type RateSource = "vietcombank";

/** Rates as fetched: VND per unit of each currency, when (ISO time) and from where. */
export type FetchedRates = { rates: Rates; fetchedAt: string; source: RateSource };

/** Fetched rates older than this are fetched again (on start or on coming back to the app). */
export const RATE_REFRESH_MS = 12 * 60 * 60 * 1000;

/** "26,250.00" -> 26250; null for "-", empty or anything not a positive number. */
function parseRateNumber(value: string) {
  const plain = value.replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(plain)) return null;
  const rate = Number(plain);
  return rate > 0 ? rate : null;
}

/**
 * The selling rates (bán ra) in Vietcombank's XML: card charges are closer to what the bank sells
 * at. Currencies without a selling rate are left out; {} when the text is not that list.
 */
export function parseVietcombankXml(xml: string): Rates {
  const rates: Rates = {};
  for (const match of xml.matchAll(/<Exrate\b([^>]*)\/?>/g)) {
    const attributes = match[1];
    const code = /CurrencyCode="([A-Z]{3})"/.exec(attributes)?.[1];
    const sell = /Sell="([^"]*)"/.exec(attributes)?.[1];
    const rate = sell === undefined ? null : parseRateNumber(sell);
    if (code && rate !== null) rates[code] = rate;
  }
  return rates;
}

/** Stored fetched rates read back; null when missing or not in the expected shape. */
export function readFetchedRates(raw: string | null | undefined): FetchedRates | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<FetchedRates>;
    if (!value || typeof value.fetchedAt !== "string" || Number.isNaN(Date.parse(value.fetchedAt)) || value.source !== "vietcombank") return null;
    const rates: Rates = {};
    for (const [code, rate] of Object.entries(value.rates ?? {})) if (typeof rate === "number" && rate > 0) rates[code] = rate;
    return { rates, fetchedAt: value.fetchedAt, source: value.source };
  } catch {
    return null;
  }
}

/** Whether it is time to fetch again: never fetched, older than RATE_REFRESH_MS, or dated in the future (clock changed). */
export function needsRefresh(fetched: FetchedRates | null, now: Date) {
  if (!fetched) return true;
  const age = now.getTime() - Date.parse(fetched.fetchedAt);
  return age < 0 || age >= RATE_REFRESH_MS;
}

/** Vietcombank asks for one request every 5 minutes at most: "Update now" waits this long between requests. */
export const MANUAL_REFRESH_GAP_MS = 5 * 60 * 1000;

/**
 * Whether "Update now" may send a request: none in the last MANUAL_REFRESH_GAP_MS, counting both the
 * last request tried (`lastRequestAt`, ms, even a failed one) and the last good fetch. A clock that
 * went back does not block it.
 */
export function canFetchNow(lastRequestAt: number | null, fetched: FetchedRates | null, now: Date) {
  const times = [lastRequestAt, fetched ? Date.parse(fetched.fetchedAt) : null].filter((value): value is number => value !== null && Number.isFinite(value));
  if (times.length === 0) return true;
  const age = now.getTime() - Math.max(...times);
  return age < 0 || age >= MANUAL_REFRESH_GAP_MS;
}

/** The rates estimates use: a rate the user typed, else the fetched one. */
export function effectiveRates(own: Rates, fetched: FetchedRates | null): Rates {
  const rates: Rates = { ...(fetched?.rates ?? {}) };
  for (const [code, rate] of Object.entries(own)) if (rate > 0) rates[code] = rate;
  return rates;
}

/** Where a currency's rate comes from: the user's own, the fetched one, or none yet. */
export type RateOrigin = { kind: "own"; rate: number; autoRate: number | null } | { kind: "auto"; rate: number; fetchedAt: string; source: RateSource } | { kind: "none" };

export function rateOrigin(currency: string, own: Rates, fetched: FetchedRates | null): RateOrigin {
  const auto = fetched?.rates[currency];
  const mine = own[currency];
  if (mine && mine > 0) return { kind: "own", rate: mine, autoRate: auto && auto > 0 ? auto : null };
  if (fetched && auto && auto > 0) return { kind: "auto", rate: auto, fetchedAt: fetched.fetchedAt, source: fetched.source };
  return { kind: "none" };
}

/** "14:30 13/12" on the phone's clock, for "updated ..." lines. */
export function fetchedAtText(iso: string) {
  const date = new Date(iso);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getHours())}:${two(date.getMinutes())} ${two(date.getDate())}/${two(date.getMonth() + 1)}`;
}
