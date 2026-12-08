package expo.modules.applauncher

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Opens another app (a banking app, for quick pay) at its main screen, by package name, or sends it
 * a picture. Only the packages listed in this module's manifest (<queries>) can be seen on Android
 * 11 and later; a <package> entry also shows what that app's screens accept, so no <intent> entry
 * and no permission is needed to ask.
 */
class AppLauncherModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AppLauncher")

    Function("isInstalled") { androidPackage: String ->
      try {
        @Suppress("DEPRECATION")
        context.packageManager.getPackageInfo(androidPackage, 0)
        true
      } catch (error: PackageManager.NameNotFoundException) {
        false
      }
    }

    /** False when the app is not installed, has no main screen, or could not be started. */
    Function("launch") { androidPackage: String ->
      val intent = context.packageManager.getLaunchIntentForPackage(androidPackage)
      if (intent == null) {
        false
      } else {
        try {
          context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          true
        } catch (error: Exception) {
          false
        }
      }
    }

    /**
     * What the app says it accepts, as Android reports it (no guess): for each kind of intent, the
     * screen (activity class) that takes it, or null. Nothing is started.
     */
    Function("probe") { androidPackage: String ->
      val sample = Uri.parse("content://media/external/images/media/1")
      mapOf(
        "main" to context.packageManager.getLaunchIntentForPackage(androidPackage)?.component?.className,
        "sendImage" to handler(Intent(Intent.ACTION_SEND).setType("image/png"), androidPackage),
        "sendText" to handler(Intent(Intent.ACTION_SEND).setType("text/plain"), androidPackage),
        "viewImage" to handler(Intent(Intent.ACTION_VIEW).setDataAndType(sample, "image/png"), androidPackage)
      )
    }

    /**
     * Sends a picture (a content:// uri this app may read, e.g. one it saved to the gallery) to that
     * app's share screen, with read access for it only. False when it takes no picture or could not
     * be started.
     */
    Function("shareImage") { androidPackage: String, uri: String ->
      val picture = Uri.parse(uri)
      val intent = Intent(Intent.ACTION_SEND)
        .setType("image/png")
        .setPackage(androidPackage)
        .putExtra(Intent.EXTRA_STREAM, picture)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      intent.clipData = ClipData.newRawUri("", picture)
      if (picture.scheme != "content" || handler(intent, androidPackage) == null) {
        false
      } else {
        try {
          context.startActivity(intent)
          true
        } catch (error: Exception) {
          false
        }
      }
    }
  }

  /** The app's screen that takes this intent, or null. */
  private fun handler(intent: Intent, androidPackage: String): String? {
    intent.setPackage(androidPackage)
    @Suppress("DEPRECATION")
    val found = context.packageManager.queryIntentActivities(intent, 0)
    return found.firstOrNull()?.activityInfo?.name
  }
}
