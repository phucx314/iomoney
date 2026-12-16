package expo.modules.notifypay

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The app's side of noticing a quick pay's transfer (see PayNotificationListener and the privacy
 * rule in PayMatchStore). Works only in builds made with -PiomoneyNotifyPay=on; otherwise
 * isAvailable() is false and nothing else is used.
 */
class NotifyPayModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("NotifyPay")
    Events("onMatch", "onBillAction")

    OnCreate {
      PayMatchStore.onMatch = { sendEvent("onMatch", mapOf("matched" to true)) }
      BillAlarms.onAction = { sendEvent("onBillAction", mapOf("paid" to true)) }
    }
    OnDestroy {
      PayMatchStore.onMatch = null
      BillAlarms.onAction = null
    }

    /** Whether this build declares the listener (-PiomoneyNotifyPay=on). */
    Function("isAvailable") {
      try {
        context.packageManager.getServiceInfo(listener(), 0)
        true
      } catch (error: PackageManager.NameNotFoundException) {
        false
      }
    }

    /** Whether the user allowed IOMoney's notification access in the phone's settings. */
    Function("hasAccess") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      val mine = listener()
      enabled.split(":").mapNotNull { ComponentName.unflattenFromString(it) }.any { it == mine }
    }

    Function("openAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** The waiting codes and their expiry (ms since 1970); empty turns reading off. */
    Function("setPendingCodes") { codes: List<String>, expiresAt: List<Double> ->
      PayMatchStore.setPending(context, codes.zip(expiresAt).associate { (code, at) -> code to at.toLong() })
    }

    /**
     * The merchant words of subscriptions near their renewal, and until when each is looked for
     * (ms since 1970); empty stops looking for words.
     */
    Function("setPendingKeywords") { words: List<String>, until: List<Double> ->
      PayMatchStore.setKeywords(context, words.zip(until).associate { (word, at) -> word to at.toLong() })
    }

    /** Notifications that held a waiting code, oldest first; each is handed over once. */
    Function("takeMatches") {
      PayMatchStore.take(context)
    }

    /** A notification from IOMoney itself (the app is in the background); false when not allowed. */
    Function("postNotice") { title: String, body: String ->
      postNotice(title, body)
    }

    /** Whether IOMoney may show notifications now (Android 13+: the permission, and the app's switch). */
    Function("canPostNotices") {
      (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).areNotificationsEnabled()
    }

    /**
     * A reminder (a subscription renews, a trial ends) on its own channel; `id` keeps one notice per
     * subscription and kind, so several do not replace each other. False when not allowed.
     */
    Function("postReminder") { id: Int, title: String, body: String ->
      post(REMINDER_CHANNEL, "Reminders", REMINDER_BASE + id, title, body)
    }

    /**
     * Bill reminders to come (a JSON list of {id, billId, dueDate, at, title, body}), replacing the
     * ones before, and the notice's words ({paid, later, channel}). See BillAlarms.
     */
    Function("setBillAlarms") { items: String, labels: String ->
      BillAlarms.set(context, items, labels)
    }

    /** Bill due dates marked paid from a notice (JSON list of {billId, dueDate, at}); each handed over once. */
    Function("takeBillActions") {
      BillAlarms.takeActions(context)
    }
  }

  private fun listener() = ComponentName(context, PayNotificationListener::class.java)

  private fun postNotice(title: String, body: String) = post(CHANNEL, "Transfers", NOTICE_ID, title, body)

  private fun post(channel: String, channelName: String, id: Int, title: String, body: String): Boolean {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (!manager.areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(NotificationChannel(channel, channelName, NotificationManager.IMPORTANCE_DEFAULT))
    }
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val open = launch?.let { PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) android.app.Notification.Builder(context, channel) else android.app.Notification.Builder(context)
    val notice = builder
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setAutoCancel(true)
      .apply { open?.let { setContentIntent(it) } }
      .build()
    manager.notify(id, notice)
    return true
  }

  private companion object {
    const val CHANNEL = "iomoney_pay_matches"
    const val NOTICE_ID = 7301
    const val REMINDER_CHANNEL = "iomoney_reminders"
    /** Reminder ids start here, away from NOTICE_ID. */
    const val REMINDER_BASE = 20000
  }
}
