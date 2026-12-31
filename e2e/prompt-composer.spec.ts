import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  submittingLabel: "Generating…",
  examplesLabel: "Try an example prompt",
  hint: "Write at least 3 characters — include mood, activity, or duration.",
  tooShortError: "Please enter at least 3 characters so we can match real tracks.",
  tooLongErrorFive: "Prompt is 5 characters over the 1000-character limit.",
  llmUnavailableError:
    "The playlist generator is temporarily unavailable. Your prompt is safe — please try again in a moment.",
  languageGroup: "Language",
  themeLabel: "Dark mode",
  examples: {
    morningRunLabel: "30 min morning run",
    morningRunPrompt: "30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
    lateNightFocusLabel: "Late-night focus",
    sunsetDriveLabel: "Sunset drive",
    rainyCafeLabel: "Rainy café jazz",
  },
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  examplesLabel: "Prueba un prompt de ejemplo",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  examples: {
    morningRunLabel: "30 min corriendo",
    lateNightFocusLabel: "Enfoque nocturno",
    sunsetDriveLabel: "Atardecer en ruta",
    rainyCafeLabel: "Café con lluvia",
    rainyCafePrompt:
      "Soul acústico y jazz suave para una tarde lluviosa en un café, solo canciones limpias",
  },
} as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

function createOfflineCoverDataUri(label: string, fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="250" viewBox="0 0 250 250"><rect width="250" height="250" fill="${fill}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="24">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const OFFLINE_STUDY_COVER = createOfflineCoverDataUri("Study", "#1e40af");

const COMPLETE_PLAYLIST_RESPONSE = {
  title: "Late Night Lofi Study",
  moodSummary: "Warm instrumental beats for deep focus.",
  coverCollageUrls: [OFFLINE_STUDY_COVER],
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
    resolvedCount: 1,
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
      coverUrl: OFFLINE_STUDY_COVER,
      previewUrl: "https://cdns-preview.dzcdn.net/stream/101.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/101",
      reason: "Relaxed instrumental beat for studying.",
    },
  ],
} as const;

