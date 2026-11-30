import { memo, ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../ThemeProvider";
import { Sway, useAmbienceRunning } from "./engine";

/**
 * One layer of the theme's animation, full screen and never touchable. "back" goes right
 * after the backdrop art, "front" after the screens (before the tab bar). Renders nothing
 * unless Settings > Theme animations is on (and motion is allowed), so with the toggle
 * off the app draws exactly the static art it always did.
 */
export const ThemeAmbienceLayer = memo(function ThemeAmbienceLayer({ layer }: { layer: "back" | "front" }) {
  const theme = useTheme();
  const running = useAmbienceRunning();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const Scene = layer === "back" ? theme.artwork.ambience?.Back : theme.artwork.ambience?.Front;
  if (!running || !Scene) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Scene key={`${theme.id}-${theme.scheme}`} width={width} height={height} top={insets.top} />
    </View>
  );
});

/**
 * Wraps header art (already absolutely filled by its parent). When animations run and the
 * theme hangs its header art from a corner, the art sways gently; otherwise the children
 * render as they are, with no extra view.
 */
export function AmbientHeaderSway({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const running = useAmbienceRunning();
  const sway = theme.artwork.ambience?.headerSway;
  if (!running || !sway) return <>{children}</>;
  return (
    <Sway origin={sway.origin} degrees={sway.degrees} duration={sway.duration} style={StyleSheet.absoluteFill}>
      {children}
    </Sway>
  );
}
