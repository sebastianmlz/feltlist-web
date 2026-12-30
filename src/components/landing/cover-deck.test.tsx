import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_LOCALE,
  LanguageProvider,
  dictionaries,
  translate,
  useI18n,
  type Locale,
} from "@/lib/i18n";

import { CoverDeck, type CoverDeckProps } from "./cover-deck";
import { CURATED_COVERS, type CoverAccent, type CoverDeckItem } from "./cover-deck-data";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const EXPECTED_ACCENTS: readonly CoverAccent[] = ["blue", "coral", "green", "amber", "orange"];

function getCoverAt(items: readonly CoverDeckItem[], index: number): CoverDeckItem {
  const item = items[index];
  if (!item) {
    throw new Error(`Expected cover item at index ${index}`);
  }
  return item;
}

function getNextActionLabel(
  locale: Locale,
  item: CoverDeckItem,
  index: number,
  total: number,
): string {
  return translate(locale, "deck.nextCoverAction", {
    title: translate(locale, item.titleKey),
    position: index + 1,
    total,
  });
}

function getDeckRoot(container: HTMLElement): HTMLElement {
  const root = container.querySelector<HTMLElement>("[data-active-cover]");
  expect(root).not.toBeNull();
  return root!;
}

function getDeckHalo(container: HTMLElement): HTMLElement {
  const halo = container.querySelector<HTMLElement>('[data-deck-halo="true"]');
  expect(halo).not.toBeNull();
  return halo!;
}

function getStatusRegion(container: HTMLElement): HTMLElement {
  const status = within(container).queryByRole("status");
  if (status) {
    return status;
  }

  const liveRegion = container.querySelector<HTMLElement>('[aria-live="polite"]');
  expect(liveRegion).not.toBeNull();
  return liveRegion!;
}

function expectStatusMatchesCover(
  container: HTMLElement,
  locale: Locale,
  item: CoverDeckItem,
  index: number,
  total: number,
): void {
  const statusText = getStatusRegion(container).textContent ?? "";
  expect(statusText).toContain(translate(locale, item.titleKey));
  expect(statusText).toContain(translate(locale, item.moodKey));
  expect(statusText).toContain(String(index + 1));
  expect(statusText).toContain(String(total));
}

function getActiveCoverButton(
  locale: Locale,
  item: CoverDeckItem,
  index: number,
  total: number,
): HTMLElement {
  return screen.getByRole("button", {
    name: getNextActionLabel(locale, item, index, total),
  });
}

function CoverDeckWithLanguageControls(props: CoverDeckProps = {}) {
  const { setLocale } = useI18n();

  return (
    <>
      <button type="button" onClick={() => setLocale("en")}>
        Switch locale to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch locale to ES
      </button>
      <CoverDeck {...props} />
    </>
  );
}

function renderCoverDeck(props: CoverDeckProps = {}) {
  return render(
    <LanguageProvider>
      <CoverDeck {...props} />
    </LanguageProvider>,
  );
}

function renderCoverDeckWithLocaleControls(props: CoverDeckProps = {}) {
  return render(
    <LanguageProvider>
      <CoverDeckWithLanguageControls {...props} />
    </LanguageProvider>,
  );
}

function installReducedMotionMock(matches: boolean): void {
  const value = vi.fn((query: string) => {
    const isReducedMotionQuery =
      query.includes("prefers-reduced-motion") && query.includes("reduce");

    return {
      matches: isReducedMotionQuery ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    } as unknown as MediaQueryList;
  });

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value,
  });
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
  installReducedMotionMock(false);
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

