// Fetched exchange rates: parsing, when to fetch again, and which rate an estimate uses. No network:
// fetch is replaced by a stub. The rates here are made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const x = require(path.join(BUILD, "domain/exchangeRates.js"));
const s = require(path.join(BUILD, "domain/subscriptions.js"));
const db = require(path.join(BUILD, "data/db.js"));
const repo = require(path.join(BUILD, "data/exchangeRateRepository.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
const sync = require(path.join(BUILD, "application/exchangeRateSync.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const XML = `<!--For reference only.-->
<ExrateList>
  <DateTime>1/2/2030 9:00:00 AM</DateTime>
  <Exrate CurrencyCode="USD" CurrencyName="US DOLLAR           " Buy="24,000.00" Transfer="24,100.00" Sell="24,500.00" />
  <Exrate CurrencyCode="EUR" CurrencyName="EURO                " Buy="26,000.10" Transfer="26,200.20" Sell="27,000.50" />
  <Exrate CurrencyCode="JPY" CurrencyName="YEN                 " Buy="150.10" Transfer="151.20" Sell="160.30" />
  <Exrate CurrencyCode="GBP" CurrencyName="POUND STERLING      " Buy="31,000.00" Transfer="31,300.00" Sell="32,100.00" />
  <Exrate CurrencyCode="SGD" CurrencyName="SINGAPORE DOLLAR    " Buy="18,000.00" Transfer="18,200.00" Sell="18,900.00" />
  <Exrate CurrencyCode="KWD" CurrencyName="KUWAITI DINAR       " Buy="-" Transfer="80,000.00" Sell="83,000.00" />
  <Exrate CurrencyCode="XXX" CurrencyName="NO SELL             " Buy="1.00" Transfer="1.00" Sell="-" />
  <Source>Joint Stock Commercial Bank for Foreign Trade of Vietnam - Vietcombank</Source>
</ExrateList>`;

test("Vietcombank XML: the selling rate of each currency, without thousands commas; none for a '-'", () => {
  assert.deepEqual(x.parseVietcombankXml(XML), { USD: 24500, EUR: 27000.5, JPY: 160.3, GBP: 32100, SGD: 18900, KWD: 83000 });
  // Every plan currency is there.
  assert.ok(s.SUBSCRIPTION_CURRENCIES.filter((code) => code !== "VND").every((code) => x.parseVietcombankXml(XML)[code] > 0));
  assert.deepEqual(x.parseVietcombankXml("<html>Service unavailable</html>"), {});
  assert.deepEqual(x.parseVietcombankXml(""), {});
});

test("fetch again when never fetched, after 12 hours, or when the clock went back", () => {
  const at = "2030-01-02T02:00:00.000Z";
  const fetched = { rates: { USD: 24500 }, fetchedAt: at, source: "vietcombank" };
  const later = (hours) => new Date(Date.parse(at) + hours * 3600_000);
  assert.equal(x.needsRefresh(null, later(0)), true);
  assert.equal(x.needsRefresh(fetched, later(1)), false);
  assert.equal(x.needsRefresh(fetched, later(11.9)), false);
  assert.equal(x.needsRefresh(fetched, later(12)), true);
  assert.equal(x.needsRefresh(fetched, later(-1)), true);
});

test("the user's own rate wins; the fetched one fills the rest; where each comes from", () => {
  const fetched = { rates: { USD: 24500, EUR: 27000.5 }, fetchedAt: "2030-01-02T02:00:00.000Z", source: "vietcombank" };
  assert.deepEqual(x.effectiveRates({ USD: 25000, GBP: 0 }, fetched), { USD: 25000, EUR: 27000.5 });
  assert.deepEqual(x.effectiveRates({ USD: 25000 }, null), { USD: 25000 });
  assert.deepEqual(x.rateOrigin("USD", { USD: 25000 }, fetched), { kind: "own", rate: 25000, autoRate: 24500 });
  assert.deepEqual(x.rateOrigin("GBP", { GBP: 33000 }, fetched), { kind: "own", rate: 33000, autoRate: null });
  assert.deepEqual(x.rateOrigin("EUR", {}, fetched), { kind: "auto", rate: 27000.5, fetchedAt: fetched.fetchedAt, source: "vietcombank" });
  assert.deepEqual(x.rateOrigin("JPY", {}, fetched), { kind: "none" });
  assert.deepEqual(x.rateOrigin("USD", {}, null), { kind: "none" });
});

test("a plan that learned its rate from a real charge keeps it; the fetched rate only replaces the estimate", () => {
  const fetched = { rates: { USD: 24500 }, fetchedAt: "2030-01-02T02:00:00.000Z", source: "vietcombank" };
  const rates = x.effectiveRates({}, fetched);
  const plan = { amount: 10, currency: "USD" };
  assert.equal(s.forecastVnd(plan, rates), 245000);
  assert.equal(s.forecastVnd({ ...plan, learnedRate: 26000 }, rates), 260000);
  assert.equal(s.forecastVnd({ amount: 99000, currency: "VND" }, rates), 99000);
});

test("stored rates read back; anything else is ignored", () => {
  const good = { rates: { USD: 24500, BAD: -1, ALSO: "x" }, fetchedAt: "2030-01-02T02:00:00.000Z", source: "vietcombank" };
  assert.deepEqual(x.readFetchedRates(JSON.stringify(good)), { rates: { USD: 24500 }, fetchedAt: good.fetchedAt, source: "vietcombank" });
  assert.equal(x.readFetchedRates(null), null);
  assert.equal(x.readFetchedRates("{not json"), null);
  assert.equal(x.readFetchedRates(JSON.stringify({ ...good, fetchedAt: "yesterday" })), null);
  assert.equal(x.readFetchedRates(JSON.stringify({ ...good, source: "elsewhere" })), null);
});

test("Update now waits 5 minutes after the last request, tried or fetched; a clock set back does not block it", () => {
  const at = Date.parse("2030-01-02T02:00:00.000Z");
  const fetched = { rates: { USD: 24500 }, fetchedAt: new Date(at).toISOString(), source: "vietcombank" };
  const minutes = (value) => new Date(at + value * 60_000);
  assert.equal(x.canFetchNow(null, null, minutes(0)), true);
  assert.equal(x.canFetchNow(null, fetched, minutes(4.9)), false);
  assert.equal(x.canFetchNow(null, fetched, minutes(5)), true);
  // A failed request 1 minute ago counts too, even when the last good rates are old.
  assert.equal(x.canFetchNow(at + 60 * 60_000, fetched, minutes(62)), false);
  assert.equal(x.canFetchNow(at + 60 * 60_000, fetched, minutes(65)), true);
  assert.equal(x.canFetchNow(at, null, minutes(-10)), true);
});

test("updated time on the phone's clock: HH:mm dd/MM", () => {
  const local = new Date(2030, 0, 2, 9, 5);
  assert.equal(x.fetchedAtText(local.toISOString()), "09:05 02/01");
});

(async () => {
  h.freshDb();
  await db.initDb();
  const calls = [];
  let reply = () => ({ ok: true, text: async () => XML });
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return reply();
  };
  const start = new Date("2030-01-02T02:00:00.000Z");
  const hoursLater = (hours) => new Date(start.getTime() + hours * 3600_000);

  await test("fetched once when old, as a plain GET with nothing of ours in it; kept apart from typed rates", async () => {
    await sr.saveSubscriptionRate("USD", 25000);
    const fetched = await sync.refreshExchangeRates(start);
    assert.deepEqual(fetched.rates.USD, 24500);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, x.VIETCOMBANK_RATES_URL);
    // Only an abort signal: no method, headers or body.
    assert.deepEqual(Object.keys(calls[0].options), ["signal"]);
    assert.deepEqual(await repo.getFetchedRates(), fetched);
    assert.deepEqual(await sr.getSubscriptionRates(), { USD: 25000 });
    assert.deepEqual(await sr.getEffectiveRates(), { ...fetched.rates, USD: 25000 });
    // Fresh: no second call.
    await sync.refreshExchangeRates(hoursLater(2));
    assert.equal(calls.length, 1);
  });

  await test("offline, an error page or a broken reply keep the last good rates", async () => {
    const before = await repo.getFetchedRates();
    reply = () => { throw new TypeError("Network request failed"); };
    assert.deepEqual(await sync.refreshExchangeRates(hoursLater(13)), before);
    reply = () => ({ ok: false, text: async () => "" });
    assert.deepEqual(await sync.refreshExchangeRates(hoursLater(14)), before);
    reply = () => ({ ok: true, text: async () => "<html>maintenance</html>" });
    assert.deepEqual(await sync.refreshExchangeRates(hoursLater(15)), before);
    assert.deepEqual(await repo.getFetchedRates(), before);
    assert.equal(calls.length, 4);
  });

  await test("switched off: no network call at all, the last rates stay", async () => {
    assert.equal(await repo.autoRatesOn(), true);
    await repo.setAutoRates(false);
    const before = await repo.getFetchedRates();
    reply = () => ({ ok: true, text: async () => XML });
    assert.deepEqual(await sync.refreshExchangeRates(hoursLater(30)), before);
    assert.equal(calls.length, 4);
    await repo.setAutoRates(true);
    const after = await sync.refreshExchangeRates(hoursLater(30));
    assert.equal(calls.length, 5);
    assert.equal(after.fetchedAt, hoursLater(30).toISOString());
  });

  await test("Update now: fetches even when fresh and switched off; a second tap within 5 minutes sends nothing", async () => {
    await repo.setAutoRates(false);
    reply = () => ({ ok: true, text: async () => XML.replace('Sell="24,500.00"', 'Sell="24,600.00"') });
    // Fetched 30 minutes ago by itself: still fresh, but a tap fetches.
    const now = await sync.refreshExchangeRatesNow(new Date(hoursLater(30).getTime() + 30 * 60_000));
    assert.equal(now.kind, "updated");
    assert.equal(now.fetched.rates.USD, 24600);
    assert.equal(calls.length, 6);
    assert.deepEqual(Object.keys(calls[5].options), ["signal"]);
    const again = await sync.refreshExchangeRatesNow(new Date(hoursLater(30).getTime() + 32 * 60_000));
    assert.deepEqual([again.kind, again.fetched.rates.USD, calls.length], ["recent", 24600, 6]);
  });

  await test("Update now offline: failed, the last rates stay, and the failed try counts for the 5 minutes", async () => {
    reply = () => { throw new TypeError("Network request failed"); };
    const base = hoursLater(40).getTime();
    const failed = await sync.refreshExchangeRatesNow(new Date(base));
    assert.deepEqual([failed.kind, failed.fetched.rates.USD, calls.length], ["failed", 24600, 7]);
    reply = () => ({ ok: true, text: async () => XML });
    assert.equal((await sync.refreshExchangeRatesNow(new Date(base + 60_000))).kind, "recent");
    assert.equal(calls.length, 7);
    assert.equal((await sync.refreshExchangeRatesNow(new Date(base + 5 * 60_000))).kind, "updated");
    assert.equal(calls.length, 8);
  });
})();
