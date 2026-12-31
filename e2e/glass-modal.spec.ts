import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  reopenLabel: /Open last playlist/i,
  languageGroup: "Language",
  themeLabel: "Dark mode",
  modalCloseLabel: "Close playlist",
  headerRegionLabel: "Playlist summary",
  tracklistRegionLabel: "Playlist tracks",
  emptyTracklist: "No tracks available in this playlist.",
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  reopenLabel: /Abrir última playlist/i,
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  modalCloseLabel: "Cerrar playlist",
  headerRegionLabel: "Resumen de la playlist",
  tracklistRegionLabel: "Canciones de la playlist",
  emptyTracklist: "No hay canciones disponibles en esta playlist.",
} as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

const DESKTOP_VIEWPORT = { width: 1280, height: 800 } as const;
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800, isDesktop: true },
  { name: "mobile", width: 375, height: 812, isDesktop: false },
  { name: "narrow mobile", width: 320, height: 568, isDesktop: false },
] as const;

const OFFLINE_COVER_COLORS = ["#1e40af", "#7c3aed", "#be123c", "#0f766e"] as const;

function createOfflineCoverDataUri(label: string, fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="250" viewBox="0 0 250 250"><rect width="250" height="250" fill="${fill}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="24">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildPlaylistFixture(trackCount: number) {
  const tracks = Array.from({ length: trackCount }, (_, index) => {
    const id = String(1001 + index);
    const fill = OFFLINE_COVER_COLORS[index % OFFLINE_COVER_COLORS.length]!;
    return {
      isrc: `USRC1760${String(index).padStart(4, "0")}`,
      deezerTrackId: id,
      title: `Track ${index + 1} — Midnight Pulse`,
      artist: `Artist ${index + 1}`,
      album: `Album ${index + 1}`,
      durationSec: 210,
      explicit: false,
      popularityRank: 400000 - index * 1000,
      coverUrl: createOfflineCoverDataUri(`Track ${index + 1}`, fill),
      previewUrl: `https://cdns-preview.dzcdn.net/stream/${id}.mp3`,
      previewSource: "deezer" as const,
      externalUrl: `https://www.deezer.com/track/${id}`,
      reason: "Matched for smooth late-night energy.",
    };
  });

  return {
    title: "Late Night Neon Focus",
    moodSummary: "Warm instrumental beats and glowing synths crafted for deep late-night focus.",
    coverCollageUrls: tracks.slice(0, 4).map((track) => track.coverUrl),
    totalDurationSec: trackCount * 210,
    trackCount,
    fulfillment: {
      status: "complete" as const,
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: 0,
      durationWithinTolerance: true,
    },
    constraintsApplied: {
      targetTrackCount: trackCount,
      allowExplicit: false,
      popularityBalance: "balanced" as const,
      moodTags: ["lofi", "focus", "synth"],
    },
    attribution: {
      providers: ["deezer" as const],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
    },
    metrics: {
      llmCalls: 1,
      retryCount: 0,
      retryOutcome: "not_needed" as const,
      resolvedCount: trackCount,
      fallbackUsedCount: 0,
      latencyMs: 950,
    },
    tracks,
  };
}

const LONG_PLAYLIST = buildPlaylistFixture(20);
const EMPTY_PLAYLIST = buildPlaylistFixture(0);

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

function expectNoDiagnostics(diagnostics: Diagnostics): void {
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
  expect(diagnostics.consoleErrors, "Unexpected console errors").toEqual([]);
}

function getComposerLocators(page: Page, locale: "en" | "es" = "en") {
  const copy = locale === "en" ? EN_COPY : ES_COPY;
  const region = page.getByRole("region", { name: copy.composerRegion });
  return {
    region,
    textarea: region.getByRole("textbox", { name: copy.inputLabel }),
    submitButton: region.getByRole("button", { name: copy.submitLabel }),
    reopenButton: region.getByRole("button", { name: copy.reopenLabel }),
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
  playlist: ReturnType<typeof buildPlaylistFixture>,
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

async function isFocusInsideDialog(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!active || active === document.body) return false;
    return active.closest('[role="dialog"]') !== null;
  });
}

