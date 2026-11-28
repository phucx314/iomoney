import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { getSetting, setSetting } from "../data/settingsRepository";
import { DEFAULT_THEME_ID, findTheme, resolveTheme, themes } from "./registry";
import type { ColorScheme, ThemeDefinition, ThemeModePreference, ThemeTokens } from "./types";

const THEME_ID_KEY = "themeId";
const THEME_MODE_KEY = "themeMode";

type ThemeController = {
  tokens: ThemeTokens;
  themeId: string;
  mode: ThemeModePreference;
  scheme: ColorScheme;
  themes: ThemeDefinition[];
  setThemeId: (id: string) => Promise<void>;
  setMode: (mode: ThemeModePreference) => Promise<void>;
  /** Loads the saved theme and mode. Call once the local database is ready. */
  loadPreferences: () => Promise<void>;
};

const ThemeContext = createContext<ThemeController | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeId, setThemeIdState] = useState(DEFAULT_THEME_ID);
  const [mode, setModeState] = useState<ThemeModePreference>("system");
  const scheme: ColorScheme = mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;
  const definition = findTheme(themeId);
  const tokens = resolveTheme(definition, scheme);

  const setThemeId = useCallback(async (id: string) => {
    const next = findTheme(id).id;
    setThemeIdState(next);
    await setSetting(THEME_ID_KEY, next);
  }, []);

  const setMode = useCallback(async (next: ThemeModePreference) => {
    setModeState(next);
    await setSetting(THEME_MODE_KEY, next);
  }, []);

  const loadPreferences = useCallback(async () => {
    const [savedThemeId, savedMode] = await Promise.all([getSetting(THEME_ID_KEY), getSetting(THEME_MODE_KEY)]);
    setThemeIdState(findTheme(savedThemeId).id);
    setModeState(isThemeMode(savedMode) ? savedMode : "system");
  }, []);

  const value = useMemo<ThemeController>(
    () => ({ tokens, themeId: definition.id, mode, scheme, themes, setThemeId, setMode, loadPreferences }),
    [definition.id, loadPreferences, mode, scheme, setMode, setThemeId, tokens]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeController() {
  const controller = useContext(ThemeContext);
  if (!controller) throw new Error("useThemeController must be used inside ThemeProvider");
  return controller;
}

/** Current resolved theme tokens (colors, typography, spacing, art...). */
export function useTheme(): ThemeTokens {
  return useThemeController().tokens;
}

/**
 * Declares a themed stylesheet. The factory runs once per theme + scheme and
 * is cached, so calling the returned hook in every render is cheap.
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(factory: (tokens: ThemeTokens) => T) {
  const cache = new WeakMap<ThemeTokens, T>();
  return function useStyles(): T {
    const tokens = useTheme();
    let styles = cache.get(tokens);
    if (!styles) {
      styles = StyleSheet.create(factory(tokens));
      cache.set(tokens, styles);
    }
    return styles;
  };
}

function isThemeMode(value: string | null): value is ThemeModePreference {
  return value === "system" || value === "light" || value === "dark";
}
