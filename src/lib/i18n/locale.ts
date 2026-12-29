export const SUPPORTED_LOCALES = ["en", "es"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "feltlist-locale";

export function isLocale(value: unknown): value is Locale {
  return SUPPORTED_LOCALES.some((locale) => locale === value);
}

export function readStoredLocale(fallback: Locale = DEFAULT_LOCALE): Locale {
  if (typeof window === "undefined") return fallback;

  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // The provider keeps the active locale in memory when storage is blocked.
  }
}

export function applyLocaleToDocument(locale: Locale): void {
  if (typeof document === "undefined") return;

  document.documentElement.lang = locale;
}

export function getLocaleInitScript(): string {
  return `(() => {
    let locale = "${DEFAULT_LOCALE}";
    try {
      const stored = localStorage.getItem("${LOCALE_STORAGE_KEY}");
      if (${JSON.stringify(SUPPORTED_LOCALES)}.includes(stored)) locale = stored;
    } catch {}
    document.documentElement.lang = locale;
  })();`;
}
