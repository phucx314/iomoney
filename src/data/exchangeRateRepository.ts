import { FetchedRates, readFetchedRates } from "../domain/exchangeRates";
import { getSetting, setSetting } from "./settingsRepository";

/**
 * Fetched exchange rates, kept on the phone apart from the rates the user typed (those stay in
 * subscriptionRates). Estimates only; see domain/exchangeRates.ts.
 */

export const FETCHED_RATES_SETTING = "exchangeRatesFetched";
/** "0": never fetch (no network call at all). Anything else, or nothing yet: fetch (on by default). */
export const AUTO_RATES_SETTING = "exchangeRatesAuto";

export async function getFetchedRates(): Promise<FetchedRates | null> {
  return readFetchedRates(await getSetting(FETCHED_RATES_SETTING));
}

export async function saveFetchedRates(fetched: FetchedRates) {
  await setSetting(FETCHED_RATES_SETTING, JSON.stringify(fetched));
}

export async function autoRatesOn() {
  return (await getSetting(AUTO_RATES_SETTING)) !== "0";
}

export async function setAutoRates(on: boolean) {
  await setSetting(AUTO_RATES_SETTING, on ? "1" : "0");
}
