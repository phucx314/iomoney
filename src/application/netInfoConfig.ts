import type { NetworkKind, NetworkState } from "../domain/downloadPolicy";

/**
 * How NetInfo is set up, and how its answer becomes the download policy's NetworkState. Kept apart
 * from the NetInfo import so it can be tested.
 *
 * reachabilityShouldRun is false: by default NetInfo checks "is the internet reachable" by calling
 * https://clients3.google.com/generate_204 again and again. IOMoney makes no request the user did
 * not cause, so that check never runs; "connected" comes from the phone alone. shouldFetchWiFiSSID
 * is false too (the Wi-Fi name needs a permission IOMoney blocks, and is not needed).
 * useNativeReachability is false so no other check takes its place.
 */
export const NETINFO_CONFIG = {
  reachabilityShouldRun: () => false,
  shouldFetchWiFiSSID: false,
  useNativeReachability: false
};

/** The part of NetInfo's state that is read (type and "is connected"; "expensive" = metered). */
export type NetInfoLike = { type: string; isConnected: boolean | null; details: unknown };

const KINDS: Record<string, NetworkKind> = { wifi: "wifi", cellular: "cellular", ethernet: "ethernet", none: "unknown", unknown: "unknown" };

export function toNetworkState(state: NetInfoLike): NetworkState {
  const kind = KINDS[state.type] ?? "other";
  const details = state.details as { isConnectionExpensive?: unknown } | null;
  const expensive = details && typeof details.isConnectionExpensive === "boolean" ? details.isConnectionExpensive : null;
  return {
    connected: state.isConnected === true && state.type !== "none",
    kind,
    // When the phone does not say, anything but Wi-Fi or Ethernet counts as metered.
    metered: expensive ?? !(kind === "wifi" || kind === "ethernet")
  };
}
