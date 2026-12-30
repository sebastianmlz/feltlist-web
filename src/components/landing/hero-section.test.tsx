import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LOCALE, LanguageProvider, dictionaries, useI18n } from "@/lib/i18n";

import { HeroSection, type HeroSectionProps } from "./hero-section";

const EN_HERO = {
  eyebrow: "Mood-to-playlist studio",
  headline: "Turn a mood into a real playlist",
  composerSlotLabel: "Prompt composer",
  stageSlotLabel: "Featured album covers",
} as const;

const ES_HERO = {
  eyebrow: "Estudio de playlists por estado de ánimo",
  headline: "Convierte tu estado de ánimo en una playlist real",
  composerSlotLabel: "Compositor de prompt",
  stageSlotLabel: "Portadas destacadas",
} as const;

function HeroWithLanguageControls(props: HeroSectionProps = {}) {
  const { setLocale } = useI18n();

  return (
    <>
      <button type="button" onClick={() => setLocale("en")}>
        Switch locale to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch locale to ES
      </button>
      <HeroSection {...props} />
    </>
  );
}

function renderHero(props: HeroSectionProps = {}) {
  return render(
    <LanguageProvider>
      <HeroSection {...props} />
    </LanguageProvider>,
  );
}

function renderHeroWithLocaleControls(props: HeroSectionProps = {}) {
  return render(
    <LanguageProvider>
      <HeroWithLanguageControls {...props} />
    </LanguageProvider>,
  );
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

function expectNoInteractiveControls(container: HTMLElement): void {
  expect(within(container).queryAllByRole("button")).toHaveLength(0);
  expect(within(container).queryAllByRole("textbox")).toHaveLength(0);
  expect(within(container).queryAllByRole("link")).toHaveLength(0);
  expect(within(container).queryAllByRole("combobox")).toHaveLength(0);
  expect(within(container).queryAllByRole("searchbox")).toHaveLength(0);
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when storage access is unavailable in a test.
  }
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  resetDocumentAndStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
  resetDocumentAndStorage();
});

