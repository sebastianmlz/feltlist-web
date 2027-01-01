import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  dictionaries,
  getDictionary,
  translate,
  type Dictionary,
  type TranslationKey,
} from "./dictionaries";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  applyLocaleToDocument,
  getLocaleInitScript,
  isLocale,
  readStoredLocale,
  writeStoredLocale,
} from "./locale";

const EXPECTED_KEYS: TranslationKey[] = [
  "common.brandName",
  "theme.ariaLabel",
  "theme.switchToLight",
  "theme.switchToDark",
  "language.groupLabel",
  "language.enLabel",
  "language.esLabel",
  "home.title",
  "home.tagline",
  "hero.eyebrow",
  "hero.headline",
  "hero.composerSlotLabel",
  "hero.stageSlotLabel",
  "nav.homeAriaLabel",
  "nav.controlsLabel",
  "deck.nextCoverAction",
  "deck.previousCoverAction",
  "deck.statusAnnouncement",
  "deck.hint",
  "deck.covers.midnightDriveTitle",
  "deck.covers.midnightDriveMood",
  "deck.covers.goldenHourTitle",
  "deck.covers.goldenHourMood",
  "deck.covers.velvetFocusTitle",
  "deck.covers.velvetFocusMood",
  "deck.covers.afterglowTitle",
  "deck.covers.afterglowMood",
  "deck.covers.sunburstTitle",
  "deck.covers.sunburstMood",
  "story.eyebrow",
  "story.heading",
  "story.items.moodTimeTitle",
  "story.items.moodTimeBody",
  "story.items.verifiedPreviewsTitle",
  "story.items.verifiedPreviewsBody",
  "story.items.cleanDiscoveryTitle",
  "story.items.cleanDiscoveryBody",
  "footer.ariaLabel",
  "footer.craftedBy",
  "footer.portfolioLabel",
  "footer.portfolioAriaLabel",
  "footer.githubLabel",
  "footer.githubAriaLabel",
  "composer.inputLabel",
  "composer.placeholder",
  "composer.submitLabel",
  "composer.submittingLabel",
  "composer.charCount",
  "composer.hint",
  "composer.tooShortError",
  "composer.tooLongError",
  "composer.examplesLabel",
  "composer.readySummary",
  "composer.reopenLabel",
  "composer.reopenSummary",
  "composer.submitFallbackError",
  "composer.cancelLabel",
  "composer.cancelledStatus",
  "composer.errors.validationError",
  "composer.errors.insufficientTracks",
  "composer.errors.rateLimited",
  "composer.errors.llmQuotaExceeded",
  "composer.errors.llmUnavailable",
  "composer.errors.catalogUnavailable",
  "composer.errors.requestTimeout",
  "composer.errors.notFound",
  "composer.errors.internalError",
  "composer.errors.networkError",
  "composer.errors.invalidResponse",
  "composer.errors.retryAction",
  "composer.errors.retryCountdown",
  "composer.errors.retryReady",
  "composer.loadingSteps.readingMood",
  "composer.loadingSteps.matchingTracks",
  "composer.loadingSteps.fittingDuration",
  "composer.loadingSteps.checkingPreviews",
  "composer.examples.morningRunLabel",
  "composer.examples.morningRunPrompt",
  "composer.examples.lateNightFocusLabel",
  "composer.examples.lateNightFocusPrompt",
  "composer.examples.sunsetDriveLabel",
  "composer.examples.sunsetDrivePrompt",
  "composer.examples.rainyCafeLabel",
  "composer.examples.rainyCafePrompt",
  "modal.closeLabel",
  "modal.dialogFallbackTitle",
  "modal.headerRegionLabel",
  "modal.tracklistRegionLabel",
  "modal.playerRegionLabel",
  "modal.player.play",
  "modal.player.pause",
  "modal.player.next",
  "modal.player.position",
  "modal.player.volume",
  "modal.player.mute",
  "modal.player.unmute",
  "modal.player.loading",
  "modal.player.error",
  "modal.player.time",
  "modal.tracksCountSingular",
  "modal.tracksCount",
  "modal.emptyTracklist",
  "modal.header.collageAriaLabel",
  "modal.header.metricsLabel",
  "modal.header.totalDurationLabel",
  "modal.header.constraintsListLabel",
  "modal.header.targetDurationChip",
  "modal.header.targetTracksChipSingular",
  "modal.header.targetTracksChip",
  "modal.header.cleanOnlyChip",
  "modal.header.balanceHitsChip",
  "modal.header.balanceBalancedChip",
  "modal.header.balanceDiscoveryChip",
  "modal.header.partialBannerTitle",
  "modal.header.partialInsufficientTracksSingular",
  "modal.header.partialInsufficientTracks",
  "modal.header.partialInsufficientTracksGeneric",
  "modal.header.partialInsufficientDuration",
  "modal.header.partialInsufficientDurationGeneric",
  "modal.header.partialDurationExceeds",
  "modal.header.partialDurationExceedsGeneric",
  "modal.header.partialDurationOutsideTolerance",
  "modal.header.partialDurationOutsideToleranceGeneric",
  "modal.header.partialGeneric",
  "modal.tracklist.playPreviewLabel",
  "modal.tracklist.pausePreviewLabel",
  "modal.tracklist.playingStatus",
  "modal.tracklist.noPreviewBadge",
  "modal.tracklist.noPreviewAriaLabel",
  "modal.tracklist.explicitLabel",
  "modal.tracklist.openExternalLabel",
  "modal.tracklist.openExternalAriaLabel",
  "modal.tracklist.durationLabel",
  "modal.tracklist.attributionRegionLabel",
  "modal.tracklist.poweredByDeezer",
  "modal.tracklist.deezerLinkAriaLabel",
  "modal.tracklist.itunesLinkAriaLabel",
];

