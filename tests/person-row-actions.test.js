// A person's row on the Debts screen acts only on the debts it shows under the filters: its
// settle pill and "⋯" sheet never reach a debt the filters hide. Names and amounts are made up.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const pr = require(path.join(BUILD, "domain/personRowActions.js"));
const people = require(path.join(BUILD, "domain/people.js"));

const debt = (id, direction, remainingAmount, extra = {}) => ({
  id,
  counterpartyId: 7,
  counterpartyName: "Test Person",
  direction,
  remainingAmount,
  status: remainingAmount > 0 ? "open" : "settled",
  note: "",
  deletedAt: null,
  ...extra
});
// One person: owes me 500k (two debts), I owe them 300k, and one settled loan.
const mixed = [
  debt(1, "they_owe_me", 200_000, { note: "dinner" }),
  debt(2, "they_owe_me", 300_000, { note: "concert tickets" }),
  debt(3, "i_owe_them", 300_000, { note: "rent share" }),
  debt(4, "i_owe_them", 0, { note: "old loan" })
];
const NO_FILTERS = { status: "active", direction: "all", query: "" };
const scopeFor = (filters) => pr.personRowScope(mixed.filter((item) => pr.debtShown(item, { ...NO_FILTERS, ...filters })));
const ids = (scope) => scope.openDebts.map((item) => item.id);

test("'I owe them' on a mixed person: pay only what I owe, no Remind", () => {
  const scope = scopeFor({ direction: "i_owe_them" });
  assert.deepEqual(ids(scope), [3]);
  assert.deepEqual([scope.settle, scope.canRemind, scope.canPay], ["pay", false, true]);
});

test("'They owe me' on a mixed person: collect only what they owe, Remind, no account to pay", () => {
  const scope = scopeFor({ direction: "they_owe_me" });
  assert.deepEqual(ids(scope), [1, 2]);
  assert.deepEqual([scope.settle, scope.canRemind, scope.canPay], ["collect", true, false]);
});

test("completed only: nothing open, so no settle, Remind or account", () => {
  const scope = scopeFor({ status: "completed" });
  assert.deepEqual(ids(scope), []);
  assert.deepEqual([scope.settle, scope.canRemind, scope.canPay], [null, false, false]);
});

test("a search that hides some debts leaves them out of the row's actions", () => {
  const scope = scopeFor({ query: "concert" });
  assert.deepEqual(ids(scope), [2]);
  assert.deepEqual([scope.settle, scope.canRemind, scope.canPay], ["collect", true, false]);
});

test("without filters it matches the person's whole picture, as before", () => {
  const scope = scopeFor({});
  const allOpen = mixed.filter((item) => !item.deletedAt && item.remainingAmount > 0);
  assert.deepEqual(ids(scope), allOpen.map((item) => item.id));
  assert.equal(scope.settle, "settle");
  assert.equal(scope.canRemind, people.canRemind(7, mixed));
  assert.equal(scope.canPay, allOpen.some((item) => item.direction === "i_owe_them"));
  // When I owe more than they owe me, Remind stays off, as before.
  const owingMore = [...mixed, debt(5, "i_owe_them", 900_000)];
  const scopeOwing = pr.personRowScope(owingMore.filter((item) => pr.debtShown(item, NO_FILTERS)));
  assert.equal(scopeOwing.canRemind, people.canRemind(7, owingMore));
  assert.equal(scopeOwing.canRemind, false);
});

test("a deleted debt is never acted on", () => {
  const scope = pr.personRowScope([debt(1, "they_owe_me", 100_000, { deletedAt: "2026-12-01T00:00:00Z" })]);
  assert.deepEqual([ids(scope), scope.settle], [[], null]);
});
