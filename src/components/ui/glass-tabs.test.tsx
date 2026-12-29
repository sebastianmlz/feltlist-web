import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";

import { GlassTabs, type GlassTabOption } from "./glass-tabs";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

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

type MediaChangeListener = (event: MediaQueryListEvent) => void;

function installMatchMediaMock(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<MediaChangeListener>();

  const mediaQueryList = {
    get matches() {
      return matches;
    },
    media: REDUCED_MOTION_QUERY,
    onchange: null,
    addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      if (type === "change" && typeof listener === "function") {
        listeners.add(listener as MediaChangeListener);
      }
    }),
    removeEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      if (type === "change" && typeof listener === "function") {
        listeners.delete(listener as MediaChangeListener);
      }
    }),
    addListener: vi.fn((listener: MediaChangeListener) => {
      listeners.add(listener);
    }),
    removeListener: vi.fn((listener: MediaChangeListener) => {
      listeners.delete(listener);
    }),
    dispatchEvent: vi.fn(() => true),
  };

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(() => mediaQueryList as unknown as MediaQueryList),
  });

  return {
    setMatches(next: boolean) {
      matches = next;
      const event = { matches: next, media: REDUCED_MOTION_QUERY } as MediaQueryListEvent;
      for (const listener of Array.from(listeners)) {
        listener(event);
      }
    },
  };
}

function spyWebGL2Context(
  implementation: (
    this: HTMLCanvasElement,
    contextId: string,
    attributes?: unknown,
  ) => RenderingContext | null,
) {
  return vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockImplementation(implementation as unknown as typeof HTMLCanvasElement.prototype.getContext);
}

function enableWebGL2Mock() {
  spyWebGL2Context(function (contextId) {
    if (contextId !== "webgl2") return null;
    const gl = createMockWebGL2Context();
    Object.assign(gl, { canvas: this });
    return gl;
  });
}

function disableWebGL2Mock() {
  spyWebGL2Context(() => null);
}

function readGlassMode(element: Element): string | null {
  return (
    element.getAttribute("data-glass-mode") ??
    element.closest("[data-glass-mode]")?.getAttribute("data-glass-mode") ??
    null
  );
}

function findGlassCanvas(container: HTMLElement): HTMLCanvasElement | null {
  return container.querySelector("canvas[data-glass-canvas='true']");
}

type TestTabValue = "focus" | "chill" | "energy" | "sleep";

const BASE_OPTIONS: readonly GlassTabOption<TestTabValue>[] = [
  { value: "focus", label: "Focus" },
  { value: "chill", label: "Chill", disabled: true },
  { value: "energy", label: "Energy" },
];

interface ControlledGlassTabsProps<T extends string> {
  options: readonly GlassTabOption<T>[];
  initialValue: T;
  ariaLabel: string;
  className?: string;
  forceFallback?: boolean;
  onChange?: (value: T) => void;
}

function ControlledGlassTabs<T extends string>({
  options,
  initialValue,
  ariaLabel,
  className,
  forceFallback,
  onChange,
}: ControlledGlassTabsProps<T>) {
  const [value, setValue] = useState<T>(initialValue);
  return (
    <GlassTabs
      options={options}
      value={value}
      ariaLabel={ariaLabel}
      className={className}
      forceFallback={forceFallback}
      onValueChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  resetGlassCapabilitiesCache();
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
});

