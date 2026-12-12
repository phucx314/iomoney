// One connection, many writers: transactions run one after another, never two BEGINs at once.
// Before the queue, two at once failed with "cannot start a transaction within a transaction".
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const dbModule = require(path.join(BUILD, "data/database.js"));
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const pause = () => new Promise((resolve) => setTimeout(resolve, 1));
const rows = () => h.raw().prepare("SELECT name FROM queue_check ORDER BY id").all().map((row) => row.name);

(async () => {
  h.freshDb();
  await db.initDb();
  const sqlite = await dbModule.database();
  await sqlite.execAsync("CREATE TABLE queue_check (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)");

  await test("many transactions at once all commit, each whole and in turn", async () => {
    await Promise.all(
      Array.from({ length: 25 }, (_, index) =>
        sqlite.withTransactionAsync(async () => {
          await sqlite.runAsync("INSERT INTO queue_check (name) VALUES (?)", [`${index}-a`]);
          await pause();
          await sqlite.runAsync("INSERT INTO queue_check (name) VALUES (?)", [`${index}-b`]);
        })
      )
    );
    const names = rows();
    assert.equal(names.length, 50);
    // Never interleaved: each a/b pair is next to each other.
    for (let i = 0; i < names.length; i += 2) assert.equal(names[i].replace("-a", ""), names[i + 1].replace("-b", ""));
  });

  await test("one that fails rolls back alone; the ones around it still commit", async () => {
    await sqlite.execAsync("DELETE FROM queue_check");
    const results = await Promise.allSettled([
      sqlite.withTransactionAsync(async () => {
        await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('first')");
      }),
      sqlite.withTransactionAsync(async () => {
        await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('lost')");
        await pause();
        throw new Error("on purpose");
      }),
      sqlite.withTransactionAsync(async () => {
        await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('last')");
      })
    ]);
    assert.deepEqual(results.map((r) => r.status), ["fulfilled", "rejected", "fulfilled"]);
    assert.deepEqual(rows(), ["first", "last"]);
  });

  await test("work nested through the scope is part of the same transaction, with no wait", async () => {
    await sqlite.execAsync("DELETE FROM queue_check");
    await dbModule.withTransaction(async (scope) => {
      await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('outer')");
      await scope.run(async () => {
        await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('inner')");
      });
    });
    assert.deepEqual(rows(), ["outer", "inner"]);
    // A failure inside rolls back both.
    await assert.rejects(() =>
      dbModule.withTransaction(async (scope) => {
        await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('gone')");
        await scope.run(async () => {
          throw new Error("inner fails");
        });
      })
    );
    assert.deepEqual(rows(), ["outer", "inner"]);
  });

  await test("a plain transaction started inside one fails after the wait limit instead of hanging; the queue goes on", async () => {
    dbModule.setTransactionWaitLimit(50);
    await assert.rejects(
      () =>
        sqlite.withTransactionAsync(async () => {
          await sqlite.withTransactionAsync(async () => undefined);
        }),
      /waited too long/
    );
    dbModule.setTransactionWaitLimit(60000);
    await sqlite.withTransactionAsync(async () => {
      await sqlite.runAsync("INSERT INTO queue_check (name) VALUES ('after')");
    });
    assert.ok(rows().includes("after"));
  });

  await test("app writers at once: debts, notifications and settings together", async () => {
    await Promise.all([
      db.createNotification({ type: "system", message: "one" }),
      db.createDebt({ counterpartyId: null, newCounterpartyName: "Lan", newCounterpartyType: "person", direction: "they_owe_me", kind: "cash", amount: 100000, category: "", account: "Cash", date: "01/12/2026", dueDate: "", note: "" }),
      db.createNotification({ type: "system", message: "two" }),
      db.createTransactions([{ externalId: null, note: "Tea", amount: -20000, category: "Cafe", reportGroup: "expense", debtId: null, account: "Cash", currency: "VND", date: "01/12/2026", event: "", excludeReport: false, important: false }])
    ]);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM app_notifications WHERE message IN ('one', 'two')").get().n, 2);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM debts").get().n, 1);
  });
})();
