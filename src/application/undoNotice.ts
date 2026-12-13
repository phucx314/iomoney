import type { AppNotificationTargetType } from "../domain/types";
import type { UndoToastState } from "../shared/ui/undoToast";

export type NoticeTarget = { targetType?: AppNotificationTargetType; targetId?: number };

/**
 * Shows the Undo toast for an action and writes the same message to the bell, so a settle, a
 * delete or a recorded payment stays in the notification history after the toast is gone. The
 * target (a debt, a plan) lets the bell open it.
 */
export function makeShowUndo(setToast: (toast: UndoToastState) => void, notify: (message: string, target?: NoticeTarget) => void) {
  return (toast: UndoToastState, target?: NoticeTarget) => {
    setToast(toast);
    notify(toast.message, target);
  };
}
