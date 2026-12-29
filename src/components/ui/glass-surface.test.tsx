import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";

import { GlassSurface, type GlassSurfaceElement } from "./glass-surface";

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

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;
let originalDevicePixelRatioDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  originalDevicePixelRatioDescriptor = Object.getOwnPropertyDescriptor(window, "devicePixelRatio");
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
  if (originalDevicePixelRatioDescriptor) {
    Object.defineProperty(window, "devicePixelRatio", originalDevicePixelRatioDescriptor);
  } else {
    Reflect.deleteProperty(window, "devicePixelRatio");
  }
});

describe("GlassSurface", () => {
  it("CA-3: renders in fallback mode without canvas when WebGL2 is unavailable", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(() => null);

    const { container } = render(
      <GlassSurface as="section" aria-label="Prompt composer">
        <p>Describe your mood</p>
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "Prompt composer" });
    expect(surface.tagName.toLowerCase()).toBe("section");
    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(screen.getByText("Describe your mood")).toBeTruthy();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it.each<GlassSurfaceElement>(["div", "section", "article", "header", "nav"])(
    "CA-1: supports semantic element as=%s and forwards className and ARIA props",
    (element) => {
      installMatchMediaMock(false);
      spyWebGL2Context(() => null);

      render(
        <GlassSurface
          as={element}
          data-testid={`surface-${element}`}
          className="custom-glass-class"
          aria-label={`Surface ${element}`}
        >
          <span>{element} content</span>
        </GlassSurface>,
      );

      const surface = screen.getByTestId(`surface-${element}`);
      expect(surface.tagName.toLowerCase()).toBe(element);
      expect(surface.getAttribute("aria-label")).toBe(`Surface ${element}`);
      expect(surface.classList.contains("custom-glass-class")).toBe(true);
      expect(screen.getByText(`${element} content`)).toBeTruthy();
    },
  );

  it("CA-1: renders deterministic fallback markup during SSR renderToString", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });

    const html = renderToString(
      <GlassSurface as="section" aria-label="SSR surface">
        <p>Hydration safe content</p>
      </GlassSurface>,
    );

    expect(html).toContain('data-glass-mode="fallback"');
    expect(html).not.toContain("data-glass-canvas");
    expect(html).toContain("Hydration safe content");
  });

  it("CA-2: renders decorative WebGL2 canvas when supported and reduced motion is inactive", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });

    render(
      <GlassSurface as="section" aria-label="WebGL surface" intensity="strong" interactive>
        <button type="button">Generate playlist</button>
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "WebGL surface" });
    expect(surface.getAttribute("data-glass-mode")).toBe("webgl");

    const canvas = surface.querySelector("canvas[data-glass-canvas='true']");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("button", { name: "Generate playlist" })).toBeTruthy();
  });

  it("CA-3: stays in fallback mode without canvas when forceFallback is true", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });

    const { container } = render(
      <GlassSurface as="section" aria-label="Forced fallback" forceFallback>
        <p>Fallback content</p>
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "Forced fallback" });
    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.getByText("Fallback content")).toBeTruthy();
  });

  it("CA-2: stays in fallback mode without canvas when prefers-reduced-motion is active", () => {
    installMatchMediaMock(true);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });

    const { container } = render(
      <GlassSurface as="section" aria-label="Reduced motion surface">
        <p>Calm surface</p>
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "Reduced motion surface" });
    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.getByText("Calm surface")).toBeTruthy();
  });

  it("CA-3: degrades to fallback mode on webglcontextlost and preserves children state", () => {
    installMatchMediaMock(false);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });
    const onModeChange = vi.fn();

    render(
      <GlassSurface as="section" aria-label="Composer surface" onModeChange={onModeChange}>
        <label htmlFor="mood-input">Mood prompt</label>
        <input id="mood-input" type="text" defaultValue="" />
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "Composer surface" });
    expect(surface.getAttribute("data-glass-mode")).toBe("webgl");

    const input = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Late night rain in Tokyo" } });
    input.focus();

    const canvas = surface.querySelector("canvas[data-glass-canvas='true']");
    expect(canvas).not.toBeNull();

    const contextLostEvent = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      fireEvent(canvas as HTMLCanvasElement, contextLostEvent);
    });

    expect(contextLostEvent.defaultPrevented).toBe(true);
    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(surface.querySelector("canvas")).toBeNull();
    expect(onModeChange).toHaveBeenCalledWith("fallback");

    const preservedInput = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    expect(preservedInput).toBe(input);
    expect(preservedInput.value).toBe("Late night rain in Tokyo");
  });

  it("CA-3: degrades to fallback when WebGL2 context acquisition fails after capability probe", () => {
    installMatchMediaMock(false);
    let calls = 0;
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      calls += 1;
      if (calls === 1) {
        const gl = createMockWebGL2Context();
        Object.assign(gl, { canvas: this });
        return gl;
      }
      throw new Error("Context creation failed");
    });
    const onModeChange = vi.fn();

    expect(() =>
      render(
        <GlassSurface as="section" aria-label="Resilient surface" onModeChange={onModeChange}>
          <p>Still interactive</p>
        </GlassSurface>,
      ),
    ).not.toThrow();

    const surface = screen.getByRole("region", { name: "Resilient surface" });
    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(surface.querySelector("canvas")).toBeNull();
    expect(onModeChange).toHaveBeenCalledWith("fallback");
    expect(screen.getByText("Still interactive")).toBeTruthy();
  });

  it("CA-2: degrades to fallback when prefers-reduced-motion switches to reduce at runtime", () => {
    const media = installMatchMediaMock(false);
    spyWebGL2Context(function (contextId) {
      if (contextId !== "webgl2") return null;
      const gl = createMockWebGL2Context();
      Object.assign(gl, { canvas: this });
      return gl;
    });
    const onModeChange = vi.fn();

    render(
      <GlassSurface as="section" aria-label="Dynamic motion surface" onModeChange={onModeChange}>
        <p>Keep me mounted</p>
      </GlassSurface>,
    );

    const surface = screen.getByRole("region", { name: "Dynamic motion surface" });
    expect(surface.getAttribute("data-glass-mode")).toBe("webgl");
    expect(surface.querySelector("canvas[data-glass-canvas='true']")).not.toBeNull();

    act(() => {
      media.setMatches(true);
    });

    expect(surface.getAttribute("data-glass-mode")).toBe("fallback");
    expect(surface.querySelector("canvas")).toBeNull();
    expect(onModeChange).toHaveBeenCalledWith("fallback");
    expect(screen.getByText("Keep me mounted")).toBeTruthy();
  });

  it.each([
    { devicePixelRatio: 2, expectedScale: 2 },
    { devicePixelRatio: 3, expectedScale: 2 },
  ])(
    "CA-2: scales canvas buffer, viewport, size, and radius uniforms for HiDPI (dpr=$devicePixelRatio capped at $expectedScale)",
    ({ devicePixelRatio, expectedScale }) => {
      installMatchMediaMock(false);
      Object.defineProperty(window, "devicePixelRatio", {
        configurable: true,
        writable: true,
        value: devicePixelRatio,
      });

      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(240);
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120);
      const originalGetComputedStyle = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudoElt) => {
        const computed = originalGetComputedStyle(element, pseudoElt);
        if (element instanceof HTMLCanvasElement) {
          return new Proxy(computed, {
            get(target, prop, receiver) {
              if (prop === "borderTopLeftRadius") return "16px";
              const value = Reflect.get(target, prop, receiver);
              return typeof value === "function" ? value.bind(target) : value;
            },
          });
        }
        return computed;
      });

      const sizeUniform = { name: "size" };
      const radiusUniform = { name: "radius" };
      let mountedGl: WebGL2RenderingContext | null = null;

      spyWebGL2Context(function (contextId) {
        if (contextId !== "webgl2") return null;
        const gl = createMockWebGL2Context();
        Object.assign(gl, {
          canvas: this,
          getUniformLocation: vi.fn((_program: WebGLProgram, name: string) =>
            name === "size" ? sizeUniform : name === "radius" ? radiusUniform : null,
          ),
        });
        if (this.getAttribute("data-glass-canvas") === "true") {
          mountedGl = gl;
        }
        return gl;
      });

      render(
        <GlassSurface as="section" aria-label="HiDPI surface">
          <p>Crisp glass rim</p>
        </GlassSurface>,
      );

      const surface = screen.getByRole("region", { name: "HiDPI surface" });
      const canvas = surface.querySelector("canvas[data-glass-canvas='true']") as HTMLCanvasElement;
      expect(canvas).not.toBeNull();

      const expectedWidth = 240 * expectedScale;
      const expectedHeight = 120 * expectedScale;
      const expectedRadius = 16 * expectedScale;

      expect(canvas.width).toBe(expectedWidth);
      expect(canvas.height).toBe(expectedHeight);
      expect(mountedGl).not.toBeNull();
      expect(mountedGl!.viewport).toHaveBeenCalledWith(0, 0, expectedWidth, expectedHeight);
      expect(mountedGl!.uniform2f).toHaveBeenCalledWith(sizeUniform, expectedWidth, expectedHeight);
      expect(mountedGl!.uniform1f).toHaveBeenCalledWith(radiusUniform, expectedRadius);
    },
  );
});
