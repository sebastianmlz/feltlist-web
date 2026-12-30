import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LOCALE, LanguageProvider, dictionaries, translate, useI18n } from "@/lib/i18n";

import { ProductStory, type ProductStoryProps } from "./product-story";
import { PRODUCT_STORY_ITEMS } from "./product-story-data";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const TECHNICAL_JARGON_PATTERN =
  /\b(llm|llms|api|apis|openapi|json|http|https|webgl|endpoint|endpoints|pipeline|pipelines)\b/i;

function ProductStoryWithLanguageControls(props: ProductStoryProps = {}) {
  const { setLocale } = useI18n();

  return (
    <>
      <button type="button" onClick={() => setLocale("en")}>
        Switch locale to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch locale to ES
      </button>
      <ProductStory {...props} />
    </>
  );
}

function renderProductStory(props: ProductStoryProps = {}) {
  return render(
    <LanguageProvider>
      <ProductStory {...props} />
    </LanguageProvider>,
  );
}

function renderProductStoryWithLocaleControls(props: ProductStoryProps = {}) {
  return render(
    <LanguageProvider>
      <ProductStoryWithLanguageControls {...props} />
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
  resetDocumentAndStorage();
});

describe("ProductStory", () => {
  it("CA-1 / CA-4: renders an accessible section labelled by its h2, with eyebrow, three h3 story blocks, and no h1", () => {
    renderProductStory({ className: "custom-story" });

    const storyRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(storyRegion.tagName).toBe("SECTION");
    expect(storyRegion.classList.contains("custom-story")).toBe(true);

    expect(within(storyRegion).queryAllByRole("heading", { level: 1 })).toHaveLength(0);

    const sectionHeading = within(storyRegion).getByRole("heading", {
      level: 2,
      name: dictionaries.en.story.heading,
    });
    expect(sectionHeading.id.length).toBeGreaterThan(0);
    expect(storyRegion.getAttribute("aria-labelledby")).toBe(sectionHeading.id);

    expect(within(storyRegion).getByText(dictionaries.en.story.eyebrow)).toBeDefined();
    expect(
      within(storyRegion).queryByRole("heading", { name: dictionaries.en.story.eyebrow }),
    ).toBeNull();

    const itemHeadings = within(storyRegion).getAllByRole("heading", { level: 3 });
    expect(itemHeadings).toHaveLength(3);

    for (const [index, item] of PRODUCT_STORY_ITEMS.entries()) {
      const expectedTitle = translate("en", item.titleKey);
      const expectedBody = translate("en", item.bodyKey);

      expect(itemHeadings[index]?.textContent).toBe(expectedTitle);
      expect(within(storyRegion).getByText(expectedBody)).toBeDefined();
    }

    expect(storyRegion.textContent ?? "").not.toMatch(TECHNICAL_JARGON_PATTERN);
  });

  it("CA-1 / CA-4: stays purely editorial with no interactive controls, no canvas, and non-focusable decorative subtrees", () => {
    renderProductStory();

    const storyRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });

    expect(within(storyRegion).queryAllByRole("button")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("link")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("textbox")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("combobox")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("searchbox")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(storyRegion).queryAllByRole("radio")).toHaveLength(0);
    expect(storyRegion.querySelector("canvas")).toBeNull();

    const hiddenSubtrees = storyRegion.querySelectorAll<HTMLElement>('[aria-hidden="true"]');
    for (const node of hiddenSubtrees) {
      expect(node.querySelectorAll(FOCUSABLE_SELECTOR)).toHaveLength(0);
    }
  });

  it("CA-1: updates eyebrow, h2, and all three story blocks immediately when switching en -> es -> en", async () => {
    const user = userEvent.setup();
    renderProductStoryWithLocaleControls();

    const enRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(within(enRegion).getByText(dictionaries.en.story.eyebrow)).toBeDefined();
    for (const item of PRODUCT_STORY_ITEMS) {
      expect(
        within(enRegion).getByRole("heading", { level: 3, name: translate("en", item.titleKey) }),
      ).toBeDefined();
      expect(within(enRegion).getByText(translate("en", item.bodyKey))).toBeDefined();
    }

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    expect(document.documentElement.lang).toBe("es");
    const esRegion = screen.getByRole("region", { name: dictionaries.es.story.heading });
    expect(within(esRegion).getByText(dictionaries.es.story.eyebrow)).toBeDefined();
    expect(within(esRegion).getAllByRole("heading", { level: 2 })).toHaveLength(1);
    expect(within(esRegion).getAllByRole("heading", { level: 3 })).toHaveLength(3);

    expect(within(esRegion).queryByText(dictionaries.en.story.eyebrow)).toBeNull();
    expect(within(esRegion).queryByText(dictionaries.en.story.heading)).toBeNull();

    for (const item of PRODUCT_STORY_ITEMS) {
      expect(
        within(esRegion).getByRole("heading", { level: 3, name: translate("es", item.titleKey) }),
      ).toBeDefined();
      expect(within(esRegion).getByText(translate("es", item.bodyKey))).toBeDefined();

      expect(within(esRegion).queryByText(translate("en", item.titleKey))).toBeNull();
      expect(within(esRegion).queryByText(translate("en", item.bodyKey))).toBeNull();
    }

    expect(esRegion.textContent ?? "").not.toMatch(TECHNICAL_JARGON_PATTERN);

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));

    expect(document.documentElement.lang).toBe("en");
    const restoredRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(within(restoredRegion).getByText(dictionaries.en.story.eyebrow)).toBeDefined();
    for (const item of PRODUCT_STORY_ITEMS) {
      expect(
        within(restoredRegion).getByRole("heading", {
          level: 3,
          name: translate("en", item.titleKey),
        }),
      ).toBeDefined();
      expect(within(restoredRegion).getByText(translate("en", item.bodyKey))).toBeDefined();
    }
  });

  it("CA-3: honors prefers-reduced-motion: reduce with data-reduced-motion='true' and immediate visibility", () => {
    installReducedMotionMock(true);
    renderProductStory();

    const storyRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(storyRegion.getAttribute("data-reduced-motion")).toBe("true");

    const sectionHeading = within(storyRegion).getByRole("heading", {
      level: 2,
      name: dictionaries.en.story.heading,
    });
    expect(sectionHeading.closest('[style*="opacity: 0"]')).toBeNull();

    for (const item of PRODUCT_STORY_ITEMS) {
      const heading = within(storyRegion).getByRole("heading", {
        level: 3,
        name: translate("en", item.titleKey),
      });
      const body = within(storyRegion).getByText(translate("en", item.bodyKey));

      expect(heading.closest('[style*="opacity: 0"]')).toBeNull();
      expect(body.closest('[style*="opacity: 0"]')).toBeNull();
    }
  });

  it("CA-3: observes all three articles for reveal when motion is enabled", () => {
    const observe = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = observe;
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    renderProductStory();

    const storyRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(storyRegion.getAttribute("data-reduced-motion")).toBe("false");
    const articles = within(storyRegion).getAllByRole("article");
    expect(articles).toHaveLength(3);
    for (const article of articles) {
      expect(observe).toHaveBeenCalledWith(article);
      expect(within(article).getByRole("heading", { level: 3 })).toBeDefined();
    }
  });

  it("CA-3: exposes data-reduced-motion='false' when prefers-reduced-motion is not active", () => {
    installReducedMotionMock(false);
    renderProductStory();

    const storyRegion = screen.getByRole("region", { name: dictionaries.en.story.heading });
    expect(storyRegion.getAttribute("data-reduced-motion")).toBe("false");

    const itemHeadings = within(storyRegion).getAllByRole("heading", { level: 3 });
    expect(itemHeadings).toHaveLength(3);
  });
});
