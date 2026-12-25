import { createContext, ReactNode, useContext } from "react";
import { RefreshControl, RefreshControlProps } from "react-native";
import { PullRefreshState, usePullRefresh } from "../pullRefreshState";
import { useTheme } from "../../theme";

const PullRefreshContext = createContext<PullRefreshState | null>(null);

/**
 * Pull to refresh for the PullRefreshControls inside it: one refresh for all of them, one at a
 * time. The spinner state lives here and only those controls read it, so a refresh starting or
 * ending redraws them and not the pages around them (nor the component that renders this).
 * `refresh` may be a new function on every render; the latest one runs.
 */
export function PullRefreshProvider({ refresh, children }: { refresh: () => Promise<void>; children: ReactNode }) {
  const value = usePullRefresh(refresh);
  return <PullRefreshContext.Provider value={value}>{children}</PullRefreshContext.Provider>;
}

type PullRefreshControlProps = Omit<RefreshControlProps, "refreshing" | "onRefresh" | "colors" | "tintColor" | "progressBackgroundColor">;

/**
 * For a scroll view's `refreshControl`: pull down at the top to refresh, spinner in the theme's
 * colours. Without a PullRefreshProvider above it, pulling does nothing. Other props (the
 * scroll view passes style and, on Android, itself as the child) go through unchanged.
 */
export function PullRefreshControl(props: PullRefreshControlProps) {
  const pull = useContext(PullRefreshContext);
  const { colors } = useTheme();
  return (
    <RefreshControl
      {...props}
      enabled={pull !== null && props.enabled !== false}
      refreshing={pull?.refreshing ?? false}
      onRefresh={pull?.onRefresh}
      colors={[colors.accent]}
      tintColor={colors.accent}
      progressBackgroundColor={colors.surfaceRaised}
    />
  );
}
