import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";

import {
  GlassActionButton,
  GlassButton,
  type GlassButtonSize,
  type GlassButtonVariant,
} from "./glass-button";
import { GlassCard } from "./glass-card";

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

describe("GlassCard", () => {
  it("CA-3: renders content in fallback mode without canvas when WebGL2 is unavailable", () => {
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const { container } = render(
      <GlassCard as="section" aria-label="Prompt composer" elevated>
        <p>Describe how you feel</p>
      </GlassCard>,
    );

    const card = screen.getByRole("region", { name: "Prompt composer" });
    expect(card.tagName.toLowerCase()).toBe("section");
    expect(readGlassMode(card)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(screen.getByText("Describe how you feel")).toBeTruthy();
  });

  it("CA-2: renders decorative WebGL2 canvas when supported and reduced motion is inactive", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container } = render(
      <GlassCard as="section" aria-label="Playlist modal" elevated>
        <p>Midnight drive</p>
      </GlassCard>,
    );

    const card = screen.getByRole("region", { name: "Playlist modal" });
    expect(readGlassMode(card)).toBe("webgl");

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("Midnight drive")).toBeTruthy();
  });

  it("CA-2: stays in fallback mode without canvas when prefers-reduced-motion is active", () => {
    installMatchMediaMock(true);
    enableWebGL2Mock();

    const { container } = render(
      <GlassCard as="section" aria-label="Calm card">
        <p>Reduced motion content</p>
      </GlassCard>,
    );

    const card = screen.getByRole("region", { name: "Calm card" });
    expect(readGlassMode(card)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(screen.getByText("Reduced motion content")).toBeTruthy();
  });

  it("CA-3: stays in fallback mode without canvas when forceFallback is true", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container } = render(
      <GlassCard as="section" aria-label="Fallback card" forceFallback>
        <p>Static glass surface</p>
      </GlassCard>,
    );

    const card = screen.getByRole("region", { name: "Fallback card" });
    expect(readGlassMode(card)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(screen.getByText("Static glass surface")).toBeTruthy();
  });

  it("CA-3: degrades to fallback on webglcontextlost and preserves children state", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();
    const onModeChange = vi.fn();

    const { container } = render(
      <GlassCard as="section" aria-label="Composer card" onModeChange={onModeChange}>
        <label htmlFor="card-prompt">Mood prompt</label>
        <input id="card-prompt" type="text" defaultValue="" />
      </GlassCard>,
    );

    const card = screen.getByRole("region", { name: "Composer card" });
    expect(readGlassMode(card)).toBe("webgl");

    const input = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Rainy Sunday synth pop" } });

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();

    const contextLostEvent = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      fireEvent(canvas as HTMLCanvasElement, contextLostEvent);
    });

    expect(contextLostEvent.defaultPrevented).toBe(true);
    expect(readGlassMode(card)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(onModeChange).toHaveBeenCalledWith("fallback");
    expect((screen.getByLabelText("Mood prompt") as HTMLInputElement).value).toBe(
      "Rainy Sunday synth pop",
    );
  });

  it("CA-1: renders deterministic fallback markup during SSR renderToString", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const html = renderToString(
      <GlassCard as="section" aria-label="SSR card" elevated>
        <p>Hydration safe card</p>
      </GlassCard>,
    );

    expect(html).toContain('data-glass-mode="fallback"');
    expect(html).not.toContain("data-glass-canvas");
    expect(html).toContain("Hydration safe card");
  });
});

