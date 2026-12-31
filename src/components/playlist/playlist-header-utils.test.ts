import { describe, expect, it } from "vitest";

import type { PlaylistConstraintsApplied, PlaylistFulfillment } from "@/lib/api";

import {
  buildConstraintChips,
  formatPlaylistDuration,
  formatTargetDuration,
  getPartialFulfillmentNotice,
  normalizeCollageUrls,
} from "./playlist-header-utils";

const UNSAFE_OUTPUT_PATTERN = /(\bnull\b|\bundefined\b|\bNaN\b|\{\w+\})/;

function createConstraints(
  overrides: Partial<PlaylistConstraintsApplied> = {},
): PlaylistConstraintsApplied {
  return {
    allowExplicit: true,
    popularityBalance: "balanced",
    moodTags: ["indie", "warm"],
    ...overrides,
  };
}

function createPartialFulfillment(
  overrides: Partial<PlaylistFulfillment> = {},
): PlaylistFulfillment {
  return {
    status: "partial",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: null,
    durationWithinTolerance: null,
    ...overrides,
  };
}

describe("formatPlaylistDuration", () => {
  it("CA-1: formats zero and sub-minute durations as m:ss", () => {
    expect(formatPlaylistDuration(0)).toBe("0:00");
    expect(formatPlaylistDuration(5)).toBe("0:05");
    expect(formatPlaylistDuration(45)).toBe("0:45");
  });

  it("CA-1: formats durations under one hour as m:ss", () => {
    expect(formatPlaylistDuration(60)).toBe("1:00");
    expect(formatPlaylistDuration(210)).toBe("3:30");
    expect(formatPlaylistDuration(3599)).toBe("59:59");
  });

  it("CA-1: formats durations of one hour or more as h:mm:ss", () => {
    expect(formatPlaylistDuration(3600)).toBe("1:00:00");
    expect(formatPlaylistDuration(4325)).toBe("1:12:05");
    expect(formatPlaylistDuration(36005)).toBe("10:00:05");
  });

  it("CA-1: rounds fractional seconds and sanitizes negative or non-finite values to 0:00", () => {
    expect(formatPlaylistDuration(209.4)).toBe("3:29");
    expect(formatPlaylistDuration(209.6)).toBe("3:30");
    expect(formatPlaylistDuration(3599.6)).toBe("1:00:00");
    expect(formatPlaylistDuration(-15)).toBe("0:00");
    expect(formatPlaylistDuration(Number.NaN)).toBe("0:00");
    expect(formatPlaylistDuration(Number.POSITIVE_INFINITY)).toBe("0:00");
    expect(formatPlaylistDuration(Number.NEGATIVE_INFINITY)).toBe("0:00");
  });
});

describe("formatTargetDuration", () => {
  it("CA-1: formats durations under one minute in en and es", () => {
    expect(formatTargetDuration(45, "en")).toBe("45 s");
    expect(formatTargetDuration(45, "es")).toBe("45 s");
    expect(formatTargetDuration(1, "en")).toBe("1 s");
    expect(formatTargetDuration(1, "es")).toBe("1 s");
  });

  it("CA-1: formats exact minutes cleanly in en and es", () => {
    expect(formatTargetDuration(60, "en")).toBe("1 min");
    expect(formatTargetDuration(60, "es")).toBe("1 min");
    expect(formatTargetDuration(1800, "en")).toBe("30 min");
    expect(formatTargetDuration(1800, "es")).toBe("30 min");
  });

  it("CA-1: formats exact hours and hours with remaining minutes in en and es", () => {
    expect(formatTargetDuration(3600, "en")).toBe("1 h");
    expect(formatTargetDuration(3600, "es")).toBe("1 h");
    expect(formatTargetDuration(4500, "en")).toBe("1 h 15 min");
    expect(formatTargetDuration(4500, "es")).toBe("1 h 15 min");
    expect(formatTargetDuration(7260, "en")).toBe("2 h 1 min");
    expect(formatTargetDuration(7260, "es")).toBe("2 h 1 min");
  });

  it("CA-1: sanitizes zero, negative, and non-finite durations", () => {
    for (const invalid of [0, -30, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatTargetDuration(invalid, "en")).toBe("0 s");
      expect(formatTargetDuration(invalid, "es")).toBe("0 s");
    }
  });
});

