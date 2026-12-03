import ExpoModulesCore
import Photos
import UIKit

/// Adds one picture made by this app to the photo library, with add-only access: it never reads
/// the library (which is also why the album is not used here: finding one needs read access).
public class GallerySaverModule: Module {
  public func definition() -> ModuleDefinition {
    Name("GallerySaver")

    AsyncFunction("saveImage") { (uri: String, name: String, _: String) async throws -> Void in
      let source = try ownFile(uri)
      guard UIImage(contentsOfFile: source.path) != nil else {
        throw saveError("Not a picture that can be saved", failed)
      }
      let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
      guard status == .authorized || status == .limited else {
        throw saveError("Photo access is off", noPermission)
      }
      let fileName = safeName(name) + "." + source.pathExtension
      do {
        try await PHPhotoLibrary.shared().performChanges {
          let options = PHAssetResourceCreationOptions()
          options.originalFilename = fileName
          PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: source, options: options)
        }
      } catch {
        let full = (error as? PHPhotosError)?.code == .notEnoughSpace
        throw saveError(error.localizedDescription, full ? noSpace : failed)
      }
    }
  }
}

private let noPermission = "ERR_GALLERY_PERMISSION"
private let noSpace = "ERR_GALLERY_SPACE"
private let failed = "ERR_GALLERY_FAILED"

private func saveError(_ description: String, _ code: String) -> Exception {
  return Exception(name: "GallerySaveException", description: description, code: code)
}

/// The file behind a file:// uri, only when it is really inside the app's own folders.
private func ownFile(_ uri: String) throws -> URL {
  let manager = FileManager.default
  guard let url = URL(string: uri), url.isFileURL else {
    throw saveError("Only file:// pictures can be saved", failed)
  }
  let file = url.resolvingSymlinksInPath()
  let own = [manager.temporaryDirectory]
    + manager.urls(for: .cachesDirectory, in: .userDomainMask)
    + manager.urls(for: .documentDirectory, in: .userDomainMask)
  guard own.contains(where: { file.path.hasPrefix($0.resolvingSymlinksInPath().path + "/") }) else {
    throw saveError("Only the app's own pictures can be saved", failed)
  }
  return file
}

private func safeName(_ name: String) -> String {
  let clean = name
    .replacingOccurrences(of: "[^A-Za-z0-9 _-]+", with: "-", options: .regularExpression)
    .prefix(80)
    .trimmingCharacters(in: CharacterSet(charactersIn: " -_"))
  return clean.isEmpty ? "image" : clean
}