describe("GlassButton", () => {
  it.each(["fallback", "webgl"] as const)(
    "CA-4: exposes semantic button with type='button' and handles click, Enter, and Space in %s mode",
    async (expectedMode) => {
      const user = userEvent.setup();
      installMatchMediaMock(false);
      if (expectedMode === "webgl") {
        enableWebGL2Mock();
      } else {
        disableWebGL2Mock();
      }

      const onClick = vi.fn();
      const { container } = render(<GlassButton onClick={onClick}>Close dialog</GlassButton>);

      const button = screen.getByRole("button", { name: "Close dialog" });
      expect(button.getAttribute("type")).toBe("button");
      expect(readGlassMode(button)).toBe(expectedMode);

      const canvas = findGlassCanvas(container);
      if (expectedMode === "webgl") {
        expect(canvas).not.toBeNull();
        expect(canvas?.getAttribute("aria-hidden")).toBe("true");
      } else {
        expect(canvas).toBeNull();
      }

      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);

      button.focus();
      expect(document.activeElement).toBe(button);

      await user.keyboard("{Enter}");
      expect(onClick).toHaveBeenCalledTimes(2);

      await user.keyboard(" ");
      expect(onClick).toHaveBeenCalledTimes(3);
    },
  );

  it("CA-4: supports keyboard focus via Tab and forwards explicit type attribute", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    disableWebGL2Mock();

    render(
      <form>
        <GlassButton type="submit">Apply filter</GlassButton>
      </form>,
    );

    const button = screen.getByRole("button", { name: "Apply filter" });
    expect(button.getAttribute("type")).toBe("submit");

    await user.tab();
    expect(document.activeElement).toBe(button);
  });

  it("CA-4: blocks clicks and keyboard activation when disabled", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const onClick = vi.fn();
    render(
      <GlassButton disabled onClick={onClick}>
        Unavailable action
      </GlassButton>,
    );

    const button = screen.getByRole("button", { name: "Unavailable action" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    await user.click(button);
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: " " });

    expect(onClick).not.toHaveBeenCalled();
  });

  it("CA-3: uses fallback mode without canvas when forceFallback is true or reduced motion is active", () => {
    const media = installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container, rerender } = render(<GlassButton forceFallback>Retry</GlassButton>);

    expect(readGlassMode(screen.getByRole("button", { name: "Retry" }))).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();

    rerender(<GlassButton>Retry</GlassButton>);
    expect(readGlassMode(screen.getByRole("button", { name: "Retry" }))).toBe("webgl");

    act(() => {
      media.setMatches(true);
    });

    expect(readGlassMode(screen.getByRole("button", { name: "Retry" }))).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
  });

  it("CA-5: accepts documented size and variant props and custom localized labels", () => {
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const sizes: GlassButtonSize[] = ["sm", "md", "lg", "icon"];
    const variants: GlassButtonVariant[] = ["default", "subtle"];

    for (const size of sizes) {
      for (const variant of variants) {
        const label = `Acción ${size} ${variant}`;
        render(
          <GlassButton size={size} variant={variant} aria-label={label}>
            {size === "icon" ? "×" : label}
          </GlassButton>,
        );
        expect(screen.getByRole("button", { name: label })).toBeTruthy();
        cleanup();
      }
    }
  });

  it("CA-3: degrades to fallback on webglcontextlost with preventDefault and preserves interaction", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const onClick = vi.fn();
    const { container } = render(<GlassButton onClick={onClick}>Save playlist</GlassButton>);

    const button = screen.getByRole("button", { name: "Save playlist" });
    expect(readGlassMode(button)).toBe("webgl");

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();

    const contextLostEvent = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      fireEvent(canvas as HTMLCanvasElement, contextLostEvent);
    });

    expect(contextLostEvent.defaultPrevented).toBe(true);
    expect(readGlassMode(button)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(screen.getByRole("button", { name: "Save playlist" })).toBe(button);

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    button.focus();
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("CA-1: renders deterministic fallback markup during SSR renderToString", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const html = renderToString(<GlassButton>Save playlist</GlassButton>);

    expect(html).toContain('data-glass-mode="fallback"');
    expect(html).not.toContain("data-glass-canvas");
    expect(html).toContain("Save playlist");
  });
});

