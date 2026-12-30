import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass";
import { THEME_STORAGE_KEY, ThemeProvider } from "@/lib/theme";

import { ThemeToggle, type ThemeToggleLabels, type ThemeToggleProps } from "./theme-toggle";

function createMockWebGL2Context(): WebGL2RenderingContext {
  const base: Record<string | symbol, unknown> = {
    canvas: null,
    getExtension: vi.fn((name: string) => {
      if (name === "WEBGL_lose_context") {
        return { loseContext: vi.fn(), restoreContext: vi.fn() };
      }
      return null;
    }),
    isContextLost: vi.fn(() => false),
    createShader: vi.fn(() => ({})),
    createProgram: vi.fn(() => ({})),
    createBuffer: vi.fn(() => ({})),
    createVertexArray: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({})),
    createFramebuffer: vi.fn(() => ({})),
    getShaderParameter: vi.fn(() => true),
    getProgramParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ""),
    getProgramInfoLog: vi.fn(() => ""),
    getAttribLocation: vi.fn(() => 0),
    getUniformLocation: vi.fn(() => ({})),
    getError: vi.fn(() => 0),
    getParameter: vi.fn(() => 0),
  };

  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) {
        return target[prop];
      }
      if (typeof prop === "string" && /^[A-Z0-9_]+$/.test(prop)) {
        return 0;
      }
      const fn = vi.fn();
      target[prop] = fn;
      return fn;
    },
  }) as unknown as WebGL2RenderingContext;
}

function enableWebGL2Mock(): void {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ) {
    if (contextId !== "webgl2") return null;
    const gl = createMockWebGL2Context();
    Object.assign(gl, { canvas: this });
    return gl;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
}

function installReducedMotionMock(matches: boolean): void {
  const mediaQueryList = {
    matches,
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  };

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(() => mediaQueryList as unknown as MediaQueryList),
  });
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

function renderWithProvider(props: ThemeToggleProps = {}) {
  return render(
    <ThemeProvider>
      <ThemeToggle {...props} />
    </ThemeProvider>,
  );
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  resetGlassCapabilitiesCache();
  resetDocumentAndStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetGlassCapabilitiesCache();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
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

  it("CA-3: toggles theme when activated via Enter and Space keys", async () => {
    const user = userEvent.setup();
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    await user.tab();
    expect(document.activeElement).toBe(button);

    await user.keyboard("{Enter}");

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    await user.keyboard(" ");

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

  it('CA-2: exposes data-glass-mode="fallback" without a WebGL canvas by default in jsdom', () => {
    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("data-glass-mode")).toBe("fallback");
    expect(button.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("data-glass-mode")).toBe("fallback");
  });

  it('CA-2: renders with GlassButton in data-glass-mode="webgl" when WebGL2 is supported', () => {
    installReducedMotionMock(false);
    enableWebGL2Mock();

    renderWithProvider();

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("data-glass-mode")).toBe("webgl");

    const canvas = button.querySelector("canvas[data-glass-canvas='true']");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("data-glass-mode")).toBe("webgl");
  });

  it("CA-5: respects forceFallback={true} even when WebGL2 is supported", () => {
    installReducedMotionMock(false);
    enableWebGL2Mock();

    renderWithProvider({ forceFallback: true });

    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button.getAttribute("data-glass-mode")).toBe("fallback");
    expect(button.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("data-glass-mode")).toBe("fallback");
  });
});
