// expo-sqlite's "shared object already released": which errors count, when a call is made once more
// (only when it cannot have run), and that it is logged. The database calls run on the test SQLite
// with the error thrown on purpose; all data is made up.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const r = require(path.join(BUILD, "data/releasedObject.js"));
const { database, releasedObjectLogWritten } = require(path.join(BUILD, "data/database.js"));
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const lost = (fn, nth, type) =>
  `Call to function '${fn}' has been rejected.\n→ Caused by: The ${nth} argument cannot be cast to type expo.modules.sqlite.${type} (received class java.lang.Integer)\n→ Caused by: Cannot use shared object that was already released`;
const PREPARE = lost("NativeDatabase.prepareAsync", "2nd", "NativeStatement");
const RUN = lost("NativeStatement.runAsync", "1st", "NativeStatement");
const FINALIZE = lost("NativeStatement.finalizeAsync", "1st", "NativeStatement");
const DATABASE = lost("NativeDatabase.execAsync", "1st", "NativeDatabase");

test("the error is recognised by its message, with the native function and whether the database itself is gone", () => {
  assert.deepEqual(r.releasedObjectFailure(new Error(PREPARE)), { fn: "NativeDatabase.prepareAsync", database: false });
  assert.deepEqual(r.releasedObjectFailure(new Error(DATABASE)), { fn: "NativeDatabase.execAsync", database: true });
  // Only one of the two lines, or no function named.
  assert.deepEqual(r.releasedObjectFailure(new Error("Cannot use shared object that was already released")), { fn: null, database: false });
  assert.deepEqual(r.releasedObjectFailure({ message: "The 2nd argument cannot be cast to type expo.modules.sqlite.NativeStatement" }), { fn: null, database: false });
  // Any other error: not this one.
  for (const other of [new Error("UNIQUE constraint failed: transactions.uid"), new Error("database is locked"), new Error("Cannot cast"), "x", null, undefined, 7]) {
    assert.equal(r.releasedObjectFailure(other), null);
  }
});

test("made once more only when the call cannot have run; never a write inside a transaction", () => {
  const f = (msg) => r.releasedObjectFailure(new Error(msg));
  // Other errors: passed on.
  for (const method of r.GUARDED_METHODS) assert.equal(r.releasedObjectAction(null, method, false), "pass");
  // Reads: again, whatever step failed, also inside a transaction.
  for (const msg of [PREPARE, RUN, FINALIZE]) {
    assert.equal(r.releasedObjectAction(f(msg), "getAllAsync", false), "retry");
    assert.equal(r.releasedObjectAction(f(msg), "getFirstAsync", true), "retry");
  }
  // Writes: prepare or run lost, so it did not run: again. Finalize lost, or unknown: it may have run.
  assert.equal(r.releasedObjectAction(f(PREPARE), "runAsync", false), "retry");
  assert.equal(r.releasedObjectAction(f(RUN), "runAsync", false), "retry");
  assert.equal(r.releasedObjectAction(f(FINALIZE), "runAsync", false), "pass");
  assert.equal(r.releasedObjectAction(f("Cannot use shared object that was already released"), "runAsync", false), "pass");
  assert.equal(r.releasedObjectAction(f(DATABASE), "execAsync", false), "reopen");
  // Inside a transaction: never a write again, never a new connection.
  assert.equal(r.releasedObjectAction(f(PREPARE), "runAsync", true), "pass");
  assert.equal(r.releasedObjectAction(f(DATABASE), "execAsync", true), "pass");
  assert.equal(r.releasedObjectAction(f(DATABASE), "getAllAsync", true), "pass");
  assert.equal(r.releasedObjectAction(f(DATABASE), "getAllAsync", false), "reopen");
});

test("the log: latest first, at most twenty, an unreadable one starts over", () => {
  const event = (n) => ({ at: `2026-12-09T13:${String(n).padStart(2, "0")}:00.000Z`, call: "runAsync", fn: null, backgroundTask: false, backup: false, outcome: "retried_ok" });
  let raw = null;
  for (let n = 0; n < 25; n += 1) raw = JSON.stringify(r.addReleasedObjectEvent(raw, event(n)));
  const log = JSON.parse(raw);
  assert.equal(log.length, r.SQLITE_RELEASED_LOG_LIMIT);
  assert.equal(log[0].at, event(24).at);
  assert.deepEqual(r.addReleasedObjectEvent("not json", event(1)), [event(1)]);
  assert.deepEqual(r.addReleasedObjectEvent('[{"x":1}]', event(1)), [event(1)]);
});