test.describe("013-glass-modal-shell", () => {
  test("CA-1: opens modal on 200 OK with Glass surface, closes via button, Escape, and backdrop, and reopens with zero extra requests", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      await fulfillJsonPlaylist(route, LONG_PLAYLIST, "e2e-req-013-ca1");
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await composer.textarea.fill("Warm instrumental lofi and synths for late-night focus");
    await composer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: LONG_PLAYLIST.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toHaveAccessibleDescription(LONG_PLAYLIST.moodSummary);
    await expect(dialog.getByText("20 tracks", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Track 1 — Midnight Pulse")).toBeVisible();

    const glassSurface = dialog.locator("[data-glass-mode]").first();
    await expect(glassSurface).toHaveAttribute("data-glass-mode", /^(webgl|fallback)$/);
    expect(postCount).toBe(1);

    // Close via accessible close button.
    await dialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Reopen from session with 0 extra HTTP requests.
    await expect(composer.reopenButton).toBeVisible();
    await composer.reopenButton.click();
    await expect(dialog).toBeVisible();
    expect(postCount).toBe(1);

    // Close via Escape key.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Reopen again and close via backdrop click.
    await expect(composer.reopenButton).toBeVisible();
    await composer.reopenButton.click();
    await expect(dialog).toBeVisible();
    expect(postCount).toBe(1);

    const box = await getRequiredBox(dialog, "reopened dialog");
    await page.mouse.click(box.x / 2, box.y + box.height / 2);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(composer.reopenButton).toBeFocused();
    expect(postCount).toBe(1);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: traps keyboard focus inside dialog and restores focus to trigger on close after 200 OK and session reopen", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, LONG_PLAYLIST, "e2e-req-013-ca2");
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.fill("Warm instrumental lofi for late-night focus");
    await composer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: LONG_PLAYLIST.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");

    // Base UI preserves live status ancestors while hiding the background controls.
    await expect(composer.textarea).toHaveCount(0);
    await expect(composer.submitButton).toHaveCount(0);

    // Focus moves inside the dialog on open.
    await expect.poll(() => isFocusInsideDialog(page)).toBe(true);

    // Tab and Shift+Tab keep focus trapped inside the dialog.
    for (let step = 0; step < 5; step += 1) {
      await page.keyboard.press("Tab");
      expect(await isFocusInsideDialog(page), `Tab step ${step + 1} escaped dialog`).toBe(true);
    }

    for (let step = 0; step < 5; step += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await isFocusInsideDialog(page), `Shift+Tab step ${step + 1} escaped dialog`).toBe(
        true,
      );
    }

    // Check the accessible state at close and again after Motion removes the exiting popup.
    async function expectRestored(trigger: Locator) {
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
      await expect(page.locator("body")).not.toHaveCSS("overflow-y", "hidden");
      await expect(trigger).toBeFocused();
    }

    async function expectClosed(trigger: Locator) {
      await expectRestored(trigger);
      await expect
        .poll(() => composer.region.evaluate((region) => region.contains(document.activeElement)))
        .toBe(true);
      await expect(page.getByRole("dialog", { includeHidden: true })).toHaveCount(0);
      await expectRestored(trigger);
    }

    await page.keyboard.press("Escape");
    await expectClosed(composer.submitButton);

    // Reopening from the reopen button and closing restores focus to the re-mounted reopen button.
    await expect(composer.reopenButton).toBeVisible();
    await composer.reopenButton.focus();
    await page.keyboard.press("Enter");

    await expect(dialog).toBeVisible();
    await expect.poll(() => isFocusInsideDialog(page)).toBe(true);

    await dialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
    await expectClosed(composer.reopenButton);

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of VIEWPORTS) {
    test(`CA-3: scrolls tracklist internally, locks document scroll, and avoids clipping or horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await fulfillJsonPlaylist(route, LONG_PLAYLIST, `e2e-req-013-ca3-${viewport.width}`);
      });

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const composer = getComposerLocators(page, "en");
      await composer.textarea.fill("20 tracks of glowing synthwave for late-night focus");
      await composer.submitButton.click();

      const dialog = page.getByRole("dialog", { name: LONG_PLAYLIST.title });
      await expect(dialog).toBeVisible();

      const dialogBox = await getRequiredBox(dialog, `${viewport.name} dialog`);
      expect(dialogBox.x).toBeGreaterThanOrEqual(0);
      expect(dialogBox.y).toBeGreaterThanOrEqual(0);
      expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(viewport.height + 0.5);

      if (viewport.isDesktop) {
        // Desktop max-w-4xl (896px).
        expect(dialogBox.width).toBeLessThanOrEqual(898);
      } else {
        // Mobile occupies nearly full viewport height.
        expect(dialogBox.height).toBeGreaterThanOrEqual(viewport.height - 40);
      }

      // Header and close button are visible and unclipped inside the viewport.
      const headerRegion = dialog.getByRole("region", { name: EN_COPY.headerRegionLabel });
      const closeButton = dialog.getByRole("button", { name: EN_COPY.modalCloseLabel });
      await expect(headerRegion).toBeVisible();
      await expect(closeButton).toBeVisible();

      const closeBox = await getRequiredBox(closeButton, `${viewport.name} close button`);
      expect(closeBox.x).toBeGreaterThanOrEqual(0);
      expect(closeBox.y).toBeGreaterThanOrEqual(0);
      expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
      expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(viewport.height + 0.5);

      // Tracklist region scrolls internally without horizontal overflow.
      const tracklistRegion = dialog.getByRole("region", { name: EN_COPY.tracklistRegionLabel });
      await expect(tracklistRegion).toBeVisible();

      const scrollMetrics = await tracklistRegion.evaluate((el) => {
        const before = el.scrollTop;
        el.scrollTop = 240;
        return {
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          before,
          after: el.scrollTop,
        };
      });

      expect(
        scrollMetrics.scrollHeight,
        `${viewport.name}: tracklist should overflow vertically for scrolling`,
      ).toBeGreaterThan(scrollMetrics.clientHeight);
      expect(
        scrollMetrics.after,
        `${viewport.name}: tracklist scrollTop should advance`,
      ).toBeGreaterThan(scrollMetrics.before);
      expect(
        scrollMetrics.scrollWidth,
        `${viewport.name}: tracklist should not overflow horizontally`,
      ).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

      await expectNoHorizontalOverflow(page, `${viewport.name} open modal`);

      // Document scroll is locked while modal is open.
      const isLockedWhileOpen = await page.evaluate(() => {
        const htmlOverflow = window.getComputedStyle(document.documentElement).overflowY;
        const bodyOverflow = window.getComputedStyle(document.body).overflowY;
        return htmlOverflow === "hidden" || bodyOverflow === "hidden";
      });
      expect(isLockedWhileOpen, `${viewport.name}: document scroll should be locked`).toBe(true);

      // Closing releases document scroll lock.
      await closeButton.click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await expect
        .poll(() =>
          page.evaluate(() => {
            const htmlOverflow = window.getComputedStyle(document.documentElement).overflowY;
            const bodyOverflow = window.getComputedStyle(document.body).overflowY;
            return htmlOverflow !== "hidden" && bodyOverflow !== "hidden";
          }),
        )
        .toBe(true);

      expectNoDiagnostics(diagnostics);
    });
  }

  test('CA-4: degrades to fallback under reducedMotion: "reduce", works in Dark/Light mode and EN <-> ES, and handles empty tracklists', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      const fixture = postCount === 1 ? LONG_PLAYLIST : EMPTY_PLAYLIST;
      await fulfillJsonPlaylist(route, fixture, `e2e-req-013-ca4-${postCount}`);
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    const enComposer = getComposerLocators(page, "en");

    await expect(html).toHaveClass(/\bdark\b/);
    await enComposer.textarea.fill("Warm instrumental lofi for late-night focus");
    await enComposer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: LONG_PLAYLIST.title });
    await expect(dialog).toBeVisible();

    // Reduced motion forces Glass CSS fallback mode.
    await expect(dialog.locator("[data-glass-mode]").first()).toHaveAttribute(
      "data-glass-mode",
      "fallback",
    );
    await expect(dialog.getByRole("button", { name: EN_COPY.modalCloseLabel })).toBeVisible();
    await expect(dialog.getByRole("region", { name: EN_COPY.headerRegionLabel })).toBeVisible();
    await expect(dialog.getByRole("region", { name: EN_COPY.tracklistRegionLabel })).toBeVisible();
    await expect(dialog.getByText("20 tracks", { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop dark en modal");

    // Close, switch to Light mode and Spanish, then reopen from session.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(html).toHaveAttribute("lang", "es");

    const esComposer = getComposerLocators(page, "es");
    await esComposer.reopenButton.click();

    await expect(dialog).toBeVisible();
    await expect(dialog.locator("[data-glass-mode]").first()).toHaveAttribute(
      "data-glass-mode",
      "fallback",
    );
    await expect(dialog.getByRole("button", { name: ES_COPY.modalCloseLabel })).toBeVisible();
    await expect(dialog.getByRole("region", { name: ES_COPY.headerRegionLabel })).toBeVisible();
    await expect(dialog.getByRole("region", { name: ES_COPY.tracklistRegionLabel })).toBeVisible();
    await expect(dialog.getByText("20 canciones", { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page, "desktop light es modal");

    // Empty tracklist renders localized empty state cleanly.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await esComposer.textarea.fill("Música tranquila para leer en la madrugada");
    await esComposer.submitButton.click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(ES_COPY.emptyTracklist)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expectNoDiagnostics(diagnostics);
  });
});
