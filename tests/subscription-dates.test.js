// Subscription rows: dates carry their year outside the current one, and near dates stand out.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness"); // subscriptionText reaches i18n, which reaches the settings database.
const { dateText, renewalText, renewalUrgency } = require(path.join(BUILD, "features/ledger/components/subscriptionText.js"));

const TODAY = "13/12/2026";

test("a date in this year drops its year, any other year keeps it", () => {
  assert.equal(dateText("16/11/2026", TODAY), "16/11");
  assert.equal(dateText("16/11/2027", TODAY), "16/11/2027");
  assert.equal(dateText("30/12/2025", TODAY), "30/12/2025");
});

test("usable-until and unsettled renewals show the year when it is another year", () => {
  assert.match(renewalText({ kind: "usableUntil", date: "16/11/2027" }, TODAY), /16\/11\/2027/);
  assert.match(renewalText({ kind: "usableUntil", date: "24/12/2026" }, TODAY), /24\/12(?!\/)/);
  assert.match(renewalText({ kind: "renews", days: -20, date: "23/11/2025" }, TODAY), /23\/11\/2025/);
});

test("today and tomorrow are said in words", () => {
  assert.equal(renewalText({ kind: "renews", days: 1, date: "14/12/2026" }, TODAY), "Renews tomorrow");
  assert.equal(renewalText({ kind: "trialEnds", days: 1, date: "14/12/2026" }, TODAY), "Trial ends tomorrow");
});

test("only near renewals and trial ends stand out", () => {
  assert.equal(renewalUrgency({ kind: "renews", days: 0, date: TODAY }), "now");
  assert.equal(renewalUrgency({ kind: "renews", days: 1, date: "14/12/2026" }), "now");
  assert.equal(renewalUrgency({ kind: "renews", days: 4, date: "17/12/2026" }), "soon");
  assert.equal(renewalUrgency({ kind: "renews", days: 7, date: "20/12/2026" }), "soon");
  assert.equal(renewalUrgency({ kind: "renews", days: 8, date: "21/12/2026" }), null);
  assert.equal(renewalUrgency({ kind: "trialEnds", days: 3, date: "16/12/2026" }), "soon");
  assert.equal(renewalUrgency({ kind: "trialEnds", days: 0, date: TODAY }), "now");
  // Waiting for an answer keeps its own treatment; nothing to count down otherwise.
  assert.equal(renewalUrgency({ kind: "renews", days: -2, date: "11/12/2026" }), null);
  assert.equal(renewalUrgency({ kind: "usableUntil", date: "16/12/2026" }), null);
  assert.equal(renewalUrgency({ kind: "paused" }), null);
});