describe("CoverDeck", () => {
  it("CA-1: renders the first cover active, cycles in a continuous loop on click, and reports onActiveChange", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn<(item: CoverDeckItem, index: number) => void>();
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);

    const { container } = renderCoverDeck({
      className: "custom-deck",
      onActiveChange,
    });

    const deckRoot = getDeckRoot(container);
    expect(deckRoot.classList.contains("custom-deck")).toBe(true);
    expect(deckRoot.getAttribute("data-active-cover")).toBe(firstCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(firstCover.accent);
    expect(deckRoot.querySelector("canvas")).toBeNull();
    expectStatusMatchesCover(deckRoot, "en", firstCover, 0, total);

    for (let step = 0; step < total; step++) {
      const currentCover = getCoverAt(CURATED_COVERS, step);
      const nextIndex = (step + 1) % total;
      const nextCover = getCoverAt(CURATED_COVERS, nextIndex);

      await user.click(getActiveCoverButton("en", currentCover, step, total));

      expect(deckRoot.getAttribute("data-active-cover")).toBe(nextCover.id);
      expect(deckRoot.getAttribute("data-active-accent")).toBe(nextCover.accent);
      expectStatusMatchesCover(deckRoot, "en", nextCover, nextIndex, total);
      expect(onActiveChange).toHaveBeenNthCalledWith(step + 1, nextCover, nextIndex);
    }

    expect(onActiveChange).toHaveBeenCalledTimes(total);
    expect(deckRoot.getAttribute("data-active-cover")).toBe(firstCover.id);
  });

  it("CA-1: retreats the active cover on previousCoverAction click including circular wrap", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn<(item: CoverDeckItem, index: number) => void>();
    const total = CURATED_COVERS.length;
    const lastIndex = total - 1;
    const secondToLastIndex = total - 2;
    const lastCover = getCoverAt(CURATED_COVERS, lastIndex);
    const secondToLastCover = getCoverAt(CURATED_COVERS, secondToLastIndex);

    const { container } = renderCoverDeck({ onActiveChange });
    const deckRoot = getDeckRoot(container);
    const previousButton = screen.getByRole("button", {
      name: dictionaries.en.deck.previousCoverAction,
    });

    await user.click(previousButton);

    expect(deckRoot.getAttribute("data-active-cover")).toBe(lastCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(lastCover.accent);
    expectStatusMatchesCover(deckRoot, "en", lastCover, lastIndex, total);
    expect(onActiveChange).toHaveBeenNthCalledWith(1, lastCover, lastIndex);

    await user.click(previousButton);

    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondToLastCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(secondToLastCover.accent);
    expectStatusMatchesCover(deckRoot, "en", secondToLastCover, secondToLastIndex, total);
    expect(onActiveChange).toHaveBeenNthCalledWith(2, secondToLastCover, secondToLastIndex);
  });

  it("CA-1: handles rapid consecutive clicks deterministically without losing covers", async () => {
    const user = userEvent.setup();
    const total = CURATED_COVERS.length;
    const clickCount = total + 2;
    const expectedIndex = clickCount % total;
    const expectedCover = getCoverAt(CURATED_COVERS, expectedIndex);

    const { container } = renderCoverDeck();
    const deckRoot = getDeckRoot(container);

    for (let step = 0; step < clickCount; step++) {
      const currentIndex = step % total;
      const currentCover = getCoverAt(CURATED_COVERS, currentIndex);
      await user.click(getActiveCoverButton("en", currentCover, currentIndex, total));
    }

    expect(deckRoot.getAttribute("data-active-cover")).toBe(expectedCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(expectedCover.accent);
    expectStatusMatchesCover(deckRoot, "en", expectedCover, expectedIndex, total);
  });

  it("CA-1 / CA-4: cycles forward with Enter, Space, ArrowRight, ArrowDown and backward with ArrowLeft and ArrowUp", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn<(item: CoverDeckItem, index: number) => void>();
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);

    const { container } = renderCoverDeck({ onActiveChange });
    const deckRoot = getDeckRoot(container);

    const activeButton = getActiveCoverButton("en", firstCover, 0, total);
    activeButton.focus();
    expect(document.activeElement).toBe(activeButton);

    const steps: ReadonlyArray<{ key: string; expectedIndex: number }> = [
      { key: "{Enter}", expectedIndex: 1 },
      { key: " ", expectedIndex: 2 },
      { key: "{ArrowRight}", expectedIndex: 3 },
      { key: "{ArrowDown}", expectedIndex: 4 },
      { key: "{ArrowRight}", expectedIndex: 0 },
      { key: "{ArrowLeft}", expectedIndex: total - 1 },
      { key: "{ArrowUp}", expectedIndex: total - 2 },
    ];

    for (const [idx, step] of steps.entries()) {
      await user.keyboard(step.key);
      const expectedCover = getCoverAt(CURATED_COVERS, step.expectedIndex);
      expect(deckRoot.getAttribute("data-active-cover")).toBe(expectedCover.id);
      expect(deckRoot.getAttribute("data-active-accent")).toBe(expectedCover.accent);
      expectStatusMatchesCover(deckRoot, "en", expectedCover, step.expectedIndex, total);
      expect(onActiveChange).toHaveBeenNthCalledWith(idx + 1, expectedCover, step.expectedIndex);
    }

    expect(onActiveChange).toHaveBeenCalledTimes(steps.length);
  });

  it("CA-2: updates data-active-accent and decorative halo data-accent for every Wrapped accent", async () => {
    const user = userEvent.setup();
    const total = CURATED_COVERS.length;
    const visitedAccents = new Set<string>();

    const { container } = renderCoverDeck();
    const deckRoot = getDeckRoot(container);
    const halo = getDeckHalo(container);

    expect(halo.getAttribute("aria-hidden")).toBe("true");

    for (let step = 0; step < total; step++) {
      const currentCover = getCoverAt(CURATED_COVERS, step);
      expect(deckRoot.getAttribute("data-active-accent")).toBe(currentCover.accent);
      expect(halo.getAttribute("data-accent")).toBe(currentCover.accent);
      visitedAccents.add(halo.getAttribute("data-accent") ?? "");

      await user.click(getActiveCoverButton("en", currentCover, step, total));
    }

    const wrappedBackCover = getCoverAt(CURATED_COVERS, 0);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(wrappedBackCover.accent);
    expect(halo.getAttribute("data-accent")).toBe(wrappedBackCover.accent);
    expect(visitedAccents).toEqual(new Set(EXPECTED_ACCENTS));
  });

  it("CA-3: honors prefers-reduced-motion: reduce while keeping click and keyboard cycling functional", async () => {
    installReducedMotionMock(true);
    const user = userEvent.setup();
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);
    const secondCover = getCoverAt(CURATED_COVERS, 1);
    const lastCover = getCoverAt(CURATED_COVERS, total - 1);

    const { container } = renderCoverDeck();
    const deckRoot = getDeckRoot(container);
    const halo = getDeckHalo(container);

    expect(deckRoot.getAttribute("data-reduced-motion")).toBe("true");
    expect(deckRoot.getAttribute("data-active-cover")).toBe(firstCover.id);
    expect(halo.getAttribute("data-accent")).toBe(firstCover.accent);

    await user.click(getActiveCoverButton("en", firstCover, 0, total));
    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondCover.id);
    expect(halo.getAttribute("data-accent")).toBe(secondCover.accent);
    expectStatusMatchesCover(deckRoot, "en", secondCover, 1, total);

    const secondButton = getActiveCoverButton("en", secondCover, 1, total);
    secondButton.focus();
    await user.keyboard("{ArrowLeft}");
    await user.keyboard("{ArrowLeft}");

    expect(deckRoot.getAttribute("data-active-cover")).toBe(lastCover.id);
    expect(halo.getAttribute("data-accent")).toBe(lastCover.accent);
    expectStatusMatchesCover(deckRoot, "en", lastCover, total - 1, total);
  });

  it("CA-3: exposes data-reduced-motion='false' when prefers-reduced-motion is not active", () => {
    const { container } = renderCoverDeck();
    const deckRoot = getDeckRoot(container);

    expect(deckRoot.getAttribute("data-reduced-motion")).toBe("false");
  });

  it("CA-4: hides halo and back covers from assistive tech, keeps aria-hidden subtrees non-focusable, and adds no h1", () => {
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);

    const { container } = renderCoverDeck();
    const deckRoot = getDeckRoot(container);
    const halo = getDeckHalo(container);

    expect(within(deckRoot).queryAllByRole("heading", { level: 1 })).toHaveLength(0);
    expect(halo.getAttribute("aria-hidden")).toBe("true");

    const hiddenSubtrees = deckRoot.querySelectorAll<HTMLElement>('[aria-hidden="true"]');
    expect(hiddenSubtrees.length).toBeGreaterThan(0);
    for (const node of hiddenSubtrees) {
      expect(node.querySelectorAll(FOCUSABLE_SELECTOR)).toHaveLength(0);
    }

    for (let index = 1; index < total; index++) {
      const inactiveCover = getCoverAt(CURATED_COVERS, index);
      const inactiveTitle = translate("en", inactiveCover.titleKey);
      const inactiveActionLabel = getNextActionLabel("en", inactiveCover, index, total);

      expect(screen.queryByRole("button", { name: inactiveActionLabel })).toBeNull();

      for (const titleNode of within(deckRoot).queryAllByText(inactiveTitle)) {
        expect(titleNode.closest('[aria-hidden="true"]')).not.toBeNull();
      }
    }

    const activeButton = getActiveCoverButton("en", firstCover, 0, total);
    expect(activeButton.getAttribute("tabindex")).not.toBe("-1");
    expect(activeButton.closest('[aria-hidden="true"]')).toBeNull();
  });

  it("CA-4: updates accessible labels, status, title/mood, and hint immediately on en -> es -> en without losing active cover", async () => {
    const user = userEvent.setup();
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);
    const secondCover = getCoverAt(CURATED_COVERS, 1);

    const { container } = renderCoverDeckWithLocaleControls();
    const deckRoot = getDeckRoot(container);

    await user.click(getActiveCoverButton("en", firstCover, 0, total));
    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondCover.id);

    const enTitle = translate("en", secondCover.titleKey);
    const enMood = translate("en", secondCover.moodKey);
    const esTitle = translate("es", secondCover.titleKey);
    const esMood = translate("es", secondCover.moodKey);

    expect(getActiveCoverButton("en", secondCover, 1, total)).toBeDefined();
    expectStatusMatchesCover(deckRoot, "en", secondCover, 1, total);
    expect(within(deckRoot).getByText(dictionaries.en.deck.hint)).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    expect(document.documentElement.lang).toBe("es");
    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondCover.id);
    expect(getActiveCoverButton("es", secondCover, 1, total)).toBeDefined();
    expectStatusMatchesCover(deckRoot, "es", secondCover, 1, total);
    expect(within(deckRoot).getByText(dictionaries.es.deck.hint)).toBeDefined();

    expect(
      screen.queryByRole("button", { name: getNextActionLabel("en", secondCover, 1, total) }),
    ).toBeNull();
    expect(within(deckRoot).queryByText(dictionaries.en.deck.hint)).toBeNull();
    const esStatusText = getStatusRegion(deckRoot).textContent ?? "";
    expect(esStatusText).not.toContain(enTitle);
    expect(esStatusText).not.toContain(enMood);
    expect(esStatusText).toContain(esTitle);
    expect(esStatusText).toContain(esMood);

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));

    expect(document.documentElement.lang).toBe("en");
    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondCover.id);
    expect(getActiveCoverButton("en", secondCover, 1, total)).toBeDefined();
    expectStatusMatchesCover(deckRoot, "en", secondCover, 1, total);
    expect(within(deckRoot).getByText(dictionaries.en.deck.hint)).toBeDefined();
  });

  it("CA-1: falls back to CURATED_COVERS when items is empty", async () => {
    const user = userEvent.setup();
    const total = CURATED_COVERS.length;
    const firstCover = getCoverAt(CURATED_COVERS, 0);
    const secondCover = getCoverAt(CURATED_COVERS, 1);

    const { container } = renderCoverDeck({ items: [] });
    const deckRoot = getDeckRoot(container);

    expect(deckRoot.getAttribute("data-active-cover")).toBe(firstCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(firstCover.accent);
    expectStatusMatchesCover(deckRoot, "en", firstCover, 0, total);

    await user.click(getActiveCoverButton("en", firstCover, 0, total));

    expect(deckRoot.getAttribute("data-active-cover")).toBe(secondCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(secondCover.accent);
    expectStatusMatchesCover(deckRoot, "en", secondCover, 1, total);
  });

  it("CA-1: handles a single-item deck without throwing or leaving bounds on click or arrow keys", async () => {
    const user = userEvent.setup();
    const onlyCover = getCoverAt(CURATED_COVERS, 2);

    const { container } = renderCoverDeck({ items: [onlyCover] });
    const deckRoot = getDeckRoot(container);
    const halo = getDeckHalo(container);

    expect(deckRoot.getAttribute("data-active-cover")).toBe(onlyCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(onlyCover.accent);
    expect(halo.getAttribute("data-accent")).toBe(onlyCover.accent);
    expectStatusMatchesCover(deckRoot, "en", onlyCover, 0, 1);

    const onlyButton = getActiveCoverButton("en", onlyCover, 0, 1);
    await user.click(onlyButton);
    onlyButton.focus();
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{ArrowLeft}");
    await user.keyboard("{Enter}");

    expect(deckRoot.getAttribute("data-active-cover")).toBe(onlyCover.id);
    expect(deckRoot.getAttribute("data-active-accent")).toBe(onlyCover.accent);
    expect(halo.getAttribute("data-accent")).toBe(onlyCover.accent);
    expectStatusMatchesCover(deckRoot, "en", onlyCover, 0, 1);
  });
});