describe("HeroSection", () => {
  it("CA-1: renders a semantic hero section labelled by a single h1 with eyebrow, tagline, and optional className", () => {
    renderHero({ className: "custom-hero" });

    const heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    expect(heroRegion.tagName).toBe("SECTION");
    expect(heroRegion.classList.contains("custom-hero")).toBe(true);

    const headings = within(heroRegion).getAllByRole("heading");
    expect(headings).toHaveLength(1);
    const headline = headings[0]!;
    expect(headline.tagName).toBe("H1");
    expect(headline.textContent).toBe(EN_HERO.headline);
    expect(headline.id.length).toBeGreaterThan(0);
    expect(heroRegion.getAttribute("aria-labelledby")).toBe(headline.id);

    expect(within(heroRegion).getByText(EN_HERO.eyebrow)).toBeDefined();
    expect(within(heroRegion).queryByRole("heading", { name: EN_HERO.eyebrow })).toBeNull();
    expect(within(heroRegion).getByText(dictionaries.en.home.tagline)).toBeDefined();
    expect(heroRegion.querySelector("canvas")).toBeNull();
  });

  it("CA-2: updates eyebrow, headline, tagline, and slot accessible names immediately when switching en -> es -> en", async () => {
    const user = userEvent.setup();
    renderHeroWithLocaleControls();

    const enHero = screen.getByRole("region", { name: EN_HERO.headline });
    expect(within(enHero).getByText(EN_HERO.eyebrow)).toBeDefined();
    expect(within(enHero).getByRole("heading", { level: 1 }).textContent).toBe(EN_HERO.headline);
    expect(within(enHero).getByText(dictionaries.en.home.tagline)).toBeDefined();
    expect(within(enHero).getByRole("region", { name: EN_HERO.composerSlotLabel })).toBeDefined();
    expect(within(enHero).getByRole("region", { name: EN_HERO.stageSlotLabel })).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    expect(document.documentElement.lang).toBe("es");
    const esHero = screen.getByRole("region", { name: ES_HERO.headline });
    expect(within(esHero).getByText(ES_HERO.eyebrow)).toBeDefined();
    expect(within(esHero).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(esHero).getByRole("heading", { level: 1 }).textContent).toBe(ES_HERO.headline);
    expect(within(esHero).getByText(dictionaries.es.home.tagline)).toBeDefined();
    expect(within(esHero).getByRole("region", { name: ES_HERO.composerSlotLabel })).toBeDefined();
    expect(within(esHero).getByRole("region", { name: ES_HERO.stageSlotLabel })).toBeDefined();

    expect(within(esHero).queryByText(EN_HERO.eyebrow)).toBeNull();
    expect(within(esHero).queryByText(EN_HERO.headline)).toBeNull();
    expect(within(esHero).queryByText(dictionaries.en.home.tagline)).toBeNull();
    expect(within(esHero).queryByRole("region", { name: EN_HERO.composerSlotLabel })).toBeNull();
    expect(within(esHero).queryByRole("region", { name: EN_HERO.stageSlotLabel })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));

    expect(document.documentElement.lang).toBe("en");
    const restoredHero = screen.getByRole("region", { name: EN_HERO.headline });
    expect(within(restoredHero).getByText(EN_HERO.eyebrow)).toBeDefined();
    expect(within(restoredHero).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(restoredHero).getByText(dictionaries.en.home.tagline)).toBeDefined();
    expect(
      within(restoredHero).getByRole("region", { name: EN_HERO.composerSlotLabel }),
    ).toBeDefined();
    expect(
      within(restoredHero).getByRole("region", { name: EN_HERO.stageSlotLabel }),
    ).toBeDefined();
  });

  it("CA-3: exposes distinct composer and stage regions with non-interactive default placeholders", () => {
    renderHero();

    const heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    const composerSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.composerSlotLabel,
    });
    const stageSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.stageSlotLabel,
    });

    expect(composerSlot).not.toBe(stageSlot);
    expect(composerSlot.getAttribute("data-hero-slot")).toBe("composer");
    expect(stageSlot.getAttribute("data-hero-slot")).toBe("stage");

    expectNoInteractiveControls(composerSlot);
    expectNoInteractiveControls(stageSlot);
    expectNoInteractiveControls(heroRegion);
  });

  it("CA-3: replaces default slot content cleanly when custom composer and stage nodes are passed", () => {
    renderHero({
      composer: (
        <form aria-label="Prompt form">
          <input aria-label="Mood prompt" type="text" />
          <button type="submit">Generate playlist</button>
        </form>
      ),
      stage: (
        <div role="img" aria-label="Album cover stack">
          Cover stack preview
        </div>
      ),
    });

    const heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    const composerSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.composerSlotLabel,
    });
    const stageSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.stageSlotLabel,
    });

    expect(composerSlot.getAttribute("data-hero-slot")).toBe("composer");
    expect(within(composerSlot).getByRole("textbox", { name: "Mood prompt" })).toBeDefined();
    expect(within(composerSlot).getByRole("button", { name: "Generate playlist" })).toBeDefined();

    expect(stageSlot.getAttribute("data-hero-slot")).toBe("stage");
    expect(within(stageSlot).getByRole("img", { name: "Album cover stack" })).toBeDefined();
  });

  it("CA-3: allows replacing one slot independently while keeping the other placeholder non-interactive", () => {
    const { rerender } = renderHero({
      composer: <button type="button">Injected composer action</button>,
    });

    let heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    let composerSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.composerSlotLabel,
    });
    let stageSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.stageSlotLabel,
    });

    expect(
      within(composerSlot).getByRole("button", { name: "Injected composer action" }),
    ).toBeDefined();
    expectNoInteractiveControls(stageSlot);

    rerender(
      <LanguageProvider>
        <HeroSection stage={<div role="img" aria-label="Injected album stack" />} />
      </LanguageProvider>,
    );

    heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    composerSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.composerSlotLabel,
    });
    stageSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.stageSlotLabel,
    });

    expectNoInteractiveControls(composerSlot);
    expect(within(stageSlot).getByRole("img", { name: "Injected album stack" })).toBeDefined();
  });

  it("CA-4: hides decorative icons in default placeholders from assistive tech and renders cleanly under reduced motion", () => {
    installReducedMotionMock(true);
    renderHero();

    const heroRegion = screen.getByRole("region", { name: EN_HERO.headline });
    const composerSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.composerSlotLabel,
    });
    const stageSlot = within(heroRegion).getByRole("region", {
      name: EN_HERO.stageSlotLabel,
    });

    expect(within(heroRegion).getAllByRole("heading")).toHaveLength(1);
    expect(within(heroRegion).getByText(dictionaries.en.home.tagline)).toBeDefined();

    for (const svg of [...composerSlot.querySelectorAll("svg"), ...stageSlot.querySelectorAll("svg")]) {
      expect(svg.getAttribute("aria-hidden")).toBe("true");
    }
  });
});
