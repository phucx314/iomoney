// Pull to refresh on the main tabs: one refresh at a time (a second pull while one runs starts
// nothing), every load at once with failures collected instead of thrown, the spinner stopping
// once all have settled, and the day rollover check.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
require("./support/harness");
const { React, render, waitFor } = require("./support/render");
const { singleFlight, settleAll, dayRolledOver } = require(path.join(BUILD, "domain/refreshAll.js"));
const { usePullRefresh } = require(path.join(BUILD, "shared/pullRefreshState.js"));

const gate = () => {
  let open;
  let fail;
  const promise = new Promise((resolve, reject) => {
    open = resolve;
    fail = reject;
  });
  return { promise, open, fail };
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test("a second pull while a refresh runs gets the same run, not a new one", async () => {
  let runs = 0;
  let held = gate();
  const refresh = singleFlight(() => {
    runs += 1;
    return held.promise;
  });
  const first = refresh();
  const second = refresh();
  assert.equal(first, second);
  await tick();
  assert.equal(runs, 1);
  held.open("done");
  assert.equal(await first, "done");
  // Settled: the next pull refreshes again.
  held = gate();
  const third = refresh();
  await tick();
  assert.equal(runs, 2);
  assert.notEqual(third, first);
  held.open("again");
  await third;
});

test("a failed refresh does not block the next pull", async () => {
  let runs = 0;
  const refresh = singleFlight(async () => {
    runs += 1;
    if (runs === 1) throw new Error("disk busy");
    return "ok";
  });
  await assert.rejects(refresh(), /disk busy/);
  assert.equal(await refresh(), "ok");
  assert.equal(runs, 2);
});

test("every load starts at once, and all are awaited even when some fail", async () => {
  const started = [];
  const gates = [gate(), gate(), gate()];
  const loads = gates.map((g, index) => () => {
    started.push(index);
    return g.promise;
  });
  // A load that throws before returning a promise is caught too.
  loads.push(() => {
    throw new Error("cannot read notes");
  });
  let settled = false;
  const result = settleAll(loads).then((errors) => {
    settled = true;
    return errors;
  });
  await tick();
  assert.deepEqual(started, [0, 1, 2]);
  gates[0].open();
  gates[1].fail(new Error("cannot read debts"));
  await tick();
  assert.equal(settled, false, "waits for the slowest load");
  gates[2].open();
  const errors = await result;
  assert.deepEqual(errors.map((error) => error.message).sort(), ["cannot read debts", "cannot read notes"]);
  assert.deepEqual(await settleAll([async () => 1, async () => 2]), []);
});

test("day rollover: a later local day only", () => {
  assert.equal(dayRolledOver("2026-12-21", "2026-12-22"), true);
  assert.equal(dayRolledOver("2026-12-31", "2027-01-01"), true);
  assert.equal(dayRolledOver("2026-12-22", "2026-12-22"), false);
  // The clock moved back (time zone, manual change): not a new day.
  assert.equal(dayRolledOver("2026-12-22", "2026-12-21"), false);
});

test("the spinner shows while the refresh runs and stops when it settles, failed or not", async () => {
  let pull = null;
  let calls = 0;
  let held = gate();
  const refresh = () => {
    calls += 1;
    return held.promise;
  };
  function Probe() {
    pull = usePullRefresh(refresh);
    return null;
  }
  const stop = render(React.createElement(Probe));
  try {
    await waitFor(() => pull !== null, "first render");
    assert.equal(pull.refreshing, false);
    pull.onRefresh();
    await waitFor(() => pull.refreshing, "spinner on");
    // Pulled again while it runs: no second refresh.
    pull.onRefresh();
    await tick();
    assert.equal(calls, 1);
    held.open();
    await waitFor(() => !pull.refreshing, "spinner off");
    // A refresh that throws still stops the spinner, and never reaches the screen.
    held = gate();
    pull.onRefresh();
    await waitFor(() => pull.refreshing, "spinner on again");
    held.fail(new Error("locked"));
    await waitFor(() => !pull.refreshing, "spinner off after a failure");
    assert.equal(calls, 2);
  } finally {
    stop();
  }
});
