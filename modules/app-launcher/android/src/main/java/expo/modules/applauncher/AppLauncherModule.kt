package expo.modules.applauncher

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Opens another app (a banking app, for quick pay) at its main screen, by package name. Only the
 * packages listed in this module's manifest (<queries>) can be seen on Android 11 and later.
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
  }
}
