import { act, cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  detectWebGL2Support,
  resetGlassCapabilitiesCache,
  resolveGlassMode,
  useGlassCapabilities,
  type GlassCapabilities,
  type GlassRenderMode,
  type ResolveGlassModeOptions,
  type UseGlassCapabilitiesOptions,
} from "./capabilities";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

interface MockWebGL2Options {
  loseContext?: () => void;
  hasLoseContextExtension?: boolean;
}

function createMockWebGL2Context(options: MockWebGL2Options = {}): WebGL2RenderingContext {
  const loseContext = options.loseContext ?? vi.fn();
  const hasLoseContextExtension = options.hasLoseContextExtension ?? true;

  const base: Record<string | symbol, unknown> = {
    getExtension: vi.fn((name: string) => {
      if (name === "WEBGL_lose_context" && hasLoseContextExtension) {
        return { loseContext, restoreContext: vi.fn() };
      }
      return null;
    }),
    isContextLost: vi.fn(() => false),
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

interface MatchMediaController {
  setMatches: (next: boolean) => void;
  getListenerCount: () => number;
}

function installMatchMediaMock(initialMatches: boolean): MatchMediaController {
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
    getListenerCount() {
      return listeners.size;
    },
  };
}

function spyWebGL2Context(
  implementation: (contextId: string, attributes?: unknown) => RenderingContext | null,
) {
  return vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockImplementation(implementation as unknown as typeof HTMLCanvasElement.prototype.getContext);
}

function CapabilitiesProbe(props: UseGlassCapabilitiesOptions) {
  const capabilities: GlassCapabilities = useGlassCapabilities(props);
  return createElement(
    "output",
    { "aria-label": "Glass capabilities" },
    `${capabilities.supportsWebGL2}|${capabilities.prefersReducedMotion}|${capabilities.mode}`,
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

describe("detectWebGL2Support", () => {
  it("CA-2: returns false when getContext('webgl2') returns null", () => {
    const getContextSpy = spyWebGL2Context(() => null);

    expect(detectWebGL2Support()).toBe(false);
    expect(getContextSpy).toHaveBeenCalledWith("webgl2", expect.anything());
  });

  it("CA-2: returns false without throwing when getContext('webgl2') throws", () => {
    spyWebGL2Context(() => {
      throw new Error("WebGL2 blocked by policy");
    });

    expect(() => detectWebGL2Support()).not.toThrow();
    expect(detectWebGL2Support()).toBe(false);
  });

  it("CA-2: returns true for a valid WebGL2 context and releases it via WEBGL_lose_context", () => {
    const loseContext = vi.fn();
    const mockGl = createMockWebGL2Context({ loseContext });
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? mockGl : null));

    expect(detectWebGL2Support()).toBe(true);
    expect(mockGl.getExtension).toHaveBeenCalledWith("WEBGL_lose_context");
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("CA-2: returns true without throwing when WEBGL_lose_context extension is unavailable", () => {
    const mockGl = createMockWebGL2Context({ hasLoseContextExtension: false });
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? mockGl : null));

    expect(() => detectWebGL2Support()).not.toThrow();
    expect(detectWebGL2Support()).toBe(true);
  });

  it("CA-5: caches the detection result until resetGlassCapabilitiesCache is called", () => {
    const mockGl = createMockWebGL2Context();
    const getContextSpy = spyWebGL2Context((contextId) => (contextId === "webgl2" ? mockGl : null));

    expect(detectWebGL2Support()).toBe(true);
    expect(detectWebGL2Support()).toBe(true);
    expect(getContextSpy).toHaveBeenCalledTimes(1);

    resetGlassCapabilitiesCache();
    getContextSpy.mockImplementation(() => null);

    expect(detectWebGL2Support()).toBe(false);
    expect(getContextSpy).toHaveBeenCalledTimes(2);
  });
});

describe("resolveGlassMode", () => {
  const cases: Array<[ResolveGlassModeOptions, GlassRenderMode]> = [
    [{ supportsWebGL2: true, prefersReducedMotion: false }, "webgl"],
    [
      {
        supportsWebGL2: true,
        prefersReducedMotion: false,
        forceFallback: false,
        contextLost: false,
      },
      "webgl",
    ],
    [{ supportsWebGL2: false, prefersReducedMotion: false }, "fallback"],
    [{ supportsWebGL2: true, prefersReducedMotion: true }, "fallback"],
    [{ supportsWebGL2: false, prefersReducedMotion: true }, "fallback"],
    [{ supportsWebGL2: true, prefersReducedMotion: false, forceFallback: true }, "fallback"],
    [{ supportsWebGL2: true, prefersReducedMotion: false, contextLost: true }, "fallback"],
    [
      {
        supportsWebGL2: true,
        prefersReducedMotion: true,
        forceFallback: true,
        contextLost: false,
      },
      "fallback",
    ],
    [
      {
        supportsWebGL2: true,
        prefersReducedMotion: false,
        forceFallback: true,
        contextLost: true,
      },
      "fallback",
    ],
    [
      {
        supportsWebGL2: false,
        prefersReducedMotion: true,
        forceFallback: true,
        contextLost: true,
      },
      "fallback",
    ],
  ];

  it.each(cases)("CA-2: resolves %j to %s", (options, expected) => {
    expect(resolveGlassMode(options)).toBe(expected);
  });
});

describe("useGlassCapabilities", () => {
  it("CA-2: resolves to webgl when WebGL2 is supported and reduced motion is inactive", () => {
    installMatchMediaMock(false);
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    render(createElement(CapabilitiesProbe));

    expect(screen.getByRole("status", { name: "Glass capabilities" }).textContent).toBe(
      "true|false|webgl",
    );
  });

  it("CA-2: resolves to fallback when WebGL2 is unavailable", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(() => null);

    render(createElement(CapabilitiesProbe));

    expect(screen.getByRole("status", { name: "Glass capabilities" }).textContent).toBe(
      "false|false|fallback",
    );
  });

  it("CA-2: resolves to fallback when prefers-reduced-motion: reduce is active", () => {
    installMatchMediaMock(true);
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    render(createElement(CapabilitiesProbe));

    expect(screen.getByRole("status", { name: "Glass capabilities" }).textContent).toBe(
      "true|true|fallback",
    );
  });

  it("CA-2: switches dynamically when prefers-reduced-motion emits change events and cleans up on unmount", () => {
    const media = installMatchMediaMock(false);
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    const { unmount } = render(createElement(CapabilitiesProbe));

    const status = screen.getByRole("status", { name: "Glass capabilities" });
    expect(status.textContent).toBe("true|false|webgl");

    act(() => {
      media.setMatches(true);
    });
    expect(status.textContent).toBe("true|true|fallback");

    act(() => {
      media.setMatches(false);
    });
    expect(status.textContent).toBe("true|false|webgl");

    unmount();
    expect(media.getListenerCount()).toBe(0);
  });

  it("CA-2: forces fallback mode when forceFallback option is true", () => {
    installMatchMediaMock(false);
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    render(createElement(CapabilitiesProbe, { forceFallback: true }));

    expect(screen.getByRole("status", { name: "Glass capabilities" }).textContent).toBe(
      "true|false|fallback",
    );
  });

  it("CA-5: treats missing window.matchMedia as prefersReducedMotion false without throwing", () => {
    Reflect.deleteProperty(window, "matchMedia");
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    expect(() => render(createElement(CapabilitiesProbe))).not.toThrow();
    expect(screen.getByRole("status", { name: "Glass capabilities" }).textContent).toBe(
      "true|false|webgl",
    );
  });

  it("CA-1: returns deterministic fallback snapshot during SSR renderToString", () => {
    installMatchMediaMock(false);
    spyWebGL2Context((contextId) => (contextId === "webgl2" ? createMockWebGL2Context() : null));

    const html = renderToString(createElement(CapabilitiesProbe));

    expect(html).toContain("false|false|fallback");
  });
});
