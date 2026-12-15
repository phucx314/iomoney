import { useEffect } from "react";

/**
 * Tells listeners when a sheet, dialog, picker or page modal opens, so a hidden list header comes
 * back before the user returns to the list. Every shared modal calls useModalPresence.
 */
const listeners = new Set<() => void>();

/** Call from a modal with its `visible`: each opening notifies the listeners once. */
export function useModalPresence(visible: boolean) {
  useEffect(() => {
    if (visible) listeners.forEach((listener) => listener());
  }, [visible]);
}

/** Runs `listener` whenever a modal opens; returns the unsubscribe. */
export function onModalOpen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
