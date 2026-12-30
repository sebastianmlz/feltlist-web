import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";

import { WrappedLoadingAura } from "./wrapped-loading-aura";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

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

function getAuraRoot(container: HTMLElement): HTMLElement {
  const root = container.querySelector<HTMLElement>("[data-wrapped-loading]");
  expect(root).not.toBeNull();
  return root as HTMLElement;
}

function getOutsideChildNodes(aura: HTMLElement, childBoundary: HTMLElement): Element[] {
  return Array.from(aura.querySelectorAll("*")).filter(
    (el) => el !== childBoundary && !childBoundary.contains(el) && !el.contains(childBoundary),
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

describe("WrappedLoadingAura", () => {
  it("CA-1: renders idle state when active is false and preserves interactive children", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    const onGenerate = vi.fn();

    const { container } = render(
      <WrappedLoadingAura active={false}>
        <section aria-label="Composer surface">
          <label htmlFor="aura-prompt">Mood prompt</label>
          <input id="aura-prompt" type="text" defaultValue="" />
          <button type="button" onClick={onGenerate}>
            Generate
          </button>
        </section>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");

    const input = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    await user.type(input, "Midnight drive synth");
    expect(input.value).toBe("Midnight drive synth");

    await user.click(screen.getByRole("button", { name: "Generate" }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("CA-1: activates Wrapped aura when active is true, hides decorative layers from AT, and keeps children interactive", async () => {
    const user = userEvent.setup();
    installMatchMediaMock(false);
    const onCancel = vi.fn();

    const { container } = render(
      <WrappedLoadingAura active>
        <section aria-label="Composer surface" data-testid="composer-child">
          <label htmlFor="aura-prompt-active">Mood prompt</label>
          <input id="aura-prompt-active" type="text" defaultValue="Rainy Sunday" />
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        </section>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    const childBoundary = screen.getByTestId("composer-child");
    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");

    const outsideNodes = getOutsideChildNodes(aura, childBoundary);
    const ariaHiddenLayers = outsideNodes.filter((el) => el.getAttribute("aria-hidden") === "true");
    expect(ariaHiddenLayers.length).toBeGreaterThan(0);

    for (const el of outsideNodes) {
      const tag = el.tagName.toLowerCase();
      const isGraphic = tag === "svg" || tag === "canvas";
      const hasDirectText = Array.from(el.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0,
      );
      if (isGraphic || hasDirectText) {
        expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
      }
    }

    expect(within(aura).getAllByRole("button")).toHaveLength(1);
    expect(within(aura).getAllByRole("textbox")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("CA-1: transitions between idle and active without remounting children or losing state and focus", () => {
    installMatchMediaMock(false);

    const { container, rerender } = render(
      <WrappedLoadingAura active={false}>
        <section aria-label="Composer surface">
          <label htmlFor="stateful-prompt">Mood prompt</label>
          <input id="stateful-prompt" type="text" defaultValue="" />
        </section>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    const input = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Warm sunset indie" } });
    input.focus();

    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(document.activeElement).toBe(input);

    rerender(
      <WrappedLoadingAura active>
        <section aria-label="Composer surface">
          <label htmlFor="stateful-prompt">Mood prompt</label>
          <input id="stateful-prompt" type="text" defaultValue="" />
        </section>
      </WrappedLoadingAura>,
    );

    expect(getAuraRoot(container).getAttribute("data-wrapped-loading")).toBe("active");
    expect(screen.getByLabelText("Mood prompt")).toBe(input);
    expect(input.value).toBe("Warm sunset indie");
    expect(document.activeElement).toBe(input);

    rerender(
      <WrappedLoadingAura active={false}>
        <section aria-label="Composer surface">
          <label htmlFor="stateful-prompt">Mood prompt</label>
          <input id="stateful-prompt" type="text" defaultValue="" />
        </section>
      </WrappedLoadingAura>,
    );

    expect(getAuraRoot(container).getAttribute("data-wrapped-loading")).toBe("idle");
    expect(screen.getByLabelText("Mood prompt")).toBe(input);
    expect(input.value).toBe("Warm sunset indie");
    expect(document.activeElement).toBe(input);
  });

  it("CA-4: exposes data-motion-mode='reduced' when prefers-reduced-motion: reduce is active at mount", () => {
    installMatchMediaMock(true);

    const { container } = render(
      <WrappedLoadingAura active>
        <section aria-label="Composer surface" data-testid="reduced-child">
          <button type="button">Cancel</button>
        </section>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    const childBoundary = screen.getByTestId("reduced-child");
    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("reduced");

    const outsideNodes = getOutsideChildNodes(aura, childBoundary);
    for (const el of outsideNodes) {
      const tag = el.tagName.toLowerCase();
      if (tag === "svg" || tag === "canvas") {
        expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
      }
    }

    expect(within(aura).getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("CA-4: updates data-motion-mode dynamically when prefers-reduced-motion changes while active", () => {
    const media = installMatchMediaMock(false);

    const { container } = render(
      <WrappedLoadingAura active>
        <section aria-label="Composer surface">
          <label htmlFor="motion-prompt">Mood prompt</label>
          <input id="motion-prompt" type="text" defaultValue="Focus flow" />
        </section>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    const input = screen.getByLabelText("Mood prompt") as HTMLInputElement;
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");

    act(() => {
      media.setMatches(true);
    });

    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("reduced");
    expect(screen.getByLabelText("Mood prompt")).toBe(input);
    expect(input.value).toBe("Focus flow");

    act(() => {
      media.setMatches(false);
    });

    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");
    expect(input.value).toBe("Focus flow");
  });

  it("CA-1: forwards optional className to the aura wrapper element", () => {
    installMatchMediaMock(false);

    const { container } = render(
      <WrappedLoadingAura active={false} className="custom-aura-slot">
        <p>Composer content</p>
      </WrappedLoadingAura>,
    );

    const aura = getAuraRoot(container);
    expect(aura.classList.contains("custom-aura-slot")).toBe(true);
    expect(screen.getByText("Composer content")).toBeTruthy();
  });

  it("CA-4: renders deterministic SSR markup with renderToString", () => {
    installMatchMediaMock(true);

    const idleHtml = renderToString(
      <WrappedLoadingAura active={false}>
        <p>SSR idle composer</p>
      </WrappedLoadingAura>,
    );
    expect(idleHtml).toContain('data-wrapped-loading="idle"');
    expect(idleHtml).toContain('data-motion-mode="animated"');
    expect(idleHtml).toContain("SSR idle composer");

    const activeHtml = renderToString(
      <WrappedLoadingAura active>
        <p>SSR active composer</p>
      </WrappedLoadingAura>,
    );
    expect(activeHtml).toContain('data-wrapped-loading="active"');
    expect(activeHtml).toContain('data-motion-mode="animated"');
    expect(activeHtml).toContain("SSR active composer");
  });
});