const MODAL_TRACKLIST_KEYS: TranslationKey[] = [
  "modal.tracklist.playPreviewLabel",
  "modal.tracklist.pausePreviewLabel",
  "modal.tracklist.playingStatus",
  "modal.tracklist.noPreviewBadge",
  "modal.tracklist.noPreviewAriaLabel",
  "modal.tracklist.explicitLabel",
  "modal.tracklist.openExternalLabel",
  "modal.tracklist.openExternalAriaLabel",
  "modal.tracklist.durationLabel",
  "modal.tracklist.attributionRegionLabel",
  "modal.tracklist.poweredByDeezer",
  "modal.tracklist.deezerLinkAriaLabel",
  "modal.tracklist.itunesLinkAriaLabel",
];

const MODAL_HEADER_KEYS: TranslationKey[] = [
  "modal.header.collageAriaLabel",
  "modal.header.metricsLabel",
  "modal.header.totalDurationLabel",
  "modal.header.constraintsListLabel",
  "modal.header.targetDurationChip",
  "modal.header.targetTracksChipSingular",
  "modal.header.targetTracksChip",
  "modal.header.cleanOnlyChip",
  "modal.header.balanceHitsChip",
  "modal.header.balanceBalancedChip",
  "modal.header.balanceDiscoveryChip",
  "modal.header.partialBannerTitle",
  "modal.header.partialInsufficientTracksSingular",
  "modal.header.partialInsufficientTracks",
  "modal.header.partialInsufficientTracksGeneric",
  "modal.header.partialInsufficientDuration",
  "modal.header.partialInsufficientDurationGeneric",
  "modal.header.partialDurationExceeds",
  "modal.header.partialDurationExceedsGeneric",
  "modal.header.partialDurationOutsideTolerance",
  "modal.header.partialDurationOutsideToleranceGeneric",
  "modal.header.partialGeneric",
];

const MODAL_KEYS: TranslationKey[] = [
  "modal.closeLabel",
  "modal.dialogFallbackTitle",
  "modal.headerRegionLabel",
  "modal.tracklistRegionLabel",
  "modal.playerRegionLabel",
  "modal.tracksCountSingular",
  "modal.tracksCount",
  "modal.emptyTracklist",
];

const STORY_KEYS: TranslationKey[] = [
  "story.eyebrow",
  "story.heading",
  "story.items.moodTimeTitle",
  "story.items.moodTimeBody",
  "story.items.verifiedPreviewsTitle",
  "story.items.verifiedPreviewsBody",
  "story.items.cleanDiscoveryTitle",
  "story.items.cleanDiscoveryBody",
];

const TECHNICAL_JARGON_PATTERN =
  /\b(llm|llms|api|apis|openapi|json|http|https|webgl|endpoint|endpoints|pipeline|pipelines)\b/i;

function collectLeafEntries(record: Record<string, unknown>, prefix = ""): Array<[string, string]> {
  const entries: Array<[string, string]> = [];

  for (const [key, value] of Object.entries(record)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.push([path, value]);
    } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      entries.push(...collectLeafEntries(value as Record<string, unknown>, path));
    } else {
      throw new Error(`Unexpected non-string leaf value at "${path}"`);
    }
  }

  return entries;
}

function getValueByKey(dictionary: Dictionary, key: TranslationKey): string {
  let current: unknown = dictionary;
  for (const segment of key.split(".")) {
    if (typeof current !== "object" || current === null || Array.isArray(current)) {
      throw new Error(`Missing string translation for key "${key}"`);
    }
    current = (current as Record<string, unknown>)[segment];
  }
  if (typeof current !== "string") {
    throw new Error(`Missing string translation for key "${key}"`);
  }
  return current;
}

function runInitScript(script: string): void {
  const scriptElement = document.createElement("script");
  scriptElement.textContent = script;
  document.head.appendChild(scriptElement);
  scriptElement.remove();
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = "en";
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when a test intentionally mocks localStorage to throw.
  }
}

beforeEach(() => {
  resetDocumentAndStorage();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetDocumentAndStorage();
});

