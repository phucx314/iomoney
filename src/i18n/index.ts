import i18next from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import { getSetting, setSetting } from "../data/settingsRepository";
import { en } from "./en";
import { vi } from "./vi";

/**
 * Keys are the English text itself ("natural keys"): `t("Save")`. English shows the key
 * unless en.ts overrides it (plural forms); Vietnamese comes from vi.ts. A key missing from
 * vi.ts falls back to English, never to a blank. Text with values uses {{name}} placeholders.
 */
export type Language = "en" | "vi";

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: "en", label: "English" },
  { id: "vi", label: "Tiếng Việt" }
];

/** Settings table key that stores the chosen language. */
export const LANGUAGE_SETTING = "language";

export const i18n = i18next.createInstance();

/**
 * Vietnamese has one plural form: "{{count}} …" keys also answer as "…_other", and as "…_one"
 * for phones whose JS engine lacks Intl.PluralRules (i18next then guesses one/other), so a
 * count of 1 never falls back to the English singular.
 */
function withPluralForms(dictionary: Record<string, string>) {
  const out: Record<string, string> = { ...dictionary };
  for (const [key, value] of Object.entries(dictionary)) {
    if (key.includes("{{count}}")) {
      out[`${key}_other`] = value;
      out[`${key}_one`] = value;
    }
  }
  return out;
}

type Options = Record<string, unknown>;

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, vi: { translation: withPluralForms(vi) } },
  lng: "en",
  fallbackLng: "en",
  supportedLngs: ["en", "vi"],
  // Natural-language keys contain "." and ":".
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
  initAsync: false,
  react: { useSuspense: false }
});

/**
 * Marks a key without translating it, for text kept in module-level constants and translated
 * where it is shown (`t(option.label)`). The key check script finds keys through it.
 */
export function tk<K extends string>(key: K): K {
  return key;
}

/** Translate outside React (data layer, notifications, background tasks). */
export function t(key: string, options?: Options): string {
  return (options ? i18n.t(key, options as never) : i18n.t(key)) as string;
}

export function currentLanguage(): Language {
  return i18n.language === "vi" ? "vi" : "en";
}

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "vi";
}

/** Reads the saved choice (default English) and applies it. Safe to call from background tasks. */
export async function loadSavedLanguage(): Promise<Language> {
  let saved: string | null = null;
  try {
    saved = await getSetting(LANGUAGE_SETTING);
  } catch {
    saved = null;
  }
  const language = isLanguage(saved) ? saved : "en";
  if (i18n.language !== language) await i18n.changeLanguage(language);
  return language;
}

/** Saves and applies a language; every screen re-renders in it right away. */
export async function setLanguage(language: Language) {
  await setSetting(LANGUAGE_SETTING, language);
  await i18n.changeLanguage(language);
}

/** `const { t, language } = useI18n();` inside components: re-renders when the language changes. */
export function useI18n() {
  const { i18n: instance } = useTranslation();
  return { t, language: (instance.language === "vi" ? "vi" : "en") as Language };
}
