import { autoRatesOn, getFetchedRates, saveFetchedRates } from "../data/exchangeRateRepository";
import { canFetchNow, FetchedRates, needsRefresh, parseVietcombankXml, VIETCOMBANK_RATES_URL } from "../domain/exchangeRates";
import { SUBSCRIPTION_CURRENCIES } from "../domain/subscriptions";

/**
 * Fetches Vietcombank's rates: by itself when they are older than RATE_REFRESH_MS and automatic
 * rates are on, or when the user taps "Update now" (at most once every MANUAL_REFRESH_GAP_MS). A
 * plain GET with no headers of ours and nothing about the user. Offline or on any error nothing
 * changes: the last good rates stay.
 */

/** A slow network gives up after this; the next start or return to the app tries again. */
const FETCH_TIMEOUT_MS = 15_000;

let running: Promise<FetchedRates | null> | null = null;
/** When a request was last sent (ms), worked or not: "Update now" waits after it. */
let lastRequestAt: number | null = null;

/** About how big Vietcombank's list is, for the download policy. */
export const RATES_BYTES = 3_000;

/**
 * On start and on coming back: the rates to use (new or kept), null when there are none.
 * `mayFetch` is the download policy for automatic downloads (downloadGate); always yes in tests.
 */
export function refreshExchangeRates(now = new Date(), mayFetch: () => Promise<boolean> = async () => true): Promise<FetchedRates | null> {
  running ??= refreshIfOld(now, mayFetch).finally(() => {
    running = null;
  });
  return running;
}

async function refreshIfOld(now: Date, mayFetch: () => Promise<boolean>) {
  const kept = await getFetchedRates();
  if (!(await autoRatesOn()) || !needsRefresh(kept, now)) return kept;
  if (!(await mayFetch().catch(() => false))) return kept;
  return (await fetchOnce(now)) ?? kept;
}

export type RefreshNowResult = { kind: "updated" | "recent" | "failed"; fetched: FetchedRates | null };

/**
 * "Update now" in Settings: fetches whatever the age and the auto switch (the tap is the user's
 * choice), unless a request went out less than MANUAL_REFRESH_GAP_MS ago ("recent").
 */
export async function refreshExchangeRatesNow(now = new Date()): Promise<RefreshNowResult> {
  if (running) await running.catch(() => null);
  const kept = await getFetchedRates();
  if (!canFetchNow(lastRequestAt, kept, now)) return { kind: "recent", fetched: kept };
  const fetched = await fetchOnce(now);
  return fetched ? { kind: "updated", fetched } : { kind: "failed", fetched: kept };
}

/** One request; the new rates once saved, or null when it failed. */
async function fetchOnce(now: Date): Promise<FetchedRates | null> {
  lastRequestAt = now.getTime();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(VIETCOMBANK_RATES_URL, { signal: controller.signal });
    if (!response.ok) return null;
    const rates = parseVietcombankXml(await response.text());
    // Only a list that has the plans' currencies replaces the last good one.
    if (!SUBSCRIPTION_CURRENCIES.some((code) => code !== "VND" && rates[code])) return null;
    const fetched: FetchedRates = { rates, fetchedAt: now.toISOString(), source: "vietcombank" };
    await saveFetchedRates(fetched);
    return fetched;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Tests only: forget the last request time. */
export function resetRequestThrottle() {
  lastRequestAt = null;
}
