import { describe, expect, it } from "vitest";

import { translate } from "@/lib/i18n";

import {
  CURATED_COVERS,
  getNextCoverIndex,
  getOrderedDeck,
  getPreviousCoverIndex,
  type CoverAccent,
} from "./cover-deck-data";

const EXPECTED_ACCENTS: readonly CoverAccent[] = ["blue", "coral", "green", "amber", "orange"];

describe("CURATED_COVERS", () => {
  it("CA-2: defines 5 curated covers with unique IDs covering all Wrapped accents", () => {
    expect(CURATED_COVERS).toHaveLength(5);

    const ids = CURATED_COVERS.map((cover) => cover.id);
    expect(new Set(ids).size).toBe(5);
    for (const id of ids) {
      expect(id.trim().length).toBeGreaterThan(0);
    }

    const accents = CURATED_COVERS.map((cover) => cover.accent);
    expect(new Set(accents)).toEqual(new Set(EXPECTED_ACCENTS));
    expect(accents).toHaveLength(EXPECTED_ACCENTS.length);
  });

  it("CA-4: maps every cover to valid non-empty metadata and deck translation keys", () => {
    for (const cover of CURATED_COVERS) {
      expect(cover.titleKey.startsWith("deck.covers.")).toBe(true);
      expect(cover.moodKey.startsWith("deck.covers.")).toBe(true);
      expect(cover.durationLabel.trim().length).toBeGreaterThan(0);
      expect(Number.isInteger(cover.trackCount)).toBe(true);
      expect(cover.trackCount).toBeGreaterThan(0);

      const enTitle = translate("en", cover.titleKey);
      const esTitle = translate("es", cover.titleKey);
      const enMood = translate("en", cover.moodKey);
      const esMood = translate("es", cover.moodKey);

      expect(enTitle).not.toBe(cover.titleKey);
      expect(esTitle).not.toBe(cover.titleKey);
      expect(enMood).not.toBe(cover.moodKey);
      expect(esMood).not.toBe(cover.moodKey);
      expect(enTitle.trim().length).toBeGreaterThan(0);
      expect(esTitle.trim().length).toBeGreaterThan(0);
      expect(enMood.trim().length).toBeGreaterThan(0);
      expect(esMood.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("circular queue helpers", () => {
  it("CA-1: getNextCoverIndex advances sequentially and wraps from last to first", () => {
    expect(getNextCoverIndex(0, 5)).toBe(1);
    expect(getNextCoverIndex(1, 5)).toBe(2);
    expect(getNextCoverIndex(3, 5)).toBe(4);
    expect(getNextCoverIndex(4, 5)).toBe(0);
  });

  it("CA-1: getPreviousCoverIndex steps backward and wraps from 0 to last without negatives", () => {
    expect(getPreviousCoverIndex(4, 5)).toBe(3);
    expect(getPreviousCoverIndex(2, 5)).toBe(1);
    expect(getPreviousCoverIndex(1, 5)).toBe(0);
    expect(getPreviousCoverIndex(0, 5)).toBe(4);
  });

  it("CA-1: getNextCoverIndex and getPreviousCoverIndex safely handle total <= 1", () => {
    expect(getNextCoverIndex(0, 1)).toBe(0);
    expect(getPreviousCoverIndex(0, 1)).toBe(0);

    expect(getNextCoverIndex(0, 0)).toBe(0);
    expect(getPreviousCoverIndex(0, 0)).toBe(0);

    expect(getNextCoverIndex(0, -3)).toBe(0);
    expect(getPreviousCoverIndex(0, -3)).toBe(0);
  });

  it("CA-1: getOrderedDeck rotates circularly without mutating or losing items", () => {
    const source = ["a", "b", "c", "d", "e"] as const;

    expect(getOrderedDeck(source, 0)).toEqual(["a", "b", "c", "d", "e"]);
    expect(getOrderedDeck(source, 2)).toEqual(["c", "d", "e", "a", "b"]);
    expect(getOrderedDeck(source, 4)).toEqual(["e", "a", "b", "c", "d"]);
    expect(source).toEqual(["a", "b", "c", "d", "e"]);

    const seenFronts: string[] = [];
    let index = 0;
    for (let step = 0; step < source.length; step++) {
      const ordered = getOrderedDeck(source, index);
      expect(ordered).toHaveLength(source.length);
      expect(new Set(ordered)).toEqual(new Set(source));
      const front = ordered[0];
      if (front !== undefined) seenFronts.push(front);
      index = getNextCoverIndex(index, source.length);
    }

    expect(index).toBe(0);
    expect(seenFronts).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("CA-1: getOrderedDeck normalizes negative and out-of-range activeIndex values circularly", () => {
    const source = ["a", "b", "c", "d", "e"] as const;

    expect(getOrderedDeck(source, -1)).toEqual(["e", "a", "b", "c", "d"]);
    expect(getOrderedDeck(source, -6)).toEqual(["e", "a", "b", "c", "d"]);
    expect(getOrderedDeck(source, source.length)).toEqual(["a", "b", "c", "d", "e"]);
    expect(getOrderedDeck(source, source.length + 2)).toEqual(["c", "d", "e", "a", "b"]);
    expect(source).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("CA-1: getOrderedDeck handles single-item and empty lists", () => {
    expect(getOrderedDeck(["only"], 0)).toEqual(["only"]);
    expect(getOrderedDeck([], 0)).toEqual([]);
  });
});
