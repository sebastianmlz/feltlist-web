import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { THEME_STORAGE_KEY, ThemeProvider } from "@/lib/theme";

import { ThemeToggle, type ThemeToggleLabels, type ThemeToggleProps } from "./theme-toggle";

function resetDocumentAndStorage(): void {
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when a test intentionally mocks localStorage to throw.
  }
}

function renderWithProvider(props: ThemeToggleProps = {}) {
  return render(
    <ThemeProvider>
      <ThemeToggle {...props} />
    </ThemeProvider>,
  );
}

/**
 * Simulates native browser keyboard activation for Enter / Space on a focused button
 * without requiring redundant key handlers on a native `<button type="button">`.
 */
function activateWithKey(element: HTMLElement, key: "Enter" | " "): void {
  const pressedBefore = element.getAttribute("aria-pressed");
  const keyDownEvent = createEvent.keyDown(element, { key, bubbles: true, cancelable: true });
  fireEvent(element, keyDownEvent);

  let prevented = keyDownEvent.defaultPrevented;
  if (key === " ") {
    const keyUpEvent = createEvent.keyUp(element, { key, bubbles: true, cancelable: true });
    fireEvent(element, keyUpEvent);
    prevented = prevented || keyUpEvent.defaultPrevented;
  }

  const changedByKeyHandler = element.getAttribute("aria-pressed") !== pressedBefore;
  if (
    !changedByKeyHandler &&
    !prevented &&
    element instanceof HTMLButtonElement &&
    !element.disabled
  ) {
    fireEvent.click(element);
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

describe("ThemeToggle", () => {
  it("CA-2: starts in dark mode and toggles between light and dark with persistence", () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("CA-2: reflects a stored light preference on initial render", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("title")).toBe("Switch to dark mode");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("CA-2: keeps toggling in memory when localStorage throws SecurityError", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("aria-pressed")).toBe("true");

    expect(() => fireEvent.click(button)).not.toThrow();
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");

    expect(() => fireEvent.click(button)).not.toThrow();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("CA-3: exposes a focusable native button with a stable aria-label and coherent aria-pressed", () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button instanceof HTMLButtonElement).toBe(true);
    expect(button.getAttribute("type")).toBe("button");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(button.tabIndex).toBeGreaterThanOrEqual(0);

    button.focus();
    expect(document.activeElement).toBe(button);

    const labelBefore = button.getAttribute("aria-label");
    expect(labelBefore).toBe("Dark mode");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);

    expect(button.getAttribute("aria-label")).toBe(labelBefore);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("CA-3: toggles theme when activated via Enter and Space keys", () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    button.focus();
    expect(document.activeElement).toBe(button);

    activateWithKey(button, "Enter");

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    activateWithKey(button, " ");

    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("CA-3: updates aria-pressed and title on cross-tab storage events", () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("title")).toBe("Switch to light mode");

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

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("title")).toBe("Switch to dark mode");
  });

  it("CA-3: throws an explicit error when rendered outside ThemeProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<ThemeToggle />)).toThrow("useTheme must be used within a ThemeProvider");
  });

  it("CA-5: uses default English accessible labels when labels prop is omitted", () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("aria-label")).toBe("Dark mode");
    expect(button.getAttribute("title")).toBe("Switch to light mode");

    fireEvent.click(button);

    expect(button.getAttribute("aria-label")).toBe("Dark mode");
    expect(button.getAttribute("title")).toBe("Switch to dark mode");
  });

  it("CA-5: applies custom labels prop for i18n without breaking toggle behavior", () => {
    const labels: ThemeToggleLabels = {
      ariaLabel: "Modo oscuro",
      switchToLight: "Cambiar a modo claro",
      switchToDark: "Cambiar a modo oscuro",
    };

    renderWithProvider({ labels });

    const button = screen.getByRole("button", { name: "Modo oscuro" });
    expect(button.getAttribute("aria-label")).toBe("Modo oscuro");
    expect(button.getAttribute("title")).toBe("Cambiar a modo claro");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);

    expect(button.getAttribute("aria-label")).toBe("Modo oscuro");
    expect(button.getAttribute("title")).toBe("Cambiar a modo oscuro");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("CA-5: falls back to default English titles when only partial labels are provided", () => {
    renderWithProvider({ labels: { ariaLabel: "Modo oscuro" } });

    const button = screen.getByRole("button", { name: "Modo oscuro" });
    expect(button.getAttribute("title")).toBe("Switch to light mode");

    fireEvent.click(button);

    expect(button.getAttribute("aria-label")).toBe("Modo oscuro");
    expect(button.getAttribute("title")).toBe("Switch to dark mode");
  });

  it("CA-5: forwards optional className prop onto the toggle button", () => {
    renderWithProvider({ className: "custom-toggle-class" });

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.classList.contains("custom-toggle-class")).toBe(true);
  });
});
