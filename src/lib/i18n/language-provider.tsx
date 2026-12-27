"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore } from "react";

import {
  getDictionary,
  translate,
  type Dictionary,
  type TranslationKey,
  type TranslationParams,
} from "./dictionaries";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  applyLocaleToDocument,
  isLocale,
  readStoredLocale,
  writeStoredLocale,
  type Locale,
} from "./locale";

export interface I18nContextValue {
  locale: Locale;
  messages: Dictionary;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

export interface LanguageProviderProps {
  children: React.ReactNode;
  defaultLocale?: Locale;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function createLocaleStore(defaultLocale: Locale) {
  let current = readStoredLocale(defaultLocale);
  const listeners = new Set<() => void>();

  function update(locale: Locale) {
    current = locale;
    applyLocaleToDocument(locale);
    listeners.forEach((notify) => notify());
  }

  function setLocale(locale: Locale) {
    writeStoredLocale(locale);
    update(locale);
  }

  function onStorage({ key, newValue, storageArea }: StorageEvent) {
    if (key !== null && key !== LOCALE_STORAGE_KEY) return;
    try {
      if (storageArea && storageArea !== window.localStorage) return;
    } catch {
      // Access to localStorage may have been revoked since mount.
      return;
    }

    if (key === null || newValue === null) {
      update(DEFAULT_LOCALE);
    } else if (isLocale(newValue)) {
      update(newValue);
    }
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    window.addEventListener("storage", onStorage);
    applyLocaleToDocument(current);
    return () => {
      listeners.delete(notify);
      if (!listeners.size) window.removeEventListener("storage", onStorage);
    };
  }

  return {
    subscribe,
    getSnapshot: () => current,
    getServerSnapshot: () => defaultLocale,
    setLocale,
    toggleLocale: () => setLocale(current === "en" ? "es" : "en"),
  };
}

export function LanguageProvider({
  children,
  defaultLocale = DEFAULT_LOCALE,
}: LanguageProviderProps) {
  const [store] = useState(() => createLocaleStore(defaultLocale));
  const locale = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      messages: getDictionary(locale),
      setLocale: store.setLocale,
      toggleLocale: store.toggleLocale,
      t: (key, params) => translate(locale, key, params),
    }),
    [locale, store],
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within a LanguageProvider");
  return context;
}
