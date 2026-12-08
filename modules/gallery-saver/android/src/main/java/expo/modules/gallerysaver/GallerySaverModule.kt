package expo.modules.gallerysaver

import android.Manifest
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.system.ErrnoException
import android.system.OsConstants
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

/**
 * Adds one picture made by this app to the phone's gallery, and can check or delete the pictures
 * it added. It never reads anything else in the gallery, so it asks for no access to the user's photos.
 */
class GallerySaverModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("GallerySaver")

    // uri: a file:// picture in the app's own folders. name has no extension. Returns where the
    // gallery has it: a content:// uri (Android 10+), or file:// (Android 9 and older).
    AsyncFunction("saveImage") Coroutine { uri: String, name: String, album: String ->
      withContext(Dispatchers.IO) {
        try {
          save(uri, name, album)
        } catch (error: CodedException) {
          throw error
        } catch (error: Throwable) {
          val code = if (isOutOfSpace(error)) NO_SPACE else FAILED
          throw CodedException(code, error.message ?: "Could not save the image", error)
        }
      }
    }

    // Whether a picture saveImage returned is still in the gallery (not deleted or in the trash).
    // Only pictures this app saved: it can see its own without any permission.
    AsyncFunction("exists") Coroutine { uri: String ->
      withContext(Dispatchers.IO) {
        try {
          exists(Uri.parse(uri))
        } catch (_: Throwable) {
          false
        }
      }
    }

    // Deletes a picture saveImage returned, without asking: only the app's own pictures can be
    // deleted that way. False when Android wants the user to confirm (e.g. after a reinstall the
    // app no longer owns it); nothing is asked then and the picture stays.
    AsyncFunction("remove") Coroutine { uri: String ->
      withContext(Dispatchers.IO) {
        try {
          remove(Uri.parse(uri))
        } catch (_: Throwable) {
          false
        }
      }
    }
  }

  private fun exists(target: Uri): Boolean {
    if (target.scheme == "file") return File(target.path ?: return false).isFile
    if (target.scheme != "content") return false
    context.contentResolver.query(target, arrayOf(MediaStore.MediaColumns._ID), null, null, null).use { cursor ->
      return cursor != null && cursor.moveToFirst()
    }
  }

  private fun remove(target: Uri): Boolean {
    if (target.scheme == "content") return context.contentResolver.delete(target, null, null) > 0
    if (target.scheme != "file") return false
    // Android 9 and older: the file in Pictures, then its gallery entry.
    val file = File(target.path ?: return false)
    if (!file.isFile || !file.delete()) return false
    MediaScannerConnection.scanFile(context, arrayOf(file.path), null, null)
    return true
  }

  private fun save(uri: String, name: String, album: String): String {
    val source = ownFile(uri)
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(source.path, bounds)
    val mimeType = bounds.outMimeType ?: throw IOException("Not a picture")
    val extension = EXTENSIONS[mimeType] ?: throw IOException("Not a picture that can be saved")

    val fileName = safeName(name, "image") + "." + extension
    val folder = safeName(album, "IOMoney")
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      saveToMediaStore(source, fileName, mimeType, folder).toString()
    } else {
      Uri.fromFile(saveToPictures(source, fileName, mimeType, folder)).toString()
    }
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun saveToMediaStore(source: File, fileName: String, mimeType: String, folder: String): Uri {
    val resolver = context.contentResolver
    val pending = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
      put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
      put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + folder)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val target = resolver.insert(collection, pending) ?: throw IOException("MediaStore did not create the picture")
    try {
      val output = resolver.openOutputStream(target) ?: throw IOException("MediaStore did not open the picture")
      output.use { out -> source.inputStream().use { it.copyTo(out) } }
      val published = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
      if (resolver.update(target, published, null, null) == 0) throw IOException("MediaStore did not publish the picture")
    } catch (error: Throwable) {
      deleteQuietly(target)
      throw error
    }
    return target
  }

  private fun deleteQuietly(target: Uri) {
    try {
      context.contentResolver.delete(target, null, null)
    } catch (_: Throwable) {
      // The failure being reported matters more; Android clears old pending rows by itself.
    }
  }

  /** Android 7 to 9: the public Pictures folder, with the storage permission. */
  @Suppress("DEPRECATION")
  private fun saveToPictures(source: File, fileName: String, mimeType: String, folder: String): File {
    val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.WRITE_EXTERNAL_STORAGE)
    if (granted != PackageManager.PERMISSION_GRANTED) throw CodedException(NO_PERMISSION, "Storage permission is missing", null)

    val directory = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), folder)
    if (!directory.isDirectory && !directory.mkdirs()) throw IOException("Could not create the album")
    val target = newFile(directory, fileName)
    try {
      FileOutputStream(target).use { out -> source.inputStream().use { it.copyTo(out) } }
    } catch (error: Throwable) {
      target.delete()
      throw error
    }
    MediaScannerConnection.scanFile(context, arrayOf(target.path), arrayOf(mimeType), null)
    return target
  }

  /** Creates an empty file; "name (1).png" when "name.png" exists. */
  private fun newFile(directory: File, fileName: String): File {
    val base = fileName.substringBeforeLast('.')
    val extension = fileName.substringAfterLast('.')
    for (number in 0..999) {
      val file = File(directory, if (number == 0) fileName else "$base ($number).$extension")
      if (file.createNewFile()) return file
    }
    throw IOException("Too many pictures with this name")
  }

  /** The file behind a file:// uri, only when it is really inside the app's own folders. */
  private fun ownFile(uri: String): File {
    val parsed = Uri.parse(uri)
    val path = parsed.path
    if (parsed.scheme != "file" || path.isNullOrEmpty()) throw IOException("Only file:// pictures can be saved")
    val file = File(path).canonicalFile
    // externalCacheDir: react-native-view-shot writes there when it has more room.
    val own = listOfNotNull(context.cacheDir, context.externalCacheDir, context.filesDir)
    if (own.none { file.path.startsWith(it.canonicalPath + File.separator) }) throw IOException("Only the app's own pictures can be saved")
    if (!file.isFile) throw IOException("The picture is missing")
    return file
  }

  private fun safeName(name: String, fallback: String): String {
    val clean = name.replace(Regex("[^A-Za-z0-9 _-]+"), "-").take(80).trim(' ', '-', '_')
    return clean.ifEmpty { fallback }
  }

  private fun isOutOfSpace(error: Throwable): Boolean =
    generateSequence(error) { it.cause }.take(10).any { cause ->
      (cause is ErrnoException && (cause.errno == OsConstants.ENOSPC || cause.errno == OsConstants.EDQUOT)) ||
        cause.message?.contains("ENOSPC") == true
    }

  companion object {
    private const val NO_PERMISSION = "ERR_GALLERY_PERMISSION"
    private const val NO_SPACE = "ERR_GALLERY_SPACE"
    private const val FAILED = "ERR_GALLERY_FAILED"
    private val EXTENSIONS = mapOf("image/png" to "png", "image/jpeg" to "jpg", "image/webp" to "webp")
  }
}
