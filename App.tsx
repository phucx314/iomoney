import { useFonts } from "expo-font";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { IOMoneyApp } from "./src/application/IOMoneyApp";
import { applyGlobalFont } from "./src/shared/typography";
import { BackdropBlurProvider } from "./src/shared/ui/frosted";
import { allThemeFonts, ThemeProvider } from "./src/theme";

applyGlobalFont();

const themeFonts = allThemeFonts();

export default function App() {
  const [fontsLoaded] = useFonts(themeFonts);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      {/* Tracks the keyboard in the app window and in every Modal window (sheets, editors), so fields can stay above it. */}
      <KeyboardProvider>
        <ThemeProvider>
          <BackdropBlurProvider>
            <IOMoneyApp />
          </BackdropBlurProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
