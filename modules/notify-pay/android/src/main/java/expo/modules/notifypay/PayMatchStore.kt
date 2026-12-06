package expo.modules.notifypay

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The pay codes waiting for a bank notification (set by the app), and the notifications that held
 * one, until the app takes them. Kept in the app's own preferences, so a match made while the app
 * was not running is applied at the next launch.
 *
 * PRIVACY: a notification whose text holds no waiting code is dropped at once: never stored, logged
 * or passed on. With no waiting code, notifications are not even read. Only a notification that holds
 * a waiting code (a transfer the user made from the app's quick pay) reaches the app, once.
 */
object PayMatchStore {
  private const val PREFS = "iomoney_notify_pay"
  private const val PENDING = "pending"
  private const val MATCHES = "matches"
  /** More than this many unapplied matches is not expected; the oldest are dropped. */
  private const val MAX_MATCHES = 20
  /** The same pattern as PAY_CODE_PATTERN in src/domain/payCode.ts. */
  private val CODE = Regex("IOM[A-Z2-9]{4}", RegexOption.IGNORE_CASE)

  /** Called (on the listener's thread) after a match was stored; set while the app's JS runs. */
  @Volatile
  var onMatch: (() -> Unit)? = null

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Waiting codes and when each expires (milliseconds since 1970). An empty map turns reading off. */
  @Synchronized
  fun setPending(context: Context, codes: Map<String, Long>) {
    val json = JSONObject()
    codes.forEach { (code, expiresAt) -> json.put(code.uppercase(), expiresAt) }
    prefs(context).edit().putString(PENDING, json.toString()).apply()
  }

  @Synchronized
  private fun pending(context: Context): MutableMap<String, Long> {
    val now = System.currentTimeMillis()
    val json = runCatching { JSONObject(prefs(context).getString(PENDING, null) ?: "{}") }.getOrElse { JSONObject() }
    val codes = mutableMapOf<String, Long>()
    json.keys().forEach { code -> json.optLong(code).takeIf { it > now }?.let { codes[code] = it } }
    return codes
  }

  fun hasPending(context: Context) = pending(context).isNotEmpty()

  /**
   * Looks for a waiting code in a notification's text. On a match, the code stops waiting (a second
   * notification for it is dropped) and the text is kept for the app. Returns whether it matched.
   */
  @Synchronized
  fun claim(context: Context, text: String): Boolean {
    val codes = pending(context)
    if (codes.isEmpty()) return false
    val code = CODE.findAll(text).map { it.value.uppercase() }.firstOrNull { it in codes } ?: return false
    codes.remove(code)
    setPending(context, codes)
    val matches = runCatching { JSONArray(prefs(context).getString(MATCHES, null) ?: "[]") }.getOrElse { JSONArray() }
    matches.put(JSONObject().put("code", code).put("text", text).put("at", System.currentTimeMillis()))
    while (matches.length() > MAX_MATCHES) matches.remove(0)
    prefs(context).edit().putString(MATCHES, matches.toString()).apply()
    return true
  }

  /** The stored matches, oldest first; they are removed as they are handed over. */
  @Synchronized
  fun take(context: Context): List<Map<String, Any>> {
    val matches = runCatching { JSONArray(prefs(context).getString(MATCHES, null) ?: "[]") }.getOrElse { JSONArray() }
    prefs(context).edit().remove(MATCHES).apply()
    return (0 until matches.length()).mapNotNull { index ->
      val item = matches.optJSONObject(index) ?: return@mapNotNull null
      mapOf("code" to item.optString("code"), "text" to item.optString("text"), "at" to item.optLong("at").toDouble())
    }
  }
}
