/**
 * Pull-to-refresh logic, kept apart from React so it can be tested: one refresh at a time, every
 * load at once, and whether the local day moved on since the last load.
 */

/**
 * Runs `task` once at a time: a call while a run is still going gets that run's promise, so a
 * second pull during a refresh starts nothing. The next call after it settles runs again.
 */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null;
  return () => {
    if (running) return running;
    const run = Promise.resolve()
      .then(task)
      .finally(() => {
        running = null;
      });
    running = run;
    return run;
  };
}

/** Starts every load at once and waits until all have settled; returns the errors of those that failed. */
export async function settleAll(loads: Array<() => Promise<unknown>>): Promise<unknown[]> {
  const results = await Promise.allSettled(loads.map((load) => Promise.resolve().then(load)));
  return results.filter((result): result is PromiseRejectedResult => result.status === "rejected").map((result) => result.reason);
}

/** True when `today` (a local "yyyy-mm-dd" key) is a later day than `lastDay`. */
export function dayRolledOver(lastDay: string, today: string) {
  return today > lastDay;
}
