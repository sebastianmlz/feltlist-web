export type Theme = "dark" | "light";

export const DEFAULT_THEME: Theme = "dark";
export const THEME_STORAGE_KEY = "feltlist-theme";

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

export function readStoredTheme(fallback: Theme = DEFAULT_THEME): Theme {
  if (typeof window === "undefined") return fallback;

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredTheme(theme: Theme): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The provider keeps the active theme in memory when storage is blocked.
  }
}

export function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function getThemeInitScript(): string {
  return `(() => {
    const root = document.documentElement;
    let theme = "${DEFAULT_THEME}";
    try {
      if (localStorage.getItem("${THEME_STORAGE_KEY}") === "light") theme = "light";
    } catch {}
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  })();`;
}
