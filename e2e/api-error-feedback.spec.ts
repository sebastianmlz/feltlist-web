import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  examplesLabel: "Try an example prompt",
  languageGroup: "Language",
  themeLabel: "Dark mode",
  examples: {
    morningRunLabel: "30 min morning run",
    morningRunPrompt: "30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
  },
  errors: {
    validationError:
      "Your prompt needs a small tweak before we can match tracks. Check the length and wording, then try again.",
    insufficientTracks:
      "We could not find enough matching tracks for that prompt. Try broadening the mood, genre, or constraints.",
    rateLimited: "Too many playlist requests right now. Please wait a moment before trying again.",
    llmQuotaExceeded:
      "Our playlist generator has reached its temporary usage limit. Please check back a bit later.",
    llmUnavailable:
      "The playlist generator is temporarily unavailable. Your prompt is safe — please try again in a moment.",
    catalogUnavailable:
      "The music catalog is temporarily unavailable. Please try again in a moment.",
    requestTimeout:
      "That took longer than expected to build. Please try again — shortening or simplifying your prompt can help.",
    notFound: "We could not reach the playlist service right now. Please try again shortly.",
    internalError:
      "Something went wrong on our side while building your playlist. Please try again in a moment.",
    networkError:
      "Could not connect to the service. Check your internet connection and try again.",
    retryAction: "Try again",
    retryReady: "You can try again now.",
  },
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  examplesLabel: "Prueba un prompt de ejemplo",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  errors: {
    rateLimited:
      "Hay demasiadas solicitudes en este momento. Espera un momento antes de intentarlo de nuevo.",
    llmUnavailable:
      "El generador de playlists no está disponible temporalmente. Tu prompt sigue intacto; inténtalo en un momento.",
    retryAction: "Intentar de nuevo",
    retryReady: "Ya puedes intentarlo de nuevo.",
  },
} as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

const COMPLETE_PLAYLIST_RESPONSE = {
  title: "Recovered Sunset Mix",
  moodSummary: "Warm indie pop and synthwave for a coastal drive.",
  coverCollageUrls: ["https://e-cdns-images.dzcdn.net/images/cover/202/250x250.jpg"],
  totalDurationSec: 210,
  trackCount: 1,
  fulfillment: {
    status: "complete",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: null,
    durationWithinTolerance: null,
  },
  constraintsApplied: {
    targetTrackCount: 1,
    allowExplicit: false,
    popularityBalance: "balanced",
    moodTags: ["indie pop", "sunset"],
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
    resolvedCount: 1,
    fallbackUsedCount: 0,
    latencyMs: 980,
  },
  tracks: [
    {
      isrc: "USRC17607840",
      deezerTrackId: "202",
      title: "Horizon Glow",
      artist: "Coastline Radio",
      album: "Golden Miles",
      durationSec: 210,
      explicit: false,
      popularityRank: 390000,
      coverUrl: "https://e-cdns-images.dzcdn.net/images/cover/202/250x250.jpg",
      previewUrl: "https://cdns-preview.dzcdn.net/stream/202.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/202",
      reason: "Warm synth melody for sunset driving.",
    },
  ],
} as const;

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
    textarea: region.getByRole("textbox", { name: copy.inputLabel }),
    submitButton: region.getByRole("button", { name: copy.submitLabel }),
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

async function fulfillErrorEnvelope(
  route: Route,
  options: {
    status: number;
    code: string;
    message?: string;
    retryAfter?: number;
  },
): Promise<void> {
  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    "Content-Type": "application/json",
    "X-Request-Id": "e2e-req-011-error-feedback",
  };
  if (options.retryAfter !== undefined) {
    headers["Retry-After"] = String(options.retryAfter);
  }
  await route.fulfill({
    status: options.status,
    headers,
    body: JSON.stringify({
      error: {
        code: options.code,
        message: options.message ?? `Simulated ${options.code}`,
        requestId: "e2e-req-011-error-feedback",
      },
    }),
  });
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

