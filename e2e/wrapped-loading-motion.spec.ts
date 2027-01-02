import { expect, test, type Locator, type Page } from "@playwright/test";
import { mockPreviewAudio } from "./support/audio";

import {
  GENERATE_ENDPOINT_PATTERN,
  createOfflineCoverDataUri,
  expectNoOfflineDiagnostics,
  fulfillCorsPreflight,
  fulfillJson,
  installOfflineGuard,
} from "./support/offline";

test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page }) => {
  await mockPreviewAudio(page);
});

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  submittingLabel: "Generating…",
  cancelLabel: "Cancel",
  cancelledStatus: "Generation cancelled. You can edit your prompt or try again.",
  examplesLabel: "Try an example prompt",
  languageGroup: "Language",
  themeLabel: "Dark mode",
  loadingSteps: {
    readingMood: "Reading your mood…",
    matchingTracks: "Matching real tracks…",
    fittingDuration: "Fitting duration & balance…",
    checkingPreviews: "Checking 30-second previews…",
  },
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  submittingLabel: "Generando…",
  cancelLabel: "Cancelar",
  cancelledStatus: "Generación cancelada. Puedes editar tu prompt o intentarlo de nuevo.",
  examplesLabel: "Prueba un prompt de ejemplo",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  loadingSteps: {
    readingMood: "Leyendo tu estado de ánimo…",
    matchingTracks: "Buscando canciones reales…",
    fittingDuration: "Ajustando duración y balance…",
    checkingPreviews: "Verificando avances de 30 segundos…",
  },
} as const;

const STUDY_COVER_URI = createOfflineCoverDataUri("Study", "#1e40af");

