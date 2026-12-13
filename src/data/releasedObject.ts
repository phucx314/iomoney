/**
 * expo-sqlite's occasional "Cannot use shared object that was already released" (Android), seen as:
 *
 *   Call to function 'NativeDatabase.prepareAsync' has been rejected.
 *   → Caused by: The 2nd argument cannot be cast to type expo.modules.sqlite.NativeStatement (received class java.lang.Integer)
 *   → Caused by: Cannot use shared object that was already released
 *
 * Why: an async native function's arguments are looked up on SQLite's own thread (expo-modules-core
 * AsyncFunctionComponent: convertArgs runs inside the queued block), in a registry whose map is read
 * there without its lock while the JS thread adds and removes objects (SharedObjectRegistry.
 * toNativeObject). A statement made a moment before can then look "released". The lookup fails
 * before the function runs, so the SQL of that call did not run: the call can be made again.
 *
 * The rules here are pure (no expo-sqlite), so they are tested on their own.
 */

/** What failed: the native function (when the message names it) and whether it was the database. */
export type ReleasedObjectFailure = {
  /** "NativeDatabase.prepareAsync", "NativeStatement.finalizeAsync"…; null when not named. */
  fn: string | null;
  /** The database object itself could not be found (not only a statement): it must be opened again. */
  database: boolean;
};

const RELEASED = /already released/i;
const CAST = /cannot be cast to type expo\.modules\.sqlite\.(Native\w+)/i;

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return "";
}

/** This error, or null for any other one (passed on unchanged). */
export function releasedObjectFailure(error: unknown): ReleasedObjectFailure | null {
  const message = messageOf(error);
  const cast = message.match(CAST);
  if (!RELEASED.test(message) && !cast) return null;
  return {
    fn: message.match(/Call to function '([^']+)'/)?.[1] ?? null,
    database: cast?.[1] === "NativeDatabase"
  };
}

/** The database calls the app makes (see database.ts). */
export type GuardedMethod = "getAllAsync" | "getFirstAsync" | "runAsync" | "execAsync";

export const GUARDED_METHODS: readonly GuardedMethod[] = ["getAllAsync", "getFirstAsync", "runAsync", "execAsync"];

/**
 * What to do after a call failed: "retry" it once on the same database, "reopen" the database and
 * then retry once, or "pass" the error on as it is.
 *
 * - Any other error: pass.
 * - Reads: retry whatever step failed (reading again changes nothing), also inside a transaction.
 *   The database object itself gone: reopen, but not inside a transaction (a new connection would
 *   not be in it): pass.
 * - Writes inside a transaction: pass (never half a transaction again; the transaction rolls back).
 * - execAsync is one native call, so it did not run: retry (or reopen).
 * - runAsync is prepare, run, finalize. It did not run when prepare or run failed: retry (or
 *   reopen). When finalize failed, or the step is unknown, the row may already be written: pass, so
 *   nothing is recorded twice.
 */
export function releasedObjectAction(failure: ReleasedObjectFailure | null, method: GuardedMethod, inTransaction: boolean): "retry" | "reopen" | "pass" {
  if (!failure) return "pass";
  const again = failure.database ? "reopen" : "retry";
  if (method === "getAllAsync" || method === "getFirstAsync") return inTransaction && again === "reopen" ? "pass" : again;
  if (inTransaction) return "pass";
  if (method === "execAsync") return again;
  if (!failure.fn || /finalize/i.test(failure.fn)) return "pass";
  return again;
}

/** One occurrence, kept on the phone (setting SQLITE_RELEASED_LOG_SETTING) for diagnosis. */
export type ReleasedObjectEvent = {
  at: string;
  /** The database call ("runAsync", "COMMIT"…) and the native function that failed. */
  call: string;
  fn: string | null;
  /** The background backup task was running in this app process at the time. */
  backgroundTask: boolean;
  /** A backup (any kind) was being written at the time. */
  backup: boolean;
  outcome: "retried_ok" | "retry_failed" | "not_retried";
};

export const SQLITE_RELEASED_LOG_SETTING = "sqliteReleasedLog";
export const SQLITE_RELEASED_LOG_LIMIT = 20;

/** The stored log with `event` first, at most SQLITE_RELEASED_LOG_LIMIT; an unreadable log starts over. */
export function addReleasedObjectEvent(raw: string | null | undefined, event: ReleasedObjectEvent): ReleasedObjectEvent[] {
  let old: unknown = [];
  try {
    old = raw ? JSON.parse(raw) : [];
  } catch {
    old = [];
  }
  const kept = Array.isArray(old) ? old.filter((item): item is ReleasedObjectEvent => Boolean(item) && typeof item.at === "string") : [];
  return [event, ...kept].slice(0, SQLITE_RELEASED_LOG_LIMIT);
}
