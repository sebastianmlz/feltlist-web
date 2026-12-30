import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  dictionaries,
  getDictionary,
  translate,
  type Dictionary,
  type TranslationKey,
} from "./dictionaries";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  applyLocaleToDocument,
  getLocaleInitScript,
  isLocale,
  readStoredLocale,
  writeStoredLocale,
} from "./locale";

const EXPECTED_KEYS: TranslationKey[] = [
  "common.brandName",
  "theme.ariaLabel",
  "theme.switchToLight",
  "theme.switchToDark",
  "language.groupLabel",
  "language.enLabel",
  "language.esLabel",
  "home.title",
  "home.tagline",
  "hero.eyebrow",
  "hero.headline",
  "hero.composerSlotLabel",
  "hero.stageSlotLabel",
  "nav.homeAriaLabel",
  "nav.controlsLabel",
];

function collectLeafEntries(record: Record<string, unknown>, prefix = ""): Array<[string, string]> {
  const entries: Array<[string, string]> = [];

  for (const [key, value] of Object.entries(record)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.push([path, value]);
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      entries.push(...collectLeafEntries(value as Record<string, unknown>, path));
    } else {
      throw new Error(`Unexpected non-string leaf value at "${path}"`);
    }
  }

  return entries;
}

function getValueByKey(dictionary: Dictionary, key: TranslationKey): string {
  const [section, field] = key.split(".") as [keyof Dictionary, string];
  const group = dictionary[section] as Record<string, string>;
  const value = group[field];
  if (typeof value !== "string") {
    throw new Error(`Missing string translation for key "${key}"`);
  }
  return value;
}

function runInitScript(script: string): void {
  const scriptElement = document.createElement("script");
  scriptElement.textContent = script;
  document.head.appendChild(scriptElement);
  scriptElement.remove();
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = "en";
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when a test intentionally mocks localStorage to throw.
  }
}

beforeEach(() => {
  resetDocumentAndStorage();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetDocumentAndStorage();
});