function createPlaylistResponse(overrides: { title?: string; trackCount?: number } = {}) {
  return {
    title: overrides.title ?? "Late Night Lofi Study",
    moodSummary: "Warm instrumental beats for deep focus.",
    coverCollageUrls: [STUDY_COVER_URI],
    totalDurationSec: 210,
    trackCount: overrides.trackCount ?? 1,
    fulfillment: {
      status: "complete",
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: null,
      durationWithinTolerance: null,
    },
    constraintsApplied: {
      targetTrackCount: overrides.trackCount ?? 1,
      allowExplicit: false,
      popularityBalance: "balanced",
      moodTags: ["lofi", "focus"],
    },
    attribution: {
      providers: ["deezer"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
    },
    metrics: {
      llmCalls: 1,
      retryCount: 0,
      retryOutcome: "not_needed",
      resolvedCount: overrides.trackCount ?? 1,
      fallbackUsedCount: 0,
      latencyMs: 1120,
    },
    tracks: [
      {
        isrc: "USRC17607839",
        deezerTrackId: "101",
        title: "Midnight Desk",
        artist: "Loft Tape",
        album: "Quiet Hours",
        durationSec: 210,
        explicit: false,
        popularityRank: 410000,
        coverUrl: STUDY_COVER_URI,
        previewUrl: "https://preview.feltlist.test/101.mp3",
        previewSource: "deezer",
        externalUrl: "https://www.deezer.com/track/101",
        reason: "Relaxed instrumental beat for studying.",
      },
    ],
  };
}

const DESKTOP_VIEWPORT = { width: 1280, height: 800 } as const;
const MOBILE_VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

function getComposerLocators(page: Page, locale: "en" | "es" = "en") {
  const copy = locale === "en" ? EN_COPY : ES_COPY;
  const region = page.getByRole("region", { name: copy.composerRegion });
  return {
    region,
    aura: region.locator("[data-wrapped-loading]"),
    textarea: region.getByRole("textbox", { name: copy.inputLabel }),
    submitButton: region.getByRole("button", { name: copy.submitLabel }),
    submittingButton: region.getByRole("button", { name: copy.submittingLabel }),
    cancelButton: region.getByRole("button", { name: copy.cancelLabel }),
    examplesGroup: region.getByRole("group", { name: copy.examplesLabel }),
    status: region.getByRole("status"),
    alert: region.getByRole("alert"),
  };
}

function getLanguageControls(page: Page, groupLabel: string) {
  const group = page.getByRole("banner").getByRole("group", { name: groupLabel });
  return {
    enButton: group.getByRole("button", { name: /^(en|english)$/i }),
    esButton: group.getByRole("button", { name: /^(es|español)$/i }),
  };
}

async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${label}: page should not overflow horizontally`).toBeLessThanOrEqual(
    clientWidth,
  );
}

async function getRequiredBox(locator: Locator, description: string) {
  const box = await locator.boundingBox();
  expect(box, `${description} should have a visible bounding box`).not.toBeNull();
  const rect = box!;
  expect(rect.width, `${description} should have positive width`).toBeGreaterThan(0);
  expect(rect.height, `${description} should have positive height`).toBeGreaterThan(0);
  return rect;
}

// Motion can write styles directly on each frame, outside the Web Animations API.
async function sampleLoading(surface: Locator) {
  return surface.evaluateAll(async (roots) => {
    const frames = new Set<string>();
    let looping = false;
    for (let i = 0; i < 6; i++) {
      await new Promise(requestAnimationFrame);
      const styles = roots.flatMap((root) => {
        looping ||= root
          .getAnimations({ subtree: true })
          .some((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity);
        return [root, ...root.querySelectorAll("*")].map((node) => {
          const style = getComputedStyle(node);
          return [style.transform, style.opacity, style.rotate, style.translate, style.scale];
        });
      });
      frames.add(JSON.stringify(styles));
    }
    return { moving: frames.size > 1, looping };
  });
}

for (const mode of ["initial", "live"] as const) {
  test(`CA-6: ${mode} reduction stops waves, pulse and spinner while messages and Escape work`, async ({
    page,
  }) => {
    const diagnostics = await installOfflineGuard(page);
    const gate = Promise.withResolvers<void>();
    let posts = 0;
    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      if (route.request().method() !== "POST") return route.fallback();
      posts++;
      await gate.promise;
      await fulfillJson(route, 200, createPlaylistResponse());
    });
    await page.emulateMedia({ reducedMotion: mode === "initial" ? "reduce" : "no-preference" });
    await page.goto("/");
    const composer = getComposerLocators(page);
    const prompt = "Calm ambient music for reading";
    try {
      await composer.textarea.fill(prompt);
      await composer.textarea.press("Enter");
      await expect.poll(() => posts).toBe(1);
      await expect(composer.status).toHaveText(EN_COPY.loadingSteps.readingMood);
      const layers = composer.aura.locator(':scope > [aria-hidden="true"]');
      await expect(layers.first()).toBeVisible();
      await expect(composer.submittingButton).toBeVisible();
      if (mode === "live") {
        // Let the entrance finish so it cannot stand in for the continuous effects.
        await expect(composer.status).toHaveText(EN_COPY.loadingSteps.matchingTracks, {
          timeout: 6000,
        });
        await expect
          .poll(async () => (await sampleLoading(layers.locator("svg"))).moving)
          .toBe(true);
        await expect
          .poll(async () => (await sampleLoading(composer.submittingButton.locator("svg"))).moving)
          .toBe(true);
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
      await expect(composer.aura).toHaveAttribute("data-motion-mode", "reduced");
      const still = { moving: false, looping: false };
      await expect.poll(() => sampleLoading(layers)).toEqual(still);
      await expect.poll(() => sampleLoading(composer.submittingButton)).toEqual(still);
      await expect(composer.status).toHaveText(
        mode === "live"
          ? EN_COPY.loadingSteps.fittingDuration
          : EN_COPY.loadingSteps.matchingTracks,
        { timeout: 6000 },
      );
      await expect(composer.submittingButton).toBeVisible();
      expect(await sampleLoading(layers)).toEqual(still);
      expect(await sampleLoading(composer.submittingButton)).toEqual(still);
      await page.keyboard.press("Escape");
      await expect(composer.status).toHaveText(EN_COPY.cancelledStatus);
      await expect(composer.textarea).toBeFocused();
      await expect(composer.textarea).toHaveValue(prompt);
      await expect(layers).toHaveCount(0);
    } finally {
      gate.resolve();
    }
    expect(posts).toBe(1);
    expectNoOfflineDiagnostics(diagnostics);
  });
}

test.describe("010-wrapped-loading-motion", () => {
  test("CA-1 / CA-2: activates WrappedLoadingAura, morphs GlassActionButton blocking duplicates, rotates bilingual progress live on EN <-> ES, and announces readySummary on completion", async ({
    page,
  }) => {
    const diagnostics = await installOfflineGuard(page);
    let postCount = 0;
    let releaseResponse: () => void = () => {};
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await responseGate;
      await fulfillJson(
        route,
        200,
        createPlaylistResponse({ title: "Late Night Lofi Study", trackCount: 6 }),
        { "X-Request-Id": "010-wrapped-req-1" },
      );
    });

    await page.goto("/");

    const enComposer = getComposerLocators(page, "en");
    await expect(enComposer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    await expect(enComposer.aura).toHaveAttribute("data-motion-mode", "animated");
    await expect(enComposer.cancelButton).toHaveCount(0);

    await enComposer.textarea.fill("Warm instrumental lofi for late-night study");
    await enComposer.submitButton.click();

    await expect(enComposer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(enComposer.aura).toHaveAttribute("data-motion-mode", "animated");
    await expect(enComposer.submittingButton).toHaveAttribute("aria-busy", "true");
    await expect(enComposer.submittingButton).toHaveAttribute("data-loading", "true");
    await expect(enComposer.textarea).toHaveAttribute("readonly", "");
    await expect(enComposer.cancelButton).toBeVisible();
    await expect(enComposer.status).toHaveCount(1);
    await expect(enComposer.status).toHaveText(EN_COPY.loadingSteps.readingMood);

    // Duplicate submissions and example chips are blocked while in flight.
    await enComposer.submittingButton.click({ force: true });
    await enComposer.textarea.press("Enter");
    expect(postCount).toBe(1);

    const chips = enComposer.examplesGroup.getByRole("button");
    const chipCount = await chips.count();
    expect(chipCount).toBe(4);
    for (let i = 0; i < chipCount; i += 1) {
      await expect(chips.nth(i)).toBeDisabled();
    }

    // Wait for the next rotating message in English.
    await expect(enComposer.status).toHaveText(EN_COPY.loadingSteps.matchingTracks, {
      timeout: 6000,
    });

    // Switch EN -> ES live while in flight without cancelling or duplicating the request.
    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    const esComposer = getComposerLocators(page, "es");
    await expect(esComposer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(esComposer.cancelButton).toBeVisible();
    await expect(esComposer.status).toHaveText(ES_COPY.loadingSteps.matchingTracks);
    expect(postCount).toBe(1);

    // Rotation continues in Spanish.
    await expect(esComposer.status).toHaveText(ES_COPY.loadingSteps.fittingDuration, {
      timeout: 6000,
    });

    releaseResponse();

    await expect(esComposer.status).toHaveText(
      "Playlist lista: Late Night Lofi Study (6 canciones)",
    );
    await expect(esComposer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    await expect(esComposer.cancelButton).toHaveCount(0);
    expect(postCount).toBe(1);

    expectNoOfflineDiagnostics(diagnostics);
  });

  test("CA-3: Cancel button aborts in-flight request, returns focus to textarea preserving prompt, ignores late response, and allows immediate resubmission", async ({
    page,
  }) => {
    const diagnostics = await installOfflineGuard(page);
    let postCount = 0;
    const abortedRequests: string[] = [];
    let releaseFirstRequest: () => void = () => {};
    const firstRequestGate = new Promise<void>((resolve) => {
      releaseFirstRequest = resolve;
    });

    page.on("requestfailed", (request) => {
      if (request.url().includes("/playlists/generate")) {
        abortedRequests.push(request.failure()?.errorText ?? "failed");
      }
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;

      if (postCount === 1) {
        await firstRequestGate;
        try {
          await fulfillJson(
            route,
            200,
            createPlaylistResponse({ title: "Stale Mix", trackCount: 99 }),
            { "X-Request-Id": "010-wrapped-stale-1" },
          );
        } catch {
          // Expected when Playwright closes the route after browser AbortController.abort().
        }
        return;
      }

      await fulfillJson(
        route,
        200,
        createPlaylistResponse({ title: "Second Wind Mix", trackCount: 4 }),
        { "X-Request-Id": "010-wrapped-retry-2" },
      );
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    const userPrompt = "Upbeat indie pop for a sunny walk";
    await composer.textarea.fill(userPrompt);
    await composer.submitButton.click();

    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(composer.cancelButton).toBeVisible();
    await expect(composer.status).toHaveText(EN_COPY.loadingSteps.readingMood);

    await composer.cancelButton.click();

    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    await expect(composer.cancelButton).toHaveCount(0);
    await expect(composer.textarea).toHaveValue(userPrompt);
    await expect(composer.textarea).toBeFocused();
    await expect(composer.status).toHaveText(EN_COPY.cancelledStatus);
    await expect(composer.alert).toHaveCount(0);

    // Release the aborted first request and confirm it never overwrites the UI.
    releaseFirstRequest();
    await expect.poll(() => abortedRequests.length).toBeGreaterThanOrEqual(1);
    await expect(composer.status).toHaveText(EN_COPY.cancelledStatus);
    await expect(composer.alert).toHaveCount(0);

    // Immediate resubmission completes normally.
    await composer.submitButton.click();
    await expect(composer.status).toHaveText("Playlist ready: Second Wind Mix (4 tracks)");
    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    expect(postCount).toBe(2);

    expectNoOfflineDiagnostics(diagnostics);
  });

  test("CA-3: pressing Escape while focused inside the composer cancels the in-flight request and returns focus to textarea", async ({
    page,
  }) => {
    const diagnostics = await installOfflineGuard(page);
    let releaseRequest: () => void = () => {};
    const requestGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await requestGate;
      try {
        await fulfillJson(
          route,
          200,
          createPlaylistResponse({ title: "Should Be Ignored", trackCount: 3 }),
        );
      } catch {
        // Expected when aborted before fulfillment.
      }
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    const userPrompt = "Soft piano jazz for a quiet evening";
    await composer.textarea.fill(userPrompt);
    await composer.submitButton.click();

    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(composer.cancelButton).toBeVisible();

    await composer.cancelButton.focus();
    await expect(composer.cancelButton).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    await expect(composer.cancelButton).toHaveCount(0);
    await expect(composer.textarea).toHaveValue(userPrompt);
    await expect(composer.textarea).toBeFocused();
    await expect(composer.status).toHaveText(EN_COPY.cancelledStatus);
    await expect(composer.alert).toHaveCount(0);

    releaseRequest();
    expectNoOfflineDiagnostics(diagnostics);
  });

  test('CA-4: respects reducedMotion: "reduce", keeps Hero above the fold in idle, and prevents horizontal overflow across Dark and Light modes during loading on desktop', async ({
    page,
  }) => {
    const diagnostics = await installOfflineGuard(page);
    let releaseRequest: () => void = () => {};
    const requestGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await requestGate;
      try {
        await fulfillJson(route, 200, createPlaylistResponse());
      } catch {
        // Expected on cancel.
      }
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    const composer = getComposerLocators(page, "en");

    await expect(html).toHaveClass(/\bdark\b/);
    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");
    await expect(composer.aura).toHaveAttribute("data-motion-mode", "reduced");

    await page.evaluate(() => document.fonts.ready);
    const idleBox = await getRequiredBox(composer.region, "desktop dark idle composer");
    expect(idleBox.y + idleBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop dark idle");

    await composer.textarea.fill("Calm ambient music for reading");
    await composer.submitButton.click();

    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(composer.aura).toHaveAttribute("data-motion-mode", "reduced");
    await expect(composer.status).toHaveText(EN_COPY.loadingSteps.readingMood);
    await expect(composer.cancelButton).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop dark loading (reduced motion)");

    // Switch to Light mode while loading and confirm no horizontal overflow.
    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
    await expect(composer.aura).toHaveAttribute("data-motion-mode", "reduced");
    await expect(composer.cancelButton).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop light loading (reduced motion)");

    await composer.cancelButton.click();
    await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");

    releaseRequest();
    expectNoOfflineDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-4: keeps WrappedLoadingAura and Cancel button free of horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in Dark and Light modes during loading`, async ({
      page,
    }) => {
      const diagnostics = await installOfflineGuard(page);
      let releaseRequest: () => void = () => {};
      const requestGate = new Promise<void>((resolve) => {
        releaseRequest = resolve;
      });

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await requestGate;
        try {
          await fulfillJson(route, 200, createPlaylistResponse());
        } catch {
          // Expected on cancel.
        }
      });

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const composer = getComposerLocators(page, "en");

      await composer.textarea.fill("Acoustic indie for a rainy commute");
      await composer.submitButton.click();

      await expect(html).toHaveClass(/\bdark\b/);
      await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
      await expect(composer.cancelButton).toBeVisible();
      await expectNoHorizontalOverflow(page, `${viewport.name} dark loading`);

      await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "active");
      await expect(composer.cancelButton).toBeVisible();
      await expectNoHorizontalOverflow(page, `${viewport.name} light loading`);

      await composer.cancelButton.click();
      await expect(composer.aura).toHaveAttribute("data-wrapped-loading", "idle");

      releaseRequest();
      expectNoOfflineDiagnostics(diagnostics);
    });
  }
});