describe("GlassActionButton", () => {
  it.each(["fallback", "webgl"] as const)(
    "CA-4: triggers onClick on click, Enter, and Space when idle in %s mode",
    async (expectedMode) => {
      const user = userEvent.setup();
      installMatchMediaMock(false);
      if (expectedMode === "webgl") {
        enableWebGL2Mock();
      } else {
        disableWebGL2Mock();
      }

      const onClick = vi.fn();
      const { container } = render(
        <GlassActionButton
          onClick={onClick}
          icon={<span data-testid="action-icon" aria-hidden="true" />}
          loadingLabel="Generating..."
        >
          Generate playlist
        </GlassActionButton>,
      );

      const button = screen.getByRole("button", { name: "Generate playlist" });
      expect(button.getAttribute("type")).toBe("button");
      expect(button.getAttribute("aria-busy")).not.toBe("true");
      expect(readGlassMode(button)).toBe(expectedMode);
      expect(screen.getByTestId("action-icon")).toBeTruthy();
      expect(screen.queryByText("Generating...")).toBeNull();

      const canvas = findGlassCanvas(container);
      if (expectedMode === "webgl") {
        expect(canvas).not.toBeNull();
        expect(canvas?.getAttribute("aria-hidden")).toBe("true");
      } else {
        expect(canvas).toBeNull();
      }

      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);

      button.focus();
      await user.keyboard("{Enter}");
      expect(onClick).toHaveBeenCalledTimes(2);

      await user.keyboard(" ");
      expect(onClick).toHaveBeenCalledTimes(3);
    },
  );

  it.each(["fallback", "webgl"] as const)(
    "CA-4: sets aria-busy='true', blocks duplicate clicks, and renders loadingLabel when loading in %s mode",
    async (expectedMode) => {
      const user = userEvent.setup();
      installMatchMediaMock(false);
      if (expectedMode === "webgl") {
        enableWebGL2Mock();
      } else {
        disableWebGL2Mock();
      }

      const onClick = vi.fn();
      const { container } = render(
        <GlassActionButton loading loadingLabel="Generating..." onClick={onClick}>
          Generate playlist
        </GlassActionButton>,
      );

      const button = screen.getByRole("button");
      expect(button.getAttribute("aria-busy")).toBe("true");
      expect(readGlassMode(button)).toBe(expectedMode);
      expect(screen.getByText("Generating...")).toBeTruthy();

      const canvas = findGlassCanvas(container);
      if (expectedMode === "webgl") {
        expect(canvas).not.toBeNull();
        expect(canvas?.getAttribute("aria-hidden")).toBe("true");
      } else {
        expect(canvas).toBeNull();
      }

      await user.click(button);
      await user.click(button);
      fireEvent.click(button);
      fireEvent.keyDown(button, { key: "Enter" });
      fireEvent.keyDown(button, { key: " " });

      expect(onClick).not.toHaveBeenCalled();
    },
  );

  it("CA-4: keeps loading state accessible without loadingLabel and blocks onClick when disabled", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    disableWebGL2Mock();

    const onClick = vi.fn();
    const { rerender } = render(
      <GlassActionButton loading onClick={onClick}>
        Generar playlist
      </GlassActionButton>,
    );

    const loadingButton = screen.getByRole("button", { name: "Generar playlist" });
    expect(loadingButton.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(loadingButton);
    expect(onClick).not.toHaveBeenCalled();

    rerender(
      <GlassActionButton disabled onClick={onClick}>
        Generar playlist
      </GlassActionButton>,
    );

    const disabledButton = screen.getByRole("button", {
      name: "Generar playlist",
    }) as HTMLButtonElement;
    expect(disabledButton.disabled).toBe(true);
    expect(disabledButton.getAttribute("aria-busy")).not.toBe("true");
    await user.click(disabledButton);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("CA-3: stays in fallback mode without canvas when forceFallback is true", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const { container } = render(
      <GlassActionButton forceFallback>Generate playlist</GlassActionButton>,
    );

    const button = screen.getByRole("button", { name: "Generate playlist" });
    expect(readGlassMode(button)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
  });

  it("CA-3: degrades to fallback on webglcontextlost with preventDefault and preserves content and interaction", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const onClick = vi.fn();
    const { container } = render(
      <GlassActionButton
        onClick={onClick}
        icon={<span data-testid="action-icon" aria-hidden="true" />}
      >
        Generate playlist
      </GlassActionButton>,
    );

    const button = screen.getByRole("button", { name: "Generate playlist" });
    expect(readGlassMode(button)).toBe("webgl");

    const canvas = findGlassCanvas(container);
    expect(canvas).not.toBeNull();

    const contextLostEvent = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      fireEvent(canvas as HTMLCanvasElement, contextLostEvent);
    });

    expect(contextLostEvent.defaultPrevented).toBe(true);
    expect(readGlassMode(button)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(screen.getByRole("button", { name: "Generate playlist" })).toBe(button);
    expect(screen.getByTestId("action-icon")).toBeTruthy();

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    button.focus();
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it.each(["fallback", "webgl"] as const)(
    "CA-1: transitions between idle and loading in %s mode updating data-loading, aria-busy, aria-disabled, loadingLabel, and blocking interaction",
    async (expectedMode) => {
      const user = userEvent.setup();
      installMatchMediaMock(false);
      if (expectedMode === "webgl") {
        enableWebGL2Mock();
      } else {
        disableWebGL2Mock();
      }

      const onClick = vi.fn();
      const { rerender } = render(
        <GlassActionButton
          loading={false}
          loadingLabel="Generating..."
          icon={<span data-testid="action-icon" aria-hidden="true" />}
          onClick={onClick}
        >
          Generate playlist
        </GlassActionButton>,
      );

      const idleButton = screen.getByRole("button", { name: "Generate playlist" });
      expect(readGlassMode(idleButton)).toBe(expectedMode);
      expect(idleButton.getAttribute("data-loading")).toBeNull();
      expect(idleButton.getAttribute("aria-busy")).not.toBe("true");
      expect(idleButton.getAttribute("aria-disabled")).not.toBe("true");
      expect(screen.getByTestId("action-icon")).toBeTruthy();

      await user.click(idleButton);
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(
        <GlassActionButton
          loading
          loadingLabel="Generating..."
          icon={<span data-testid="action-icon" aria-hidden="true" />}
          onClick={onClick}
        >
          Generate playlist
        </GlassActionButton>,
      );

      const loadingButton = screen.getByRole("button");
      expect(loadingButton.getAttribute("data-loading")).toBe("true");
      expect(loadingButton.getAttribute("aria-busy")).toBe("true");
      expect(loadingButton.getAttribute("aria-disabled")).toBe("true");

      await waitFor(() => {
        expect(screen.getByText("Generating...")).toBeTruthy();
        expect(screen.queryByTestId("action-icon")).toBeNull();
      });

      await user.click(loadingButton);
      loadingButton.focus();
      await user.keyboard("{Enter}");
      await user.keyboard(" ");
      fireEvent.keyDown(loadingButton, { key: "Enter" });
      fireEvent.keyDown(loadingButton, { key: " " });
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(
        <GlassActionButton
          loading={false}
          loadingLabel="Generating..."
          icon={<span data-testid="action-icon" aria-hidden="true" />}
          onClick={onClick}
        >
          Generate playlist
        </GlassActionButton>,
      );

      const restoredButton = screen.getByRole("button", { name: "Generate playlist" });
      expect(restoredButton.getAttribute("data-loading")).toBeNull();
      expect(restoredButton.getAttribute("aria-busy")).not.toBe("true");
      expect(restoredButton.getAttribute("aria-disabled")).not.toBe("true");

      await waitFor(() => {
        expect(screen.getByTestId("action-icon")).toBeTruthy();
        expect(screen.queryByText("Generating...")).toBeNull();
      });

      await user.click(restoredButton);
      expect(onClick).toHaveBeenCalledTimes(2);
      restoredButton.focus();
      await user.keyboard("{Enter}");
      expect(onClick).toHaveBeenCalledTimes(3);
    },
  );

  it("CA-4: transitions cleanly between idle and loading under prefers-reduced-motion: reduce", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(true);
    enableWebGL2Mock();

    const onClick = vi.fn();
    const { container, rerender } = render(
      <GlassActionButton
        loading={false}
        loadingLabel="Generating..."
        icon={<span data-testid="action-icon" aria-hidden="true" />}
        onClick={onClick}
      >
        Generate playlist
      </GlassActionButton>,
    );

    const idleButton = screen.getByRole("button", { name: "Generate playlist" });
    expect(readGlassMode(idleButton)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(idleButton.getAttribute("data-loading")).toBeNull();
    expect(idleButton.getAttribute("aria-busy")).not.toBe("true");

    await user.click(idleButton);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <GlassActionButton
        loading
        loadingLabel="Generating..."
        icon={<span data-testid="action-icon" aria-hidden="true" />}
        onClick={onClick}
      >
        Generate playlist
      </GlassActionButton>,
    );

    const loadingButton = screen.getByRole("button");
    expect(readGlassMode(loadingButton)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(loadingButton.getAttribute("data-loading")).toBe("true");
    expect(loadingButton.getAttribute("aria-busy")).toBe("true");
    expect(loadingButton.getAttribute("aria-disabled")).toBe("true");

    await waitFor(() => {
      expect(screen.getByText("Generating...")).toBeTruthy();
      expect(screen.queryByTestId("action-icon")).toBeNull();
    });

    await user.click(loadingButton);
    loadingButton.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <GlassActionButton
        loading={false}
        loadingLabel="Generating..."
        icon={<span data-testid="action-icon" aria-hidden="true" />}
        onClick={onClick}
      >
        Generate playlist
      </GlassActionButton>,
    );

    const restoredButton = screen.getByRole("button", { name: "Generate playlist" });
    expect(restoredButton.getAttribute("data-loading")).toBeNull();
    expect(restoredButton.getAttribute("aria-busy")).not.toBe("true");
    expect(restoredButton.getAttribute("aria-disabled")).not.toBe("true");

    await waitFor(() => {
      expect(screen.getByTestId("action-icon")).toBeTruthy();
    });

    await user.click(restoredButton);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("CA-4: preserves loading ARIA contract and blocks clicks when prefers-reduced-motion toggles dynamically", async () => {
    const user = userEvent.setup();
    const media = installMatchMediaMock(false);
    enableWebGL2Mock();

    const onClick = vi.fn();
    const { container } = render(
      <GlassActionButton loading loadingLabel="Generating..." onClick={onClick}>
        Generate playlist
      </GlassActionButton>,
    );

    const button = screen.getByRole("button");
    expect(readGlassMode(button)).toBe("webgl");
    expect(button.getAttribute("data-loading")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("Generating...")).toBeTruthy();

    act(() => {
      media.setMatches(true);
    });

    expect(readGlassMode(button)).toBe("fallback");
    expect(findGlassCanvas(container)).toBeNull();
    expect(button.getAttribute("data-loading")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("Generating...")).toBeTruthy();

    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).not.toHaveBeenCalled();

    act(() => {
      media.setMatches(false);
    });

    expect(button.getAttribute("data-loading")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("CA-1: renders deterministic fallback markup during SSR renderToString", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    const html = renderToString(<GlassActionButton>Generate playlist</GlassActionButton>);

    expect(html).toContain('data-glass-mode="fallback"');
    expect(html).not.toContain("data-glass-canvas");
    expect(html).toContain("Generate playlist");
  });
});
