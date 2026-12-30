import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
import { THEME_STORAGE_KEY, ThemeProvider } from "@/lib/theme";

import { TopNav, type TopNavProps } from "./top-nav";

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
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when storage access is unavailable in a test.
  }
}

function renderWithProviders(props: TopNavProps = {}) {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <TopNav {...props} />
      </LanguageProvider>
    </ThemeProvider>,
  );
}

function getLanguageButton(container: HTMLElement, locale: Locale) {
  const name = locale === "en" ? /^(en|english)$/i : /^(es|español)$/i;
  return within(container).getByRole("button", { name });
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

describe("TopNav", () => {
  it("CA-1: defines typed nav dictionary keys for en and es", () => {
    expect(dictionaries.en.nav.homeAriaLabel).toBe("FeltList — Home");
    expect(dictionaries.en.nav.controlsLabel).toBe("Display and language preferences");
    expect(dictionaries.es.nav.homeAriaLabel).toBe("FeltList — Inicio");
    expect(dictionaries.es.nav.controlsLabel).toBe("Preferencias de apariencia e idioma");
  });

  it("CA-1: renders a banner landmark with a brand link to / without an h1, plus language and theme controls", () => {
    renderWithProviders();

    const banner = screen.getByRole("banner");
    expect(banner.tagName).toBe("HEADER");
    expect(within(banner).queryByRole("heading", { level: 1 })).toBeNull();

    const brandLink = within(banner).getByRole("link", {
      name: dictionaries.en.nav.homeAriaLabel,
    });
    expect(brandLink.getAttribute("href")).toBe("/");
    expect(within(brandLink).getByText(dictionaries.en.common.brandName)).toBeDefined();

    const controlsGroup = within(banner).getByLabelText(dictionaries.en.nav.controlsLabel);
    const languageGroup = within(controlsGroup).getByRole("group", {
      name: dictionaries.en.language.groupLabel,
    });
    expect(getLanguageButton(languageGroup, "en").getAttribute("aria-pressed")).toBe("true");
    expect(getLanguageButton(languageGroup, "es").getAttribute("aria-pressed")).toBe("false");

    const themeButton = within(controlsGroup).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });
    expect(themeButton.getAttribute("type")).toBe("button");
    expect(themeButton.getAttribute("aria-pressed")).toBe("true");
    expect(themeButton.getAttribute("title")).toBe(dictionaries.en.theme.switchToLight);
  });

  it("CA-1: navigates brand link, LanguageToggle, and ThemeToggle by keyboard with Tab, Enter, and Space", async () => {
    const user = userEvent.setup();
    renderWithProviders();

    const banner = screen.getByRole("banner");
    const brandLink = within(banner).getByRole("link", {
      name: dictionaries.en.nav.homeAriaLabel,
    });
    const onBrandClick = vi.fn((event: MouseEvent) => event.preventDefault());
    brandLink.addEventListener("click", onBrandClick);

    const enButton = getLanguageButton(banner, "en");
    const esButton = getLanguageButton(banner, "es");
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    await user.tab();
    expect(document.activeElement).toBe(brandLink);
    await user.keyboard("{Enter}");
    expect(onBrandClick).toHaveBeenCalledTimes(1);

    await user.tab();
    expect(document.activeElement).toBe(enButton);

    await user.tab();
    expect(document.activeElement).toBe(esButton);
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(esButton);
    expect(document.documentElement.lang).toBe("es");

    await user.tab();
    expect(document.activeElement).toBe(themeButton);
    await user.keyboard(" ");
    expect(document.activeElement).toBe(themeButton);
    expect(themeButton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(themeButton);
    expect(themeButton.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    brandLink.removeEventListener("click", onBrandClick);
  });

  it('CA-2: exposes data-glass-mode="fallback" on both controls by default in jsdom', () => {
    renderWithProviders();

    const banner = screen.getByRole("banner");
    const languageGroup = within(banner).getByRole("group", {
      name: dictionaries.en.language.groupLabel,
    });
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    expect(languageGroup.getAttribute("data-glass-mode")).toBe("fallback");
    expect(languageGroup.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
    expect(themeButton.getAttribute("data-glass-mode")).toBe("fallback");
    expect(themeButton.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    fireEvent.click(getLanguageButton(languageGroup, "es"));
    fireEvent.click(themeButton);

    expect(languageGroup.getAttribute("data-glass-mode")).toBe("fallback");
    expect(themeButton.getAttribute("data-glass-mode")).toBe("fallback");
    expect(document.documentElement.lang).toBe("es");
    expect(themeButton.getAttribute("aria-pressed")).toBe("false");
  });

  it('CA-2: exposes data-glass-mode="webgl" on both controls when WebGL2 is supported', () => {
    installReducedMotionMock(false);
    enableWebGL2Mock();

    renderWithProviders();

    const banner = screen.getByRole("banner");
    const languageGroup = within(banner).getByRole("group", {
      name: dictionaries.en.language.groupLabel,
    });
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    expect(languageGroup.getAttribute("data-glass-mode")).toBe("webgl");
    const languageCanvas = languageGroup.querySelector("canvas[data-glass-canvas='true']");
    expect(languageCanvas).not.toBeNull();
    expect(languageCanvas?.getAttribute("aria-hidden")).toBe("true");

    expect(themeButton.getAttribute("data-glass-mode")).toBe("webgl");
    const themeCanvas = themeButton.querySelector("canvas[data-glass-canvas='true']");
    expect(themeCanvas).not.toBeNull();
    expect(themeCanvas?.getAttribute("aria-hidden")).toBe("true");

    fireEvent.click(getLanguageButton(languageGroup, "es"));
    fireEvent.click(themeButton);

    expect(languageGroup.getAttribute("data-glass-mode")).toBe("webgl");
    expect(themeButton.getAttribute("data-glass-mode")).toBe("webgl");
  });

  it('CA-2: degrades both controls to data-glass-mode="fallback" under prefers-reduced-motion: reduce', () => {
    installReducedMotionMock(true);
    enableWebGL2Mock();

    renderWithProviders();

    const banner = screen.getByRole("banner");
    const languageGroup = within(banner).getByRole("group", {
      name: dictionaries.en.language.groupLabel,
    });
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    expect(languageGroup.getAttribute("data-glass-mode")).toBe("fallback");
    expect(themeButton.getAttribute("data-glass-mode")).toBe("fallback");
    expect(languageGroup.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
    expect(themeButton.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
  });

  it("CA-4: updates header accessible labels immediately when switching to ES and preserves focus", async () => {
    const user = userEvent.setup();
    renderWithProviders();

    const banner = screen.getByRole("banner");
    const esButton = getLanguageButton(banner, "es");

    await user.click(esButton);

    expect(document.activeElement).toBe(esButton);
    expect(document.documentElement.lang).toBe("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");

    const brandLink = within(banner).getByRole("link", {
      name: dictionaries.es.nav.homeAriaLabel,
    });
    expect(brandLink.getAttribute("aria-label")).toBe(dictionaries.es.nav.homeAriaLabel);
    expect(within(banner).getByLabelText(dictionaries.es.nav.controlsLabel)).toBeDefined();

    const languageGroup = within(banner).getByRole("group", {
      name: dictionaries.es.language.groupLabel,
    });
    expect(languageGroup.getAttribute("aria-label")).toBe(dictionaries.es.language.groupLabel);
    expect(esButton.getAttribute("aria-pressed")).toBe("true");

    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.es.theme.ariaLabel,
    });
    expect(themeButton.getAttribute("aria-label")).toBe(dictionaries.es.theme.ariaLabel);
    expect(themeButton.getAttribute("title")).toBe(dictionaries.es.theme.switchToLight);

    await user.click(themeButton);

    expect(document.activeElement).toBe(themeButton);
    expect(themeButton.getAttribute("aria-label")).toBe(dictionaries.es.theme.ariaLabel);
    expect(themeButton.getAttribute("title")).toBe(dictionaries.es.theme.switchToDark);
    expect(themeButton.getAttribute("aria-pressed")).toBe("false");
  });

  it("CA-4: updates html.dark, color-scheme, and aria-pressed immediately when toggling theme without losing focus", async () => {
    const user = userEvent.setup();
    renderWithProviders();

    const banner = screen.getByRole("banner");
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    expect(themeButton.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    await user.click(themeButton);

    expect(document.activeElement).toBe(themeButton);
    expect(themeButton.getAttribute("aria-pressed")).toBe("false");
    expect(themeButton.getAttribute("title")).toBe(dictionaries.en.theme.switchToDark);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    await user.click(themeButton);

    expect(document.activeElement).toBe(themeButton);
    expect(themeButton.getAttribute("aria-pressed")).toBe("true");
    expect(themeButton.getAttribute("title")).toBe(dictionaries.en.theme.switchToLight);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("CA-1: renders optional actions slot inside the banner without breaking core controls", () => {
    renderWithProviders({
      className: "custom-top-nav",
      actions: <button type="button">Open last playlist</button>,
    });

    const banner = screen.getByRole("banner");
    expect(banner.classList.contains("custom-top-nav")).toBe(true);

    const actionButton = within(banner).getByRole("button", { name: "Open last playlist" });
    expect(actionButton).toBeDefined();

    const brandLink = within(banner).getByRole("link", {
      name: dictionaries.en.nav.homeAriaLabel,
    });
    expect(brandLink.getAttribute("href")).toBe("/");

    const languageGroup = within(banner).getByRole("group", {
      name: dictionaries.en.language.groupLabel,
    });
    const themeButton = within(banner).getByRole("button", {
      name: dictionaries.en.theme.ariaLabel,
    });

    fireEvent.click(getLanguageButton(languageGroup, "es"));
    fireEvent.click(themeButton);

    expect(document.documentElement.lang).toBe("es");
    expect(themeButton.getAttribute("aria-pressed")).toBe("false");
    expect(within(banner).getByRole("button", { name: "Open last playlist" })).toBe(actionButton);
  });
});
