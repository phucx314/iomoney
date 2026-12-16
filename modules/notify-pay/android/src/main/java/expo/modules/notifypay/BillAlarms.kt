package expo.modules.notifypay

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bill reminders (application/billReminders.ts): the app hands over the reminders of the next weeks
 * (bill, due date, when, the notice's text) and this shows each one when its time comes, even if the
 * app is never opened. One alarm is set at a time, for the soonest reminder, with
 * setAndAllowWhileIdle: not an exact alarm, so no extra permission; Android may show it a few
 * minutes late. After a restart, an app update or a clock change the alarm is set again
 * (BillRescheduleReceiver). Everything stays on the phone, in this app's own preferences.
 *
 * A notice has two buttons: "Paid" (the due date is settled: its other reminders go, and the app
 * records it the next time it runs) and "Remind me later" (the same notice again in 3 hours).
 */
object BillAlarms {
  private const val PREFS = "iomoney_bill_alarms"
  private const val ITEMS = "items"
  private const val SNOOZES = "snoozes"
  private const val ACTIONS = "actions"
  private const val LABELS = "labels"

  const val ACTION_FIRE = "expo.modules.notifypay.BILL_FIRE"
  const val ACTION_PAID = "expo.modules.notifypay.BILL_PAID"
  const val ACTION_SNOOZE = "expo.modules.notifypay.BILL_SNOOZE"
  private const val EXTRA_ITEM = "item"

  /** The same channel as the app's other reminders (NotifyPayModule.REMINDER_CHANNEL). */
  private const val CHANNEL = "iomoney_reminders"
  private const val SNOOZE_MS = 3L * 60 * 60 * 1000
  /** A reminder missed by more than this (the phone was off for days) is dropped, not shown late. */
  private const val TOO_LATE_MS = 36L * 60 * 60 * 1000
  /** Reminders due within this are shown together. */
  private const val SLACK_MS = 60L * 1000

  /** Told when "Paid" is pressed, so an open app settles it at once. */
  var onAction: (() -> Unit)? = null

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun read(context: Context, key: String): MutableList<JSONObject> {
    val array = try {
      JSONArray(prefs(context).getString(key, "[]"))
    } catch (error: Exception) {
      JSONArray()
    }
    return (0 until array.length()).mapNotNull { array.optJSONObject(it) }.toMutableList()
  }

  private fun write(context: Context, key: String, items: List<JSONObject>) {
    prefs(context).edit().putString(key, JSONArray(items).toString()).apply()
  }

  private fun key(item: JSONObject) = "${item.optInt("billId")}|${item.optString("dueDate")}"

  /**
   * The reminders to come, as the app worked them out (they replace the ones before). Snoozed
   * notices stay while their due date is still in the list; a due date marked paid here and not yet
   * taken by the app is left out.
   */
  fun set(context: Context, itemsJson: String, labelsJson: String) {
    val paid = read(context, ACTIONS).map { key(it) }.toSet()
    val array = JSONArray(itemsJson)
    val items = (0 until array.length()).mapNotNull { array.optJSONObject(it) }.filter { key(it) !in paid }
    val keys = items.map { key(it) }.toSet()
    write(context, ITEMS, items)
    write(context, SNOOZES, read(context, SNOOZES).filter { key(it) in keys })
    prefs(context).edit().putString(LABELS, labelsJson).apply()
    schedule(context)
  }

  /** Due dates marked paid from a notice, oldest first; each is handed over once. */
  fun takeActions(context: Context): String {
    val actions = read(context, ACTIONS)
    write(context, ACTIONS, emptyList())
    return JSONArray(actions).toString()
  }

  /** One alarm, for the soonest reminder (now, if one was missed). */
  fun schedule(context: Context) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = firePending(context)
    manager.cancel(pending)
    val soonest = (read(context, ITEMS) + read(context, SNOOZES)).minOfOrNull { it.optLong("at") } ?: return
    manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, maxOf(soonest, System.currentTimeMillis() + 1000), pending)
  }

  /** The alarm went off: show what is due (the latest per bill), then set the next alarm. */
  fun fire(context: Context) {
    val now = System.currentTimeMillis()
    val items = read(context, ITEMS)
    val snoozes = read(context, SNOOZES)
    val due = (items + snoozes).filter { it.optLong("at") <= now + SLACK_MS }
    write(context, ITEMS, items.filter { it.optLong("at") > now + SLACK_MS })
    write(context, SNOOZES, snoozes.filter { it.optLong("at") > now + SLACK_MS })
    due
      .filter { it.optLong("at") >= now - TOO_LATE_MS }
      .groupBy { it.optInt("billId") }
      .values
      .mapNotNull { list -> list.maxByOrNull { it.optLong("at") } }
      .forEach { post(context, it) }
    schedule(context)
  }

  /** "Paid": the due date's other reminders go, the app is told the next time it runs. */
  fun paid(context: Context, item: JSONObject) {
    val actions = read(context, ACTIONS)
    actions.add(JSONObject().put("billId", item.optInt("billId")).put("dueDate", item.optString("dueDate")).put("at", System.currentTimeMillis()))
    write(context, ACTIONS, actions)
    val done = key(item)
    write(context, ITEMS, read(context, ITEMS).filter { key(it) != done })
    write(context, SNOOZES, read(context, SNOOZES).filter { key(it) != done })
    cancel(context, item)
    schedule(context)
    onAction?.invoke()
  }

  /** "Remind me later": the same notice again in 3 hours. */
  fun snooze(context: Context, item: JSONObject) {
    cancel(context, item)
    val snoozes = read(context, SNOOZES).filter { key(it) != key(item) }.toMutableList()
    snoozes.add(JSONObject(item.toString()).put("at", System.currentTimeMillis() + SNOOZE_MS))
    write(context, SNOOZES, snoozes)
    schedule(context)
  }

  private fun cancel(context: Context, item: JSONObject) {
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(item.optInt("id"))
  }

  private fun firePending(context: Context): PendingIntent {
    val intent = Intent(context, BillAlarmReceiver::class.java).setAction(ACTION_FIRE)
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun actionPending(context: Context, action: String, item: JSONObject, code: Int): PendingIntent {
    val intent = Intent(context, BillAlarmReceiver::class.java).setAction(action).putExtra(EXTRA_ITEM, item.toString())
    return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun post(context: Context, item: JSONObject) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (!manager.areNotificationsEnabled()) return
    val labels = try {
      JSONObject(prefs(context).getString(LABELS, "{}") ?: "{}")
    } catch (error: Exception) {
      JSONObject()
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, labels.optString("channel", "Reminders"), NotificationManager.IMPORTANCE_DEFAULT))
    }
    val id = item.optInt("id")
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val open = launch?.let { PendingIntent.getActivity(context, id, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
    @Suppress("DEPRECATION")
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL) else Notification.Builder(context)
    @Suppress("DEPRECATION")
    val notice = builder
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(item.optString("title"))
      .setContentText(item.optString("body"))
      .setStyle(Notification.BigTextStyle().bigText(item.optString("body")))
      .setAutoCancel(true)
      .apply { open?.let { setContentIntent(it) } }
      .addAction(Notification.Action.Builder(0, labels.optString("paid", "Paid"), actionPending(context, ACTION_PAID, item, id * 2)).build())
      .addAction(Notification.Action.Builder(0, labels.optString("later", "Remind me later"), actionPending(context, ACTION_SNOOZE, item, id * 2 + 1)).build())
      .build()
    manager.notify(id, notice)
  }
}

/** The alarm and the notice's buttons (only this app's own PendingIntents reach it: not exported). */
class BillAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val item = intent.getStringExtra("item")?.let {
      try {
        JSONObject(it)
      } catch (error: Exception) {
        null
      }
    }
    when (intent.action) {
      BillAlarms.ACTION_FIRE -> BillAlarms.fire(context)
      BillAlarms.ACTION_PAID -> item?.let { BillAlarms.paid(context, it) }
      BillAlarms.ACTION_SNOOZE -> item?.let { BillAlarms.snooze(context, it) }
    }
  }
}

/** After a restart, an app update or a clock change: the alarm again (a missed reminder shows now). */
class BillRescheduleReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED -> BillAlarms.schedule(context)
    }
  }
}