describe("locale utilities", () => {
  it("CA-1: exposes contract constants and validates locale values", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(SUPPORTED_LOCALES).toEqual(["en", "es"]);
    expect(LOCALE_STORAGE_KEY).toBe("feltlist-locale");

    expect(isLocale("en")).toBe(true);
    expect(isLocale("es")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("EN")).toBe(false);
    expect(isLocale("ES")).toBe(false);
    expect(isLocale("")).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(42)).toBe(false);
  });

  it("CA-4: readStoredLocale returns en when localStorage is empty and es when saved", () => {
    expect(readStoredLocale()).toBe("en");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");
    expect(readStoredLocale()).toBe("es");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    expect(readStoredLocale()).toBe("en");
  });

  it.each(["fr", "", "{invalid-json", "ES", "null"])(
    "CA-4: readStoredLocale ignores corrupt value %j and falls back safely",
    (corruptValue) => {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, corruptValue);

      expect(readStoredLocale()).toBe("en");
      expect(readStoredLocale("es")).toBe("es");
    },
  );

  it("CA-4: readStoredLocale and writeStoredLocale handle SecurityError without throwing", () => {
    const securityError = new DOMException("Access denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    expect(readStoredLocale()).toBe("en");
    expect(readStoredLocale("es")).toBe("es");
    expect(() => writeStoredLocale("es")).not.toThrow();
  });

  it("CA-4: writeStoredLocale and applyLocaleToDocument persist and sync html[lang]", () => {
    writeStoredLocale("es");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("es");
    expect(readStoredLocale()).toBe("es");

    applyLocaleToDocument("es");
    expect(document.documentElement.lang).toBe("es");

    applyLocaleToDocument("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("CA-4: getLocaleInitScript sets html[lang] to es when stored value is es", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "es");

    const script = getLocaleInitScript();
    expect(typeof script).toBe("string");
    expect(script.length).toBeGreaterThan(0);

    runInitScript(script);

    expect(document.documentElement.lang).toBe("es");
  });

  it("CA-4: getLocaleInitScript keeps html[lang] as en when localStorage is empty", () => {
    document.documentElement.lang = "es";

    runInitScript(getLocaleInitScript());

    expect(document.documentElement.lang).toBe("en");
  });

  it.each(["fr", "", "{invalid-json", "ES"])(
    "CA-4: getLocaleInitScript ignores corrupt value %j and keeps en",
    (corruptValue) => {
      document.documentElement.lang = "es";
      window.localStorage.setItem(LOCALE_STORAGE_KEY, corruptValue);

      runInitScript(getLocaleInitScript());

      expect(document.documentElement.lang).toBe("en");
    },
  );

  it("CA-4: getLocaleInitScript catches localStorage SecurityError and sets en", () => {
    document.documentElement.lang = "es";
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Access denied", "SecurityError");
    });

    expect(() => runInitScript(getLocaleInitScript())).not.toThrow();
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("dictionaries and translate", () => {
  it("CA-1: en and es dictionaries share identical non-empty keys", () => {
    const enDict: Dictionary = getDictionary("en");
    const esDict: Dictionary = getDictionary("es");

    expect(enDict).toEqual(dictionaries.en);
    expect(esDict).toEqual(dictionaries.es);

    const enEntries = collectLeafEntries(enDict as unknown as Record<string, unknown>);
    const esEntries = collectLeafEntries(esDict as unknown as Record<string, unknown>);

    const enKeys = enEntries.map(([key]) => key).sort();
    const esKeys = esEntries.map(([key]) => key).sort();

    expect(enKeys).toEqual(esKeys);
    expect(enKeys).toEqual([...EXPECTED_KEYS].sort());

    for (const [, value] of enEntries) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
    for (const [, value] of esEntries) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it("CA-1: keeps exact English theme labels required for ThemeToggle compatibility", () => {
    expect(translate("en", "theme.ariaLabel")).toBe("Dark mode");
    expect(translate("en", "theme.switchToLight")).toBe("Switch to light mode");
    expect(translate("en", "theme.switchToDark")).toBe("Switch to dark mode");
  });

  it("CA-1: translate returns the matching en and es entries for every key", () => {
    for (const key of EXPECTED_KEYS) {
      expect(translate("en", key)).toBe(getValueByKey(dictionaries.en, key));
      expect(translate("es", key)).toBe(getValueByKey(dictionaries.es, key));
    }

    expect(translate("en", "theme.ariaLabel")).not.toBe(translate("es", "theme.ariaLabel"));
    expect(translate("en", "language.groupLabel")).not.toBe(translate("es", "language.groupLabel"));
    expect(translate("en", "home.tagline")).not.toBe(translate("es", "home.tagline"));
    expect(translate("en", "hero.eyebrow")).not.toBe(translate("es", "hero.eyebrow"));
    expect(translate("en", "hero.headline")).not.toBe(translate("es", "hero.headline"));
    expect(translate("en", "hero.composerSlotLabel")).not.toBe(
      translate("es", "hero.composerSlotLabel"),
    );
    expect(translate("en", "hero.stageSlotLabel")).not.toBe(translate("es", "hero.stageSlotLabel"));
  });

  it("CA-2: defines exact hero editorial and slot labels for en and es", () => {
    expect(translate("en", "hero.eyebrow")).toBe("Mood-to-playlist studio");
    expect(translate("en", "hero.headline")).toBe("Turn a mood into a real playlist");
    expect(translate("en", "hero.composerSlotLabel")).toBe("Prompt composer");
    expect(translate("en", "hero.stageSlotLabel")).toBe("Featured album covers");

    expect(translate("es", "hero.eyebrow")).toBe("Estudio de playlists por estado de ánimo");
    expect(translate("es", "hero.headline")).toBe(
      "Convierte tu estado de ánimo en una playlist real",
    );
    expect(translate("es", "hero.composerSlotLabel")).toBe("Compositor de prompt");
    expect(translate("es", "hero.stageSlotLabel")).toBe("Portadas destacadas");
  });

  it("CA-4: defines and interpolates deck keys in en and es", () => {
    expect(
      translate("en", "deck.nextCoverAction", {
        title: "Midnight Drive",
        position: 1,
        total: 5,
      }),
    ).toBe("Next album cover: Midnight Drive (1 of 5)");
    expect(
      translate("en", "deck.statusAnnouncement", {
        title: "Midnight Drive",
        mood: "Neon rain & synth pulse",
        position: 1,
        total: 5,
      }),
    ).toBe("Showing Midnight Drive — Neon rain & synth pulse (1 of 5)");
    expect(translate("en", "deck.previousCoverAction")).toBe("Previous album cover");
    expect(translate("en", "deck.hint")).toBe("Click, drag, or use arrow keys to flip");

    expect(
      translate("es", "deck.nextCoverAction", {
        title: "Ruta de Medianoche",
        position: 1,
        total: 5,
      }),
    ).toBe("Siguiente portada: Ruta de Medianoche (1 de 5)");
    expect(
      translate("es", "deck.statusAnnouncement", {
        title: "Ruta de Medianoche",
        mood: "Lluvia neón y pulso synth",
        position: 1,
        total: 5,
      }),
    ).toBe("Mostrando Ruta de Medianoche — Lluvia neón y pulso synth (1 de 5)");
    expect(translate("es", "deck.previousCoverAction")).toBe("Portada anterior");
    expect(translate("es", "deck.hint")).toBe("Haz clic, arrastra o usa las flechas para pasar");

    const enTitle = translate("en", "deck.covers.midnightDriveTitle");
    const esTitle = translate("es", "deck.covers.midnightDriveTitle");
    expect(enTitle).toBe("Midnight Drive");
    expect(esTitle).toBe("Ruta de Medianoche");
    expect(enTitle).not.toBe(esTitle);
  });

  it("CA-1: translate interpolates params including zero and preserves missing placeholders", () => {
    const originalTagline = dictionaries.en.home.tagline;
    try {
      dictionaries.en.home.tagline = "Hello {name}, {count} tracks for {mood}";

      expect(translate("en", "home.tagline", { name: "Ada", count: 0 })).toBe(
        "Hello Ada, 0 tracks for {mood}",
      );
      expect(translate("en", "home.tagline")).toBe("Hello {name}, {count} tracks for {mood}");
    } finally {
      dictionaries.en.home.tagline = originalTagline;
    }

    expect(translate("en", "common.brandName", { unused: "value" })).toBe(
      dictionaries.en.common.brandName,
    );
  });

  it("CA-1: defines clear, jargon-free story copy in en and es", () => {
    for (const key of STORY_KEYS) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }

    expect(translate("en", "story.items.verifiedPreviewsBody")).toMatch(/\b30\b/);
    expect(translate("es", "story.items.verifiedPreviewsBody")).toMatch(/\b30\b/);
  });

  it("CA-2: defines footer keys, interpolates author, and describes new-tab links in en and es", () => {
    expect(translate("en", "footer.craftedBy", { author: "sebastianmlz" })).toBe(
      "Crafted by sebastianmlz",
    );
    expect(translate("es", "footer.craftedBy", { author: "sebastianmlz" })).toBe(
      "Creado por sebastianmlz",
    );

    expect(translate("en", "footer.ariaLabel")).not.toBe("footer.ariaLabel");
    expect(translate("es", "footer.ariaLabel")).not.toBe("footer.ariaLabel");
    expect(translate("en", "footer.ariaLabel")).not.toBe(translate("es", "footer.ariaLabel"));

    expect(translate("en", "footer.portfolioLabel")).toBe("Portfolio");
    expect(translate("es", "footer.portfolioLabel")).toBe("Portafolio");
    expect(translate("en", "footer.githubLabel")).toBe("GitHub");
    expect(translate("es", "footer.githubLabel")).toBe("GitHub");

    for (const ariaKey of ["footer.portfolioAriaLabel", "footer.githubAriaLabel"] as const) {
      const enAria = translate("en", ariaKey);
      const esAria = translate("es", ariaKey);

      expect(enAria).toContain("sebastianmlz");
      expect(esAria).toContain("sebastianmlz");
      expect(enAria).toMatch(/new tab/i);
      expect(esAria).toMatch(/nueva pestaña/i);
    }
  });

  it("CA-1: defines distinct non-empty composer example labels and prompts in en and es", () => {
    const exampleKeys: TranslationKey[] = [
      "composer.examples.morningRunLabel",
      "composer.examples.morningRunPrompt",
      "composer.examples.lateNightFocusLabel",
      "composer.examples.lateNightFocusPrompt",
      "composer.examples.sunsetDriveLabel",
      "composer.examples.sunsetDrivePrompt",
      "composer.examples.rainyCafeLabel",
      "composer.examples.rainyCafePrompt",
    ];

    expect(translate("en", "composer.examplesLabel")).not.toBe(
      translate("es", "composer.examplesLabel"),
    );

    for (const key of exampleKeys) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
    }
  });

  it("CA-2: interpolates composer length guidance and counter messages in en and es", () => {
    expect(translate("en", "composer.charCount", { count: 42, max: 1000 })).toBe("42 / 1000");
    expect(translate("es", "composer.charCount", { count: 42, max: 1000 })).toBe("42 / 1000");

    expect(translate("en", "composer.hint", { min: 3 })).toBe(
      "Write at least 3 characters — include mood, activity, or duration.",
    );
    expect(translate("es", "composer.hint", { min: 3 })).toBe(
      "Escribe al menos 3 caracteres: incluye ánimo, actividad o duración.",
    );

    expect(translate("en", "composer.tooShortError", { min: 3 })).toBe(
      "Please enter at least 3 characters so we can match real tracks.",
    );
    expect(translate("es", "composer.tooShortError", { min: 3 })).toBe(
      "Escribe al menos 3 caracteres para encontrar canciones reales.",
    );

    expect(translate("en", "composer.tooLongError", { overflow: 5, max: 1000 })).toBe(
      "Prompt is 5 characters over the 1000-character limit.",
    );
    expect(translate("es", "composer.tooLongError", { overflow: 5, max: 1000 })).toBe(
      "El prompt supera el límite de 1000 caracteres por 5.",
    );
  });

  it("CA-4: interpolates composer.readySummary and localizes composer chrome in en and es", () => {
    expect(
      translate("en", "composer.readySummary", {
        title: "Midnight Run",
        count: 10,
      }),
    ).toBe("Playlist ready: Midnight Run (10 tracks)");
    expect(
      translate("es", "composer.readySummary", {
        title: "Ruta Nocturna",
        count: 10,
      }),
    ).toBe("Playlist lista: Ruta Nocturna (10 canciones)");

    for (const key of [
      "composer.inputLabel",
      "composer.placeholder",
      "composer.submitLabel",
      "composer.submittingLabel",
      "composer.submitFallbackError",
    ] as const) {
      expect(translate("en", key)).not.toBe(key);
      expect(translate("es", key)).not.toBe(key);
      expect(translate("en", key)).not.toBe(translate("es", key));
    }
  });

  it("CA-2: defines jargon-free loading step messages and CA-3 cancel copy in en and es", () => {
    const loadingStepKeys: TranslationKey[] = [
      "composer.loadingSteps.readingMood",
      "composer.loadingSteps.matchingTracks",
      "composer.loadingSteps.fittingDuration",
      "composer.loadingSteps.checkingPreviews",
    ];

    expect(translate("en", "composer.cancelLabel")).toBe("Cancel");
    expect(translate("es", "composer.cancelLabel")).toBe("Cancelar");
    expect(translate("en", "composer.cancelledStatus")).toBe(
      "Generation cancelled. You can edit your prompt or try again.",
    );
    expect(translate("es", "composer.cancelledStatus")).toBe(
      "Generación cancelada. Puedes editar tu prompt o intentarlo de nuevo.",
    );

    expect(translate("en", "composer.loadingSteps.readingMood")).toBe("Reading your mood…");
    expect(translate("en", "composer.loadingSteps.matchingTracks")).toBe("Matching real tracks…");
    expect(translate("en", "composer.loadingSteps.fittingDuration")).toBe(
      "Fitting duration & balance…",
    );
    expect(translate("en", "composer.loadingSteps.checkingPreviews")).toBe(
      "Checking 30-second previews…",
    );

    expect(translate("es", "composer.loadingSteps.readingMood")).toBe(
      "Leyendo tu estado de ánimo…",
    );
    expect(translate("es", "composer.loadingSteps.matchingTracks")).toBe(
      "Buscando canciones reales…",
    );
    expect(translate("es", "composer.loadingSteps.fittingDuration")).toBe(
      "Ajustando duración y balance…",
    );
    expect(translate("es", "composer.loadingSteps.checkingPreviews")).toBe(
      "Verificando avances de 30 segundos…",
    );

    for (const key of [
      "composer.cancelLabel",
      "composer.cancelledStatus",
      ...loadingStepKeys,
    ] as TranslationKey[]) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }
  });

  it("CA-1: defines distinct, jargon-free composer.errors messages in en and es", () => {
    const errorMessageKeys: TranslationKey[] = [
      "composer.errors.validationError",
      "composer.errors.insufficientTracks",
      "composer.errors.rateLimited",
      "composer.errors.llmQuotaExceeded",
      "composer.errors.llmUnavailable",
      "composer.errors.catalogUnavailable",
      "composer.errors.requestTimeout",
      "composer.errors.notFound",
      "composer.errors.internalError",
      "composer.errors.networkError",
      "composer.errors.invalidResponse",
    ];

    const enMessages = errorMessageKeys.map((key) => translate("en", key));
    const esMessages = errorMessageKeys.map((key) => translate("es", key));

    for (const [index, key] of errorMessageKeys.entries()) {
      const enValue = enMessages[index]!;
      const esValue = esMessages[index]!;

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }

    const fallbackEn = translate("en", "composer.submitFallbackError");
    const fallbackEs = translate("es", "composer.submitFallbackError");

    expect(new Set([...enMessages, fallbackEn]).size).toBe(errorMessageKeys.length + 1);
    expect(new Set([...esMessages, fallbackEs]).size).toBe(errorMessageKeys.length + 1);
    expect(fallbackEn).not.toMatch(TECHNICAL_JARGON_PATTERN);
    expect(fallbackEs).not.toMatch(TECHNICAL_JARGON_PATTERN);
  });

  it("CA-2: interpolates composer.errors.retryCountdown and localizes retry controls in en and es", () => {
    const controlKeys: TranslationKey[] = [
      "composer.errors.retryAction",
      "composer.errors.retryCountdown",
      "composer.errors.retryReady",
    ];

    expect(translate("en", "composer.errors.retryAction")).toBe("Try again");
    expect(translate("es", "composer.errors.retryAction")).toBe("Intentar de nuevo");

    expect(translate("en", "composer.errors.retryCountdown", { seconds: 12 })).toBe(
      "Try again in 12s",
    );
    expect(translate("es", "composer.errors.retryCountdown", { seconds: 12 })).toBe(
      "Intenta de nuevo en 12s",
    );
    expect(translate("en", "composer.errors.retryCountdown", { seconds: 0 })).toBe(
      "Try again in 0s",
    );
    expect(translate("es", "composer.errors.retryCountdown", { seconds: 0 })).toBe(
      "Intenta de nuevo en 0s",
    );

    expect(translate("en", "composer.errors.retryReady")).toBe("You can try again now.");
    expect(translate("es", "composer.errors.retryReady")).toBe("Ya puedes intentarlo de nuevo.");

    for (const key of controlKeys) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }
  });

  it("CA-2: defines and interpolates composer reopen keys in en and es without technical jargon", () => {
    expect(translate("en", "composer.reopenLabel")).toBe("Open last playlist");
    expect(translate("es", "composer.reopenLabel")).toBe("Abrir última playlist");

    expect(
      translate("en", "composer.reopenSummary", {
        title: "Midnight Run",
        count: 10,
      }),
    ).toBe("Midnight Run (10 tracks)");
    expect(
      translate("es", "composer.reopenSummary", {
        title: "Ruta Nocturna",
        count: 10,
      }),
    ).toBe("Ruta Nocturna (10 canciones)");

    expect(
      translate("en", "composer.reopenSummary", {
        title: "Empty Mix",
        count: 0,
      }),
    ).toBe("Empty Mix (0 tracks)");
    expect(
      translate("es", "composer.reopenSummary", {
        title: "Mezcla Vacía",
        count: 0,
      }),
    ).toBe("Mezcla Vacía (0 canciones)");

    for (const key of ["composer.reopenLabel", "composer.reopenSummary"] as const) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }
  });

  it("CA-1: defines non-empty, jargon-free modal keys with en/es parity", () => {
    for (const key of MODAL_KEYS) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }

    expect(translate("en", "modal.closeLabel")).toBe("Close playlist");
    expect(translate("es", "modal.closeLabel")).toBe("Cerrar playlist");
    expect(translate("en", "modal.dialogFallbackTitle")).toBe("Generated playlist");
    expect(translate("es", "modal.dialogFallbackTitle")).toBe("Playlist generada");
    expect(translate("en", "modal.headerRegionLabel")).toBe("Playlist summary");
    expect(translate("es", "modal.headerRegionLabel")).toBe("Resumen de la playlist");
    expect(translate("en", "modal.tracklistRegionLabel")).toBe("Playlist tracks");
    expect(translate("es", "modal.tracklistRegionLabel")).toBe("Canciones de la playlist");
    expect(translate("en", "modal.playerRegionLabel")).toBe("Preview player");
    expect(translate("es", "modal.playerRegionLabel")).toBe("Reproductor de avances");
    expect(translate("en", "modal.emptyTracklist")).toBe("No tracks available in this playlist.");
    expect(translate("es", "modal.emptyTracklist")).toBe(
      "No hay canciones disponibles en esta playlist.",
    );
  });

  it("CA-4: interpolates modal.tracksCount including zero in en and es without technical jargon", () => {
    const enCount = translate("en", "modal.tracksCount", { count: 12 });
    const esCount = translate("es", "modal.tracksCount", { count: 12 });
    const enZero = translate("en", "modal.tracksCount", { count: 0 });
    const esZero = translate("es", "modal.tracksCount", { count: 0 });

    expect(translate("en", "modal.tracksCountSingular")).toBe("1 track");
    expect(translate("es", "modal.tracksCountSingular")).toBe("1 canción");
    expect(enCount).toBe("12 tracks");
    expect(esCount).toBe("12 canciones");
    expect(enZero).toBe("0 tracks");
    expect(esZero).toBe("0 canciones");

    expect(enCount).not.toBe(esCount);
    expect(enZero).not.toBe(esZero);
    expect(enCount).not.toMatch(TECHNICAL_JARGON_PATTERN);
    expect(esCount).not.toMatch(TECHNICAL_JARGON_PATTERN);
    expect(enZero).not.toMatch(TECHNICAL_JARGON_PATTERN);
    expect(esZero).not.toMatch(TECHNICAL_JARGON_PATTERN);
  });

  it("CA-1: defines non-empty, jargon-free modal.header keys with en/es parity", () => {
    for (const key of MODAL_HEADER_KEYS) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }
  });

  it("CA-4: interpolates modal.header collage, metrics, and constraint chip labels in en and es", () => {
    expect(
      translate("en", "modal.header.collageAriaLabel", {
        title: "Midnight Run",
      }),
    ).toBe("Album cover collage for Midnight Run");
    expect(
      translate("es", "modal.header.collageAriaLabel", {
        title: "Ruta Nocturna",
      }),
    ).toBe("Collage de portadas de Ruta Nocturna");

    expect(translate("en", "modal.header.metricsLabel")).toBe("Playlist metrics");
    expect(translate("es", "modal.header.metricsLabel")).toBe("Métricas de la playlist");
    expect(translate("en", "modal.header.totalDurationLabel")).toBe("Total duration");
    expect(translate("es", "modal.header.totalDurationLabel")).toBe("Duración total");
    expect(translate("en", "modal.header.constraintsListLabel")).toBe("Applied constraints");
    expect(translate("es", "modal.header.constraintsListLabel")).toBe("Restricciones aplicadas");

    expect(translate("en", "modal.header.targetDurationChip", { duration: "30 min" })).toBe(
      "Target: 30 min",
    );
    expect(translate("es", "modal.header.targetDurationChip", { duration: "30 min" })).toBe(
      "Meta: 30 min",
    );
    expect(translate("en", "modal.header.targetTracksChipSingular")).toBe("Target: 1 track");
    expect(translate("es", "modal.header.targetTracksChipSingular")).toBe("Meta: 1 canción");
    expect(translate("en", "modal.header.targetTracksChip", { count: 8 })).toBe("Target: 8 tracks");
    expect(translate("es", "modal.header.targetTracksChip", { count: 8 })).toBe(
      "Meta: 8 canciones",
    );
    expect(translate("en", "modal.header.targetTracksChip", { count: 0 })).toBe("Target: 0 tracks");
    expect(translate("es", "modal.header.targetTracksChip", { count: 0 })).toBe(
      "Meta: 0 canciones",
    );

    expect(translate("en", "modal.header.cleanOnlyChip")).toBe("Clean only");
    expect(translate("es", "modal.header.cleanOnlyChip")).toBe("Solo limpias");
    expect(translate("en", "modal.header.balanceHitsChip")).toBe("Popular hits");
    expect(translate("es", "modal.header.balanceHitsChip")).toBe("Éxitos");
    expect(translate("en", "modal.header.balanceBalancedChip")).toBe("Balanced mix");
    expect(translate("es", "modal.header.balanceBalancedChip")).toBe("Mix equilibrado");
    expect(translate("en", "modal.header.balanceDiscoveryChip")).toBe("Hidden gems");
    expect(translate("es", "modal.header.balanceDiscoveryChip")).toBe("Descubrimientos");
  });

  it("CA-2: interpolates modal.header partial fulfillment messages in en and es", () => {
    expect(translate("en", "modal.header.partialBannerTitle")).toBe("Partial match");
    expect(translate("es", "modal.header.partialBannerTitle")).toBe("Coincidencia parcial");

    expect(translate("en", "modal.header.partialInsufficientTracksSingular")).toBe(
      "We found 1 fewer track than requested while keeping only verified matches.",
    );
    expect(translate("es", "modal.header.partialInsufficientTracksSingular")).toBe(
      "Encontramos 1 canción menos de lo pedido para mantener solo resultados verificados.",
    );
    expect(translate("en", "modal.header.partialInsufficientTracks", { count: 3 })).toBe(
      "We found 3 fewer tracks than requested while keeping only verified matches.",
    );
    expect(translate("es", "modal.header.partialInsufficientTracks", { count: 3 })).toBe(
      "Encontramos 3 canciones menos de lo pedido para mantener solo resultados verificados.",
    );
    expect(translate("en", "modal.header.partialInsufficientTracksGeneric")).toBe(
      "We found fewer tracks than requested while keeping only verified matches.",
    );
    expect(translate("es", "modal.header.partialInsufficientTracksGeneric")).toBe(
      "Encontramos menos canciones de lo pedido para mantener solo resultados verificados.",
    );

    expect(translate("en", "modal.header.partialInsufficientDuration", { duration: "5 min" })).toBe(
      "This playlist is about 5 min shorter than requested based on available verified tracks.",
    );
    expect(translate("es", "modal.header.partialInsufficientDuration", { duration: "5 min" })).toBe(
      "Esta playlist dura aproximadamente 5 min menos de lo pedido según las canciones verificadas disponibles.",
    );
    expect(translate("en", "modal.header.partialInsufficientDurationGeneric")).toBe(
      "This playlist is shorter than requested based on available verified tracks.",
    );
    expect(translate("es", "modal.header.partialInsufficientDurationGeneric")).toBe(
      "Esta playlist es más corta de lo pedido según las canciones verificadas disponibles.",
    );

    expect(translate("en", "modal.header.partialDurationExceeds", { duration: "4 min" })).toBe(
      "This playlist is about 4 min longer than requested to fit complete tracks.",
    );
    expect(translate("es", "modal.header.partialDurationExceeds", { duration: "4 min" })).toBe(
      "Esta playlist dura aproximadamente 4 min más de lo pedido para incluir canciones completas.",
    );
    expect(translate("en", "modal.header.partialDurationExceedsGeneric")).toBe(
      "This playlist is longer than requested to fit complete tracks.",
    );
    expect(translate("es", "modal.header.partialDurationExceedsGeneric")).toBe(
      "Esta playlist supera la duración pedida para incluir canciones completas.",
    );

    expect(
      translate("en", "modal.header.partialDurationOutsideTolerance", { duration: "3 min" }),
    ).toBe(
      "Total length differs from your target by about 3 min to keep complete verified tracks.",
    );
    expect(
      translate("es", "modal.header.partialDurationOutsideTolerance", { duration: "3 min" }),
    ).toBe(
      "La duración total varía aproximadamente 3 min respecto a tu meta para mantener canciones completas verificadas.",
    );
    expect(translate("en", "modal.header.partialDurationOutsideToleranceGeneric")).toBe(
      "Total length could not match your exact target while keeping verified tracks.",
    );
    expect(translate("es", "modal.header.partialDurationOutsideToleranceGeneric")).toBe(
      "La duración total no pudo ajustarse con exactitud a tu meta manteniendo canciones verificadas.",
    );

    expect(translate("en", "modal.header.partialGeneric")).toBe(
      "Some of your constraints could only be partially met with available verified tracks.",
    );
    expect(translate("es", "modal.header.partialGeneric")).toBe(
      "Algunas de tus restricciones solo pudieron cumplirse parcialmente con las canciones verificadas disponibles.",
    );
  });

  it("CA-1: defines non-empty, jargon-free modal.tracklist keys with en/es parity", () => {
    for (const key of MODAL_TRACKLIST_KEYS) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue.trim().length).toBeGreaterThan(0);
      expect(esValue.trim().length).toBeGreaterThan(0);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }

    expect(translate("en", "modal.tracklist.playingStatus")).toBe("Playing");
    expect(translate("es", "modal.tracklist.playingStatus")).toBe("Reproduciendo");
    expect(translate("en", "modal.tracklist.noPreviewBadge")).toBe("No preview");
    expect(translate("es", "modal.tracklist.noPreviewBadge")).toBe("Sin avance");
    expect(translate("en", "modal.tracklist.explicitLabel")).toBe("Explicit");
    expect(translate("es", "modal.tracklist.explicitLabel")).toBe("Explícita");
    expect(translate("en", "modal.tracklist.openExternalLabel")).toBe("Open in Deezer");
    expect(translate("es", "modal.tracklist.openExternalLabel")).toBe("Abrir en Deezer");
    expect(translate("en", "modal.tracklist.durationLabel")).toBe("Duration");
    expect(translate("es", "modal.tracklist.durationLabel")).toBe("Duración");
    expect(translate("en", "modal.tracklist.attributionRegionLabel")).toBe(
      "Music catalog attribution",
    );
    expect(translate("es", "modal.tracklist.attributionRegionLabel")).toBe(
      "Atribución del catálogo musical",
    );
    expect(translate("en", "modal.tracklist.poweredByDeezer")).toBe("Catalog & metadata by");
    expect(translate("es", "modal.tracklist.poweredByDeezer")).toBe("Catálogo y metadatos de");
    expect(translate("en", "modal.tracklist.deezerLinkAriaLabel")).toBe(
      "Visit Deezer (opens in a new tab)",
    );
    expect(translate("es", "modal.tracklist.deezerLinkAriaLabel")).toBe(
      "Visitar Deezer (se abre en una nueva pestaña)",
    );
    expect(translate("en", "modal.tracklist.itunesLinkAriaLabel")).toBe(
      "Visit iTunes (opens in a new tab)",
    );
    expect(translate("es", "modal.tracklist.itunesLinkAriaLabel")).toBe(
      "Visitar iTunes (se abre en una nueva pestaña)",
    );
  });

  it("CA-2: interpolates modal.tracklist play, pause, no-preview, and external link ARIA labels in en and es", () => {
    expect(
      translate("en", "modal.tracklist.playPreviewLabel", {
        title: "Midnight Drive",
        artist: "Neon Pulse",
      }),
    ).toBe("Play 30-second preview of Midnight Drive by Neon Pulse");
    expect(
      translate("es", "modal.tracklist.playPreviewLabel", {
        title: "Ruta de Medianoche",
        artist: "Pulso Neón",
      }),
    ).toBe("Reproducir avance de 30 segundos de Ruta de Medianoche por Pulso Neón");

    expect(
      translate("en", "modal.tracklist.pausePreviewLabel", {
        title: "Midnight Drive",
        artist: "Neon Pulse",
      }),
    ).toBe("Pause preview of Midnight Drive by Neon Pulse");
    expect(
      translate("es", "modal.tracklist.pausePreviewLabel", {
        title: "Ruta de Medianoche",
        artist: "Pulso Neón",
      }),
    ).toBe("Pausar avance de Ruta de Medianoche por Pulso Neón");

    expect(
      translate("en", "modal.tracklist.noPreviewAriaLabel", {
        title: "Midnight Drive",
      }),
    ).toBe("No 30-second preview available for Midnight Drive");
    expect(
      translate("es", "modal.tracklist.noPreviewAriaLabel", {
        title: "Ruta de Medianoche",
      }),
    ).toBe("No hay avance de 30 segundos disponible para Ruta de Medianoche");

    expect(
      translate("en", "modal.tracklist.openExternalAriaLabel", {
        title: "Midnight Drive",
        artist: "Neon Pulse",
      }),
    ).toBe("Open Midnight Drive by Neon Pulse on Deezer (opens in a new tab)");
    expect(
      translate("es", "modal.tracklist.openExternalAriaLabel", {
        title: "Ruta de Medianoche",
        artist: "Pulso Neón",
      }),
    ).toBe("Abrir Ruta de Medianoche de Pulso Neón en Deezer (se abre en una nueva pestaña)");
  });

  it("CA-3: defines modal.tracklist attribution labels without leaking technical jargon in en and es", () => {
    const attributionKeys: TranslationKey[] = [
      "modal.tracklist.attributionRegionLabel",
      "modal.tracklist.poweredByDeezer",
      "modal.tracklist.deezerLinkAriaLabel",
      "modal.tracklist.itunesLinkAriaLabel",
    ];

    for (const key of attributionKeys) {
      const enValue = translate("en", key);
      const esValue = translate("es", key);

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }

    expect(translate("en", "modal.tracklist.deezerLinkAriaLabel")).toMatch(/new tab/i);
    expect(translate("es", "modal.tracklist.deezerLinkAriaLabel")).toMatch(/nueva pestaña/i);
    expect(translate("en", "modal.tracklist.itunesLinkAriaLabel")).toMatch(/new tab/i);
    expect(translate("es", "modal.tracklist.itunesLinkAriaLabel")).toMatch(/nueva pestaña/i);
  });

  it("CA-4: keeps all modal.tracklist labels distinct between en and es and free of unreplaced placeholders when interpolated", () => {
    for (const key of MODAL_TRACKLIST_KEYS) {
      const enValue = translate("en", key, { title: "Solaris", artist: "Vega" });
      const esValue = translate("es", key, { title: "Solaris", artist: "Vega" });

      expect(enValue).not.toBe(key);
      expect(esValue).not.toBe(key);
      expect(enValue).not.toBe(esValue);
      expect(enValue).not.toMatch(/\{\w+\}/);
      expect(esValue).not.toMatch(/\{\w+\}/);
      expect(enValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
      expect(esValue).not.toMatch(TECHNICAL_JARGON_PATTERN);
    }
  });
});
