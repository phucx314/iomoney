import { useCallback, useState } from "react";
import { clearNotificationsSoft, createNotification, listNotifications, markNotificationsRead } from "../../data/db";
import { AppNotification, AppNotificationTargetType } from "../../domain/types";

type NotifyOptions = {
  targetType?: AppNotificationTargetType;
  targetId?: number;
};

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const unreadCount = notifications.filter((item) => !item.readAt).length;

  const refreshNotifications = useCallback(async () => {
    setNotifications(dedupeNotifications(await listNotifications()));
  }, []);

  const notify = useCallback((message: string, options: NotifyOptions = {}) => {
    createNotification({
      type: notificationTypeForMessage(message),
      message,
      targetType: options.targetType,
      targetId: options.targetId
    })
      .then((created) => setNotifications((current) => dedupeNotifications([created, ...current]).slice(0, 150)))
      .catch(() => {
        const now = new Date().toISOString();
        setNotifications((current) =>
          dedupeNotifications([
            {
              id: Date.now(),
              type: notificationTypeForMessage(message),
              message,
              targetType: options.targetType ?? null,
              targetId: options.targetId ?? null,
              readAt: null,
              createdAt: now,
              deletedAt: null
            },
            ...current
          ]).slice(0, 150)
        );
      });
  }, []);

  const markAllRead = useCallback(async () => {
    await markNotificationsRead();
    setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
  }, []);

  const clearNotifications = useCallback(async () => {
    await clearNotificationsSoft();
    setNotifications([]);
  }, []);

  return {
    notifications,
    unreadCount,
    notify,
    refreshNotifications,
    markAllRead,
    clearNotifications
  };
}

function dedupeNotifications(notifications: AppNotification[]) {
  const seen = new Set<number>();
  return notifications.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function notificationTypeForMessage(message: string): AppNotification["type"] {
  // English and Vietnamese words: the message is already in the app's language.
  const normalized = message.toLowerCase();
  const has = (...words: string[]) => words.some((word) => normalized.includes(word));
  if (has("deleted", "clear", "đã xóa")) return "danger";
  if (has("failed", "blocked", "required", "must", "thất bại", "không nhập được", "cần ", "phải ")) return "warning";
  if (has("import", "export", "nhập", "xuất")) return "sync";
  if (has("added", "updated", "moved", "marked", "đã thêm", "đã cập nhật", "đã chuyển", "đã đánh dấu", "đã lưu", "đã ghi")) return "success";
  return "system";
}
