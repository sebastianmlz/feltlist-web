import type { TranslationKey } from "@/lib/i18n";

export type CoverAccent = "blue" | "coral" | "green" | "amber" | "orange";

export interface CoverDeckItem {
  readonly id: string;
  readonly accent: CoverAccent;
  readonly titleKey: TranslationKey;
  readonly moodKey: TranslationKey;
  readonly durationLabel: string;
  readonly trackCount: number;
}

export const CURATED_COVERS: readonly CoverDeckItem[] = [
  {
    id: "midnight-drive",
    accent: "blue",
    titleKey: "deck.covers.midnightDriveTitle",
    moodKey: "deck.covers.midnightDriveMood",
    durationLabel: "42 min",
    trackCount: 12,
  },
  {
    id: "golden-hour",
    accent: "orange",
    titleKey: "deck.covers.goldenHourTitle",
    moodKey: "deck.covers.goldenHourMood",
    durationLabel: "38 min",
    trackCount: 10,
  },
  {
    id: "velvet-focus",
    accent: "green",
    titleKey: "deck.covers.velvetFocusTitle",
    moodKey: "deck.covers.velvetFocusMood",
    durationLabel: "51 min",
    trackCount: 14,
  },
  {
    id: "afterglow",
    accent: "coral",
    titleKey: "deck.covers.afterglowTitle",
    moodKey: "deck.covers.afterglowMood",
    durationLabel: "34 min",
    trackCount: 9,
  },
  {
    id: "sunburst-run",
    accent: "amber",
    titleKey: "deck.covers.sunburstTitle",
    moodKey: "deck.covers.sunburstMood",
    durationLabel: "46 min",
    trackCount: 13,
  },
] as const;

function normalizeIndex(index: number, total: number): number {
  const safeTotal = Math.floor(total);
  if (!Number.isFinite(safeTotal) || safeTotal <= 1) {
    return 0;
  }

  const safeIndex = Number.isFinite(index) ? Math.trunc(index) : 0;
  return ((safeIndex % safeTotal) + safeTotal) % safeTotal;
}

export function getNextCoverIndex(currentIndex: number, total: number): number {
  return normalizeIndex(currentIndex + 1, total);
}

export function getPreviousCoverIndex(currentIndex: number, total: number): number {
  return normalizeIndex(currentIndex - 1, total);
}

export function getOrderedDeck<T>(items: readonly T[], activeIndex: number): T[] {
  if (items.length === 0) {
    return [];
  }

  if (items.length === 1) {
    return [...items];
  }

  const start = normalizeIndex(activeIndex, items.length);
  return [...items.slice(start), ...items.slice(0, start)];
}
