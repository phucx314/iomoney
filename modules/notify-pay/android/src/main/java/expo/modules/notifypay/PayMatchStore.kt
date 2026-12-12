package expo.modules.notifypay

import android.content.Context
import java.text.Normalizer
import org.json.JSONArray
import org.json.JSONObject

/**
 * What the listener waits for (set by the app), and the notifications that held one, until the app
 * takes them. Kept in the app's own preferences, so a match made while the app was not running is
 * applied at the next launch. Two kinds of things are waited for:
 * - pay codes ("IOM7K2Q"): a transfer from the app's quick pay or request QR;
 * - merchant words ("NETFLIX.COM"): a subscription's charge, only around its renewal (the app gives
 *   each word an end, a few days after the renewal).
 *
 * PRIVACY: a notification whose text holds no waiting code and no waiting word is dropped at once:
 * never stored, logged or passed on. With nothing waiting, notifications are not even read. Only a
 * notification that holds a waiting code or word reaches the app, once.
 */
object PayMatchStore {
  private const val PREFS = "iomoney_notify_pay"
  private const val PENDING = "pending"
  private const val KEYWORDS = "keywords"
  private const val MATCHES = "matches"
  /** More than this many unapplied matches is not expected; the oldest are dropped. */
  private const val MAX_MATCHES = 20
  /** The same pattern as PAY_CODE_PATTERN in src/domain/payCode.ts. */
  private val CODE = Regex("IOM[A-Z2-9]{4}", RegexOption.IGNORE_CASE)
  private val MARKS = Regex("\\p{Mn}+")
  private val SPACES = Regex("\\s+")

  /** Called (on the listener's thread) after a match was stored; set while the app's JS runs. */
  @Volatile
  var onMatch: (() -> Unit)? = null

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /**
   * Lower case, without Vietnamese marks, single spaces: the same as plainText() in
   * src/domain/subscriptions.ts, so "Netflix.com" and "NETFLIX.COM" compare alike.
   */
  fun plain(text: String): String =
    MARKS.replace(Normalizer.normalize(text, Normalizer.Form.NFD), "")
      .replace('đ', 'd')
      .replace('Đ', 'D')
      .lowercase()
      .replace(SPACES, " ")
      .trim()

  /** Waiting codes and when each expires (milliseconds since 1970). An empty map stops looking for codes. */
  @Synchronized
  fun setPending(context: Context, codes: Map<String, Long>) {
    val json = JSONObject()
    codes.forEach { (code, expiresAt) -> json.put(code.uppercase(), expiresAt) }
    prefs(context).edit().putString(PENDING, json.toString()).apply()
  }

  /** Waiting merchant words and when each stops being looked for. An empty map stops looking for words. */
  @Synchronized
  fun setKeywords(context: Context, words: Map<String, Long>) {
    val json = JSONObject()
    words.forEach { (word, until) -> plain(word).takeIf { it.length >= MIN_WORD }?.let { json.put(it, until) } }
    prefs(context).edit().putString(KEYWORDS, json.toString()).apply()
  }

  @Synchronized
  private fun waiting(context: Context, key: String): MutableMap<String, Long> {
    val now = System.currentTimeMillis()
    val json = runCatching { JSONObject(prefs(context).getString(key, null) ?: "{}") }.getOrElse { JSONObject() }
    val items = mutableMapOf<String, Long>()
    json.keys().forEach { item -> json.optLong(item).takeIf { it > now }?.let { items[item] = it } }
    return items
  }

  fun hasPending(context: Context) = waiting(context, PENDING).isNotEmpty() || waiting(context, KEYWORDS).isNotEmpty()

  /**
   * Looks for a waiting code, then a waiting word, in a notification's text. On a match, that code
   * or word stops waiting (a second notification for it is dropped) and the text is kept for the app.
   * Returns whether it matched.
   */
  @Synchronized
  fun claim(context: Context, text: String): Boolean {
    val codes = waiting(context, PENDING)
    val code = if (codes.isEmpty()) null else CODE.findAll(text).map { it.value.uppercase() }.firstOrNull { it in codes }
    if (code != null) {
      codes.remove(code)
      prefs(context).edit().putString(PENDING, JSONObject(codes as Map<*, *>).toString()).apply()
      store(context, JSONObject().put("code", code).put("text", text))
      return true
    }
    val words = waiting(context, KEYWORDS)
    if (words.isEmpty()) return false
    val plainText = plain(text)
    val word = words.keys.firstOrNull { plainText.contains(it) } ?: return false
    words.remove(word)
    prefs(context).edit().putString(KEYWORDS, JSONObject(words as Map<*, *>).toString()).apply()
    store(context, JSONObject().put("code", "").put("text", text))
    return true
  }

  private fun store(context: Context, match: JSONObject) {
    val matches = runCatching { JSONArray(prefs(context).getString(MATCHES, null) ?: "[]") }.getOrElse { JSONArray() }
    matches.put(match.put("at", System.currentTimeMillis()))
    while (matches.length() > MAX_MATCHES) matches.remove(0)
    prefs(context).edit().putString(MATCHES, matches.toString()).apply()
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

  /** Shorter words would match too much (parseKeywords in subscriptions.ts keeps 3 or more). */
  private const val MIN_WORD = 3
}
