import { useCallback, useMemo, useRef, useState } from "react";
import { singleFlight } from "../domain/refreshAll";

/** What a PullRefreshControl needs (shared/ui/pullRefresh): whether a refresh runs, and how to start one. */
export type PullRefreshState = { refreshing: boolean; onRefresh: () => void };

/**
 * Pull-to-refresh state for a set of pages: one spinner state and one refresh for all of them.
 * A pull while a refresh runs starts nothing; the spinner stops once `refresh` has settled.
 * `refresh` reports its own errors (it should not throw; if it does, the error is dropped here).
 */
export function usePullRefresh(refresh: () => Promise<void>): PullRefreshState {
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(refresh);
  latest.current = refresh;
  const run = useMemo(() => singleFlight(() => latest.current()), []);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    run()
      .catch(() => undefined)
      .finally(() => setRefreshing(false));
  }, [run]);
  return useMemo(() => ({ refreshing, onRefresh }), [refreshing, onRefresh]);
}
