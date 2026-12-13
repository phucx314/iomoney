import { autoRatesOn, getFetchedRates, saveFetchedRates } from "../data/exchangeRateRepository";
import { FetchedRates, needsRefresh, parseVietcombankXml, VIETCOMBANK_RATES_URL } from "../domain/exchangeRates";
import { SUBSCRIPTION_CURRENCIES } from "../domain/subscriptions";

/**
 * Fetches Vietcombank's rates when they are older than RATE_REFRESH_MS and automatic rates are on.
 * A plain GET with no headers of ours and nothing about the user. Offline or on any error nothing
 * changes: the last good rates stay. Returns the rates to use (new or kept), null when there are none.
 */

/** A slow network gives up after this; the next start or return to the app tries again. */
const FETCH_TIMEOUT_MS = 15_000;

let running: Promise<FetchedRates | null> | null = null;

export function refreshExchangeRates(now = new Date()): Promise<FetchedRates | null> {
  running ??= run(now).finally(() => {
    running = null;
  });
  return running;
}

async function run(now: Date) {
  const kept = await getFetchedRates();
  if (!(await autoRatesOn()) || !needsRefresh(kept, now)) return kept;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(VIETCOMBANK_RATES_URL, { signal: controller.signal });
    if (!response.ok) return kept;
    const rates = parseVietcombankXml(await response.text());
    // Only a list that has the plans' currencies replaces the last good one.
    if (!SUBSCRIPTION_CURRENCIES.some((code) => code !== "VND" && rates[code])) return kept;
    const fetched: FetchedRates = { rates, fetchedAt: now.toISOString(), source: "vietcombank" };
    await saveFetchedRates(fetched);
    return fetched;
  } catch {
    return kept;
  } finally {
    clearTimeout(timer);
  }
}
