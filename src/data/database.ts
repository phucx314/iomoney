import * as SQLite from "expo-sqlite";
import {
  addReleasedObjectEvent,
  GUARDED_METHODS,
  GuardedMethod,
  ReleasedObjectEvent,
  releasedObjectAction,
  releasedObjectFailure,
  ReleasedObjectFailure,
  SQLITE_RELEASED_LOG_SETTING
} from "./releasedObject";

const NAME = "iomoney.db";

/** The open database: one connection for the whole app (a new one only after reopen()). */
let opened: SQLite.SQLiteDatabase | null = null;
let openPromise: Promise<SQLite.SQLiteDatabase> | null = null;
/**
 * Databases replaced by reopen(), kept for good: when a JS database object is garbage collected,
 * expo-sqlite closes its connection, and a call still holding it may be running.
 */
const retired: SQLite.SQLiteDatabase[] = [];
let reopening: Promise<SQLite.SQLiteDatabase> | null = null;
/** Transactions open now (withTransactionAsync): writes inside one are never made again. */
let transactionDepth = 0;
/** What else was running, for the log: the background backup task, a backup being written. */
const activity = { backgroundTask: 0, backup: 0 };

/**
 * The app's database. Calls on it are the expo-sqlite ones, except that a call failing with
 * "shared object already released" (see releasedObject.ts) is made once more when that is safe,
 * and each such failure is logged on the phone. Every other error is passed on unchanged.
 */
export function database(): Promise<SQLite.SQLiteDatabase> {
  if (!openPromise) {
    openPromise = SQLite.openDatabaseAsync(NAME).then((db) => {
      opened = db;
      return guarded;
    });
  }
  return openPromise;
}

/** Marks work that may run beside the app's own calls (logged with each failure). */
export function markDatabaseActivity(kind: keyof typeof activity, on: boolean) {
  activity[kind] = Math.max(0, activity[kind] + (on ? 1 : -1));
}

function current(): SQLite.SQLiteDatabase {
  if (!opened) throw new Error("Database is not open");
  return opened;
}

/** A new connection in place of `failed` (once, however many calls failed with it). */
async function reopen(failed: SQLite.SQLiteDatabase): Promise<SQLite.SQLiteDatabase> {
  if (opened && opened !== failed) return opened;
  reopening ??= SQLite.openDatabaseAsync(NAME, { useNewConnection: true })
    .then((db) => {
      retired.push(failed);
      opened = db;
      return db;
    })
    .finally(() => {
      reopening = null;
    });
  return reopening;
}

let logging: Promise<void> = Promise.resolve();

/** Adds one failure to the log setting, a moment later; never fails, never makes the caller wait. */
function record(call: string, failure: ReleasedObjectFailure, outcome: ReleasedObjectEvent["outcome"]) {
  const event: ReleasedObjectEvent = {
    at: new Date().toISOString(),
    call,
    fn: failure.fn,
    backgroundTask: activity.backgroundTask > 0,
    backup: activity.backup > 0,
    outcome
  };
  // After the caller's own calls (a timer, not a microtask), one at a time.
  logging = logging
    .then(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
    .then(async () => {
      const db = current();
      const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [SQLITE_RELEASED_LOG_SETTING]);
      await db.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [SQLITE_RELEASED_LOG_SETTING, JSON.stringify(addReleasedObjectEvent(row?.value, event)), event.at]
      );
    })
    .catch(() => undefined);
}

/** Resolves once every failure recorded so far is in the log setting (tests wait on it, not on a clock). */
export function releasedObjectLogWritten(): Promise<void> {
  return logging;
}

async function call(method: GuardedMethod, args: unknown[]): Promise<unknown> {
  const db = current();
  const run = (target: SQLite.SQLiteDatabase) => (target[method] as (...params: unknown[]) => Promise<unknown>).apply(target, args);
  try {
    return await run(db);
  } catch (error) {
    const failure = releasedObjectFailure(error);
    if (!failure) throw error;
    const action = releasedObjectAction(failure, method, transactionDepth > 0);
    if (action === "pass") {
      record(method, failure, "not_retried");
      throw error;
    }
    try {
      const result = await run(action === "reopen" ? await reopen(db) : current());
      record(method, failure, "retried_ok");
      return result;
    } catch (again) {
      record(method, failure, "retry_failed");
      throw again;
    }
  }
}

/** COMMIT or ROLLBACK, made once more when the call itself was lost (it did not run). */
async function finish(db: SQLite.SQLiteDatabase, sql: "COMMIT" | "ROLLBACK") {
  try {
    await db.execAsync(sql);
  } catch (error) {
    const failure = releasedObjectFailure(error);
    if (!failure) throw error;
    try {
      await db.execAsync(sql);
      record(sql, failure, "retried_ok");
    } catch (again) {
      record(sql, failure, "retry_failed");
      throw again;
    }
  }
}

/**
 * expo-sqlite's withTransactionAsync, on one connection: BEGIN (made again when it was lost), the
 * task, COMMIT (made again when it was lost), or ROLLBACK and the task's error. A task that failed
 * is never run again.
 */
async function transaction(task: () => Promise<void>): Promise<void> {
  await call("execAsync", ["BEGIN"]);
  const db = current();
  transactionDepth += 1;
  try {
    await task();
    await finish(db, "COMMIT");
  } catch (error) {
    // The task's error is what the caller sees; a rollback that cannot run changes nothing more.
    await finish(db, "ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    transactionDepth -= 1;
  }
}

const guardedMethods = new Set<PropertyKey>(GUARDED_METHODS);

/** The object database() hands out: the open connection with the calls above in place. */
const guarded = new Proxy({} as SQLite.SQLiteDatabase, {
  get(_target, property) {
    if (property === "withTransactionAsync") return transaction;
    if (guardedMethods.has(property)) return (...args: unknown[]) => call(property as GuardedMethod, args);
    const db = current();
    const value = Reflect.get(db, property, db);
    return typeof value === "function" ? value.bind(db) : value;
  }
});
