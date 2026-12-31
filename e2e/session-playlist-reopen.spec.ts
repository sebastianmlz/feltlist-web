import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";
const SESSION_STORAGE_KEY = "feltlist-last-playlist";

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  reopenLabel: /Open last playlist/i,
  languageGroup: "Language",
  themeLabel: "Dark mode",
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  reopenLabel: /Abrir última playlist/i,
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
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

const FIRST_COVER = createOfflineCoverDataUri("Morning", "#0f766e");
const SECOND_COVER = createOfflineCoverDataUri("Sunset", "#be123c");

const FIRST_PLAYLIST = {
  title: "Morning Stride",
  moodSummary: "Upbeat indie rock paced for a brisk morning run.",
  coverCollageUrls: [FIRST_COVER],
  totalDurationSec: 1800,
  trackCount: 12,
  fulfillment: {
    status: "complete",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: 0,
    durationWithinTolerance: true,
  },
  constraintsApplied: {
    targetDurationSec: 1800,
    allowExplicit: false,
    popularityBalance: "balanced",
    moodTags: ["upbeat", "indie rock"],
  },
  attribution: {
    providers: ["deezer", "itunes"],
    deezer: {
      name: "Deezer",
      url: "https://www.deezer.com",
    },
    itunes: {
      name: "iTunes",
      notice: "provided courtesy of iTunes",
      url: "https://www.apple.com/itunes/",
    },
  },
  metrics: {
    llmCalls: 1,
    retryCount: 0,
    retryOutcome: "not_needed",
    resolvedCount: 12,
    fallbackUsedCount: 1,
    latencyMs: 920,
  },
  tracks: [
    {
      isrc: "USRC17607839",
      deezerTrackId: "3135556",
      title: "Sunlit Pace",
      artist: "The Runners",
      album: "Early Miles",
      durationSec: 210,
      explicit: false,
      popularityRank: 420000,
      coverUrl: FIRST_COVER,
      previewUrl: "https://cdns-preview.dzcdn.net/stream/101.mp3",
      previewSource: "itunes",
      externalUrl: "https://www.deezer.com/track/3135556",
      reason: "Bright guitars and steady tempo",
    },
  ],
} as const;