const LLM_UNAVAILABLE_ERROR_RESPONSE = {
  error: {
    code: "LLM_UNAVAILABLE",
    message: "LLM provider unavailable",
    requestId: "8b2c4e2a-5f2b-4d7c-9c2a-1e8b3c4d5e6f",
  },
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

test.describe("009-prompt-composer", () => {
  test("CA-1: clicking an example chip fills and focuses the textarea without network calls and preserves edits across EN <-> ES", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await route.abort("failed");
    });

    await page.goto("/");

    const enComposer = getComposerLocators(page, "en");
    await expect(enComposer.textarea).toBeVisible();
    await expect(enComposer.examplesGroup.getByRole("button")).toHaveCount(4);

    await enComposer.examplesGroup
      .getByRole("button", { name: EN_COPY.examples.morningRunLabel })
      .click();

    await expect(enComposer.textarea).toHaveValue(EN_COPY.examples.morningRunPrompt);
    await expect(enComposer.textarea).toBeFocused();
    expect(postCount).toBe(0);

    const editedPrompt = `${EN_COPY.examples.morningRunPrompt} with guitar solos`;
    await enComposer.textarea.fill(editedPrompt);
    await expect(enComposer.textarea).toHaveValue(editedPrompt);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    const esComposer = getComposerLocators(page, "es");
    await expect(esComposer.textarea).toBeVisible();
    await expect(esComposer.submitButton).toBeVisible();
    await expect(esComposer.textarea).toHaveValue(editedPrompt);
    await expect(
      esComposer.examplesGroup.getByRole("button", { name: ES_COPY.examples.morningRunLabel }),
    ).toBeVisible();
    await expect(
      esComposer.examplesGroup.getByRole("button", { name: ES_COPY.examples.lateNightFocusLabel }),
    ).toBeVisible();
    await expect(
      esComposer.examplesGroup.getByRole("button", { name: ES_COPY.examples.sunsetDriveLabel }),
    ).toBeVisible();

    await esComposer.examplesGroup
      .getByRole("button", { name: ES_COPY.examples.rainyCafeLabel })
      .click();
    await expect(esComposer.textarea).toHaveValue(ES_COPY.examples.rainyCafePrompt);
    await expect(esComposer.textarea).toBeFocused();

    await getLanguageControls(page, ES_COPY.languageGroup).enButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(enComposer.textarea).toHaveValue(ES_COPY.examples.rainyCafePrompt);
    expect(postCount).toBe(0);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: blocks empty, whitespace, too-short, and 1005-code-point prompts with accessible inline guidance and 0 API requests", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await route.abort("failed");
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "false");
    await expect(composer.region.getByText("0 / 1000", { exact: true })).toBeVisible();

    // Empty submit
    await composer.submitButton.click();
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "true");
    await expect(composer.textarea).toHaveAccessibleDescription(
      new RegExp(EN_COPY.tooShortError.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
    expect(postCount).toBe(0);

    // Whitespace-only submit
    await composer.textarea.fill("    ");
    await composer.submitButton.click();
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "true");
    await expect(composer.region.getByText(EN_COPY.tooShortError, { exact: true })).toBeVisible();
    expect(postCount).toBe(0);

    // Too-short ("hi") submit
    await composer.textarea.fill("hi");
    await composer.submitButton.click();
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "true");
    await expect(composer.region.getByText("2 / 1000", { exact: true })).toBeVisible();
    expect(postCount).toBe(0);

    // Valid 3 Unicode code points (non-BMP emojis) clears error immediately
    await composer.textarea.fill("🎧🎵🔥");
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "false");
    await expect(composer.region.getByText("3 / 1000", { exact: true })).toBeVisible();
    await expect(composer.region.getByText(EN_COPY.tooShortError)).toHaveCount(0);

    // Over-limit: 1005 Unicode code points (5 emojis + 1000 ASCII chars, not silently truncated)
    const overLimitPrompt = `${"🎵".repeat(5)}${"a".repeat(1000)}`;
    await composer.textarea.fill(overLimitPrompt);
    await expect(composer.textarea).toHaveValue(overLimitPrompt);
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "true");
    await expect(composer.region.getByText("1005 / 1000", { exact: true })).toBeVisible();
    await expect(composer.textarea).toHaveAccessibleDescription(
      new RegExp(EN_COPY.tooLongErrorFive.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );

    await composer.submitButton.click();
    expect(postCount).toBe(0);

    // Correcting text clears inline error
    await composer.textarea.fill("Warm ambient music for studying");
    await expect(composer.textarea).toHaveAttribute("aria-invalid", "false");
    await expect(composer.region.getByText(EN_COPY.hint, { exact: true })).toBeVisible();
    expect(postCount).toBe(0);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: submits valid trimmed prompt to mocked POST /playlists/generate and opens the playlist modal", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    const sentPayloads: unknown[] = [];
    let releaseResponse: () => void = () => {};
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      sentPayloads.push(route.request().postDataJSON());
      await responseGate;
      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "8b2c4e2a-5f2b-4d7c-9c2a-1e8b3c4d5e6f",
        },
        body: JSON.stringify(COMPLETE_PLAYLIST_RESPONSE),
      });
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.fill("   Warm instrumental lofi for late-night study   ");
    await composer.submitButton.click();

    await expect(
      composer.region.getByRole("button", { name: EN_COPY.submittingLabel }),
    ).toHaveAttribute("aria-busy", "true");

    releaseResponse();

    const dialog = page.getByRole("dialog", { name: COMPLETE_PLAYLIST_RESPONSE.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(sentPayloads).toEqual([{ prompt: "Warm instrumental lofi for late-night study" }]);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: preserves user prompt and announces role=alert when API responds with 503 LLM_UNAVAILABLE", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await route.fulfill({
        status: 503,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "8b2c4e2a-5f2b-4d7c-9c2a-1e8b3c4d5e6f",
        },
        body: JSON.stringify(LLM_UNAVAILABLE_ERROR_RESPONSE),
      });
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    const userPrompt = "Upbeat indie rock for a morning run";
    await composer.textarea.fill(userPrompt);
    await composer.submitButton.click();

    await expect(composer.alert).toBeVisible();
    await expect(composer.alert).toHaveAttribute("data-error-code", "LLM_UNAVAILABLE");
    await expect(composer.alert).toContainText(EN_COPY.llmUnavailableError);
    await expect(composer.textarea).toHaveValue(userPrompt);
    expect(postCount).toBe(1);

    await composer.textarea.fill(`${userPrompt}, clean lyrics`);
    await expect(composer.alert).toHaveCount(0);

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  test("CA-4: supports Shift+Enter for newline and Enter to submit via keyboard", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    const sentPayloads: unknown[] = [];

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      sentPayloads.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "8b2c4e2a-5f2b-4d7c-9c2a-1e8b3c4d5e6f",
        },
        body: JSON.stringify(COMPLETE_PLAYLIST_RESPONSE),
      });
    });

    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.focus();
    await page.keyboard.type("Upbeat indie");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("morning run");

    await expect(composer.textarea).toHaveValue("Upbeat indie\nmorning run");
    expect(sentPayloads).toHaveLength(0);

    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: COMPLETE_PLAYLIST_RESPONSE.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(sentPayloads).toEqual([{ prompt: "Upbeat indie\nmorning run" }]);

    expectNoDiagnostics(diagnostics);
  });

  test('CA-4: fits above the fold on desktop (1280x800) in Dark/Light mode and reducedMotion: "reduce"', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    const composer = getComposerLocators(page, "en");

    await expect(html).toHaveClass(/\bdark\b/);
    await expect(composer.textarea).toBeVisible();
    await expect(composer.submitButton).toBeVisible();
    await expect(composer.examplesGroup.getByRole("button")).toHaveCount(4);

    await page.evaluate(() => document.fonts.ready);
    const darkBox = await getRequiredBox(composer.region, "desktop dark composer");
    expect(darkBox.y + darkBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop dark");

    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(composer.textarea).toBeVisible();
    await expect(composer.submitButton).toBeVisible();

    const lightBox = await getRequiredBox(composer.region, "desktop light composer");
    expect(lightBox.y + lightBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop light");

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-4: renders composer cleanly without horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in Dark and Light mode`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const composer = getComposerLocators(page, "en");

      await expect(html).toHaveClass(/\bdark\b/);
      await expect(composer.textarea).toBeVisible();
      await expect(composer.submitButton).toBeVisible();
      await expect(composer.examplesGroup.getByRole("button")).toHaveCount(4);
      const darkBox = await getRequiredBox(composer.region, `${viewport.name} dark composer`);
      expect(darkBox.x + darkBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} dark`);

      await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(composer.textarea).toBeVisible();
      const lightBox = await getRequiredBox(composer.region, `${viewport.name} light composer`);
      expect(lightBox.x + lightBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} light`);

      expectNoDiagnostics(diagnostics);
    });
  }
});
