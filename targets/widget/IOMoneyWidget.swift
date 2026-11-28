import SwiftUI
import WidgetKit

// IOMoney widgets for iOS. The app writes this month's numbers (already
// formatted) and the active theme's hero colors to the shared App Group under
// the key "widget" (see src/widgets/index.ts), then asks WidgetKit to reload.
//
// Sizes: systemSmall (2x2), systemMedium (4x2), and on the Lock Screen
// accessoryRectangular (the 4x1-style strip) and accessoryInline (one line).
// iOS has no 2x1 home-screen size.

private let appGroup = "group.com.local.iomoney"
private let addURL = URL(string: "iomoney://add")!
private let openURL = URL(string: "iomoney://")!

struct WidgetPalette: Codable {
  let heroStart: String
  let heroEnd: String
  let onHero: String
  let onHeroMuted: String
  let positive: String
  let negative: String
}

struct WidgetPayload: Codable {
  let monthLabel: String
  let count: Int
  let net: Double
  let netFull: String
  let netCompact: String
  let incomeCompact: String
  let expenseCompact: String
  let latest: String?
  let latestAmount: String?
  let latestSign: Int?
  let light: WidgetPalette
  let dark: WidgetPalette?

  static let placeholder = WidgetPayload(
    monthLabel: "Nov 2026",
    count: 34,
    net: 4_250_000,
    netFull: "+4,250,000",
    netCompact: "+4.25M",
    incomeCompact: "+28M",
    expenseCompact: "-23.75M",
    latest: "Iced coffee",
    latestAmount: "-45,000",
    latestSign: -1,
    light: WidgetPalette(heroStart: "#123D2A", heroEnd: "#2E7D4F", onHero: "#F4FFF6", onHeroMuted: "#F4FFF6C7", positive: "#9EF5B8", negative: "#FF8F8F"),
    dark: nil
  )

  static func load() -> WidgetPayload {
    guard
      let raw = UserDefaults(suiteName: appGroup)?.string(forKey: "widget"),
      let data = raw.data(using: .utf8),
      let payload = try? JSONDecoder().decode(WidgetPayload.self, from: data)
    else { return .placeholder }
    return payload
  }
}

extension Color {
  /// "#RRGGBB" or "#RRGGBBAA".
  init(hex: String) {
    var value = hex.trimmingCharacters(in: .whitespaces)
    if value.hasPrefix("#") { value.removeFirst() }
    var number: UInt64 = 0
    Scanner(string: value).scanHexInt64(&number)
    let hasAlpha = value.count == 8
    let r = Double((number >> (hasAlpha ? 24 : 16)) & 0xFF) / 255
    let g = Double((number >> (hasAlpha ? 16 : 8)) & 0xFF) / 255
    let b = Double((number >> (hasAlpha ? 8 : 0)) & 0xFF) / 255
    let a = hasAlpha ? Double(number & 0xFF) / 255 : 1
    self.init(.sRGB, red: r, green: g, blue: b, opacity: a)
  }
}

struct IOMoneyEntry: TimelineEntry {
  let date: Date
  let payload: WidgetPayload
}

struct IOMoneyProvider: TimelineProvider {
  func placeholder(in context: Context) -> IOMoneyEntry {
    IOMoneyEntry(date: Date(), payload: .placeholder)
  }

  func getSnapshot(in context: Context, completion: @escaping (IOMoneyEntry) -> Void) {
    completion(IOMoneyEntry(date: Date(), payload: context.isPreview ? .placeholder : WidgetPayload.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<IOMoneyEntry>) -> Void) {
    let entry = IOMoneyEntry(date: Date(), payload: WidgetPayload.load())
    // The app reloads the widget after every change; this is only a safety net.
    let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
    completion(Timeline(entries: [entry], policy: .after(next)))
  }
}

/// Coine, the mascot, as a simple head: gold rim, green face, glossy eyes, gold smile.
struct CoineFace: View {
  var body: some View {
    GeometryReader { geo in
      let s = min(geo.size.width, geo.size.height)
      ZStack {
        Circle().fill(Color(hex: "#D9A92E"))
        Circle().fill(Color(hex: "#3E9A49")).padding(s * 0.07)
        HStack(spacing: s * 0.2) {
          Capsule().fill(Color(hex: "#151515")).frame(width: s * 0.15, height: s * 0.18)
          Capsule().fill(Color(hex: "#151515")).frame(width: s * 0.15, height: s * 0.18)
        }
        .offset(y: s * 0.02)
        Path { path in
          path.move(to: CGPoint(x: s * 0.42, y: s * 0.66))
          path.addQuadCurve(to: CGPoint(x: s * 0.58, y: s * 0.66), control: CGPoint(x: s * 0.5, y: s * 0.74))
        }
        .stroke(Color(hex: "#D9A92E"), style: StrokeStyle(lineWidth: max(1.5, s * 0.05), lineCap: .round))
      }
      .frame(width: s, height: s)
    }
  }
}

struct IOMoneyWidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme
  let entry: IOMoneyEntry