describe("locale utilities", () => {
  it("CA-1: exposes contract constants and validates locale values", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(SUPPORTED_LOCALES).toEqual(["en", "es"]);
    expect(LOCALE_STORAGE_KEY).toBe("feltlist-locale");

    expect(isLocale("en")).toBe(true);
    expect(isLocale("es")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("EN")).toBe(false);
    expect(isLocale("ES")).toBe(false);
    expect(isLocale("")).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(42)).toBe(false);
  });

  it("CA-4: readStoredLocale returns en when localStorage is empty and es when saved", () => {
    expect(readStoredLocale()).toBe("en");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");
    expect(readStoredLocale()).toBe("es");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(readStoredLocale()).toBe("en");
  });

  it.each(["fr", "", "{invalid-json", "ES", "null"])(
    "CA-4: readStoredLocale ignores corrupt value %j and falls back safely",
    (corruptValue) => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, corruptValue);

      expect(readStoredLocale()).toBe("en");
      expect(readStoredLocale("es")).toBe("es");
    },
  );

  it("CA-4: readStoredLocale and writeStoredLocale handle SecurityError without throwing", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    expect(readStoredLocale()).toBe("en");
    expect(readStoredLocale("es")).toBe("es");
    expect(() => writeStoredLocale("es")).not.toThrow();
  });

  it("CA-4: writeStoredLocale and applyLocaleToDocument persist and sync html[lang]", () => {
    writeStoredLocale("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(readStoredLocale()).toBe("es");

    applyLocaleToDocument("es");
    expect(document.documentElement.lang).toBe("es");

    applyLocaleToDocument("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("CA-4: getLocaleInitScript sets html[lang] to es when stored value is es", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    const script = getLocaleInitScript();
    expect(typeof script).toBe("string");
    expect(script.length).toBeGreaterThan(0);

    runInitScript(script);

    expect(document.documentElement.lang).toBe("es");
  });

  it("CA-4: getLocaleInitScript keeps html[lang] as en when localStorage is empty", () => {
    document.documentElement.lang = "es";

    runInitScript(getLocaleInitScript());

    expect(document.documentElement.lang).toBe("en");
  });

  it.each(["fr", "", "{invalid-json", "ES"])(
    "CA-4: getLocaleInitScript ignores corrupt value %j and keeps en",
    (corruptValue) => {
      document.documentElement.lang = "es";
      window.localStorage.setItem(LOCALE_STORAGE_KEY, corruptValue);

      runInitScript(getLocaleInitScript());

      expect(document.documentElement.lang).toBe("en");
    },
  );

  it("CA-4: getLocaleInitScript catches localStorage SecurityError and sets en", () => {
    document.documentElement.lang = "es";
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });

    expect(() => runInitScript(getLocaleInitScript())).not.toThrow();
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("dictionaries and translate", () => {
  it("CA-1: en and es dictionaries share identical non-empty keys", () => {
    const enDict: Dictionary = getDictionary("en");
    const esDict: Dictionary = getDictionary("es");

    expect(enDict).toEqual(dictionaries.en);
    expect(esDict).toEqual(dictionaries.es);

    const enEntries = collectLeafEntries(enDict as unknown as Record<string, unknown>);
    const esEntries = collectLeafEntries(esDict as unknown as Record<string, unknown>);

    const enKeys = enEntries.map(([key]) => key).sort();
    const esKeys = esEntries.map(([key]) => key).sort();

    expect(enKeys).toEqual(esKeys);
    expect(enKeys).toEqual([...EXPECTED_KEYS].sort());

    for (const [, value] of enEntries) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
    for (const [, value] of esEntries) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it("CA-1: keeps exact English theme labels required for ThemeToggle compatibility", () => {
    expect(translate("en", "theme.ariaLabel")).toBe("Dark mode");
    expect(translate("en", "theme.switchToLight")).toBe("Switch to light mode");
    expect(translate("en", "theme.switchToDark")).toBe("Switch to dark mode");
  });

  it("CA-1: translate returns the matching en and es entries for every key", () => {
    for (const key of EXPECTED_KEYS) {
      expect(translate("en", key)).toBe(getValueByKey(dictionaries.en, key));
      expect(translate("es", key)).toBe(getValueByKey(dictionaries.es, key));
    }

    expect(translate("en", "theme.ariaLabel")).not.toBe(translate("es", "theme.ariaLabel"));
    expect(translate("en", "language.groupLabel")).not.toBe(translate("es", "language.groupLabel"));
    expect(translate("en", "home.tagline")).not.toBe(translate("es", "home.tagline"));
    expect(translate("en", "hero.eyebrow")).not.toBe(translate("es", "hero.eyebrow"));
    expect(translate("en", "hero.headline")).not.toBe(translate("es", "hero.headline"));
    expect(translate("en", "hero.composerSlotLabel")).not.toBe(
      translate("es", "hero.composerSlotLabel"),
    );
    expect(translate("en", "hero.stageSlotLabel")).not.toBe(translate("es", "hero.stageSlotLabel"));
  });

  it("CA-2: defines exact hero editorial and slot labels for en and es", () => {
    expect(translate("en", "hero.eyebrow")).toBe("Mood-to-playlist studio");
    expect(translate("en", "hero.headline")).toBe("Turn a mood into a real playlist");
    expect(translate("en", "hero.composerSlotLabel")).toBe("Prompt composer");
    expect(translate("en", "hero.stageSlotLabel")).toBe("Featured album covers");

    expect(translate("es", "hero.eyebrow")).toBe("Estudio de playlists por estado de ánimo");
    expect(translate("es", "hero.headline")).toBe(
      "Convierte tu estado de ánimo en una playlist real",
    );
    expect(translate("es", "hero.composerSlotLabel")).toBe("Compositor de prompt");
    expect(translate("es", "hero.stageSlotLabel")).toBe("Portadas destacadas");
  });

  it("CA-1: translate interpolates params including zero and preserves missing placeholders", () => {
    const originalTagline = dictionaries.en.home.tagline;
    try {
      dictionaries.en.home.tagline = "Hello {name}, {count} tracks for {mood}";

      expect(translate("en", "home.tagline", { name: "Ada", count: 0 })).toBe(
        "Hello Ada, 0 tracks for {mood}",
      );
      expect(translate("en", "home.tagline")).toBe("Hello {name}, {count} tracks for {mood}");
    } finally {
      dictionaries.en.home.tagline = originalTagline;
    }

    expect(translate("en", "common.brandName", { unused: "value" })).toBe(
      dictionaries.en.common.brandName,
    );
  });
});
