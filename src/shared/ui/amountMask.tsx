import { createContext, useContext } from "react";

/**
 * True inside the Dashboard while the user hides amounts (the eye button in its header). Only the
 * Dashboard provides it: every other screen, and the shared rows and tiles there, show amounts.
 */
export const AmountsHidden = createContext(false);

export function useAmountsHidden() {
  return useContext(AmountsHidden);
}
