import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  LanguageProvider,
  dictionaries,
  type Locale,
} from "@/lib/i18n";

import { LanguageToggle, type LanguageToggleProps } from "./language-toggle";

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

  it('CA-2: exposes data-glass-mode="fallback" on the language group without a WebGL canvas by default in jsdom', () => {
    renderWithProvider();

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    expect(group.getAttribute("data-glass-mode")).toBe("fallback");
    expect(group.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    fireEvent.click(getLanguageButton("es"));

    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBe(group);
    expect(group.getAttribute("data-glass-mode")).toBe("fallback");
  });

  it('CA-2: renders the language group over GlassSurface in data-glass-mode="webgl" when WebGL2 is supported', () => {
    installReducedMotionMock(false);
    enableWebGL2Mock();

    renderWithProvider();

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    expect(group.getAttribute("data-glass-mode")).toBe("webgl");

    const canvas = group.querySelector("canvas[data-glass-canvas='true']");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(getLanguageButton("es"));

    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBe(group);
    expect(group.getAttribute("data-glass-mode")).toBe("webgl");
  });

  it("CA-5: respects forceFallback={true} on the language group even when WebGL2 is supported", () => {
    installReducedMotionMock(false);
    enableWebGL2Mock();

    renderWithProvider({ forceFallback: true });

    const group = screen.getByRole("group", { name: dictionaries.en.language.groupLabel });
    expect(group.getAttribute("data-glass-mode")).toBe("fallback");
    expect(group.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    fireEvent.click(getLanguageButton("es"));

    expect(screen.getByRole("group", { name: dictionaries.es.language.groupLabel })).toBe(group);
    expect(group.getAttribute("data-glass-mode")).toBe("fallback");
  });
});
