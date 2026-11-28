import type { ColorScheme, ThemeDefinition, ThemeTokens } from "./types";

/**
 * Themes are discovered automatically: drop a file named `<id>.theme.tsx`
 * into `src/theme/themes/` that default-exports a `ThemeDefinition`, and it
 * shows up in Settings. Nothing else has to be registered.
 */
const themeContext = require.context("./themes", false, /\.theme\.tsx?$/);

function loadThemes(): ThemeDefinition[] {
  const seen = new Set<string>();
  const loaded: ThemeDefinition[] = [];
  for (const key of themeContext.keys()) {
    const mod = themeContext(key) as { default?: ThemeDefinition };
    const definition = mod.default;
    if (!definition || seen.has(definition.id)) continue;
    seen.add(definition.id);
    loaded.push(definition);
  }
  return loaded.sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.name.localeCompare(b.name));
}

export const themes: ThemeDefinition[] = loadThemes();

export const DEFAULT_THEME_ID = "jungle";

export function findTheme(id: string | null | undefined): ThemeDefinition {
  return themes.find((item) => item.id === id) ?? themes.find((item) => item.id === DEFAULT_THEME_ID) ?? themes[0];
}

export function allThemeFonts() {
  return themes.reduce<Record<string, number>>((fonts, item) => ({ ...fonts, ...(item.fonts ?? {}) }), {});
}

const tokenCache = new Map<string, ThemeTokens>();

export function resolveTheme(definition: ThemeDefinition, scheme: ColorScheme): ThemeTokens {
  const key = `${definition.id}:${scheme}`;
  const cached = tokenCache.get(key);
  if (cached) return cached;
  const palette = definition.palettes[scheme];
  const tokens: ThemeTokens = {
    id: definition.id,
    name: definition.name,
    scheme,
    dark: scheme === "dark",
    colors: palette.colors,
    categoryPalette: palette.categoryPalette,
    art: palette.art,
    typography: definition.typography,
    space: definition.space,
    radius: definition.radius,
    sizing: definition.sizing,
    shadow: definition.shadows(palette, scheme),
    icon: definition.icon,
    artwork: definition.artwork,
    mascotOutfit: definition.mascotOutfit ?? "classic"
  };
  tokenCache.set(key, tokens);
  return tokens;
}
