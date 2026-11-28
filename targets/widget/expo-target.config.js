/**
 * iOS home-screen / lock-screen widget target (WidgetKit, SwiftUI).
 * Linked into the Xcode project by @bacons/apple-targets on `expo prebuild`.
 * The app writes this month's numbers to the shared App Group (see src/widgets/index.ts).
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: "widget",
  name: "IOMoneyWidget",
  displayName: "IOMoney",
  deploymentTarget: "17.0",
  colors: {
    $widgetBackground: { light: "#1F5A36", dark: "#0E2A1B" },
    $accent: "#3E9A49"
  },
  entitlements: {
    "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"]
  }
});