/** Makes the next `count` statements fail with `message` (as expo-sqlite would), counting tries. */
function failNext(message, count = 1) {
  const raw = h.raw();
  const prepare = raw.prepare;
  const state = { tries: 0, left: count };
  raw.prepare = function (sql) {
    state.tries += 1;
    if (state.left > 0) {
      state.left -= 1;
      throw new Error(message);
    }
    return prepare.call(raw, sql);
  };
  state.restore = () => {
    raw.prepare = prepare;
  };
  return state;
}
// The log is written a moment after each failure (a timer). Wait for those writes themselves, never
// for a fixed time: a slow machine would read the log too early, or a late write would meet the next
// failNext and use up its failure.
const settled = () => releasedObjectLogWritten();
const log = async () => JSON.parse((await db.getSetting(r.SQLITE_RELEASED_LOG_SETTING)) ?? "[]");
const count = async (key) => (await (await database()).getFirstAsync("SELECT COUNT(*) AS n FROM settings WHERE key = ?", [key])).n;

(async () => {
  h.freshDb();
  await db.initDb();

  await test("a write whose statement was lost is made once more, and written once; the log says so", async () => {
    await settled();
    const fail = failNext(PREPARE);
    try {
      await db.setSetting("madeUpKey", "one");
    } finally {
      fail.restore();
    }
    assert.equal(fail.tries, 2);
    assert.equal(await db.getSetting("madeUpKey"), "one");
    assert.equal(await count("madeUpKey"), 1);
    await settled();
    const [last] = await log();
    assert.equal(last.call, "runAsync");
    assert.equal(last.fn, "NativeDatabase.prepareAsync");
    assert.equal(last.outcome, "retried_ok");
    assert.equal(last.backgroundTask, false);
  });

  await test("a read is made once more; a lost database is opened again", async () => {
    await settled();
    let fail = failNext(PREPARE);
    try {
      assert.equal(await db.getSetting("madeUpKey"), "one");
    } finally {
      fail.restore();
    }
    assert.equal(fail.tries, 2);
    await settled();
    fail = failNext(DATABASE);
    try {
      assert.equal(await db.getSetting("madeUpKey"), "one");
    } finally {
      fail.restore();
    }
    assert.equal(fail.tries, 2);
  });

  await test("not made again: other errors, a lost finalize, a second failure", async () => {
    await settled();
    let fail = failNext("database is locked");
    await assert.rejects(() => db.setSetting("madeUpKey", "two"), /database is locked/);
    fail.restore();
    assert.equal(fail.tries, 1);

    await settled();
    fail = failNext(FINALIZE);
    await assert.rejects(() => db.setSetting("madeUpKey", "two"), /already released/);
    fail.restore();
    assert.equal(fail.tries, 1);

    await settled();
    fail = failNext(PREPARE, 2);
    await assert.rejects(() => db.setSetting("madeUpKey", "two"), /already released/);
    fail.restore();
    assert.equal(fail.tries, 2);
    assert.equal(await db.getSetting("madeUpKey"), "one");
    await settled();
    assert.deepEqual((await log()).slice(0, 2).map((event) => event.outcome), ["retry_failed", "not_retried"]);
  });

  await test("inside a transaction a lost write is not made again: the whole transaction rolls back", async () => {
    await settled();
    const conn = await database();
    let fail = null;
    await assert.rejects(
      () =>
        conn.withTransactionAsync(async () => {
          await conn.runAsync("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)", ["madeUpFirst", "a", "2026-12-09T00:00:00.000Z"]);
          fail = failNext(PREPARE);
          await conn.runAsync("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)", ["madeUpSecond", "b", "2026-12-09T00:00:00.000Z"]);
        }),
      /already released/
    );
    fail.restore();
    assert.equal(fail.tries, 1);
    assert.equal(await count("madeUpFirst"), 0);
    assert.equal(await count("madeUpSecond"), 0);
    // The connection is not left inside the transaction: the next one works.
    await conn.withTransactionAsync(async () => {
      await conn.runAsync("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)", ["madeUpFirst", "a", "2026-12-09T00:00:00.000Z"]);
    });
    assert.equal(await count("madeUpFirst"), 1);
  });

  await test("a lost BEGIN is made again before the task runs; the task runs once", async () => {
    await settled();
    const conn = await database();
    // execAsync does not prepare in the test adapter: make BEGIN itself fail once.
    let runs = 0;
    let begins = 0;
    const raw = h.raw();
    const rawExec = raw.exec;
    raw.exec = function (sql) {
      if (sql === "BEGIN" && begins++ === 0) throw new Error(lost("NativeDatabase.execAsync", "2nd", "NativeStatement"));
      return rawExec.call(raw, sql);
    };
    try {
      await conn.withTransactionAsync(async () => {
        runs += 1;
        await conn.runAsync("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)", ["madeUpThird", "c", "2026-12-09T00:00:00.000Z"]);
      });
    } finally {
      raw.exec = rawExec;
    }
    assert.equal(begins, 2);
    assert.equal(runs, 1);
    assert.equal(await count("madeUpThird"), 1);
  });
})();
