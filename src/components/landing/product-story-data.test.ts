import { describe, expect, it } from "vitest";

import { translate } from "@/lib/i18n";

import {
  DEVELOPER_HANDLE,
  DEVELOPER_LINKS,
  PRODUCT_STORY_ITEMS,
  type DeveloperLinkItem,
  type ProductStoryItem,
  type StoryAccent,
} from "./product-story-data";

const EXPECTED_IDS: readonly ProductStoryItem["id"][] = [
  "mood-time",
  "verified-previews",
  "clean-discovery",
];
const EXPECTED_STEPS: readonly ProductStoryItem["step"][] = ["01", "02", "03"];
const EXPECTED_ACCENTS: readonly StoryAccent[] = ["blue", "green", "coral"];
const EXPECTED_DEVELOPER_URLS: Record<DeveloperLinkItem["id"], string> = {
  portfolio: "https://sebastianmlz.github.io/portfolio/",
  github: "https://github.com/sebastianmlz",
};
const TECHNICAL_JARGON_PATTERN =
  /\b(llm|llms|api|apis|openapi|json|http|https|webgl|endpoint|endpoints|pipeline|pipelines)\b/i;

describe("PRODUCT_STORY_ITEMS", () => {
  it("CA-1: defines exactly 3 story items with unique ids, steps, and valid Wrapped accents", () => {
    expect(PRODUCT_STORY_ITEMS).toHaveLength(3);

    const ids = PRODUCT_STORY_ITEMS.map((item) => item.id);
    const steps = PRODUCT_STORY_ITEMS.map((item) => item.step);
    const accents = PRODUCT_STORY_ITEMS.map((item) => item.accent);

    expect(ids).toEqual(EXPECTED_IDS);
    expect(new Set(ids).size).toBe(3);

    expect(steps).toEqual(EXPECTED_STEPS);
    expect(new Set(steps).size).toBe(3);

    for (const accent of accents) {
      expect(EXPECTED_ACCENTS).toContain(accent);
    }
    expect(new Set(accents).size).toBe(EXPECTED_ACCENTS.length);
  });

  it("CA-1: maps every story item to non-empty jargon-free en and es translation keys", () => {
    for (const item of PRODUCT_STORY_ITEMS) {
      expect(item.titleKey.startsWith("story.items.")).toBe(true);
      expect(item.bodyKey.startsWith("story.items.")).toBe(true);

      const enTitle = translate("en", item.titleKey);
      const esTitle = translate("es", item.titleKey);
      const enBody = translate("en", item.bodyKey);
      const esBody = translate("es", item.bodyKey);

      for (const [key, value] of [
        [item.titleKey, enTitle],
        [item.titleKey, esTitle],
        [item.bodyKey, enBody],
        [item.bodyKey, esBody],
      ] as const) {
        expect(value).not.toBe(key);
        expect(value.trim().length).toBeGreaterThan(0);
        expect(value).not.toMatch(TECHNICAL_JARGON_PATTERN);
      }

      expect(enTitle).not.toBe(esTitle);
      expect(enBody).not.toBe(esBody);
    }

    const previewItem = PRODUCT_STORY_ITEMS.find((item) => item.id === "verified-previews");
    expect(previewItem).toBeDefined();
    if (previewItem) {
      expect(translate("en", previewItem.bodyKey)).toMatch(/\b30\b/);
      expect(translate("es", previewItem.bodyKey)).toMatch(/\b30\b/);
    }
  });
});

describe("DEVELOPER_HANDLE and DEVELOPER_LINKS", () => {
  it("CA-2: exposes sebastianmlz handle and exact HTTPS Portfolio and GitHub links", () => {
    expect(DEVELOPER_HANDLE).toBe("sebastianmlz");
    expect(DEVELOPER_LINKS).toHaveLength(2);

    const ids = DEVELOPER_LINKS.map((link) => link.id);
    expect(new Set(ids)).toEqual(new Set(["portfolio", "github"]));

    for (const link of DEVELOPER_LINKS) {
      expect(link.href).toBe(EXPECTED_DEVELOPER_URLS[link.id]);
      expect(link.href.startsWith("https://")).toBe(true);
      expect(link.labelKey.startsWith("footer.")).toBe(true);
      expect(link.ariaLabelKey.startsWith("footer.")).toBe(true);

      const enLabel = translate("en", link.labelKey);
      const esLabel = translate("es", link.labelKey);
      const enAria = translate("en", link.ariaLabelKey);
      const esAria = translate("es", link.ariaLabelKey);

      expect(enLabel).not.toBe(link.labelKey);
      expect(esLabel).not.toBe(link.labelKey);
      expect(enLabel.trim().length).toBeGreaterThan(0);
      expect(esLabel.trim().length).toBeGreaterThan(0);

      expect(enAria).not.toBe(link.ariaLabelKey);
      expect(esAria).not.toBe(link.ariaLabelKey);
      expect(enAria).toContain(DEVELOPER_HANDLE);
      expect(esAria).toContain(DEVELOPER_HANDLE);
      expect(enAria).toMatch(/new tab/i);
      expect(esAria).toMatch(/nueva pestaña/i);
    }
  });
});