describe("normalizeCollageUrls", () => {
  it("CA-3: returns an empty array when input is empty or contains only whitespace", () => {
    expect(normalizeCollageUrls([])).toEqual([]);
    expect(normalizeCollageUrls(["", "   ", "\t\n"])).toEqual([]);
  });

  it("CA-3: trims valid URLs and removes empty entries while preserving order", () => {
    expect(
      normalizeCollageUrls([
        "  https://cdn.example.com/1.jpg  ",
        "",
        "   ",
        "https://cdn.example.com/2.jpg",
      ]),
    ).toEqual(["https://cdn.example.com/1.jpg", "https://cdn.example.com/2.jpg"]);
  });

  it("CA-3: preserves 1 to 4 valid URLs unchanged", () => {
    const urls = [
      "https://cdn.example.com/1.jpg",
      "https://cdn.example.com/2.jpg",
      "https://cdn.example.com/3.jpg",
      "https://cdn.example.com/4.jpg",
    ];
    expect(normalizeCollageUrls(urls.slice(0, 1))).toEqual(urls.slice(0, 1));
    expect(normalizeCollageUrls(urls.slice(0, 2))).toEqual(urls.slice(0, 2));
    expect(normalizeCollageUrls(urls.slice(0, 3))).toEqual(urls.slice(0, 3));
    expect(normalizeCollageUrls(urls)).toEqual(urls);
  });

  it("CA-3: caps normalized URLs to the first 4 valid entries", () => {
    expect(
      normalizeCollageUrls([
        "",
        "https://cdn.example.com/1.jpg",
        "https://cdn.example.com/2.jpg",
        "   ",
        "https://cdn.example.com/3.jpg",
        "https://cdn.example.com/4.jpg",
        "https://cdn.example.com/5.jpg",
        "https://cdn.example.com/6.jpg",
      ]),
    ).toEqual([
      "https://cdn.example.com/1.jpg",
      "https://cdn.example.com/2.jpg",
      "https://cdn.example.com/3.jpg",
      "https://cdn.example.com/4.jpg",
    ]);
  });
});

describe("buildConstraintChips", () => {
  it("CA-1: builds duration, track count, clean, and popularity chips in en and es", () => {
    const constraints = createConstraints({
      targetDurationSec: 1800,
      targetTrackCount: 10,
      allowExplicit: false,
      popularityBalance: "discovery",
    });

    expect(buildConstraintChips(constraints, "en")).toEqual([
      { kind: "targetDuration", label: "Target: 30 min" },
      { kind: "targetTrackCount", label: "Target: 10 tracks" },
      { kind: "clean", label: "Clean only" },
      { kind: "popularityBalance", label: "Hidden gems" },
    ]);

    expect(buildConstraintChips(constraints, "es")).toEqual([
      { kind: "targetDuration", label: "Meta: 30 min" },
      { kind: "targetTrackCount", label: "Meta: 10 canciones" },
      { kind: "clean", label: "Solo limpias" },
      { kind: "popularityBalance", label: "Descubrimientos" },
    ]);
  });

  it("CA-1: uses singular label when targetTrackCount is 1", () => {
    const constraints = createConstraints({
      targetTrackCount: 1,
      allowExplicit: true,
      popularityBalance: "balanced",
    });

    expect(buildConstraintChips(constraints, "en")).toEqual([
      { kind: "targetTrackCount", label: "Target: 1 track" },
      { kind: "popularityBalance", label: "Balanced mix" },
    ]);
    expect(buildConstraintChips(constraints, "es")).toEqual([
      { kind: "targetTrackCount", label: "Meta: 1 canción" },
      { kind: "popularityBalance", label: "Mix equilibrado" },
    ]);
  });

  it("CA-1: omits optional duration, track count, and clean chips when absent, zero, or explicit allowed", () => {
    expect(
      buildConstraintChips(
        createConstraints({
          targetDurationSec: undefined,
          targetTrackCount: undefined,
          allowExplicit: true,
          popularityBalance: "balanced",
        }),
        "en",
      ),
    ).toEqual([{ kind: "popularityBalance", label: "Balanced mix" }]);

    expect(
      buildConstraintChips(
        createConstraints({
          targetDurationSec: 0,
          targetTrackCount: 0,
          allowExplicit: true,
          popularityBalance: "hits",
        }),
        "es",
      ),
    ).toEqual([{ kind: "popularityBalance", label: "Éxitos" }]);
  });

  it.each([
    ["hits", "Popular hits", "Éxitos"],
    ["balanced", "Balanced mix", "Mix equilibrado"],
    ["discovery", "Hidden gems", "Descubrimientos"],
  ] as const)(
    "CA-4: maps popularityBalance %j to localized chip labels",
    (balance, enLabel, esLabel) => {
      const constraints = createConstraints({
        allowExplicit: true,
        popularityBalance: balance,
      });

      expect(buildConstraintChips(constraints, "en")).toEqual([
        { kind: "popularityBalance", label: enLabel },
      ]);
      expect(buildConstraintChips(constraints, "es")).toEqual([
        { kind: "popularityBalance", label: esLabel },
      ]);
    },
  );
});