describe("GlassTabs", () => {
  it("CA-1: renders deterministic fallback markup during SSR renderToString", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const html = renderToString(
      <GlassTabs
        options={BASE_OPTIONS}
        value="focus"
        onValueChange={() => undefined}
        ariaLabel="Mood selector"
      />,
    );

    expect(html).toContain('data-glass-mode="fallback"');
    expect(html).not.toContain("data-glass-canvas");
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Mood selector"');
    expect(html).toContain("Focus");
  });

  it("CA-3: renders tablist with aria-selected and roving tabIndex in fallback mode without canvas", () => {
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const { container } = render(
      <GlassTabs
        options={BASE_OPTIONS}
        value="focus"
        onValueChange={vi.fn()}
        ariaLabel="Listening mode"
        className="custom-tabs"
      />,
    );

    const tablist = screen.getByRole("tablist", { name: "Listening mode" });
    expect(readGlassMode(tablist)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(3);

    const focusTab = screen.getByRole("tab", { name: "Focus" });
    const chillTab = screen.getByRole("tab", { name: "Chill" }) as HTMLButtonElement;
    const energyTab = screen.getByRole("tab", { name: "Energy" });

    expect(focusTab.getAttribute("aria-selected")).toBe("true");
    expect(focusTab.tabIndex).toBe(0);
    expect(focusTab.getAttribute("type")).toBe("button");

    expect(chillTab.getAttribute("aria-selected")).toBe("false");
    expect(chillTab.disabled).toBe(true);
    expect(chillTab.tabIndex).toBe(-1);

    expect(energyTab.getAttribute("aria-selected")).toBe("false");
    expect(energyTab.tabIndex).toBe(-1);
  });

  it("CA-2: renders decorative WebGL2 canvas when supported and reduced motion is inactive", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container } = render(
      <GlassTabs
        options={BASE_OPTIONS}
        value="energy"
        onValueChange={vi.fn()}
        ariaLabel="Energy switcher"
      />,
    );

    const tablist = screen.getByRole("tablist", { name: "Energy switcher" });
    expect(readGlassMode(tablist)).toBe("webgl");

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
  });

  it("CA-3: stays in fallback mode for forceFallback and responds to prefers-reduced-motion changes", () => {
    const media = installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container, rerender } = render(
      <GlassTabs
        options={BASE_OPTIONS}
        value="focus"
        onValueChange={vi.fn()}
        ariaLabel="Motion aware tabs"
        forceFallback
      />,
    );

    const tablist = screen.getByRole("tablist", { name: "Motion aware tabs" });
    expect(readGlassMode(tablist)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();

    rerender(
      <GlassTabs
        options={BASE_OPTIONS}
        value="focus"
        onValueChange={vi.fn()}
        ariaLabel="Motion aware tabs"
      />,
    );

    expect(readGlassMode(tablist)).toBe("webgl");
    expect(findGlassCanvas(container)).not.toBeNull();

    act(() => {
      media.setMatches(true);
    });

    expect(readGlassMode(tablist)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
  });

  it("CA-4: selects tabs on click, ignores disabled tabs, and handles clicking the active tab safely", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const onChange = vi.fn();
    render(
      <ControlledGlassTabs
        options={BASE_OPTIONS}
        initialValue="focus"
        ariaLabel="Session tabs"
        onChange={onChange}
      />,
    );

    const focusTab = screen.getByRole("tab", { name: "Focus" });
    const chillTab = screen.getByRole("tab", { name: "Chill" });
    const energyTab = screen.getByRole("tab", { name: "Energy" });

    expect(() => fireEvent.click(focusTab)).not.toThrow();
    expect(focusTab.getAttribute("aria-selected")).toBe("true");

    await user.click(chillTab);
    expect(onChange).not.toHaveBeenCalledWith("chill");
    expect(focusTab.getAttribute("aria-selected")).toBe("true");

    await user.click(energyTab);
    expect(onChange).toHaveBeenCalledWith("energy");
    expect(energyTab.getAttribute("aria-selected")).toBe("true");
    expect(energyTab.tabIndex).toBe(0);
    expect(focusTab.getAttribute("aria-selected")).toBe("false");
    expect(focusTab.tabIndex).toBe(-1);
  });

  it("CA-4: applies optional ariaLabel, title, lang, and disabled props and renders only prop-provided copy", () => {
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const localizedOptions: readonly GlassTabOption<"en" | "es" | "fr">[] = [
      { value: "en", label: "EN", ariaLabel: "Switch to English", title: "English", lang: "en" },
      { value: "es", label: "ES", ariaLabel: "Cambiar a español", title: "Español", lang: "es" },
      {
        value: "fr",
        label: "FR",
        ariaLabel: "Passer au français",
        title: "Français",
        lang: "fr",
        disabled: true,
      },
    ];

    render(
      <GlassTabs
        options={localizedOptions}
        value="es"
        onValueChange={vi.fn()}
        ariaLabel="Idioma de la interfaz"
      />,
    );

    const tablist = screen.getByRole("tablist", { name: "Idioma de la interfaz" });
    expect(tablist.getAttribute("aria-label")).toBe("Idioma de la interfaz");

    const enTab = screen.getByRole("tab", { name: "Switch to English" });
    const esTab = screen.getByRole("tab", { name: "Cambiar a español" });
    const frTab = screen.getByRole("tab", { name: "Passer au français" }) as HTMLButtonElement;

    expect(enTab.textContent).toBe("EN");
    expect(enTab.getAttribute("title")).toBe("English");
    expect(enTab.getAttribute("lang")).toBe("en");

    expect(esTab.textContent).toBe("ES");
    expect(esTab.getAttribute("title")).toBe("Español");
    expect(esTab.getAttribute("lang")).toBe("es");
    expect(esTab.getAttribute("aria-selected")).toBe("true");

    expect(frTab.textContent).toBe("FR");
    expect(frTab.getAttribute("title")).toBe("Français");
    expect(frTab.getAttribute("lang")).toBe("fr");
    expect(frTab.disabled).toBe(true);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["EN", "ES", "FR"]);
  });

  it.each(["fallback", "webgl"] as const)(
    "CA-4: navigates with ArrowRight, ArrowLeft, Home, and End skipping disabled tabs in %s mode",
    async (expectedMode) => {
      const user = userEvent.setup();
      installMatchMediaMock(false);
      if (expectedMode === "webgl") {
        enableWebGL2Mock();
      } else {
        disableWebGL2Mock();
      }

      const options: readonly GlassTabOption<string>[] = [
        { value: "intro", label: "Intro", disabled: true },
        { value: "focus", label: "Focus" },
        { value: "chill", label: "Chill", disabled: true },
        { value: "energy", label: "Energy" },
        { value: "sleep", label: "Sleep" },
        { value: "outro", label: "Outro", disabled: true },
      ];

      const onChange = vi.fn();
      const { container } = render(
        <ControlledGlassTabs
          options={options}
          initialValue="focus"
          ariaLabel="Keyboard tabs"
          onChange={onChange}
        />,
      );

      const tablist = screen.getByRole("tablist", { name: "Keyboard tabs" });
      expect(readGlassMode(tablist)).toBe(expectedMode);

      const canvas = findGlassCanvas(container);
      if (expectedMode === "webgl") {
        expect(canvas).not.toBeNull();
        expect(canvas?.getAttribute("aria-hidden")).toBe("true");
      } else {
        expect(canvas).toBeNull();
      }

      const focusTab = screen.getByRole("tab", { name: "Focus" });
      const energyTab = screen.getByRole("tab", { name: "Energy" });
      const sleepTab = screen.getByRole("tab", { name: "Sleep" });

      await user.tab();
      expect(document.activeElement).toBe(focusTab);

      await user.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(energyTab);
      expect(energyTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("energy");

      await user.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(sleepTab);
      expect(sleepTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("sleep");

      await user.keyboard("{ArrowRight}");
      expect(document.activeElement).toBe(focusTab);
      expect(focusTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("focus");

      await user.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(sleepTab);
      expect(sleepTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("sleep");

      await user.keyboard("{Home}");
      expect(document.activeElement).toBe(focusTab);
      expect(focusTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("focus");

      await user.keyboard("{End}");
      expect(document.activeElement).toBe(sleepTab);
      expect(sleepTab.getAttribute("aria-selected")).toBe("true");
      expect(onChange).toHaveBeenLastCalledWith("sleep");
    },
  );

  it("CA-3: degrades to fallback on webglcontextlost while keeping selection and interactions working", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const onChange = vi.fn();
    const { container } = render(
      <ControlledGlassTabs
        options={BASE_OPTIONS}
        initialValue="energy"
        ariaLabel="Resilient tabs"
        onChange={onChange}
      />,
    );

    const tablist = screen.getByRole("tablist", { name: "Resilient tabs" });
    expect(readGlassMode(tablist)).toBe("webgl");

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();

    act(() => {
      fireEvent(canvas as HTMLCanvasElement, new Event("webglcontextlost", { cancelable: true }));
    });

    expect(readGlassMode(tablist)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();

    const energyTab = screen.getByRole("tab", { name: "Energy" });
    const focusTab = screen.getByRole("tab", { name: "Focus" });
    expect(energyTab.getAttribute("aria-selected")).toBe("true");

    await user.click(focusTab);
    expect(onChange).toHaveBeenCalledWith("focus");
    expect(focusTab.getAttribute("aria-selected")).toBe("true");

    focusTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(energyTab);
    expect(energyTab.getAttribute("aria-selected")).toBe("true");
  });
});
