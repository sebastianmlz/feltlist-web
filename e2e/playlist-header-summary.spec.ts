import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";
const OFFLINE_COVERS_ORIGIN = "http://offline-covers.feltlist.test";
const OFFLINE_COVERS_PATTERN = `${OFFLINE_COVERS_ORIGIN}/**`;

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
  metricsLabel: "Playlist metrics",
  constraintsListLabel: "Applied constraints",
  partialBannerTitle: "Partial match",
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
  metricsLabel: "Métricas de la playlist",
  constraintsListLabel: "Restricciones aplicadas",
  partialBannerTitle: "Coincidencia parcial",
} as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Request-Id",
  "Access-Control-Expose-Headers": "X-Request-Id, Retry-After",
} as const;

const DESKTOP_VIEWPORT = { width: 1280, height: 800 } as const;
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

const COVER_COLORS = ["#1e40af", "#7c3aed", "#be123c", "#0f766e"] as const;

function createSvgMarkup(label: string, fill: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="250" viewBox="0 0 250 250"><rect width="250" height="250" fill="${fill}"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="24">${label}</text></svg>`;
}

function createOfflineCoverDataUri(label: string, fill: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(createSvgMarkup(label, fill))}`;
}

interface PlaylistFixtureOptions {
  title?: string;
  moodSummary?: string;
  trackCount?: number;
  totalDurationSec?: number;
  coverCollageUrls?: string[];
  fulfillment?: {
    status: "complete" | "partial";
    reason:
      | "insufficient_tracks"
      | "insufficient_duration"
      | "duration_exceeds_target"
      | "duration_outside_tolerance"
      | null;
    missingTracks: number;
    missingDurationSec: number;
    durationDeltaSec: number | null;
    durationWithinTolerance: boolean | null;
  };
  constraintsApplied?: {
    targetDurationSec?: number;
    targetTrackCount?: number;
    allowExplicit: boolean;
    popularityBalance: "hits" | "balanced" | "discovery";
    moodTags: string[];
  };
}

