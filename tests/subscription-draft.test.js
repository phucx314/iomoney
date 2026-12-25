// What stops a new subscription from being saved: the form shows it under the field (never a
// silent Save), and the repository refuses the same drafts. All values are made up.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const subs = require(path.join(BUILD, "data/subscriptionRepository.js"));
const d = require(path.join(BUILD, "domain/subscriptionDraft.js"));

const good = { name: "Test Stream", amount: 99_000, cycleCount: 1, nextRenewal: "20/12/2026", trial: false, trialEnd: "", manageUrl: "" };
const field = (part) => d.subscriptionDraftProblem({ ...good, ...part })?.field ?? null;

test("a complete draft can be saved", () => {
  assert.equal(d.subscriptionDraftProblem(good), null);
});

test("an empty or zero amount points at the amount, with a one-sentence message", () => {
  assert.equal(field({ amount: 0 }), "amount");
  assert.equal(field({ amount: -5 }), "amount");
  assert.equal(field({ amount: Number.NaN }), "amount");
  assert.equal(d.subscriptionDraftProblem({ ...good, amount: 0 }).message, "Enter an amount above 0.");
});

test("each other required field is named too, the first one first", () => {
  assert.equal(field({ name: "  " }), "name");
  assert.equal(field({ name: "", amount: 0 }), "name");
  assert.equal(field({ cycleCount: 0 }), "cycleCount");
  assert.equal(field({ nextRenewal: "" }), "nextRenewal");
  assert.equal(field({ trial: true, trialEnd: "" }), "trialEnd");
  assert.equal(field({ trial: true, trialEnd: "20/12/2026" }), null);
  assert.equal(field({ manageUrl: "not a link" }), "manageUrl");
});

test("the repository refuses a zero amount with the same message", async () => {
  h.freshDb();
  await db.initDb();
  const draft = { ...good, amount: 0, account: "Cash", category: "Subscriptions", note: "", startDate: "", currency: "VND", merchantKeywords: [] };
  await assert.rejects(() => subs.createSubscription(draft), /Enter an amount above 0\./);
});