describe("getPartialFulfillmentNotice", () => {
  it("CA-2: returns null when fulfillment status is complete", () => {
    const complete: PlaylistFulfillment = {
      status: "complete",
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: 0,
      durationWithinTolerance: true,
    };

    expect(getPartialFulfillmentNotice(complete, "en")).toBeNull();
    expect(getPartialFulfillmentNotice(complete, "es")).toBeNull();
  });

  it("CA-2: handles insufficient_tracks with singular, plural, and generic fallback in en and es", () => {
    const singular = createPartialFulfillment({
      reason: "insufficient_tracks",
      missingTracks: 1,
    });
    expect(getPartialFulfillmentNotice(singular, "en")).toEqual({
      title: "Partial match",
      body: "We found 1 fewer track than requested while keeping only verified matches.",
    });
    expect(getPartialFulfillmentNotice(singular, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Encontramos 1 canción menos de lo pedido para mantener solo resultados verificados.",
    });

    const plural = createPartialFulfillment({
      reason: "insufficient_tracks",
      missingTracks: 3,
    });
    expect(getPartialFulfillmentNotice(plural, "en")).toEqual({
      title: "Partial match",
      body: "We found 3 fewer tracks than requested while keeping only verified matches.",
    });
    expect(getPartialFulfillmentNotice(plural, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Encontramos 3 canciones menos de lo pedido para mantener solo resultados verificados.",
    });

    const zeroMissing = createPartialFulfillment({
      reason: "insufficient_tracks",
      missingTracks: 0,
    });
    expect(getPartialFulfillmentNotice(zeroMissing, "en")).toEqual({
      title: "Partial match",
      body: "We found fewer tracks than requested while keeping only verified matches.",
    });
    expect(getPartialFulfillmentNotice(zeroMissing, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Encontramos menos canciones de lo pedido para mantener solo resultados verificados.",
    });
    expect(getPartialFulfillmentNotice(zeroMissing, "en")?.body).not.toMatch(/\b0\b/);
    expect(getPartialFulfillmentNotice(zeroMissing, "es")?.body).not.toMatch(/\b0\b/);
  });

  it("CA-2: handles insufficient_duration using missingDurationSec, negative durationDeltaSec, or generic fallback", () => {
    const withMissingDuration = createPartialFulfillment({
      reason: "insufficient_duration",
      missingDurationSec: 300,
      durationDeltaSec: -300,
    });
    expect(getPartialFulfillmentNotice(withMissingDuration, "en")).toEqual({
      title: "Partial match",
      body: "This playlist is about 5 min shorter than requested based on available verified tracks.",
    });
    expect(getPartialFulfillmentNotice(withMissingDuration, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Esta playlist dura aproximadamente 5 min menos de lo pedido según las canciones verificadas disponibles.",
    });

    const withDeltaOnly = createPartialFulfillment({
      reason: "insufficient_duration",
      missingDurationSec: 0,
      durationDeltaSec: -180,
    });
    expect(getPartialFulfillmentNotice(withDeltaOnly, "en")).toEqual({
      title: "Partial match",
      body: "This playlist is about 3 min shorter than requested based on available verified tracks.",
    });
    expect(getPartialFulfillmentNotice(withDeltaOnly, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Esta playlist dura aproximadamente 3 min menos de lo pedido según las canciones verificadas disponibles.",
    });

    const withoutDuration = createPartialFulfillment({
      reason: "insufficient_duration",
      missingDurationSec: 0,
      durationDeltaSec: null,
    });
    expect(getPartialFulfillmentNotice(withoutDuration, "en")).toEqual({
      title: "Partial match",
      body: "This playlist is shorter than requested based on available verified tracks.",
    });
    expect(getPartialFulfillmentNotice(withoutDuration, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Esta playlist es más corta de lo pedido según las canciones verificadas disponibles.",
    });
  });

  it("CA-2: handles duration_exceeds_target with positive delta or generic fallback", () => {
    const withPositiveDelta = createPartialFulfillment({
      reason: "duration_exceeds_target",
      durationDeltaSec: 240,
    });
    expect(getPartialFulfillmentNotice(withPositiveDelta, "en")).toEqual({
      title: "Partial match",
      body: "This playlist is about 4 min longer than requested to fit complete tracks.",
    });
    expect(getPartialFulfillmentNotice(withPositiveDelta, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Esta playlist dura aproximadamente 4 min más de lo pedido para incluir canciones completas.",
    });

    for (const delta of [null, 0]) {
      const generic = createPartialFulfillment({
        reason: "duration_exceeds_target",
        durationDeltaSec: delta,
      });
      expect(getPartialFulfillmentNotice(generic, "en")).toEqual({
        title: "Partial match",
        body: "This playlist is longer than requested to fit complete tracks.",
      });
      expect(getPartialFulfillmentNotice(generic, "es")).toEqual({
        title: "Coincidencia parcial",
        body: "Esta playlist supera la duración pedida para incluir canciones completas.",
      });
    }
  });

  it("CA-2: handles duration_outside_tolerance with absolute delta or generic fallback", () => {
    const negativeDelta = createPartialFulfillment({
      reason: "duration_outside_tolerance",
      durationDeltaSec: -180,
      durationWithinTolerance: false,
    });
    expect(getPartialFulfillmentNotice(negativeDelta, "en")).toEqual({
      title: "Partial match",
      body: "Total length differs from your target by about 3 min to keep complete verified tracks.",
    });
    expect(getPartialFulfillmentNotice(negativeDelta, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "La duración total varía aproximadamente 3 min respecto a tu meta para mantener canciones completas verificadas.",
    });

    const positiveDelta = createPartialFulfillment({
      reason: "duration_outside_tolerance",
      durationDeltaSec: 420,
      durationWithinTolerance: false,
    });
    expect(getPartialFulfillmentNotice(positiveDelta, "en")).toEqual({
      title: "Partial match",
      body: "Total length differs from your target by about 7 min to keep complete verified tracks.",
    });
    expect(getPartialFulfillmentNotice(positiveDelta, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "La duración total varía aproximadamente 7 min respecto a tu meta para mantener canciones completas verificadas.",
    });

    for (const delta of [null, 0]) {
      const generic = createPartialFulfillment({
        reason: "duration_outside_tolerance",
        durationDeltaSec: delta,
        durationWithinTolerance: false,
      });
      expect(getPartialFulfillmentNotice(generic, "en")).toEqual({
        title: "Partial match",
        body: "Total length could not match your exact target while keeping verified tracks.",
      });
      expect(getPartialFulfillmentNotice(generic, "es")).toEqual({
        title: "Coincidencia parcial",
        body: "La duración total no pudo ajustarse con exactitud a tu meta manteniendo canciones verificadas.",
      });
    }
  });

  it("CA-2: returns generic localized partial notice when reason is null and never leaks placeholders or nullish tokens", () => {
    const nullReason = createPartialFulfillment({ reason: null });
    expect(getPartialFulfillmentNotice(nullReason, "en")).toEqual({
      title: "Partial match",
      body: "Some of your constraints could only be partially met with available verified tracks.",
    });
    expect(getPartialFulfillmentNotice(nullReason, "es")).toEqual({
      title: "Coincidencia parcial",
      body: "Algunas de tus restricciones solo pudieron cumplirse parcialmente con las canciones verificadas disponibles.",
    });

    const edgeCases: PlaylistFulfillment[] = [
      nullReason,
      createPartialFulfillment({ reason: "insufficient_tracks", missingTracks: 0 }),
      createPartialFulfillment({
        reason: "insufficient_duration",
        missingDurationSec: 0,
        durationDeltaSec: null,
      }),
      createPartialFulfillment({
        reason: "duration_exceeds_target",
        durationDeltaSec: null,
      }),
      createPartialFulfillment({
        reason: "duration_outside_tolerance",
        durationDeltaSec: null,
      }),
    ];

    for (const fulfillment of edgeCases) {
      for (const locale of ["en", "es"] as const) {
        const notice = getPartialFulfillmentNotice(fulfillment, locale);
        expect(notice).not.toBeNull();
        expect(notice!.title.trim().length).toBeGreaterThan(0);
        expect(notice!.body.trim().length).toBeGreaterThan(0);
        expect(notice!.title).not.toMatch(UNSAFE_OUTPUT_PATTERN);
        expect(notice!.body).not.toMatch(UNSAFE_OUTPUT_PATTERN);
      }
    }
  });
});
