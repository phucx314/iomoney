package expo.modules.textreader

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Rect
import android.media.ExifInterface
import android.net.Uri
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException

/**
 * Reads the text in a picture, on the phone, with ML Kit's Latin model: bundled in the app, or
 * fetched by Google Play services (iomoneyOcrModel in android/build.gradle). The picture is never
 * sent anywhere. Returns each line with its box, in the picture's pixels, and its words with theirs
 * (two buttons far apart can come as one line: their words show the gap).
 */
class TextReaderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TextReader")

    // uri: a file:// picture in the app's own folders (the picker's or the camera's copy).
    AsyncFunction("readText") { uri: String, promise: Promise ->
      val image = try {
        loadImage(ownFile(uri))
      } catch (error: Throwable) {
        promise.reject(CodedException(UNREADABLE, error.message ?: "The picture could not be opened", error))
        return@AsyncFunction
      }
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          val lines = result.textBlocks.flatMap { it.lines }.map { line ->
            boxed(line.text, line.boundingBox) + ("words" to line.elements.map { boxed(it.text, it.boundingBox) })
          }
          promise.resolve(lines)
        }
        .addOnFailureListener { error ->
          // Play's model not downloaded yet (the play build, soon after install or offline).
          val code = if (isModelMissing(error)) MODEL_LOADING else FAILED
          promise.reject(CodedException(code, error.message ?: "The text could not be read", error))
        }
        .addOnCompleteListener { recognizer.close() }
    }
  }

  private fun boxed(text: String, box: Rect?): Map<String, Any> = mapOf(
    "text" to text,
    "x" to (box?.left ?: 0),
    "y" to (box?.top ?: 0),
    "width" to (box?.width() ?: 0),
    "height" to (box?.height() ?: 0)
  )

  /** The picture upright, made smaller only when it is very large (a 12 MP photo is kept whole). */
  private fun loadImage(file: File): InputImage {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IOException("Not a picture")
    var sample = 1
    while (bounds.outWidth.toLong() * bounds.outHeight / (sample.toLong() * sample) > MAX_PIXELS) sample *= 2
    val bitmap = BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
      ?: throw IOException("Not a picture")
    val rotation = when (ExifInterface(file.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90
      ExifInterface.ORIENTATION_ROTATE_180 -> 180
      ExifInterface.ORIENTATION_ROTATE_270 -> 270
      else -> 0
    }
    return InputImage.fromBitmap(bitmap, rotation)
  }

  private fun isModelMissing(error: Throwable): Boolean =
    generateSequence(error) { it.cause }.take(5).any { it is MlKitException && it.errorCode == MlKitException.UNAVAILABLE }

  /** The file behind a file:// uri, only when it is really inside the app's own folders. */
  private fun ownFile(uri: String): File {
    val parsed = Uri.parse(uri)
    val path = parsed.path
    if (parsed.scheme != "file" || path.isNullOrEmpty()) throw IOException("Only file:// pictures can be read")
    val file = File(path).canonicalFile
    val own = listOfNotNull(context.cacheDir, context.externalCacheDir, context.filesDir)
    if (own.none { file.path.startsWith(it.canonicalPath + File.separator) }) throw IOException("Only the app's own pictures can be read")
    if (!file.isFile) throw IOException("The picture is missing")
    return file
  }

  companion object {
    private const val UNREADABLE = "ERR_TEXT_PICTURE"
    private const val FAILED = "ERR_TEXT_FAILED"
    private const val MODEL_LOADING = "ERR_TEXT_MODEL_LOADING"
    /** About 64 MB of pixels at most. */
    private const val MAX_PIXELS = 16_000_000L
  }
}
