import type { TranslationKey } from "@/lib/i18n";

export type StoryAccent = "blue" | "green" | "coral";

export interface ProductStoryItem {
  readonly id: "mood-time" | "verified-previews" | "clean-discovery";
  readonly step: "01" | "02" | "03";
  readonly accent: StoryAccent;
  readonly titleKey: TranslationKey;
  readonly bodyKey: TranslationKey;
}

export interface DeveloperLinkItem {
  readonly id: "portfolio" | "github";
  readonly href: string;
  readonly labelKey: TranslationKey;
  readonly ariaLabelKey: TranslationKey;
}

export const DEVELOPER_HANDLE = "sebastianmlz";

export const PRODUCT_STORY_ITEMS: readonly ProductStoryItem[] = [
  {
    id: "mood-time",
    step: "01",
    accent: "blue",
    titleKey: "story.items.moodTimeTitle",
    bodyKey: "story.items.moodTimeBody",
  },
  {
    id: "verified-previews",
    step: "02",
    accent: "green",
    titleKey: "story.items.verifiedPreviewsTitle",
    bodyKey: "story.items.verifiedPreviewsBody",
  },
  {
    id: "clean-discovery",
    step: "03",
    accent: "coral",
    titleKey: "story.items.cleanDiscoveryTitle",
    bodyKey: "story.items.cleanDiscoveryBody",
  },
];

export const DEVELOPER_LINKS: readonly DeveloperLinkItem[] = [
  {
    id: "portfolio",
    href: "https://sebastianmlz.github.io/portfolio/",
    labelKey: "footer.portfolioLabel",
    ariaLabelKey: "footer.portfolioAriaLabel",
  },
  {
    id: "github",
    href: "https://github.com/sebastianmlz",
    labelKey: "footer.githubLabel",
    ariaLabelKey: "footer.githubAriaLabel",
  },
];
