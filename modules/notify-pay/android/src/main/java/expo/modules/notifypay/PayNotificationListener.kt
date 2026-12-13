package expo.modules.notifypay

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Declared only in builds made with -PiomoneyNotifyPay=on, and bound by the system only after the
 * user allows IOMoney's notification access.
 *
 * PRIVACY: each posted notification is checked for a waiting pay code (PayMatchStore.claim) and
 * nothing else. Without a waiting code it is not read at all; without a match it is dropped right
 * here: not stored, not logged, not sent to the app.
 */
class PayNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    val posted = sbn ?: return
    if (posted.packageName == packageName) return
    try {
      if (!PayMatchStore.hasPending(this)) return
      val extras = posted.notification?.extras ?: return
      val text = listOf(Notification.EXTRA_TITLE, Notification.EXTRA_TEXT, Notification.EXTRA_BIG_TEXT)
        .mapNotNull { key -> extras.getCharSequence(key)?.toString()?.takeIf { it.isNotBlank() } }
        .distinct()
        .joinToString("\n")
      if (text.isEmpty()) return
      if (PayMatchStore.claim(this, text)) PayMatchStore.onMatch?.invoke()
    } catch (error: Throwable) {
      // Never crash the listener over one notification (and never log its text).
    }
  }
}
