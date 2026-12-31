import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";

import { GlassModal as ReexportedGlassModal, type GlassModalProps } from "./glass";
import { GlassModal } from "./glass-modal";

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

function installMatchMediaMock(initialReducedMotion: boolean) {
  let reducedMotionMatches = initialReducedMotion;
  const reducedMotionListeners = new Set<MediaChangeListener>();

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => {
      const isReducedMotion = query === REDUCED_MOTION_QUERY;
      return {
        get matches() {
          return isReducedMotion ? reducedMotionMatches : false;
        },
        media: query,
        onchange: null,
        addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
          if (isReducedMotion && type === "change" && typeof listener === "function") {
            reducedMotionListeners.add(listener as MediaChangeListener);
          }
        }),
        removeEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
          if (isReducedMotion && type === "change" && typeof listener === "function") {
            reducedMotionListeners.delete(listener as MediaChangeListener);
          }
        }),
        addListener: vi.fn((listener: MediaChangeListener) => {
          if (isReducedMotion) {
            reducedMotionListeners.add(listener);
          }
        }),
        removeListener: vi.fn((listener: MediaChangeListener) => {
          if (isReducedMotion) {
            reducedMotionListeners.delete(listener);
          }
        }),
        dispatchEvent: vi.fn(() => true),
      } as unknown as MediaQueryList;
    }),
  });

  return {
    setMatches(next: boolean) {
      reducedMotionMatches = next;
      const event = { matches: next, media: REDUCED_MOTION_QUERY } as MediaQueryListEvent;
      for (const listener of Array.from(reducedMotionListeners)) {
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
    element.querySelector("[data-glass-mode]")?.getAttribute("data-glass-mode") ??
    element.closest("[data-glass-mode]")?.getAttribute("data-glass-mode") ??
    null
  );
}

function findBackdropElement(): HTMLElement {
  const presentationNodes = screen.getAllByRole("presentation");
  const backdrop =
    presentationNodes.find((node) => !node.hasAttribute("data-base-ui-inert")) ??
    presentationNodes[0];

  if (!backdrop) {
    throw new Error("Expected dialog backdrop element with role='presentation'");
  }
  return backdrop;
}

function resolveReferencedText(ids: string | null): string {
  if (!ids) return "";
  return ids
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim();
}

function renderControlledModal(
  overrides: Partial<Omit<GlassModalProps, "open" | "onOpenChange">> & {
    initialOpen?: boolean;
    useFinalFocusRef?: boolean;
    useInitialFocusRef?: boolean;
    onOpenChangeSpy?: (open: boolean) => void;
  } = {},
) {
  const {
    initialOpen = false,
    useFinalFocusRef = false,
    useInitialFocusRef = false,
    onOpenChangeSpy,
    title = "Late Night Synth",
    description = "Warm analog grooves for driving home.",
    closeLabel = "Close playlist",
    children,
    ...rest
  } = overrides;

  function Harness() {
    const [open, setOpen] = useState(initialOpen);
    const finalFocusRef = useRef<HTMLButtonElement | null>(null);
    const initialFocusRef = useRef<HTMLButtonElement | null>(null);

    return (
      <div>
        <button type="button" onClick={() => setOpen(true)}>
          Open modal
        </button>
        <button type="button" ref={finalFocusRef}>
          Return target
        </button>
        <button type="button">Background action</button>

        <GlassModal
          {...rest}
          open={open}
          onOpenChange={(nextOpen) => {
            onOpenChangeSpy?.(nextOpen);
            setOpen(nextOpen);
          }}
          title={title}
          description={description}
          closeLabel={closeLabel}
          initialFocus={useInitialFocusRef ? initialFocusRef : rest.initialFocus}
          finalFocus={useFinalFocusRef ? finalFocusRef : rest.finalFocus}
        >
          {children ?? (
            <div>
              <p>Track list content</p>
              <button type="button" ref={initialFocusRef}>
                First playable track
              </button>
            </div>
          )}
        </GlassModal>
      </div>
    );
  }

  return render(<Harness />);
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  resetGlassCapabilitiesCache();
  installMatchMediaMock(false);
  disableWebGL2Mock();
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

describe("GlassModal", () => {
  it("CA-1: re-exports GlassModal and GlassModalProps from glass barrel", () => {
    expect(ReexportedGlassModal).toBe(GlassModal);

    const props: GlassModalProps = {
      open: false,
      onOpenChange: vi.fn(),
      title: "Evening Focus",
      closeLabel: "Close playlist",
      children: <p>Content</p>,
    };

    expect(props.open).toBe(false);
  });

  it("CA-1 / CA-2: renders no dialog when open is false", () => {
    render(
      <GlassModal
        open={false}
        onOpenChange={vi.fn()}
        title="Midnight Drive"
        description="Moody synth waves"
        closeLabel="Close playlist"
      >
        <p>Hidden playlist tracks</p>
      </GlassModal>,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("Hidden playlist tracks")).toBeNull();
  });

  it("CA-1 / CA-2: renders dialog with aria-modal, aria-labelledby, and aria-describedby when open is true", () => {
    render(
      <GlassModal
        open
        onOpenChange={vi.fn()}
        title="Midnight Drive"
        description="Slow synth waves after rain"
        closeLabel="Close playlist"
      >
        <p>Track 1</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Midnight Drive" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(resolveReferencedText(labelledBy)).toContain("Midnight Drive");

    const describedBy = dialog.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(resolveReferencedText(describedBy)).toContain("Slow synth waves after rain");
  });

  it("CA-2: omits aria-describedby when description is not provided", () => {
    render(
      <GlassModal open onOpenChange={vi.fn()} title="Untitled Mood" closeLabel="Close playlist">
        <p>Track 1</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Untitled Mood" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-describedby")).toBeNull();
  });

  it("CA-1: calls onOpenChange(false) when close button is clicked", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <GlassModal
        open
        onOpenChange={onOpenChange}
        title="Sunday Coffee"
        closeLabel="Close playlist"
      >
        <p>Track list</p>
      </GlassModal>,
    );

    await user.click(screen.getByRole("button", { name: "Close playlist" }));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });

  it("CA-1: calls onOpenChange(false) when Escape is pressed", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <GlassModal
        open
        onOpenChange={onOpenChange}
        title="Sunday Coffee"
        closeLabel="Close playlist"
      >
        <p>Track list</p>
      </GlassModal>,
    );

    await screen.findByRole("dialog", { name: "Sunday Coffee" });
    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });

  it("CA-1: calls onOpenChange(false) when backdrop is clicked and stays open on inner click", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <GlassModal
        open
        onOpenChange={onOpenChange}
        title="Sunday Coffee"
        closeLabel="Close playlist"
      >
        <p>Inner track item</p>
      </GlassModal>,
    );

    await screen.findByRole("dialog", { name: "Sunday Coffee" });

    await user.click(screen.getByText("Inner track item"));
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.click(findBackdropElement());

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
  });

  it("CA-1 / CA-3: renders header, body region, and omits footer slot when footer is not provided", () => {
    render(
      <GlassModal
        open
        onOpenChange={vi.fn()}
        title="Focus Beats"
        description="Deep instrumental groove"
        closeLabel="Close playlist"
        header={<div>Custom summary badge</div>}
        headerRegionLabel="Playlist summary"
        bodyRegionLabel="Playlist tracks"
        footerRegionLabel="Preview player"
      >
        <p>Track Alpha</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Focus Beats" });
    expect(resolveReferencedText(dialog.getAttribute("aria-labelledby"))).toContain("Focus Beats");
    expect(resolveReferencedText(dialog.getAttribute("aria-describedby"))).toContain(
      "Deep instrumental groove",
    );

    const headerRegion = screen.getByRole("region", { name: "Playlist summary" });
    expect(headerRegion.textContent).toContain("Custom summary badge");

    const bodyRegion = screen.getByRole("region", { name: "Playlist tracks" });
    expect(bodyRegion.textContent).toContain("Track Alpha");

    expect(screen.queryByRole("region", { name: "Preview player" })).toBeNull();
  });

  it("CA-1 / CA-3: renders footer region when footer slot is provided", () => {
    render(
      <GlassModal
        open
        onOpenChange={vi.fn()}
        title="Focus Beats"
        closeLabel="Close playlist"
        bodyRegionLabel="Playlist tracks"
        footerRegionLabel="Preview player"
        footer={<button type="button">Pause preview</button>}
      >
        <p>Track Alpha</p>
      </GlassModal>,
    );

    const bodyRegion = screen.getByRole("region", { name: "Playlist tracks" });
    expect(bodyRegion.textContent).toContain("Track Alpha");

    const footerRegion = screen.getByRole("region", { name: "Preview player" });
    expect(footerRegion.contains(screen.getByRole("button", { name: "Pause preview" }))).toBe(true);
  });

  it("CA-2: moves focus into dialog on open, hides background controls, and restores focus to trigger on close", async () => {
    const user = userEvent.setup();
    renderControlledModal();

    const trigger = screen.getByRole("button", { name: "Open modal" });
    await user.click(trigger);

    const dialog = await screen.findByRole("dialog", { name: "Late Night Synth" });
    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    expect(screen.queryByRole("button", { name: "Background action" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Close playlist" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
    expect(screen.getByRole("button", { name: "Background action" })).toBeTruthy();
  });

  it("CA-2: restores focus to trigger when closed via Escape", async () => {
    const user = userEvent.setup();
    renderControlledModal();

    const trigger = screen.getByRole("button", { name: "Open modal" });
    await user.click(trigger);

    await screen.findByRole("dialog", { name: "Late Night Synth" });
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("CA-2: respects initialFocus and finalFocus targets", async () => {
    const user = userEvent.setup();
    renderControlledModal({ useInitialFocusRef: true, useFinalFocusRef: true });

    const trigger = screen.getByRole("button", { name: "Open modal" });
    const returnTarget = screen.getByRole("button", { name: "Return target" });
    await user.click(trigger);

    await screen.findByRole("dialog", { name: "Late Night Synth" });
    const firstTrack = screen.getByRole("button", { name: "First playable track" });
    await waitFor(() => {
      expect(document.activeElement).toBe(firstTrack);
    });

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(returnTarget);
    });
  });

  it("CA-4: degrades to fallback mode when WebGL2 is unavailable", () => {
    installMatchMediaMock(false);
    disableWebGL2Mock();

    render(
      <GlassModal open onOpenChange={vi.fn()} title="Fallback Dialog" closeLabel="Close playlist">
        <p>Track list</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Fallback Dialog" });
    expect(readGlassMode(dialog)).toBe("fallback");
    expect(dialog.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
  });

  it("CA-4: activates webgl mode when WebGL2 is available and reduced motion is inactive", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    render(
      <GlassModal open onOpenChange={vi.fn()} title="WebGL Dialog" closeLabel="Close playlist">
        <p>Track list</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "WebGL Dialog" });
    expect(readGlassMode(dialog)).toBe("webgl");

    const canvas = dialog.querySelector("canvas[data-glass-canvas='true']");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
  });

  it("CA-4: stays in fallback mode when forceFallback is true even with WebGL2 available", () => {
    installMatchMediaMock(false);
    enableWebGL2Mock();

    render(
      <GlassModal
        open
        onOpenChange={vi.fn()}
        title="Forced Fallback Dialog"
        closeLabel="Close playlist"
        forceFallback
      >
        <p>Track list</p>
      </GlassModal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Forced Fallback Dialog" });
    expect(readGlassMode(dialog)).toBe("fallback");
    expect(dialog.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
  });

  it("CA-4: stays in fallback mode when prefers-reduced-motion is reduce and degrades dynamically", () => {
    const media = installMatchMediaMock(true);
    enableWebGL2Mock();

    const { rerender } = render(
      <GlassModal open onOpenChange={vi.fn()} title="Reduced Motion Dialog" closeLabel="Close">
        <p>Calm dialog content</p>
      </GlassModal>,
    );

    const initialDialog = screen.getByRole("dialog", { name: "Reduced Motion Dialog" });
    expect(readGlassMode(initialDialog)).toBe("fallback");
    expect(initialDialog.querySelector("canvas[data-glass-canvas='true']")).toBeNull();

    act(() => {
      media.setMatches(false);
    });
    rerender(
      <GlassModal open onOpenChange={vi.fn()} title="Reduced Motion Dialog" closeLabel="Close">
        <p>Calm dialog content</p>
      </GlassModal>,
    );

    const activeDialog = screen.getByRole("dialog", { name: "Reduced Motion Dialog" });
    expect(readGlassMode(activeDialog)).toBe("webgl");

    act(() => {
      media.setMatches(true);
    });

    expect(readGlassMode(activeDialog)).toBe("fallback");
    expect(activeDialog.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
    expect(screen.getByText("Calm dialog content")).toBeTruthy();
  });

  it("CA-4: unmounts dialog cleanly on close when prefers-reduced-motion is active", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(true);
    enableWebGL2Mock();

    renderControlledModal();

    await user.click(screen.getByRole("button", { name: "Open modal" }));
    await screen.findByRole("dialog", { name: "Late Night Synth" });

    await user.click(screen.getByRole("button", { name: "Close playlist" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
