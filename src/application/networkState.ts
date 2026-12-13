import NetInfo from "@react-native-community/netinfo";
import type { NetworkState } from "../domain/downloadPolicy";
import { NETINFO_CONFIG, toNetworkState } from "./netInfoConfig";

/**
 * What the phone says about its connection, for the download policy (domain/downloadPolicy.ts):
 * Wi-Fi or mobile data, and whether it is metered, from ACCESS_NETWORK_STATE only (the Wi-Fi
 * permission NetInfo asks for is blocked in app.json). Nothing here makes a request.
 */

let configured = false;

/** Before NetInfo is used at all: no reachability calls to Google (see NETINFO_CONFIG). Called at start-up too. */
export function configureNetInfo() {
  if (configured) return;
  NetInfo.configure(NETINFO_CONFIG);
  configured = true;
}

export async function getNetworkState(): Promise<NetworkState> {
  configureNetInfo();
  try {
    return toNetworkState(await NetInfo.fetch());
  } catch {
    // Cannot tell: costly, so nothing is downloaded on its own and a tap asks first.
    return { connected: true, kind: "unknown", metered: true };
  }
}
