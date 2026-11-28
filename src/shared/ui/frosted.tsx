import { BlurView } from "expo-blur";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { opaqueColor, useBlurEnabled, useTheme } from "../../theme";

/**
 * Frosted glass instead of plain transparency.
 *
 * Android's blur (expo-blur, "dimezisBlurView") can only blur what is drawn in
 * the same window. Sheets and dialogs live in their own Modal window, so while
 * one is open the app draws a full-screen blur layer in the main window and the
 * modal keeps its own backdrop nearly transparent.
 *
 * When the user turns blur off (Settings > Appearance, for slow phones), every
 * frosted surface is painted with the solid color the tint would show over
 * `solidBase`, and modals dim the app instead of blurring it.
 */

const BLUR_METHOD = "dimezisBlurView" as const;

type FrostedProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Color laid over the blur. Defaults to the theme's frosted surface tint. */
  tint?: string;
  intensity?: number;
  /** What the tint is flattened onto when blur is off. Defaults to the surface color. */
  solidBase?: string;
};

/** A view whose background is a blur of whatever is behind it. */
export function FrostedView({ children, style, tint, intensity = 40, solidBase }: FrostedProps) {
  const theme = useTheme();
  const blur = useBlurEnabled();
  const color = tint ?? theme.colors.frosted;
  if (!blur) {
    return <View style={[styles.clip, style, { backgroundColor: opaqueColor(color, solidBase ?? theme.colors.surface) }]}>{children}</View>;
  }
  return (
    <View style={[styles.clip, style]}>
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={intensity}
        tint={theme.dark ? "dark" : "light"}
        experimentalBlurMethod={BLUR_METHOD}
        pointerEvents="none"
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} pointerEvents="none" />
      {children}
    </View>
  );
}

/**
 * Absolute-fill frosted background. Put it as the first child of a container
 * that has `overflow: "hidden"` and a border radius (buttons, chips, bars).
 */
export function FrostedFill({ tint, intensity = 40, radius, solidBase }: { tint?: string; intensity?: number; radius?: number; solidBase?: string }) {
  const theme = useTheme();
  const blur = useBlurEnabled();
  const color = tint ?? theme.colors.frosted;
  // The blur gets its own radius: on web, backdrop-filter is not clipped by the
  // parent's rounded overflow, so square corners would show through.
  const round = { borderRadius: radius ?? theme.radius.round, overflow: "hidden" as const };
  if (!blur) {
    return <View style={[StyleSheet.absoluteFill, round, { backgroundColor: opaqueColor(color, solidBase ?? theme.colors.surface) }]} pointerEvents="none" />;
  }
  return (
    <View style={[StyleSheet.absoluteFill, round]} pointerEvents="none">
      <BlurView
        style={[StyleSheet.absoluteFill, round]}
        intensity={intensity}
        tint={theme.dark ? "dark" : "light"}
        experimentalBlurMethod={BLUR_METHOD}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />
    </View>
  );
}

type BackdropBlurController = {
  acquire: () => void;
  release: () => void;
};

const BackdropBlurContext = createContext<BackdropBlurController | null>(null);
const BackdropBlurCount = createContext(0);

export function BackdropBlurProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const acquire = useCallback(() => setCount((current) => current + 1), []);
  const release = useCallback(() => setCount((current) => Math.max(0, current - 1)), []);
  const controller = useMemo(() => ({ acquire, release }), [acquire, release]);
  return (
    <BackdropBlurContext.Provider value={controller}>
      <BackdropBlurCount.Provider value={count}>{children}</BackdropBlurCount.Provider>
    </BackdropBlurContext.Provider>
  );
}

/** Call from any modal: blurs the app behind it while `visible` is true. */
export function useBackdropBlur(visible: boolean) {
  const controller = useContext(BackdropBlurContext);
  useEffect(() => {
    if (!visible || !controller) return;
    controller.acquire();
    return () => controller.release();
  }, [controller, visible]);
}

const ModalDepthContext = createContext(0);

/** How many modal windows the current component sits inside. */
export function useModalDepth() {
  return useContext(ModalDepthContext);
}

/** Wrap a modal's content so modals opened from inside it know they are nested. */
export function ModalDepthProvider({ children }: { children: ReactNode }) {
  const depth = useContext(ModalDepthContext);
  return <ModalDepthContext.Provider value={depth + 1}>{children}</ModalDepthContext.Provider>;
}

/**
 * Backdrop handling for a modal: a top-level modal blurs the app behind it,
 * a nested one (which sits on another opaque modal window) dims instead, and
 * so does every modal while blur is turned off.
 * Returns the color to paint on the modal's own overlay.
 */
export function useModalBackdrop(visible: boolean, dim?: string) {
  const depth = useModalDepth();
  const blur = useBlurEnabled();
  const { colors } = useTheme();
  const blurred = depth === 0 && blur;
  useBackdropBlur(visible && blurred);
  return blurred ? "transparent" : dim ?? colors.overlay;
}

/** Render once in the main window, above the app content and below modals. */
export function BackdropBlurLayer() {
  const count = useContext(BackdropBlurCount);
  const theme = useTheme();
  const blur = useBlurEnabled();
  if (count === 0 || !blur) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={55}
        tint={theme.dark ? "dark" : "light"}
        experimentalBlurMethod={BLUR_METHOD}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.blurBackdrop }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" }
});
