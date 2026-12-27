import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getThemeInitScript,
  isTheme,
  readStoredTheme,
  writeStoredTheme,
} from "./theme";
import { ThemeProvider, useTheme } from "./theme-provider";

function ThemeConsumer() {
  const { theme, setTheme, toggleTheme } = useTheme();

  return (
    <div>
      <output aria-label="Current theme">{theme}</output>
      <button type="button" onClick={() => setTheme("light")}>
        Set light
      </button>
      <button type="button" onClick={() => setTheme("dark")}>
        Set dark
      </button>
      <button type="button" onClick={toggleTheme}>
        Toggle theme
      </button>
    </div>
  );
}

function runInitScript(script: string): void {
  const scriptElement = document.createElement("script");
  scriptElement.textContent = script;
  document.head.appendChild(scriptElement);
  scriptElement.remove();
}

function resetDocumentAndStorage(): void {
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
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

describe("theme utilities", () => {
  it("CA-1: exposes contract constants and validates theme values", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(THEME_STORAGE_KEY).toBe("feltlist-theme");

    expect(isTheme("dark")).toBe(true);
    expect(isTheme("light")).toBe(true);
    expect(isTheme("system")).toBe(false);
    expect(isTheme("DARK")).toBe(false);
    expect(isTheme("")).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(undefined)).toBe(false);
    expect(isTheme(42)).toBe(false);
  });

  it("CA-1: readStoredTheme returns dark when localStorage is empty", () => {
    expect(readStoredTheme()).toBe("dark");
  });

  it("CA-2: writeStoredTheme and applyThemeToDocument persist and sync DOM state", () => {
    writeStoredTheme("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredTheme()).toBe("light");

    applyThemeToDocument("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    applyThemeToDocument("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-4: anti-flash script removes dark class and sets color-scheme light when stored value is light", () => {
    document.documentElement.classList.add("dark");
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    const script = getThemeInitScript();
    expect(typeof script).toBe("string");
    expect(script.length).toBeGreaterThan(0);

    runInitScript(script);

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("CA-4: anti-flash script keeps dark class and sets color-scheme dark when localStorage is empty", () => {
    runInitScript(getThemeInitScript());

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it.each(["sepia", "", "{invalid-json", "DARK"])(
    "CA-4: anti-flash script ignores corrupt value %j and keeps dark mode",
    (corruptValue) => {
      window.localStorage.setItem(THEME_STORAGE_KEY, corruptValue);

      runInitScript(getThemeInitScript());

      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.style.colorScheme).toBe("dark");
    },
  );

  it("CA-4: anti-flash script catches localStorage SecurityError and keeps dark mode", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });

    expect(() => runInitScript(getThemeInitScript())).not.toThrow();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });
});

describe("ThemeProvider and useTheme", () => {
  it("CA-1: defaults to dark theme when localStorage is empty", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-1: initializes in light mode when localStorage stores light", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it.each(["sepia", "", "{invalid-json", "DARK", "null"])(
    "CA-1: ignores corrupt localStorage value %j and falls back to dark",
    (corruptValue) => {
      window.localStorage.setItem(THEME_STORAGE_KEY, corruptValue);

      expect(readStoredTheme()).toBe("dark");

      render(
        <ThemeProvider>
          <ThemeConsumer />
        </ThemeProvider>,
      );

      expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
      expect(document.documentElement.style.colorScheme).toBe("dark");
    },
  );

  it("CA-2: setTheme updates state, DOM class, color-scheme, and persists to localStorage", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Set light" }));

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: "Set dark" }));

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("CA-2: toggleTheme alternates between dark and light and persists each change", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    const toggleButton = screen.getByRole("button", { name: "Toggle theme" });

    fireEvent.click(toggleButton);
    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    fireEvent.click(toggleButton);
    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("CA-1: degrades to in-memory dark theme when localStorage throws SecurityError", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    expect(readStoredTheme()).toBe("dark");
    expect(() => writeStoredTheme("light")).not.toThrow();

    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    const toggleButton = screen.getByRole("button", { name: "Toggle theme" });

    expect(() => fireEvent.click(toggleButton)).not.toThrow();
    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    expect(() => fireEvent.click(toggleButton)).not.toThrow();
    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
  });

  it("CA-2: synchronizes theme when a cross-tab storage event updates feltlist-theme", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    act(() => {
      window.localStorage.setItem(THEME_STORAGE_KEY, "light");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: THEME_STORAGE_KEY,
          oldValue: "dark",
          newValue: "light",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    act(() => {
      window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: THEME_STORAGE_KEY,
          oldValue: "light",
          newValue: "dark",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-2: resets theme to DEFAULT_THEME when a cross-tab storage event removes feltlist-theme", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    act(() => {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: THEME_STORAGE_KEY,
          oldValue: "light",
          newValue: null,
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe(DEFAULT_THEME);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-2: resets theme to DEFAULT_THEME when a cross-tab storage event clears localStorage", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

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

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe(DEFAULT_THEME);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-2: ignores cross-tab storage events with invalid values or unrelated keys", () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>,
    );

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "unrelated-key",
          newValue: "light",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    act(() => {
      window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: THEME_STORAGE_KEY,
          oldValue: "dark",
          newValue: "sepia",
          storageArea: window.localStorage,
        }),
      );
    });

    expect(screen.getByRole("status", { name: "Current theme" }).textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("CA-1: throws an explicit error when useTheme is called outside ThemeProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<ThemeConsumer />)).toThrow("useTheme must be used within a ThemeProvider");
  });
});