function buildPlaylistFixture(options: PlaylistFixtureOptions = {}) {
  const trackCount = options.trackCount ?? 12;
  const tracks = Array.from({ length: trackCount }, (_, index) => {
    const id = String(2001 + index);
    const fill = COVER_COLORS[index % COVER_COLORS.length]!;
    return {
      isrc: `USRC1761${String(index).padStart(4, "0")}`,
      deezerTrackId: id,
      title: `Track ${index + 1} — Starlight Drift`,
      artist: `Artist ${index + 1}`,
      album: `Album ${index + 1}`,
      durationSec: 210,
      explicit: false,
      popularityRank: 450000 - index * 1000,
      coverUrl: createOfflineCoverDataUri(`Track ${index + 1}`, fill),
      previewUrl: `https://cdns-preview.dzcdn.net/stream/${id}.mp3`,
      previewSource: "deezer" as const,
      externalUrl: `https://www.deezer.com/track/${id}`,
      reason: "Matched for smooth evening atmosphere.",
    };
  });

  const defaultCollage = Array.from({ length: Math.min(4, Math.max(trackCount, 0)) }, (_, i) =>
    createOfflineCoverDataUri(`Cover ${i + 1}`, COVER_COLORS[i % COVER_COLORS.length]!),
  );

  return {
    title: options.title ?? "Midnight Velvet Drive",
    moodSummary:
      options.moodSummary ??
      "Silky indie electronic and dreamy grooves tailored for a quiet midnight drive.",
    coverCollageUrls: options.coverCollageUrls ?? defaultCollage,
    totalDurationSec: options.totalDurationSec ?? trackCount * 210,
    trackCount,
    fulfillment: options.fulfillment ?? {
      status: "complete" as const,
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: 0,
      durationWithinTolerance: true,
    },
    constraintsApplied: options.constraintsApplied ?? {
      targetDurationSec: 2700,
      targetTrackCount: trackCount,
      allowExplicit: false,
      popularityBalance: "discovery" as const,
      moodTags: ["indie", "midnight", "drive"],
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
      latencyMs: 880,
    },
    tracks,
  };
}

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
  options: { allowedConsoleErrorPattern?: RegExp } = {},
): void {
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
  const unexpectedErrors = options.allowedConsoleErrorPattern
    ? diagnostics.consoleErrors.filter((msg) => !options.allowedConsoleErrorPattern!.test(msg))
    : diagnostics.consoleErrors;
  expect(unexpectedErrors, "Unexpected console errors").toEqual([]);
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

async function expectSquareBox(locator: Locator, description: string) {
  const box = await getRequiredBox(locator, description);
  expect(
    Math.abs(box.width - box.height),
    `${description} should maintain square dimensions`,
  ).toBeLessThanOrEqual(1.5);
  return box;
}

async function expectAllRenderedImagesLoaded(container: Locator, expectedCount: number) {
  const images = container.locator("img");
  await expect(images).toHaveCount(expectedCount);
  for (let i = 0; i < expectedCount; i += 1) {
    const img = images.nth(i);
    await expect(img).toBeVisible();
    await expect
      .poll(() =>
        img.evaluate(
          (el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
  }
}

test.describe("014-playlist-header-summary", () => {
  test("CA-1: renders 2x2 collage with 4 local SVG covers, title, moodSummary, metrics, constraint chips, and no partial banner for a complete playlist", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    const completePlaylist = buildPlaylistFixture({
      title: "Midnight Velvet Drive",
      moodSummary: "Silky indie electronic and dreamy grooves tailored for a quiet midnight drive.",
      trackCount: 12,
      totalDurationSec: 2520,
      coverCollageUrls: [
        `${OFFLINE_COVERS_ORIGIN}/cover-1.svg`,
        `${OFFLINE_COVERS_ORIGIN}/cover-2.svg`,
        `${OFFLINE_COVERS_ORIGIN}/cover-3.svg`,
        `${OFFLINE_COVERS_ORIGIN}/cover-4.svg`,
      ],
      constraintsApplied: {
        targetDurationSec: 2700,
        targetTrackCount: 12,
        allowExplicit: false,
        popularityBalance: "discovery",
        moodTags: ["indie", "midnight"],
      },
    });

    await page.route(OFFLINE_COVERS_PATTERN, async (route) => {
      const url = route.request().url();
      const match = url.match(/cover-(\d+)\.svg/);
      const index = match ? Number(match[1]) - 1 : 0;
      const fill = COVER_COLORS[index % COVER_COLORS.length]!;
      await route.fulfill({
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
        body: createSvgMarkup(`Cover ${index + 1}`, fill),
      });
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, completePlaylist, "e2e-req-014-ca1");
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.fill("45 minutes of dreamy indie electronic for a midnight drive");
    await composer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: completePlaylist.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(completePlaylist.moodSummary);

    const headerRegion = dialog.getByRole("region", { name: EN_COPY.headerRegionLabel });
    await expect(headerRegion).toBeVisible();

    // 2x2 collage with 4 loaded local SVG covers.
    const collage = headerRegion.getByRole("img", {
      name: `Album cover collage for ${completePlaylist.title}`,
    });
    await expect(collage).toBeVisible();
    await expectSquareBox(collage, "complete 2x2 collage");
    await expectAllRenderedImagesLoaded(collage, 4);

    // Title and moodSummary are rendered once without DOM duplication.
    await expect(headerRegion.getByRole("heading", { name: completePlaylist.title })).toBeVisible();
    await expect(dialog.getByText(completePlaylist.title, { exact: true })).toHaveCount(1);
    await expect(dialog.getByText(completePlaylist.moodSummary, { exact: true })).toHaveCount(1);

    // Metrics: track count + total duration.
    const metricsGroup = headerRegion.getByRole("group", { name: EN_COPY.metricsLabel });
    await expect(metricsGroup.getByText("12 tracks", { exact: true })).toBeVisible();
    await expect(metricsGroup.getByText("42:00", { exact: true })).toBeVisible();

    // Constraint chips from constraintsApplied.
    const constraintsList = headerRegion.getByRole("list", {
      name: EN_COPY.constraintsListLabel,
    });
    await expect(constraintsList.getByRole("listitem")).toHaveCount(4);
    await expect(constraintsList.getByText("Target: 45 min", { exact: true })).toBeVisible();
    await expect(constraintsList.getByText("Target: 12 tracks", { exact: true })).toBeVisible();
    await expect(constraintsList.getByText("Clean only", { exact: true })).toBeVisible();
    await expect(constraintsList.getByText("Hidden gems", { exact: true })).toBeVisible();

    // No partial fulfillment banner for complete playlists.
    await expect(headerRegion.getByRole("status")).toHaveCount(0);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: shows non-blocking partial fulfillment banner for insufficient_tracks and insufficient_duration in EN and ES while keeping tracklist scrollable and modal closable", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    const insufficientTracksPlaylist = buildPlaylistFixture({
      title: "Rare Vinyl Late Session",
      moodSummary: "Deep acoustic cuts curated for a quiet late-night listening session.",
      trackCount: 16,
      totalDurationSec: 3360,
      fulfillment: {
        status: "partial",
        reason: "insufficient_tracks",
        missingTracks: 3,
        missingDurationSec: 0,
        durationDeltaSec: null,
        durationWithinTolerance: null,
      },
      constraintsApplied: {
        targetTrackCount: 19,
        allowExplicit: true,
        popularityBalance: "discovery",
        moodTags: ["acoustic", "vinyl"],
      },
    });

    const insufficientDurationPlaylist = buildPlaylistFixture({
      title: "Short Rainy Walk",
      moodSummary: "Gentle indie folk for a brisk walk under light rain.",
      trackCount: 10,
      totalDurationSec: 1380,
      fulfillment: {
        status: "partial",
        reason: "insufficient_duration",
        missingTracks: 0,
        missingDurationSec: 420,
        durationDeltaSec: -420,
        durationWithinTolerance: false,
      },
      constraintsApplied: {
        targetDurationSec: 1800,
        allowExplicit: false,
        popularityBalance: "balanced",
        moodTags: ["folk", "rain"],
      },
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      const fixture = postCount === 1 ? insufficientTracksPlaylist : insufficientDurationPlaylist;
      await fulfillJsonPlaylist(route, fixture, `e2e-req-014-ca2-${postCount}`);
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    // 1) insufficient_tracks in EN.
    const enComposer = getComposerLocators(page, "en");
    await enComposer.textarea.fill("19 rare acoustic vinyl cuts for late night");
    await enComposer.submitButton.click();

    const firstDialog = page.getByRole("dialog", { name: insufficientTracksPlaylist.title });
    await expect(firstDialog).toBeVisible();

    const enBanner = firstDialog
      .getByRole("region", { name: EN_COPY.headerRegionLabel })
      .getByRole("status");
    await expect(enBanner).toBeVisible();
    await expect(enBanner).toContainText(EN_COPY.partialBannerTitle);
    await expect(enBanner).toContainText(
      "We found 3 fewer tracks than requested while keeping only verified matches.",
    );

    // Tracklist remains scrollable despite partial banner.
    const tracklistRegion = firstDialog.getByRole("region", {
      name: EN_COPY.tracklistRegionLabel,
    });
    const scrollResult = await tracklistRegion.evaluate((el) => {
      const before = el.scrollTop;
      el.scrollTop = 200;
      return {
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        before,
        after: el.scrollTop,
      };
    });
    expect(scrollResult.scrollHeight).toBeGreaterThan(scrollResult.clientHeight);
    expect(scrollResult.after).toBeGreaterThan(scrollResult.before);

    // Modal closes cleanly via close button.
    await firstDialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Switch EN -> ES and reopen the same partial playlist from session.
    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    const esComposer = getComposerLocators(page, "es");
    await esComposer.reopenButton.click();
    await expect(firstDialog).toBeVisible();

    const esTracksBanner = firstDialog
      .getByRole("region", { name: ES_COPY.headerRegionLabel })
      .getByRole("status");
    await expect(esTracksBanner).toBeVisible();
    await expect(esTracksBanner).toContainText(ES_COPY.partialBannerTitle);
    await expect(esTracksBanner).toContainText(
      "Encontramos 3 canciones menos de lo pedido para mantener solo resultados verificados.",
    );

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 2) insufficient_duration in ES and then EN.
    await esComposer.textarea.fill("30 minutos de folk suave para caminar bajo la lluvia");
    await esComposer.submitButton.click();

    const secondDialog = page.getByRole("dialog", { name: insufficientDurationPlaylist.title });
    await expect(secondDialog).toBeVisible();

    const esDurationBanner = secondDialog
      .getByRole("region", { name: ES_COPY.headerRegionLabel })
      .getByRole("status");
    await expect(esDurationBanner).toBeVisible();
    await expect(esDurationBanner).toContainText(ES_COPY.partialBannerTitle);
    await expect(esDurationBanner).toContainText(
      "Esta playlist dura aproximadamente 7 min menos de lo pedido según las canciones verificadas disponibles.",
    );

    await secondDialog.getByRole("button", { name: ES_COPY.modalCloseLabel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Switch ES -> EN and reopen to verify English duration banner.
    await getLanguageControls(page, ES_COPY.languageGroup).enButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await enComposer.reopenButton.click();
    await expect(secondDialog).toBeVisible();

    const enDurationBanner = secondDialog
      .getByRole("region", { name: EN_COPY.headerRegionLabel })
      .getByRole("status");
    await expect(enDurationBanner).toBeVisible();
    await expect(enDurationBanner).toContainText(EN_COPY.partialBannerTitle);
    await expect(enDurationBanner).toContainText(
      "This playlist is about 7 min shorter than requested based on available verified tracks.",
    );

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: degrades collage cleanly for 2 covers, 0 covers, and a broken 404 cover URL without visible broken images", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    const twoCoversPlaylist = buildPlaylistFixture({
      title: "Two Cover Duo",
      trackCount: 2,
      coverCollageUrls: [
        createOfflineCoverDataUri("Duo 1", COVER_COLORS[0]),
        createOfflineCoverDataUri("Duo 2", COVER_COLORS[1]),
      ],
    });

    const zeroCoversPlaylist = buildPlaylistFixture({
      title: "Zero Cover Minimal",
      trackCount: 3,
      coverCollageUrls: [],
    });

    const brokenCoverPlaylist = buildPlaylistFixture({
      title: "Resilient Cover Mix",
      trackCount: 4,
      coverCollageUrls: [
        `${OFFLINE_COVERS_ORIGIN}/ok-1.svg`,
        `${OFFLINE_COVERS_ORIGIN}/broken-404.svg`,
        `${OFFLINE_COVERS_ORIGIN}/ok-3.svg`,
        `${OFFLINE_COVERS_ORIGIN}/ok-4.svg`,
      ],
    });

    await page.route(OFFLINE_COVERS_PATTERN, async (route) => {
      const url = route.request().url();
      if (url.includes("broken-404.svg")) {
        await route.fulfill({
          status: 404,
          headers: { "Content-Type": "text/plain" },
          body: "Not found",
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
        body: createSvgMarkup("OK", COVER_COLORS[2]),
      });
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      const fixtures = [twoCoversPlaylist, zeroCoversPlaylist, brokenCoverPlaylist] as const;
      await fulfillJsonPlaylist(route, fixtures[postCount - 1]!, `e2e-req-014-ca3-${postCount}`);
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");

    // 1) 2 covers: 2 loaded images + clean square collage.
    await composer.textarea.fill("Two calm instrumentals for focus");
    await composer.submitButton.click();

    const twoDialog = page.getByRole("dialog", { name: twoCoversPlaylist.title });
    await expect(twoDialog).toBeVisible();
    const twoCollage = twoDialog.getByRole("img", {
      name: `Album cover collage for ${twoCoversPlaylist.title}`,
    });
    await expectSquareBox(twoCollage, "2-cover collage");
    await expectAllRenderedImagesLoaded(twoCollage, 2);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 2) 0 covers: 0 <img> elements, placeholder maintains square box.
    await composer.textarea.fill("Minimal ambient with no artwork");
    await composer.submitButton.click();

    const zeroDialog = page.getByRole("dialog", { name: zeroCoversPlaylist.title });
    await expect(zeroDialog).toBeVisible();
    const zeroCollage = zeroDialog.getByRole("img", {
      name: `Album cover collage for ${zeroCoversPlaylist.title}`,
    });
    await expectSquareBox(zeroCollage, "0-cover placeholder collage");
    await expect(zeroCollage.locator("img")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 3) 4 covers with 1 returning 404: broken image is removed, 3 valid remain loaded, square box intact.
    await composer.textarea.fill("Resilient mix with one unavailable cover");
    await composer.submitButton.click();

    const brokenDialog = page.getByRole("dialog", { name: brokenCoverPlaylist.title });
    await expect(brokenDialog).toBeVisible();
    const brokenCollage = brokenDialog.getByRole("img", {
      name: `Album cover collage for ${brokenCoverPlaylist.title}`,
    });
    await expectSquareBox(brokenCollage, "broken-cover fallback collage");
    await expectAllRenderedImagesLoaded(brokenCollage, 3);

    const brokenImageCount = await brokenCollage
      .locator("img")
      .evaluateAll(
        (imgs) =>
          imgs.filter(
            (img) =>
              !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0,
          ).length,
      );
    expect(brokenImageCount, "No broken image should remain visible in the collage").toBe(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expectNoDiagnostics(diagnostics, {
      allowedConsoleErrorPattern: /404|Failed to load resource/i,
    });
  });

  for (const viewport of VIEWPORTS) {
    test(`CA-4: renders header cleanly in Dark/Light mode, EN <-> ES, and reducedMotion: "reduce" on ${viewport.name} (${viewport.width}x${viewport.height}) without overflow or clipping`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      const responsivePlaylist = buildPlaylistFixture({
        title: "Golden Hour Instrumental Reflections for Deep Creative Work",
        moodSummary:
          "Warm analog textures, ambient guitar loops, and steady percussive grooves crafted for uninterrupted creative flow.",
        trackCount: 18,
        totalDurationSec: 3915,
        fulfillment: {
          status: "partial",
          reason: "duration_exceeds_target",
          missingTracks: 0,
          missingDurationSec: 0,
          durationDeltaSec: 315,
          durationWithinTolerance: false,
        },
        constraintsApplied: {
          targetDurationSec: 3600,
          targetTrackCount: 18,
          allowExplicit: false,
          popularityBalance: "hits",
          moodTags: ["ambient", "creative", "instrumental"],
        },
      });

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await fulfillJsonPlaylist(route, responsivePlaylist, `e2e-req-014-ca4-${viewport.width}`);
      });

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      await expect(html).toHaveClass(/\bdark\b/);

      const enComposer = getComposerLocators(page, "en");
      await enComposer.textarea.fill("1 hour of warm instrumental music for deep creative work");
      await enComposer.submitButton.click();

      const dialog = page.getByRole("dialog", { name: responsivePlaylist.title });
      await expect(dialog).toBeVisible();

      async function assertModalLayout(locale: "en" | "es", modeLabel: string) {
        const copy = locale === "en" ? EN_COPY : ES_COPY;
        const headerRegion = dialog.getByRole("region", { name: copy.headerRegionLabel });
        const closeButton = dialog.getByRole("button", { name: copy.modalCloseLabel });
        const tracklistRegion = dialog.getByRole("region", { name: copy.tracklistRegionLabel });

        await expect(headerRegion).toBeVisible();
        await expect(closeButton).toBeVisible();
        await expect(tracklistRegion).toBeVisible();

        const closeBox = await getRequiredBox(closeButton, `${modeLabel} close button`);
        expect(closeBox.x).toBeGreaterThanOrEqual(0);
        expect(closeBox.y).toBeGreaterThanOrEqual(0);
        expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
        expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(viewport.height + 0.5);

        const metricsGroup = headerRegion.getByRole("group", { name: copy.metricsLabel });
        await expect(metricsGroup.getByText("1:05:15", { exact: true })).toBeVisible();
        await expect(
          metricsGroup.getByText(locale === "en" ? "18 tracks" : "18 canciones", { exact: true }),
        ).toBeVisible();

        const constraintsList = headerRegion.getByRole("list", {
          name: copy.constraintsListLabel,
        });
        await expect(
          constraintsList.getByText(locale === "en" ? "Target: 1 h" : "Meta: 1 h", { exact: true }),
        ).toBeVisible();
        await expect(
          constraintsList.getByText(locale === "en" ? "Popular hits" : "Éxitos", { exact: true }),
        ).toBeVisible();

        const banner = headerRegion.getByRole("status");
        await expect(banner).toBeVisible();
        await expect(banner).toContainText(copy.partialBannerTitle);

        const scrollMetrics = await tracklistRegion.evaluate((el) => {
          const before = el.scrollTop;
          el.scrollTop = 180;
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
          scrollMetrics.clientHeight,
          `${modeLabel}: tracklist should remain visible with usable height`,
        ).toBeGreaterThan(40);
        expect(
          scrollMetrics.scrollHeight,
          `${modeLabel}: tracklist should scroll internally`,
        ).toBeGreaterThan(scrollMetrics.clientHeight);
        expect(
          scrollMetrics.after,
          `${modeLabel}: tracklist scrollTop should advance`,
        ).toBeGreaterThan(scrollMetrics.before);
        expect(
          scrollMetrics.scrollWidth,
          `${modeLabel}: tracklist should not overflow horizontally`,
        ).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

        await expectNoHorizontalOverflow(page, modeLabel);
      }

      // 1) Dark + EN.
      await assertModalLayout("en", `${viewport.name} dark en`);

      // 2) Close, switch to Light mode and Spanish, reopen from session.
      await dialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);

      await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
      await expect(html).toHaveAttribute("lang", "es");

      const esComposer = getComposerLocators(page, "es");
      await esComposer.reopenButton.click();
      await expect(dialog).toBeVisible();

      // 3) Light + ES.
      await assertModalLayout("es", `${viewport.name} light es`);

      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      expectNoDiagnostics(diagnostics);
    });
  }
});
