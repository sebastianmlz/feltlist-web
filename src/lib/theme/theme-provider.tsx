"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore } from "react";

import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  isTheme,
  readStoredTheme,
  writeStoredTheme,
  type Theme,
} from "./theme";

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function createThemeStore(defaultTheme: Theme) {
  let current = readStoredTheme(defaultTheme);
  const listeners = new Set<() => void>();

  function update(theme: Theme) {
    current = theme;
    applyThemeToDocument(theme);
    listeners.forEach((notify) => notify());
  }

  function setTheme(theme: Theme) {
    writeStoredTheme(theme);
    update(theme);
  }

  function onStorage(event: StorageEvent) {
    if (event.key === null || (event.key === THEME_STORAGE_KEY && event.newValue === null)) {
      update(DEFAULT_THEME);
    } else if (event.key === THEME_STORAGE_KEY && isTheme(event.newValue)) {
      update(event.newValue);
    }
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    window.addEventListener("storage", onStorage);
    // Use the browser preference here, even during hydration of the dark SSR markup.
    applyThemeToDocument(current);
    return () => {
      listeners.delete(notify);
      if (!listeners.size) window.removeEventListener("storage", onStorage);
    };
  }

  return {
    subscribe,
    getSnapshot: () => current,
    getServerSnapshot: () => defaultTheme,
    setTheme,
    toggleTheme: () => setTheme(current === "dark" ? "light" : "dark"),
  };
}

export function ThemeProvider({ children, defaultTheme = DEFAULT_THEME }: ThemeProviderProps) {
  const [store] = useState(() => createThemeStore(defaultTheme));
  const theme = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const value = useMemo(
    () => ({ theme, setTheme: store.setTheme, toggleTheme: store.toggleTheme }),
    [theme, store],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}
