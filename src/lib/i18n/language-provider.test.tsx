import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dictionaries, type TranslationParams } from "./dictionaries";
import { LanguageProvider, useI18n } from "./language-provider";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY } from "./locale";

function I18nConsumer({ taglineParams }: { taglineParams?: TranslationParams }) {
  const { locale, messages, setLocale, toggleLocale, t } = useI18n();

  return (
    <div>
      <output aria-label="Current locale">{locale}</output>
      <output aria-label="Tagline via t">{t("home.tagline", taglineParams)}</output>
      <output aria-label="Tagline via messages">{messages.home.tagline}</output>
      <output aria-label="Theme label via t">{t("theme.ariaLabel")}</output>
      <output aria-label="Language group label via messages">{messages.language.groupLabel}</output>
      <button type="button" onClick={() => setLocale("es")}>
        Set es
      </button>
      <button type="button" onClick={() => setLocale("en")}>
        Set en
      </button>
      <button type="button" onClick={toggleLocale}>
        Toggle locale
      </button>
    </div>
  );
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = "";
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
  cleanup();
  vi.restoreAllMocks();
  resetDocumentAndStorage();
});

describe("LanguageProvider and useI18n", () => {
  it("CA-1: defaults to en and syncs html[lang] when localStorage is empty", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Theme label via t" }).textContent).toBe("Dark mode");
    expect(
      screen.getByRole("status", { name: "Language group label via messages" }).textContent,
    ).toBe(dictionaries.en.language.groupLabel);
  });

  it("CA-2: setLocale updates locale, messages, t(), html[lang], and persists to localStorage", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Set es" }));

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Theme label via t" }).textContent).toBe(
      dictionaries.es.theme.ariaLabel,
    );
    expect(
      screen.getByRole("status", { name: "Language group label via messages" }).textContent,
    ).toBe(dictionaries.es.language.groupLabel);

    fireEvent.click(screen.getByRole("button", { name: "Set en" }));

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Theme label via t" }).textContent).toBe("Dark mode");
  });

  it("CA-2: toggleLocale alternates between en and es and persists each change", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    const toggleButton = screen.getByRole("button", { name: "Toggle locale" });

    fireEvent.click(toggleButton);

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );

    fireEvent.click(toggleButton);

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
  });

  it("CA-2: t() forwards interpolation params and keeps missing placeholders intact", () => {
    const originalTagline = dictionaries.en.home.tagline;
    try {
      dictionaries.en.home.tagline = "Hello {name}, {count} tracks for {mood}";

      render(
        <LanguageProvider>
          <I18nConsumer taglineParams={{ name: "Ada", count: 0 }} />
        </LanguageProvider>,
      );

      expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
        "Hello Ada, 0 tracks for {mood}",
      );
    } finally {
      dictionaries.en.home.tagline = originalTagline;
    }
  });

  it("CA-4: initializes in es when localStorage already stores es", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
  });

  it.each(["fr", "", "{invalid-json", "ES", "null"])(
    "CA-4: ignores corrupt localStorage value %j and falls back to en",
    (corruptValue) => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, corruptValue);

      render(
        <LanguageProvider>
          <I18nConsumer />
        </LanguageProvider>,
      );

      expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
      expect(document.documentElement.lang).toBe("en");
      expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
        dictionaries.en.home.tagline,
      );
    },
  );

  it("CA-4: degrades gracefully in memory when localStorage throws SecurityError", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");

    const toggleButton = screen.getByRole("button", { name: "Toggle locale" });

    expect(() => fireEvent.click(toggleButton)).not.toThrow();
    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );

    expect(() => fireEvent.click(toggleButton)).not.toThrow();
    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("CA-4: synchronizes locale on cross-tab storage events updating feltlist-locale", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    act(() => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: LOCALE_STORAGE_KEY,
          oldValue: "en",
          newValue: "es",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );
    expect(screen.getByRole("status", { name: "Tagline via messages" }).textContent).toBe(
      dictionaries.es.home.tagline,
    );

    act(() => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: LOCALE_STORAGE_KEY,
          oldValue: "es",
          newValue: "en",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
  });

  it("CA-4: resets locale to DEFAULT_LOCALE on cross-tab removeItem (newValue null)", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");

    act(() => {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: LOCALE_STORAGE_KEY,
          oldValue: "es",
          newValue: null,
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe(DEFAULT_LOCALE);
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
  });

  it("CA-4: resets locale to DEFAULT_LOCALE on cross-tab localStorage.clear() (key null)", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");

    act(() => {
      window.localStorage.clear();
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: null,
          oldValue: null,
          newValue: null,
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe(DEFAULT_LOCALE);
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
  });

  it("CA-4: ignores cross-tab storage events for unrelated keys", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "unrelated-key",
          newValue: "es",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("CA-4: ignores cross-tab storage events from a different storageArea", () => {
    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: LOCALE_STORAGE_KEY,
          oldValue: "en",
          newValue: "es",
          storageArea: window.sessionStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
      dictionaries.en.home.tagline,
    );
  });

  it.each([
    {
      label: "removeItem (newValue null)",
      clearStorage: () => window.localStorage.removeItem(LOCALE_STORAGE_KEY),
      eventInit: {
        key: LOCALE_STORAGE_KEY,
        oldValue: "en",
        newValue: null,
      },
    },
    {
      label: "localStorage.clear() (key null)",
      clearStorage: () => window.localStorage.clear(),
      eventInit: {
        key: null,
        oldValue: null,
        newValue: null,
      },
    },
  ])(
    "CA-4: restores defaultLocale instead of hardcoded en on cross-tab $label",
    ({ clearStorage, eventInit }) => {
      render(
        <LanguageProvider defaultLocale="es">
          <I18nConsumer />
        </LanguageProvider>,
      );

      expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
      expect(document.documentElement.lang).toBe("es");

      fireEvent.click(screen.getByRole("button", { name: "Set en" }));

      expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("en");
      expect(document.documentElement.lang).toBe("en");

      act(() => {
        clearStorage();
        window.dispatchEvent(
          new StorageEvent("storage", {
            ...eventInit,
            storageArea: window.localStorage,
          }),
        );
      });

      expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
      expect(document.documentElement.lang).toBe("es");
      expect(screen.getByRole("status", { name: "Tagline via t" }).textContent).toBe(
        dictionaries.es.home.tagline,
      );
    },
  );

  it("CA-4: ignores cross-tab storage events with invalid locale values", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    render(
      <LanguageProvider>
        <I18nConsumer />
      </LanguageProvider>,
    );

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");

    act(() => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, "fr");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: LOCALE_STORAGE_KEY,
          oldValue: "es",
          newValue: "fr",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current locale" }).textContent).toBe("es");
    expect(document.documentElement.lang).toBe("es");
  });

  it("CA-1: throws an explicit error when useI18n is called outside LanguageProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<I18nConsumer />)).toThrow(
      "useI18n must be used within a LanguageProvider",
    );
  });
});
