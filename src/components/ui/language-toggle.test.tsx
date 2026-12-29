import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  LanguageProvider,
  dictionaries,
  type Locale,
} from "@/lib/i18n";

import { LanguageToggle, type LanguageToggleProps } from "./language-toggle";

function resetDocumentAndStorage(): void {
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when a test intentionally mocks localStorage to throw.
  }
}

function renderWithProvider(props: LanguageToggleProps = {}) {
  return render(
    <LanguageProvider>
      <LanguageToggle {...props} />
    </LanguageProvider>,
  );
}

function getLanguageButton(locale: Locale) {
  const name = locale === "en" ? /^(en|english)$/i : /^(es|español)$/i;
  return screen.getByRole("button", { name });
}

beforeEach(() => {
  resetDocumentAndStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetDocumentAndStorage();
});

describe("LanguageToggle", () => {
  it("CA-2: starts in English with a localized group and switches between ES and EN with persistence", () => {
    renderWithProvider();

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(group.contains(enButton)).toBe(true);
    expect(group.contains(esButton)).toBe(true);
    expect(enButton.getAttribute("type")).toBe("button");
    expect(esButton.getAttribute("type")).toBe("button");
    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");

    fireEvent.click(esButton);

    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBe(group);
    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");

    fireEvent.click(enButton);

    expect(screen.getByRole("group", { name: dictionaries.en.language.groupLabel })).toBe(group);
    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });

  it("CA-2: treats clicking the already active language button as idempotent", () => {
    renderWithProvider();

    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(enButton);

    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");

    fireEvent.click(esButton);
    expect(esButton.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(esButton);

    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
  });

  it("CA-2: reflects a stored Spanish preference on initial render", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    renderWithProvider();

    const group = screen.getByRole("group", { name: dictionaries.es.language.groupLabel });
    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(group.contains(enButton)).toBe(true);
    expect(group.contains(esButton)).toBe(true);
    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");
  });

  it("CA-2: keeps switching languages in memory when localStorage throws SecurityError", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    renderWithProvider();

    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(enButton.getAttribute("aria-pressed")).toBe("true");

    expect(() => fireEvent.click(esButton)).not.toThrow();
    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");

    expect(() => fireEvent.click(enButton)).not.toThrow();
    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");
  });

  it("CA-3: exposes focusable native buttons inside an accessible group with coherent aria-pressed", () => {
    renderWithProvider();

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(group.contains(enButton)).toBe(true);
    expect(group.contains(esButton)).toBe(true);
    expect(enButton instanceof HTMLButtonElement).toBe(true);
    expect(esButton instanceof HTMLButtonElement).toBe(true);
    expect((enButton as HTMLButtonElement).disabled).toBe(false);
    expect((esButton as HTMLButtonElement).disabled).toBe(false);
    expect(enButton.tabIndex).toBeGreaterThanOrEqual(0);
    expect(esButton.tabIndex).toBeGreaterThanOrEqual(0);

    enButton.focus();
    expect(document.activeElement).toBe(enButton);
    esButton.focus();
    expect(document.activeElement).toBe(esButton);
  });

  it("CA-3: navigates with Tab and switches languages via Enter and Space keys", async () => {
    const user = userEvent.setup();
    renderWithProvider();

    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    await user.tab();
    expect(document.activeElement).toBe(enButton);

    // Pressing Enter on the active language button is idempotent.
    await user.keyboard("{Enter}");
    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");

    await user.tab();
    expect(document.activeElement).toBe(esButton);

    await user.keyboard("{Enter}");
    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBeDefined();

    // Pressing Space on the active language button is idempotent.
    await user.keyboard(" ");
    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(enButton);

    await user.keyboard(" ");
    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByRole("group", { name: dictionaries.en.language.groupLabel })).toBeDefined();
  });

  it("CA-3: updates aria-pressed and group label on cross-tab storage events", () => {
    renderWithProvider();

    const enButton = getLanguageButton("en");
    const esButton = getLanguageButton("es");

    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: dictionaries.en.language.groupLabel })).toBeDefined();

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

    expect(esButton.getAttribute("aria-pressed")).toBe("true");
    expect(enButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("es");
    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBeDefined();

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

    expect(enButton.getAttribute("aria-pressed")).toBe("true");
    expect(esButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("group", { name: dictionaries.en.language.groupLabel })).toBeDefined();
  });

  it("CA-3: throws an explicit error when rendered outside LanguageProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<LanguageToggle />)).toThrow(
      "useI18n must be used within a LanguageProvider",
    );
  });

  it("CA-3: forwards optional className prop onto the language group", () => {
    renderWithProvider({ className: "custom-language-toggle" });

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    expect(group.classList.contains("custom-language-toggle")).toBe(true);
  });
});
