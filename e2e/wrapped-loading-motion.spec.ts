import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";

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

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

function createPlaylistResponse(overrides: { title?: string; trackCount?: number } = {}) {
  return {
    title: overrides.title ?? "Late Night Lofi Study",
    moodSummary: "Warm instrumental beats for deep focus.",
    coverCollageUrls: ["https://e-cdns-images.dzcdn.net/images/cover/101/250x250.jpg"],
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
        coverUrl: "https://e-cdns-images.dzcdn.net/images/cover/101/250x250.jpg",
        previewUrl: "https://cdns-preview.dzcdn.net/stream/101.mp3",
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

interface Diagnostics {
  consoleErrors: string[];
  hydrationWarnings: string[];
  pageErrors: string[];
}

function trackDiagnostics(page: Page): Diagnostics {
  const diagnostics: Diagnostics = {
    consoleErrors: [],
    hydrationWarnings: [],
    pageErrors: [],
  };

  page.on("pageerror", (error) => {
    diagnostics.pageErrors.push(error.message);
  });

  page.on("console", (message) => {
    const text = message.text();
    const type = message.type();

    if (type === "error") {
      diagnostics.consoleErrors.push(text);
    }

    if ((type === "warning" || type === "error") && HYDRATION_WARNING_PATTERN.test(text)) {
      diagnostics.hydrationWarnings.push(text);
    }
  });

  return diagnostics;
}

function expectNoDiagnostics(
  diagnostics: Diagnostics,
  options: { allowNetworkConsoleErrors?: boolean } = {},
): void {
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
  if (!options.allowNetworkConsoleErrors) {
    expect(diagnostics.consoleErrors, "Unexpected console errors").toEqual([]);
  }
}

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

async function fulfillCorsPreflight(route: Route): Promise<boolean> {
  if (route.request().method() === "OPTIONS") {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return true;
  }
  return false;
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

test.describe("010-wrapped-loading-motion", () => {
  test("CA-1 / CA-2: activates WrappedLoadingAura, morphs GlassActionButton blocking duplicates, rotates bilingual progress live on EN <-> ES, and announces readySummary on completion", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;
    let releaseResponse: () => void = () => {};
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await responseGate;
      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "010-wrapped-req-1",
        },
        body: JSON.stringify(
          createPlaylistResponse({ title: "Late Night Lofi Study", trackCount: 6 }),
        ),
      });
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

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: Cancel button aborts in-flight request, returns focus to textarea preserving prompt, ignores late response, and allows immediate resubmission", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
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
          await route.fulfill({
            status: 200,
            headers: {
              ...CORS_HEADERS,
              "Content-Type": "application/json",
              "X-Request-Id": "010-wrapped-stale-1",
            },
            body: JSON.stringify(createPlaylistResponse({ title: "Stale Mix", trackCount: 99 })),
          });
        } catch {
          // Expected when Playwright closes the route after browser AbortController.abort().
        }
        return;
      }

      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "010-wrapped-retry-2",
        },
        body: JSON.stringify(createPlaylistResponse({ title: "Second Wind Mix", trackCount: 4 })),
      });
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

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: pressing Escape while focused inside the composer cancels the in-flight request and returns focus to textarea", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let releaseRequest: () => void = () => {};
    const requestGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await requestGate;
      try {
        await route.fulfill({
          status: 200,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            createPlaylistResponse({ title: "Should Be Ignored", trackCount: 3 }),
          ),
        });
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
    expectNoDiagnostics(diagnostics);
  });

  test('CA-4: respects reducedMotion: "reduce", keeps Hero above the fold in idle, and prevents horizontal overflow across Dark and Light modes during loading on desktop', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let releaseRequest: () => void = () => {};
    const requestGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await requestGate;
      try {
        await route.fulfill({
          status: 200,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(createPlaylistResponse()),
        });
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
    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-4: keeps WrappedLoadingAura and Cancel button free of horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in Dark and Light modes during loading`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);
      let releaseRequest: () => void = () => {};
      const requestGate = new Promise<void>((resolve) => {
        releaseRequest = resolve;
      });

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await requestGate;
        try {
          await route.fulfill({
            status: 200,
            headers: {
              ...CORS_HEADERS,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(createPlaylistResponse()),
          });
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
      expectNoDiagnostics(diagnostics);
    });
  }
});
