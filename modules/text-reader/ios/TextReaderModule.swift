import ExpoModulesCore
import UIKit
import Vision

/// Reads the text in a picture, on the phone, with Apple's Vision framework. The picture is never
/// sent anywhere. Returns each line with its box, in the picture's points, top-left origin.
public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    AsyncFunction("readText") { (uri: String) async throws -> [[String: Any]] in
      let file = try ownFile(uri)
      guard let image = UIImage(contentsOfFile: file.path), let cgImage = image.cgImage else {
        throw readError("Not a picture that can be read", unreadable)
      }
      let width = Double(image.size.width)
      let height = Double(image.size.height)
      let orientation = imageOrientation(image.imageOrientation)
      return try await withCheckedThrowingContinuation { continuation in
        DispatchQueue.global(qos: .userInitiated).async {
          let request = VNRecognizeTextRequest()
          request.recognitionLevel = .accurate
          // Account numbers and names are not words: no dictionary corrections.
          request.usesLanguageCorrection = false
          if let languages = try? request.supportedRecognitionLanguages(), languages.contains("vi-VT") {
            request.recognitionLanguages = ["vi-VT", "en-US"]
          }
          do {
            try VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:]).perform([request])
            let lines: [[String: Any]] = (request.results ?? []).compactMap { observation in
              guard let text = observation.topCandidates(1).first?.string else { return nil }
              let box = observation.boundingBox
              return [
                "text": text,
                "x": Double(box.minX) * width,
                "y": (1 - Double(box.maxY)) * height,
                "width": Double(box.width) * width,
                "height": Double(box.height) * height
              ]
            }
            continuation.resume(returning: lines)
          } catch {
            continuation.resume(throwing: readError(error.localizedDescription, failed))
          }
        }
      }
    }
  }
}

private let unreadable = "ERR_TEXT_PICTURE"
private let failed = "ERR_TEXT_FAILED"

private func readError(_ description: String, _ code: String) -> Exception {
  return Exception(name: "TextReadException", description: description, code: code)
}

private func imageOrientation(_ orientation: UIImage.Orientation) -> CGImagePropertyOrientation {
  switch orientation {
  case .up: return .up
  case .down: return .down
  case .left: return .left
  case .right: return .right
  case .upMirrored: return .upMirrored
  case .downMirrored: return .downMirrored
  case .leftMirrored: return .leftMirrored
  case .rightMirrored: return .rightMirrored
  @unknown default: return .up
  }
}

/// The file behind a file:// uri, only when it is really inside the app's own folders.
private func ownFile(_ uri: String) throws -> URL {
  let manager = FileManager.default
  guard let url = URL(string: uri), url.isFileURL else {
    throw readError("Only file:// pictures can be read", unreadable)
  }
  let file = url.resolvingSymlinksInPath()
  let own = [manager.temporaryDirectory]
    + manager.urls(for: .cachesDirectory, in: .userDomainMask)
    + manager.urls(for: .documentDirectory, in: .userDomainMask)
  guard own.contains(where: { file.path.hasPrefix($0.resolvingSymlinksInPath().path + "/") }) else {
    throw readError("Only the app's own pictures can be read", unreadable)
  }
  return file
}