const SECOND_PLAYLIST = {
  title: "Sunset Drive",
  moodSummary: "Dreamy synthwave and indie pop for a coastal sunset.",
  coverCollageUrls: [SECOND_COVER],
  totalDurationSec: 1440,
  trackCount: 8,
  fulfillment: {
    status: "partial",
    reason: "insufficient_tracks",
    missingTracks: 2,
    missingDurationSec: 360,
    durationDeltaSec: -360,
    durationWithinTolerance: false,
  },
  constraintsApplied: {
    targetDurationSec: 1800,
    allowExplicit: false,
    popularityBalance: "balanced",
    moodTags: ["synthwave", "sunset"],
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
    resolvedCount: 8,
    fallbackUsedCount: 0,
    latencyMs: 1120,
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
      coverUrl: SECOND_COVER,
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/202",
      reason: "Warm synth melody for sunset driving",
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
    reopenButton: region.getByRole("button", { name: copy.reopenLabel }),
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

async function fulfillJsonPlaylist(
  route: Route,
  playlist: typeof FIRST_PLAYLIST | typeof SECOND_PLAYLIST,
  requestId: string,
): Promise<void> {
  await route.fulfill({
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
      "X-Request-Id": requestId,
    },
    body: JSON.stringify(playlist),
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

test.describe("012-session-playlist-reopen", () => {
  test("CA-1 / CA-2: persists generated playlist across reload, shows discreet reopen button, and reopens by click and Enter with zero extra API calls", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await fulfillJsonPlaylist(route, FIRST_PLAYLIST, "e2e-req-012-first");
    });

    await page.goto("/");
    const composer = getComposerLocators(page, "en");

    // Empty initial state renders no reopen button.
    await expect(composer.reopenButton).toHaveCount(0);
    expect(postCount).toBe(0);

    await composer.textarea.fill("30 minutes of upbeat indie rock for a morning run");
    await composer.submitButton.click();

    const firstDialog = page.getByRole("dialog", { name: FIRST_PLAYLIST.title });
    await expect(firstDialog).toBeVisible();
    await expect(firstDialog).toHaveAttribute("aria-modal", "true");
    expect(postCount).toBe(1);
    await expect(composer.reopenButton).toHaveCount(0);

    const storedRaw = await page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    expect(JSON.parse(storedRaw as string)).toMatchObject({
      version: 1,
      prompt: "30 minutes of upbeat indie rock for a morning run",
      playlist: { title: "Morning Stride", trackCount: 12 },
    });

    // Reloading in the same tab restores the saved playlist closed with 0 extra network calls.
    await page.reload();
    expect(postCount).toBe(1);

    const reloadedComposer = getComposerLocators(page, "en");
    await expect(reloadedComposer.reopenButton).toBeVisible();
    await expect(reloadedComposer.reopenButton).toBeEnabled();
    await expect(reloadedComposer.reopenButton).toContainText("Morning Stride (12 tracks)");

    // Clicking reopens the modal (hiding the button) with zero extra POST calls.
    await reloadedComposer.reopenButton.click();
    await expect(page.getByRole("dialog", { name: FIRST_PLAYLIST.title })).toBeVisible();
    await expect(reloadedComposer.reopenButton).toHaveCount(0);
    expect(postCount).toBe(1);

    // Reload again and verify keyboard activation via Enter.
    await page.reload();
    expect(postCount).toBe(1);

    const keyboardComposer = getComposerLocators(page, "en");
    await expect(keyboardComposer.reopenButton).toBeVisible();
    await keyboardComposer.reopenButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: FIRST_PLAYLIST.title })).toBeVisible();
    await expect(keyboardComposer.reopenButton).toHaveCount(0);
    expect(postCount).toBe(1);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: disables reopen button while loading, replaces session playlist on new 200 OK, and preserves it after a 503 error", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;
    let releaseSecondResponse!: () => void;
    const secondResponseGate = new Promise<void>((resolve) => {
      releaseSecondResponse = resolve;
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;

      if (postCount === 1) {
        await fulfillJsonPlaylist(route, FIRST_PLAYLIST, "e2e-req-012-ca3-first");
        return;
      }

      if (postCount === 2) {
        await secondResponseGate;
        await fulfillJsonPlaylist(route, SECOND_PLAYLIST, "e2e-req-012-ca3-second");
        return;
      }

      await route.fulfill({
        status: 503,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/json",
          "X-Request-Id": "e2e-req-012-ca3-503",
        },
        body: JSON.stringify({
          error: {
            code: "LLM_UNAVAILABLE",
            message: "Upstream unavailable",
            requestId: "e2e-req-012-ca3-503",
          },
        }),
      });
    });

    await page.goto("/");
    const composer = getComposerLocators(page, "en");

    // First successful generation.
    await composer.textarea.fill("30 minutes of upbeat indie rock for a morning run");
    await composer.submitButton.click();
    await expect(page.getByRole("dialog", { name: FIRST_PLAYLIST.title })).toBeVisible();
    expect(postCount).toBe(1);

    await page.reload();
    const afterFirstReload = getComposerLocators(page, "en");
    await expect(afterFirstReload.reopenButton).toBeVisible();
    await expect(afterFirstReload.reopenButton).toContainText("Morning Stride (12 tracks)");

    // Second generation: button must stay disabled while in flight.
    await afterFirstReload.textarea.fill("Dreamy synthwave for a coastal sunset drive");
    await afterFirstReload.submitButton.click();

    await expect.poll(() => postCount).toBe(2);
    await expect(afterFirstReload.reopenButton).toBeVisible();
    await expect(afterFirstReload.reopenButton).toBeDisabled();

    releaseSecondResponse();
    await expect(page.getByRole("dialog", { name: SECOND_PLAYLIST.title })).toBeVisible();
    await expect(afterFirstReload.reopenButton).toHaveCount(0);

    // Reload verifies the second playlist cleanly replaced the first (including partial metadata).
    await page.reload();
    expect(postCount).toBe(2);
    const afterSecondReload = getComposerLocators(page, "en");
    await expect(afterSecondReload.reopenButton).toBeVisible();
    await expect(afterSecondReload.reopenButton).toContainText("Sunset Drive (8 tracks)");

    const replacedStoredRaw = await page.evaluate(
      (key) => window.sessionStorage.getItem(key),
      SESSION_STORAGE_KEY,
    );
    expect(JSON.parse(replacedStoredRaw as string)).toMatchObject({
      version: 1,
      playlist: {
        title: "Sunset Drive",
        trackCount: 8,
        fulfillment: { status: "partial" },
      },
    });

    // Third attempt fails with 503: second playlist stays available and reopenable.
    await afterSecondReload.textarea.fill("Soft jazz for a rainy cafe afternoon");
    await afterSecondReload.submitButton.click();

    await expect(afterSecondReload.alert).toBeVisible();
    await expect(afterSecondReload.alert).toHaveAttribute("data-error-code", "LLM_UNAVAILABLE");
    expect(postCount).toBe(3);
    await expect(afterSecondReload.reopenButton).toBeEnabled();
    await expect(afterSecondReload.reopenButton).toContainText("Sunset Drive (8 tracks)");

    await afterSecondReload.reopenButton.click();
    await expect(page.getByRole("dialog", { name: SECOND_PLAYLIST.title })).toBeVisible();
    await expect(afterSecondReload.reopenButton).toHaveCount(0);
    expect(postCount).toBe(3);

    expectNoDiagnostics(diagnostics, { allowNetworkConsoleErrors: true });
  });

  test("CA-4: ignores corrupt sessionStorage on startup without errors, ghost reopen button, or above-the-fold regression", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.addInitScript((key) => {
      window.sessionStorage.setItem(key, "{corrupt-json");
    }, SESSION_STORAGE_KEY);

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await expect(composer.reopenButton).toHaveCount(0);

    await page.evaluate(() => document.fonts.ready);
    const idleBox = await getRequiredBox(composer.region, "desktop idle composer with corrupt storage");
    expect(idleBox.y + idleBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop idle corrupt storage");

    expectNoDiagnostics(diagnostics);
  });

  test('CA-4: updates reopen button live on EN <-> ES, supports Dark/Light mode and reducedMotion: "reduce" without overflow or hydration warnings', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, FIRST_PLAYLIST, "e2e-req-012-ca4-a11y");
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    const composer = getComposerLocators(page, "en");

    // Empty state stays above the fold on 1280x800.
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(composer.reopenButton).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const idleBox = await getRequiredBox(composer.region, "desktop dark empty idle composer");
    expect(idleBox.y + idleBox.height).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    await expectNoHorizontalOverflow(page, "desktop dark empty idle");

    await composer.textarea.fill("30 minutes of upbeat indie rock for a morning run");
    await composer.submitButton.click();
    await expect(page.getByRole("dialog", { name: FIRST_PLAYLIST.title })).toBeVisible();

    await page.reload();
    const enComposer = getComposerLocators(page, "en");
    await expect(enComposer.reopenButton).toBeVisible();
    await expect(enComposer.reopenButton).toContainText("Morning Stride (12 tracks)");
    await expectNoHorizontalOverflow(page, "desktop dark reopen button");

    // Switch Dark -> Light mode.
    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(enComposer.reopenButton).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop light reopen button");

    // Switch EN -> ES -> EN live.
    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(html).toHaveAttribute("lang", "es");
    const esComposer = getComposerLocators(page, "es");
    await expect(esComposer.reopenButton).toBeVisible();
    await expect(esComposer.reopenButton).toContainText("Morning Stride (12 canciones)");
    await expectNoHorizontalOverflow(page, "desktop light es reopen button");

    await getLanguageControls(page, ES_COPY.languageGroup).enButton.click();
    await expect(html).toHaveAttribute("lang", "en");
    await expect(enComposer.reopenButton).toBeVisible();
    await expect(enComposer.reopenButton).toContainText("Morning Stride (12 tracks)");

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-4: renders reopen button without horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in Dark and Light mode`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await fulfillJsonPlaylist(route, FIRST_PLAYLIST, `e2e-req-012-${viewport.width}`);
      });

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const composer = getComposerLocators(page, "en");

      await composer.textarea.fill("30 minutes of upbeat indie rock for a morning run");
      await composer.submitButton.click();
      await expect(page.getByRole("dialog", { name: FIRST_PLAYLIST.title })).toBeVisible();

      await page.reload();
      const reloadedComposer = getComposerLocators(page, "en");
      await expect(reloadedComposer.reopenButton).toBeVisible();

      const darkBox = await getRequiredBox(
        reloadedComposer.reopenButton,
        `${viewport.name} dark reopen button`,
      );
      expect(darkBox.x + darkBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} dark reopen button`);

      await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(reloadedComposer.reopenButton).toBeVisible();

      const lightBox = await getRequiredBox(
        reloadedComposer.reopenButton,
        `${viewport.name} light reopen button`,
      );
      expect(lightBox.x + lightBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      await expectNoHorizontalOverflow(page, `${viewport.name} light reopen button`);

      expectNoDiagnostics(diagnostics);
    });
  }
});
