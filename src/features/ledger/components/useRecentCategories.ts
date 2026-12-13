import { useEffect, useMemo, useState } from "react";
import { listRecentCategoryUses } from "../../../data/db";
import { CategorySide, recentCategoryChoices, RecentCategoryUse } from "../../../domain/recentCategories";

/**
 * The "Recent" categories for a picker of `available` (recentCategoryChoices): read once each time
 * `open` turns true (one grouped query), so a category just used shows the next time.
 */
export function useRecentCategories(open: boolean, available: string[], side?: CategorySide): string[] {
  const [uses, setUses] = useState<RecentCategoryUse[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    listRecentCategoryUses()
      .then((items) => live && setUses(items))
      .catch(() => live && setUses([]));
    return () => {
      live = false;
    };
  }, [open]);
  return useMemo(() => recentCategoryChoices(uses, available, side), [uses, available, side]);
}