  private var palette: WidgetPalette {
    scheme == .dark ? (entry.payload.dark ?? entry.payload.light) : entry.payload.light
  }

  private func signColor(_ value: Double) -> Color {
    value > 0 ? Color(hex: palette.positive) : value < 0 ? Color(hex: palette.negative) : Color(hex: palette.onHero)
  }

  var body: some View {
    switch family {
    case .accessoryInline:
      Text("Net \(entry.payload.netCompact) · \(entry.payload.monthLabel)")
    case .accessoryRectangular:
      lockScreen
    case .systemMedium:
      medium.widgetURL(openURL)
    default:
      small.widgetURL(addURL)
    }
  }

  private var lockScreen: some View {
    VStack(alignment: .leading, spacing: 1) {
      Text("IOMoney · \(entry.payload.monthLabel)").font(.caption2).foregroundStyle(.secondary)
      Text(entry.payload.netCompact).font(.headline).fontWeight(.heavy).widgetAccentable()
      Text("In \(entry.payload.incomeCompact)  Out \(entry.payload.expenseCompact)").font(.caption2)
    }
    .containerBackground(for: .widget) { Color.clear }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack {
        CoineFace().frame(width: 28, height: 28)
        Spacer()
        Image(systemName: "plus")
          .font(.system(size: 14, weight: .bold))
          .foregroundStyle(Color(hex: palette.heroStart))
          .frame(width: 28, height: 28)
          .background(Circle().fill(Color(hex: palette.onHero)))
      }
      Spacer(minLength: 0)
      Text("Net · \(entry.payload.monthLabel)").font(.system(size: 11, weight: .bold)).foregroundStyle(Color(hex: palette.onHeroMuted))
      Text(entry.payload.netCompact)
        .font(.system(size: 24, weight: .heavy, design: .rounded))
        .foregroundStyle(signColor(entry.payload.net))
        .minimumScaleFactor(0.6)
        .lineLimit(1)
      HStack(spacing: 8) {
        Label(entry.payload.incomeCompact, systemImage: "arrow.down.circle").foregroundStyle(Color(hex: palette.positive))
        Label(entry.payload.expenseCompact, systemImage: "arrow.up.circle").foregroundStyle(Color(hex: palette.negative))
      }
      .font(.system(size: 10, weight: .bold))
      .labelStyle(.titleAndIcon)
      .lineLimit(1)
      .minimumScaleFactor(0.7)
    }
    .containerBackground(for: .widget) { background }
  }

  private var medium: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack(spacing: 8) {
        CoineFace().frame(width: 30, height: 30)
        VStack(alignment: .leading, spacing: 0) {
          Text("IOMoney").font(.system(size: 13, weight: .heavy)).foregroundStyle(Color(hex: palette.onHero))
          Text("\(entry.payload.monthLabel) · \(entry.payload.count) records").font(.system(size: 10, weight: .medium)).foregroundStyle(Color(hex: palette.onHeroMuted))
        }
        Spacer()
        Link(destination: addURL) {
          Image(systemName: "plus")
            .font(.system(size: 15, weight: .bold))
            .foregroundStyle(Color(hex: palette.heroStart))
            .frame(width: 32, height: 32)
            .background(Circle().fill(Color(hex: palette.onHero)))
        }
      }
      Spacer(minLength: 0)
      Text("Net cashflow / VND").font(.system(size: 11, weight: .bold)).foregroundStyle(Color(hex: palette.onHeroMuted))
      Text(entry.payload.netFull)
        .font(.system(size: 26, weight: .heavy, design: .rounded))
        .foregroundStyle(signColor(entry.payload.net))
        .minimumScaleFactor(0.5)
        .lineLimit(1)
      HStack(spacing: 8) {
        chip(label: "INCOME", value: entry.payload.incomeCompact, color: Color(hex: palette.positive))
        chip(label: "EXPENSE", value: entry.payload.expenseCompact, color: Color(hex: palette.negative))
      }
    }
    .containerBackground(for: .widget) { background }
  }

  private func chip(label: String, value: String, color: Color) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(label).font(.system(size: 9, weight: .bold)).foregroundStyle(Color(hex: palette.onHeroMuted))
      Text(value).font(.system(size: 14, weight: .heavy)).foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.6)
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 6)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 12).fill(Color(hex: palette.onHero).opacity(0.14)))
  }

  private var background: some View {
    LinearGradient(colors: [Color(hex: palette.heroStart), Color(hex: palette.heroEnd)], startPoint: .topLeading, endPoint: .bottomTrailing)
  }
}

struct IOMoneyWidget: Widget {
  let kind = "IOMoneyWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: IOMoneyProvider()) { entry in
      IOMoneyWidgetView(entry: entry)
    }
    .configurationDisplayName("IOMoney")
    .description("This month's net cashflow, income and expense.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
  }
}

@main
struct IOMoneyWidgetBundle: WidgetBundle {
  var body: some Widget {
    IOMoneyWidget()
  }
}
