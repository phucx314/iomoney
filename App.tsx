import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { IOMoneyApp } from "./src/application/IOMoneyApp";
import { applyGlobalFont } from "./src/shared/typography";
import { allThemeFonts, ThemeProvider } from "./src/theme";

applyGlobalFont();

const themeFonts = allThemeFonts();

export default function App() {
  const [fontsLoaded] = useFonts(themeFonts);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <IOMoneyApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