test.describe("011-api-error-feedback", () => {
  test("CA-1: renders distinct accessible error messages for backend error codes and network failure, and translates live on EN <-> ES", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    const scenarios: Array<{
      kind: "http" | "network";
      status?: number;
      code: string;
      expectedEn: string;
      canRetry: boolean;
    }> = [
      {
        kind: "http",
        status: 400,
        code: "VALIDATION_ERROR",
        expectedEn: EN_COPY.errors.validationError,
        canRetry: false,
      },
      {
        kind: "http",
        status: 422,
        code: "INSUFFICIENT_TRACKS",
        expectedEn: EN_COPY.errors.insufficientTracks,
        canRetry: false,
      },
      {
        kind: "http",
        status: 429,
        code: "LLM_QUOTA_EXCEEDED",
        expectedEn: EN_COPY.errors.llmQuotaExceeded,
        canRetry: false,
      },
      {
        kind: "http",
        status: 503,
        code: "LLM_UNAVAILABLE",
        expectedEn: EN_COPY.errors.llmUnavailable,
        canRetry: true,
      },
      {
        kind: "http",
        status: 503,
        code: "CATALOG_UNAVAILABLE",
        expectedEn: EN_COPY.errors.catalogUnavailable,
        canRetry: true,
      },
      {
        kind: "http",
        status: 504,
        code: "REQUEST_TIMEOUT",
        expectedEn: EN_COPY.errors.requestTimeout,
        canRetry: true,
      },
      {
        kind: "http",
        status: 404,
        code: "NOT_FOUND",
        expectedEn: EN_COPY.errors.notFound,
        canRetry: false,
      },
      {
        kind: "http",
        status: 500,
        code: "INTERNAL_ERROR",
        expectedEn: EN_COPY.errors.internalError,
        canRetry: true,
      },
      {
        kind: "network",
        code: "NETWORK_ERROR",
        expectedEn: EN_COPY.errors.networkError,
        canRetry: true,
      },
    ];

    let activeIndex = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      const scenario = scenarios[activeIndex];
      if (!scenario) {
        await route.abort("failed");
        return;
      }
      if (scenario.kind === "network") {
        await route.abort("failed");
        return;
      }
      await fulfillErrorEnvelope(route, {
        status: scenario.status ?? 500,
        code: scenario.code,
      });
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    const basePrompt = "Warm indie pop for a late afternoon walk";
    await composer.textarea.fill(basePrompt);

    const seenMessages = new Set<string>();

    for (let index = 0; index < scenarios.length; index += 1) {
      activeIndex = index;
      const scenario = scenarios[index]!;

      await composer.submitButton.click();

      await expect(composer.alert).toBeVisible();
      await expect(composer.alert).toHaveAttribute("aria-atomic", "false");
      await expect(composer.alert).toHaveAttribute("data-error-code", scenario.code);
      await expect(composer.alert).toContainText(scenario.expectedEn);
      await expect(composer.alert.locator("[data-retry-countdown]")).toHaveCount(0);
      await expect(composer.textarea).toHaveValue(basePrompt);
      await expect(composer.submitButton).toBeEnabled();

      const retryButton = composer.alert.getByRole("button", { name: EN_COPY.errors.retryAction });
      if (scenario.canRetry) {
        await expect(retryButton).toBeVisible();
        await expect(retryButton).toBeEnabled();
      } else {
        await expect(retryButton).toHaveCount(0);
      }

      seenMessages.add(scenario.expectedEn);
    }

    expect(seenMessages.size).toBe(scenarios.length);

    // Live EN -> ES -> EN switch on an active LLM_UNAVAILABLE banner preserves the prompt.
    activeIndex = scenarios.findIndex((item) => item.code === "LLM_UNAVAILABLE");
    await composer.submitButton.click();
    await expect(composer.alert).toHaveAttribute("data-error-code", "LLM_UNAVAILABLE");
    await expect(composer.alert).toContainText(EN_COPY.errors.llmUnavailable);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    const esComposer = getComposerLocators(page, "es");
    await expect(esComposer.alert).toHaveAttribute("data-error-code", "LLM_UNAVAILABLE");
    await expect(esComposer.alert).toContainText(ES_COPY.errors.llmUnavailable);
    await expect(
      esComposer.alert.getByRole("button", { name: ES_COPY.errors.retryAction }),
    ).toBeVisible();
    await expect(esComposer.textarea).toHaveValue(basePrompt);

    await getLanguageControls(page, ES_COPY.languageGroup).enButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(composer.alert).toContainText(EN_COPY.errors.llmUnavailable);
    await expect(composer.textarea).toHaveValue(basePrompt);

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  test("CA-2 / CA-3: enforces 429 RATE_LIMITED Retry-After countdown, blocks submit/Enter while allowing prompt edits and EN -> ES switch, then recovers on retry", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    const sentPayloads: unknown[] = [];
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      sentPayloads.push(route.request().postDataJSON());

      if (postCount === 1) {
        await fulfillErrorEnvelope(route, {
          status: 429,
          code: "RATE_LIMITED",
          message: "Rate limit exceeded",
          retryAfter: 3,
        });
        return;
      }

      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "e2e-req-011-retry-ok",
        },
        body: JSON.stringify(COMPLETE_PLAYLIST_RESPONSE),
      });
    });

    await page.goto("/");

    const enComposer = getComposerLocators(page, "en");
    const originalPrompt = "Dreamy synthwave for a coastal sunset drive";
    await enComposer.textarea.fill(originalPrompt);
    await enComposer.submitButton.click();

    await expect(enComposer.alert).toBeVisible();
    await expect(enComposer.alert).toHaveAttribute("data-error-code", "RATE_LIMITED");
    await expect(enComposer.alert).toContainText(EN_COPY.errors.rateLimited);

    const countdown = enComposer.alert.locator("[data-retry-countdown]");
    await expect(countdown).toBeVisible();
    await expect(countdown).toHaveAttribute("aria-live", "off");

    const initialCountdownRaw = await countdown.getAttribute("data-retry-countdown");
    const initialCountdown = Number(initialCountdownRaw);
    expect(initialCountdown).toBeGreaterThanOrEqual(1);
    expect(initialCountdown).toBeLessThanOrEqual(3);

    // Submit and inline Try again are disabled during cooldown.
    const enRetryButton = enComposer.alert.getByRole("button", {
      name: EN_COPY.errors.retryAction,
    });
    await expect(enComposer.submitButton).toBeDisabled();
    await expect(enRetryButton).toBeDisabled();

    // Pressing Enter / Ctrl+Enter during cooldown must not fire extra POST requests.
    await enComposer.textarea.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Control+Enter");
    expect(postCount).toBe(1);

    // User can edit the prompt during cooldown without clearing the countdown.
    const editedPrompt = `${originalPrompt}, clean tracks only`;
    await enComposer.textarea.fill(editedPrompt);
    await expect(enComposer.textarea).toHaveValue(editedPrompt);
    await expect(enComposer.alert).toBeVisible();
    await expect(countdown).toBeVisible();

    // Switching EN -> ES mid-cooldown translates banner without resetting countdown or losing edits.
    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    const esComposer = getComposerLocators(page, "es");
    await expect(esComposer.alert).toContainText(ES_COPY.errors.rateLimited);
    await expect(esComposer.textarea).toHaveValue(editedPrompt);

    // Wait for the countdown to finish (0s -> retryReady & buttons re-enabled).
    const esCountdown = esComposer.alert.locator("[data-retry-countdown]");
    await expect(esCountdown).toHaveCount(0, { timeout: 6000 });
    await expect(esComposer.alert).toContainText(ES_COPY.errors.retryReady);

    const esRetryButton = esComposer.alert.getByRole("button", {
      name: ES_COPY.errors.retryAction,
    });
    await expect(esComposer.submitButton).toBeEnabled();
    await expect(esRetryButton).toBeEnabled();
    expect(postCount).toBe(1);

    // Retry sends the edited prompt, returns 200 OK, and clears the error banner.
    await esRetryButton.click();

    await expect(esComposer.alert).toHaveCount(0);
    await expect(esComposer.status).toContainText("Playlist lista: Recovered Sunset Mix (1 canciones)");
    expect(postCount).toBe(2);
    expect(sentPayloads).toEqual([{ prompt: originalPrompt }, { prompt: editedPrompt }]);

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  test("CA-3: preserves prompt and clears non-cooldown error banner immediately on edit, example chip, or Try again", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let callNumber = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      callNumber += 1;

      if (callNumber === 1) {
        await fulfillErrorEnvelope(route, {
          status: 422,
          code: "INSUFFICIENT_TRACKS",
        });
        return;
      }

      if (callNumber === 2) {
        await fulfillErrorEnvelope(route, {
          status: 504,
          code: "REQUEST_TIMEOUT",
        });
        return;
      }

      if (callNumber === 3) {
        await fulfillErrorEnvelope(route, {
          status: 503,
          code: "CATALOG_UNAVAILABLE",
        });
        return;
      }

      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "e2e-req-011-ca3-ok",
        },
        body: JSON.stringify(COMPLETE_PLAYLIST_RESPONSE),
      });
    });

    await page.goto("/");
    const composer = getComposerLocators(page, "en");

    // 1) Clearing on edit
    const firstPrompt = "Obscure microtonal baroque synth for 2 hours";
    await composer.textarea.fill(firstPrompt);
    await composer.submitButton.click();
    await expect(composer.alert).toHaveAttribute("data-error-code", "INSUFFICIENT_TRACKS");
    await expect(composer.textarea).toHaveValue(firstPrompt);

    await composer.textarea.fill(`${firstPrompt}, open to indie`);
    await expect(composer.alert).toHaveCount(0);

    // 2) Clearing on example chip click
    await composer.submitButton.click();
    await expect(composer.alert).toHaveAttribute("data-error-code", "REQUEST_TIMEOUT");

    await composer.examplesGroup
      .getByRole("button", { name: EN_COPY.examples.morningRunLabel })
      .click();
    await expect(composer.alert).toHaveCount(0);
    await expect(composer.textarea).toHaveValue(EN_COPY.examples.morningRunPrompt);

    // 3) Clearing and recovering via inline Try again
    await composer.submitButton.click();
    await expect(composer.alert).toHaveAttribute("data-error-code", "CATALOG_UNAVAILABLE");

    await composer.alert.getByRole("button", { name: EN_COPY.errors.retryAction }).click();
    await expect(composer.alert).toHaveCount(0);
    await expect(composer.status).toContainText("Playlist ready: Recovered Sunset Mix (1 tracks)");
    expect(callNumber).toBe(4);

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  test('CA-4: keeps desktop (1280x800) idle above the fold and renders error banner cleanly in Dark/Light mode with reducedMotion: "reduce"', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillErrorEnvelope(route, {
        status: 429,
        code: "RATE_LIMITED",
        retryAfter: 5,
      });
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    const composer = getComposerLocators(page, "en");

    // Idle state must still fit above the fold on 1280x800.
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(composer.alert).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const idleBox = await getRequiredBox(composer.region, "desktop dark idle composer");
    expect(idleBox.y + idleBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop dark idle");

    // Trigger 429 RATE_LIMITED with countdown and check Dark + Light mode.
    await composer.textarea.fill("Upbeat indie rock for a morning run");
    await composer.submitButton.click();

    await expect(composer.alert).toBeVisible();
    await expect(composer.alert).toHaveAttribute("data-error-code", "RATE_LIMITED");
    await expect(composer.alert.locator("[data-retry-countdown]")).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop dark error banner");

    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(composer.alert).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop light error banner");

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-4: renders error banner and retry control without horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in Dark and Light mode`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await fulfillErrorEnvelope(route, {
          status: 429,
          code: "RATE_LIMITED",
          retryAfter: 5,
        });
      });

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const composer = getComposerLocators(page, "en");

      await composer.textarea.fill("Warm lo-fi beats for late-night studying");
      await composer.submitButton.click();

      await expect(composer.alert).toBeVisible();
      await expect(composer.alert).toHaveAttribute("data-error-code", "RATE_LIMITED");
      await expect(
        composer.alert.getByRole("button", { name: EN_COPY.errors.retryAction }),
      ).toBeVisible();

      const darkAlertBox = await getRequiredBox(composer.alert, `${viewport.name} dark alert`);
      expect(darkAlertBox.x + darkAlertBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} dark error banner`);

      await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(composer.alert).toBeVisible();

      const lightAlertBox = await getRequiredBox(composer.alert, `${viewport.name} light alert`);
      expect(lightAlertBox.x + lightAlertBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} light error banner`);

      expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
    });
  }
});
