import { mockPreviewAudio } from "./support/audio";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const GENERATE_ENDPOINT_PATTERN = "**/playlists/generate";
const OFFLINE_COVERS_ORIGIN = "http://offline-covers.feltlist.test";
const OFFLINE_COVERS_PATTERN = `${OFFLINE_COVERS_ORIGIN}/**`;
const ITUNES_LITERAL_NOTICE = "provided courtesy of iTunes";

const EN_COPY = {
  composerRegion: "Prompt composer",
  inputLabel: "Describe your mood, moment, or time limit",
  submitLabel: "Generate",
  reopenLabel: /Open last playlist/i,
  languageGroup: "Language",
  themeLabel: "Dark mode",
  modalCloseLabel: "Close playlist",
  tracklistRegionLabel: "Playlist tracks",
  explicitLabel: "Explicit",
  noPreviewBadge: "No preview",
  attributionRegionLabel: "Music catalog attribution",
  poweredByDeezer: "Catalog & metadata by",
  deezerLinkAriaLabel: "Visit Deezer (opens in a new tab)",
  itunesLinkAriaLabel: "Visit iTunes (opens in a new tab)",
} as const;

const ES_COPY = {
  composerRegion: "Compositor de prompt",
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  submitLabel: "Generar",
  reopenLabel: /Abrir última playlist/i,
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  modalCloseLabel: "Cerrar playlist",
  tracklistRegionLabel: "Canciones de la playlist",
  explicitLabel: "Explícita",
  noPreviewBadge: "Sin avance",
  attributionRegionLabel: "Atribución del catálogo musical",
  poweredByDeezer: "Catálogo y metadatos de",
  deezerLinkAriaLabel: "Visitar Deezer (se abre en una nueva pestaña)",
  itunesLinkAriaLabel: "Visitar iTunes (se abre en una nueva pestaña)",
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

interface TrackFixture {
  isrc: string;
  deezerTrackId: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  explicit: boolean;
  popularityRank: number;
  coverUrl: string | null;
  previewUrl: string | null;
  previewSource: "deezer" | "itunes" | "none";
  externalUrl: string;
  reason?: string;
}

interface AttributionFixture {
  providers: Array<"deezer" | "itunes">;
  deezer: {
    name: "Deezer";
    url: string;
  };
  itunes?: {
    name: "iTunes";
    notice: string;
    url: string;
  };
}

interface PlaylistFixtureOptions {
  title?: string;
  moodSummary?: string;
  tracks: TrackFixture[];
  attribution?: AttributionFixture;
  coverCollageUrls?: string[];
}

function buildTrack(overrides: Partial<TrackFixture> & { deezerTrackId: string }): TrackFixture {
  const id = overrides.deezerTrackId;
  return {
    isrc: `USRC1762${id.slice(-4).padStart(4, "0")}`,
    title: `Track ${id}`,
    artist: `Artist ${id}`,
    album: `Album ${id}`,
    durationSec: 210,
    explicit: false,
    popularityRank: 400000,
    coverUrl: createOfflineCoverDataUri(`T${id}`, COVER_COLORS[0]),
    previewUrl: `https://cdns-preview.dzcdn.net/stream/${id}.mp3`,
    previewSource: "deezer",
    externalUrl: `https://www.deezer.com/track/${id}`,
    reason: "Matches the late-night focus groove.",
    ...overrides,
  };
}

function buildPlaylistFixture(options: PlaylistFixtureOptions) {
  const totalDurationSec = options.tracks.reduce((sum, track) => sum + track.durationSec, 0);
  const defaultCollage = [
    createOfflineCoverDataUri("C1", COVER_COLORS[0]),
    createOfflineCoverDataUri("C2", COVER_COLORS[1]),
  ];

  return {
    title: options.title ?? "Neon Afterhours",
    moodSummary:
      options.moodSummary ??
      "Verified tracks blending nocturnal synth pulses with warm indie textures.",
    coverCollageUrls: options.coverCollageUrls ?? defaultCollage,
    totalDurationSec,
    trackCount: options.tracks.length,
    fulfillment: {
      status: "complete" as const,
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: 0,
      durationWithinTolerance: true,
    },
    constraintsApplied: {
      targetDurationSec: totalDurationSec,
      targetTrackCount: options.tracks.length,
      allowExplicit: true,
      popularityBalance: "balanced" as const,
      moodTags: ["nocturnal", "synth", "indie"],
    },
    attribution: options.attribution ?? {
      providers: ["deezer"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
    },
    metrics: {
      llmCalls: 1,
      retryCount: 0,
      retryOutcome: "not_needed" as const,
      resolvedCount: options.tracks.length,
      fallbackUsedCount: 0,
      latencyMs: 740,
    },
    tracks: options.tracks,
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

async function expectTabularNums(locator: Locator, label: string): Promise<void> {
  const fontVariantNumeric = await locator.evaluate(
    (el) => window.getComputedStyle(el).fontVariantNumeric,
  );
  expect(fontVariantNumeric, `${label} should render with tabular-nums`).toContain("tabular-nums");
}

test.describe("015-playlist-tracklist-attribution", () => {
  test.beforeEach(async ({ page }) => {
    await mockPreviewAudio(page);
  });
  test("CA-1: renders mixed tracks with valid, null, and 404 covers, metadata, tabular-nums duration, explicit badge, optional reason, and safe external links", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    const playlist = buildPlaylistFixture({
      title: "Midnight Signal Mix",
      tracks: [
        buildTrack({
          deezerTrackId: "3101",
          title: "Electric Mirage",
          artist: "Nova Pulse",
          album: "City After Rain",
          durationSec: 215,
          explicit: true,
          coverUrl: createOfflineCoverDataUri("EM", COVER_COLORS[0]),
          reason: "Driving synth bassline that anchors the opening mood.",
        }),
        buildTrack({
          deezerTrackId: "3102",
          title: "Quiet Harbor",
          artist: "Lina Sol",
          album: "Still Waters",
          durationSec: 45,
          explicit: false,
          coverUrl: null,
          reason: undefined,
        }),
        buildTrack({
          deezerTrackId: "3103",
          title: "Long Horizon Suite",
          artist: "Echo Quartet",
          album: "Endless Tape",
          durationSec: 3912,
          explicit: false,
          coverUrl: `${OFFLINE_COVERS_ORIGIN}/broken-404.svg`,
          reason: "Extended atmospheric closure for deep late-night focus.",
        }),
      ],
    });

    await page.route(OFFLINE_COVERS_PATTERN, async (route) => {
      await route.fulfill({
        status: 404,
        headers: { "Content-Type": "text/plain" },
        body: "Not found",
      });
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, playlist, "e2e-req-015-ca1");
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.fill("Late night electronic and ambient mix with explicit tracks ok");
    await composer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: playlist.title });
    await expect(dialog).toBeVisible();

    const tracklistRegion = dialog.getByRole("region", { name: EN_COPY.tracklistRegionLabel });
    const rows = tracklistRegion.getByRole("list").getByRole("listitem");
    await expect(rows).toHaveCount(3);

    // Row 1: explicit, with reason, valid SVG data URI cover.
    const row1 = rows.nth(0);
    await expect(row1.getByText("Electric Mirage", { exact: true })).toBeVisible();
    await expect(row1.getByText("Nova Pulse", { exact: true })).toBeVisible();
    await expect(row1.getByText("City After Rain", { exact: true })).toBeVisible();
    await expect(
      row1.getByText("Driving synth bassline that anchors the opening mood.", { exact: true }),
    ).toBeVisible();
    await expect(row1.getByRole("img", { name: EN_COPY.explicitLabel })).toBeVisible();

    const row1Duration = row1.getByText("3:35", { exact: true });
    await expect(row1Duration).toBeVisible();
    await expectTabularNums(row1Duration, "row 1 duration");

    const row1Img = row1.locator("img");
    await expect(row1Img).toHaveCount(1);
    await expect(row1Img).toBeVisible();
    await expect
      .poll(() =>
        row1Img.evaluate(
          (el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);

    const row1External = row1.getByRole("link", {
      name: "Open Electric Mirage by Nova Pulse on Deezer (opens in a new tab)",
    });
    await expect(row1External).toHaveAttribute("href", "https://www.deezer.com/track/3101");
    await expect(row1External).toHaveAttribute("target", "_blank");
    await expect(row1External).toHaveAttribute("rel", "noopener noreferrer");

    // Row 2: clean, no reason, coverUrl: null -> placeholder with no <img>.
    const row2 = rows.nth(1);
    await expect(row2.getByText("Quiet Harbor", { exact: true })).toBeVisible();
    await expect(row2.getByText("Lina Sol", { exact: true })).toBeVisible();
    await expect(row2.getByText("Still Waters", { exact: true })).toBeVisible();
    await expect(row2.getByRole("img", { name: EN_COPY.explicitLabel })).toHaveCount(0);
    await expect(row2.locator("img")).toHaveCount(0);
    await expect(row2.locator("p")).toHaveCount(0);

    const row2Duration = row2.getByText("0:45", { exact: true });
    await expect(row2Duration).toBeVisible();
    await expectTabularNums(row2Duration, "row 2 duration");

    const row2External = row2.getByRole("link", {
      name: "Open Quiet Harbor by Lina Sol on Deezer (opens in a new tab)",
    });
    await expect(row2External).toHaveAttribute("href", "https://www.deezer.com/track/3102");
    await expect(row2External).toHaveAttribute("target", "_blank");
    await expect(row2External).toHaveAttribute("rel", "noopener noreferrer");

    // Row 3: clean, with reason, 404 cover degrades cleanly with no broken <img> remaining.
    const row3 = rows.nth(2);
    await expect(row3.getByText("Long Horizon Suite", { exact: true })).toBeVisible();
    await expect(row3.getByText("Echo Quartet", { exact: true })).toBeVisible();
    await expect(row3.getByText("Endless Tape", { exact: true })).toBeVisible();
    await expect(
      row3.getByText("Extended atmospheric closure for deep late-night focus.", { exact: true }),
    ).toBeVisible();
    await expect(row3.getByRole("img", { name: EN_COPY.explicitLabel })).toHaveCount(0);

    const row3Duration = row3.getByText("1:05:12", { exact: true });
    await expect(row3Duration).toBeVisible();
    await expectTabularNums(row3Duration, "row 3 duration");

    await expect(row3.locator("img")).toHaveCount(0);

    const brokenImagesInList = await tracklistRegion
      .locator("img")
      .evaluateAll(
        (imgs) =>
          imgs.filter(
            (img) =>
              !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0,
          ).length,
      );
    expect(brokenImagesInList, "No broken <img> should remain visible in tracklist").toBe(0);

    const row3External = row3.getByRole("link", {
      name: "Open Long Horizon Suite by Echo Quartet on Deezer (opens in a new tab)",
    });
    await expect(row3External).toHaveAttribute("href", "https://www.deezer.com/track/3103");
    await expect(row3External).toHaveAttribute("target", "_blank");
    await expect(row3External).toHaveAttribute("rel", "noopener noreferrer");

    expectNoDiagnostics(diagnostics, {
      allowedConsoleErrorPattern: /404|Failed to load resource/i,
    });
  });

  test("CA-2: exposes accessible play buttons for playable tracks and clear no-preview state with external link when preview is unavailable", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    const playlist = buildPlaylistFixture({
      title: "Preview Mix Check",
      tracks: [
        buildTrack({
          deezerTrackId: "3201",
          title: "Velvet Skyline",
          artist: "Kira Vance",
          previewUrl: "https://cdns-preview.dzcdn.net/stream/3201.mp3",
          previewSource: "deezer",
        }),
        buildTrack({
          deezerTrackId: "3202",
          title: "Unlisted Acoustic Demo",
          artist: "Mateo Cruz",
          previewUrl: null,
          previewSource: "none",
        }),
        buildTrack({
          deezerTrackId: "3203",
          title: "Vault Recording",
          artist: "Sora Lin",
          previewUrl: "https://cdns-preview.dzcdn.net/stream/3203.mp3",
          previewSource: "none",
        }),
      ],
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, playlist, "e2e-req-015-ca2");
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const composer = getComposerLocators(page, "en");
    await composer.textarea.fill("Acoustic and synth tracks for evening listening");
    await composer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: playlist.title });
    await expect(dialog).toBeVisible();

    const enRows = dialog
      .getByRole("region", { name: EN_COPY.tracklistRegionLabel })
      .getByRole("list")
      .getByRole("listitem");
    await expect(enRows).toHaveCount(3);

    // Playable track has accessible play button with aria-pressed="false".
    const playableButton = enRows.nth(0).getByRole("button", {
      name: "Play 30-second preview of Velvet Skyline by Kira Vance",
    });
    await expect(playableButton).toBeVisible();
    await expect(playableButton).toHaveAttribute("aria-pressed", "false");
    await expect(enRows.nth(0).getByText(EN_COPY.noPreviewBadge, { exact: true })).toHaveCount(0);

    // Track with previewUrl: null stays visible, shows "No preview", has no play button, keeps external link.
    const noPreviewRow = enRows.nth(1);
    await expect(noPreviewRow.getByText("Unlisted Acoustic Demo", { exact: true })).toBeVisible();
    await expect(noPreviewRow.getByText(EN_COPY.noPreviewBadge, { exact: true })).toBeVisible();
    await expect(noPreviewRow.getByRole("button")).toHaveCount(0);
    const noPreviewExternal = noPreviewRow.getByRole("link", {
      name: "Open Unlisted Acoustic Demo by Mateo Cruz on Deezer (opens in a new tab)",
    });
    await expect(noPreviewExternal).toBeVisible();
    await expect(noPreviewExternal).toHaveAttribute("href", "https://www.deezer.com/track/3202");

    // Track with previewSource: "none" is also treated as no-preview.
    const sourceNoneRow = enRows.nth(2);
    await expect(sourceNoneRow.getByText("Vault Recording", { exact: true })).toBeVisible();
    await expect(sourceNoneRow.getByText(EN_COPY.noPreviewBadge, { exact: true })).toBeVisible();
    await expect(sourceNoneRow.getByRole("button")).toHaveCount(0);
    await expect(
      sourceNoneRow.getByRole("link", {
        name: "Open Vault Recording by Sora Lin on Deezer (opens in a new tab)",
      }),
    ).toBeVisible();

    // Switch to Spanish and verify localized "Sin avance" and ARIA label.
    await dialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    await getComposerLocators(page, "es").reopenButton.click();
    await expect(dialog).toBeVisible();

    const esRows = dialog
      .getByRole("region", { name: ES_COPY.tracklistRegionLabel })
      .getByRole("list")
      .getByRole("listitem");
    await expect(
      esRows.nth(0).getByRole("button", {
        name: "Reproducir avance de 30 segundos de Velvet Skyline por Kira Vance",
      }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(esRows.nth(1).getByText(ES_COPY.noPreviewBadge, { exact: true })).toBeVisible();
    await expect(esRows.nth(1).getByRole("button")).toHaveCount(0);
    await expect(esRows.nth(2).getByText(ES_COPY.noPreviewBadge, { exact: true })).toBeVisible();

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: shows Deezer attribution always and literal 'provided courtesy of iTunes' only when iTunes is in providers in both EN and ES", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);
    let postCount = 0;

    const deezerOnlyPlaylist = buildPlaylistFixture({
      title: "Deezer Only Session",
      tracks: [
        buildTrack({
          deezerTrackId: "3301",
          title: "Solar Drift",
          artist: "Aria Moon",
          previewSource: "deezer",
        }),
      ],
      attribution: {
        providers: ["deezer"],
        deezer: {
          name: "Deezer",
          url: "https://www.deezer.com",
        },
      },
    });

    const deezerAndItunesPlaylist = buildPlaylistFixture({
      title: "Dual Provider Session",
      tracks: [
        buildTrack({
          deezerTrackId: "3302",
          title: "Starlight Echo",
          artist: "Julian Grey",
          previewUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/3302.m4a",
          previewSource: "itunes",
        }),
      ],
      attribution: {
        providers: ["deezer", "itunes"],
        deezer: {
          name: "Deezer",
          url: "https://www.deezer.com",
        },
        itunes: {
          name: "iTunes",
          notice: ITUNES_LITERAL_NOTICE,
          url: "https://www.apple.com/itunes/",
        },
      },
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      postCount += 1;
      const fixture = postCount === 1 ? deezerOnlyPlaylist : deezerAndItunesPlaylist;
      await fulfillJsonPlaylist(route, fixture, `e2e-req-015-ca3-${postCount}`);
    });

    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const enComposer = getComposerLocators(page, "en");

    // 1) providers: ["deezer"] -> Deezer visible, no iTunes notice.
    await enComposer.textarea.fill("Chill instrumental beats for an afternoon walk");
    await enComposer.submitButton.click();

    const deezerDialog = page.getByRole("dialog", { name: deezerOnlyPlaylist.title });
    await expect(deezerDialog).toBeVisible();

    const deezerOnlyFooter = deezerDialog.getByRole("contentinfo", {
      name: EN_COPY.attributionRegionLabel,
    });
    await expect(deezerOnlyFooter).toBeVisible();
    await expect(deezerOnlyFooter).toContainText(EN_COPY.poweredByDeezer);

    const deezerLink1 = deezerOnlyFooter.getByRole("link", { name: EN_COPY.deezerLinkAriaLabel });
    await expect(deezerLink1).toHaveText("Deezer");
    await expect(deezerLink1).toHaveAttribute("href", "https://www.deezer.com");
    await expect(deezerLink1).toHaveAttribute("target", "_blank");
    await expect(deezerLink1).toHaveAttribute("rel", "noopener noreferrer");

    await expect(deezerOnlyFooter.getByText(ITUNES_LITERAL_NOTICE)).toHaveCount(0);
    await expect(
      deezerOnlyFooter.getByRole("link", {
        name: `${ITUNES_LITERAL_NOTICE} — ${EN_COPY.itunesLinkAriaLabel}`,
        exact: true,
      }),
    ).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 2) providers: ["deezer", "itunes"] -> Deezer + literal "provided courtesy of iTunes" in EN.
    await enComposer.textarea.fill("Dreamy indie tracks with fallback previews");
    await enComposer.submitButton.click();

    const dualDialog = page.getByRole("dialog", { name: deezerAndItunesPlaylist.title });
    await expect(dualDialog).toBeVisible();

    const enDualFooter = dualDialog.getByRole("contentinfo", {
      name: EN_COPY.attributionRegionLabel,
    });
    await expect(enDualFooter).toBeVisible();
    await expect(enDualFooter.getByRole("link", { name: EN_COPY.deezerLinkAriaLabel })).toHaveText(
      "Deezer",
    );

    const enItunesLink = enDualFooter.getByRole("link", {
      name: `${ITUNES_LITERAL_NOTICE} — ${EN_COPY.itunesLinkAriaLabel}`,
      exact: true,
    });
    await expect(enItunesLink).toBeVisible();
    await expect(enItunesLink.getByText(ITUNES_LITERAL_NOTICE, { exact: true })).toBeVisible();
    await expect(enItunesLink).toHaveAttribute("href", "https://www.apple.com/itunes/");
    await expect(enItunesLink).toHaveAttribute("target", "_blank");
    await expect(enItunesLink).toHaveAttribute("rel", "noopener noreferrer");

    // 3) Switch to ES and verify literal "provided courtesy of iTunes" is preserved alongside Spanish Deezer label.
    await dualDialog.getByRole("button", { name: EN_COPY.modalCloseLabel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    await getComposerLocators(page, "es").reopenButton.click();
    await expect(dualDialog).toBeVisible();

    const esDualFooter = dualDialog.getByRole("contentinfo", {
      name: ES_COPY.attributionRegionLabel,
    });
    await expect(esDualFooter).toBeVisible();
    await expect(esDualFooter).toContainText(ES_COPY.poweredByDeezer);
    await expect(esDualFooter.getByRole("link", { name: ES_COPY.deezerLinkAriaLabel })).toHaveText(
      "Deezer",
    );

    const esItunesLink = esDualFooter.getByRole("link", {
      name: `${ITUNES_LITERAL_NOTICE} — ${ES_COPY.itunesLinkAriaLabel}`,
      exact: true,
    });
    await expect(esItunesLink).toBeVisible();
    await expect(esItunesLink.getByText(ITUNES_LITERAL_NOTICE, { exact: true })).toBeVisible();
    await expect(esItunesLink).toHaveAttribute("href", "https://www.apple.com/itunes/");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-4: supports live EN <-> ES switching, Dark and Light mode, reducedMotion, and keyboard operation on preview button and external link", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    const playlist = buildPlaylistFixture({
      title: "Accessible Groove Study",
      tracks: [
        buildTrack({
          deezerTrackId: "3401",
          title: "Glass Horizon",
          artist: "Elena Park",
          album: "Clear Frequencies",
          durationSec: 198,
          explicit: true,
          previewUrl: "https://cdns-preview.dzcdn.net/stream/3401.mp3",
          previewSource: "deezer",
          reason: "Crisp percussion for steady study rhythm.",
        }),
        buildTrack({
          deezerTrackId: "3402",
          title: "Paper Lanterns",
          artist: "Tomas Vega",
          album: "Night Sketches",
          durationSec: 164,
          explicit: false,
          previewUrl: null,
          previewSource: "none",
          reason: "Soft piano texture between electronic tracks.",
        }),
      ],
      attribution: {
        providers: ["deezer", "itunes"],
        deezer: { name: "Deezer", url: "https://www.deezer.com" },
        itunes: {
          name: "iTunes",
          notice: ITUNES_LITERAL_NOTICE,
          url: "https://www.apple.com/itunes/",
        },
      },
    });

    await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      await fulfillJsonPlaylist(route, playlist, "e2e-req-015-ca4");
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP_VIEWPORT);
    await page.goto("/");

    const html = page.locator("html");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveAttribute("lang", "en");

    const enComposer = getComposerLocators(page, "en");
    await enComposer.textarea.fill("Steady focus beats for reading and writing");
    await enComposer.submitButton.click();

    const dialog = page.getByRole("dialog", { name: playlist.title });
    await expect(dialog).toBeVisible();

    // Verify keyboard focus & activation on play button and keyboard focus on external link.
    const playButton = dialog.getByRole("button", {
      name: "Play 30-second preview of Glass Horizon by Elena Park",
    });
    const externalLink = dialog.getByRole("link", {
      name: "Open Glass Horizon by Elena Park on Deezer (opens in a new tab)",
    });

    await playButton.focus();
    await expect(playButton).toBeFocused();
    await page.keyboard.press("Enter");
    const player = dialog.getByRole("region", { name: "Preview player" });
    await expect(player.getByText("Glass Horizon")).toBeVisible();
    await expect(player.getByRole("button", { name: "Next preview" })).toBeDisabled();
    await page.keyboard.press("Space");
    await expect(player.getByRole("button", { name: "Play preview" })).toBeVisible();
    await expect(playButton).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Tab");
    await expect(externalLink).toBeFocused();
    await expect(externalLink).toHaveAttribute("href", "https://www.deezer.com/track/3401");

    // Verify Dark + EN badges & attribution.
    await expect(dialog.getByRole("img", { name: EN_COPY.explicitLabel })).toBeVisible();
    await expect(dialog.getByText(EN_COPY.noPreviewBadge, { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole("contentinfo", { name: EN_COPY.attributionRegionLabel }),
    ).toBeVisible();

    // Close modal, switch to Light mode and Spanish, reopen from session.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);

    await getLanguageControls(page, EN_COPY.languageGroup).esButton.click();
    await expect(html).toHaveAttribute("lang", "es");

    await getComposerLocators(page, "es").reopenButton.click();
    await expect(dialog).toBeVisible();

    // Verify Light + ES copy & ARIA labels.
    const esPlayButton = dialog.getByRole("button", {
      name: "Reproducir avance de 30 segundos de Glass Horizon por Elena Park",
    });
    const esExternalLink = dialog.getByRole("link", {
      name: "Abrir Glass Horizon de Elena Park en Deezer (se abre en una nueva pestaña)",
    });
    await expect(esPlayButton).toBeVisible();
    await expect(esExternalLink).toBeVisible();
    await expect(dialog.getByRole("img", { name: ES_COPY.explicitLabel })).toBeVisible();
    await expect(dialog.getByText(ES_COPY.noPreviewBadge, { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole("contentinfo", { name: ES_COPY.attributionRegionLabel }),
    ).toContainText(ITUNES_LITERAL_NOTICE);

    // Keyboard focus still works in Light + ES.
    await esPlayButton.focus();
    await expect(esPlayButton).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(esExternalLink).toBeFocused();
    await esPlayButton.press("Enter");
    await expect(
      dialog
        .getByRole("region", { name: "Reproductor de avances" })
        .getByRole("button", { name: "Pausar avance" }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of VIEWPORTS) {
    test(`CA-5: renders scrollable tracklist and attribution without horizontal overflow or scroll clipping on ${viewport.name} (${viewport.width}x${viewport.height})`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      const tracks: TrackFixture[] = Array.from({ length: 12 }, (_, index) => {
        const id = String(3501 + index);
        const isNoPreview = index % 4 === 3;
        return buildTrack({
          deezerTrackId: id,
          title:
            index === 0
              ? "An Extraordinarily Long Track Title Designed To Verify Clean Wrapping And Truncation On Narrow Screens"
              : `Nocturne Session Track ${index + 1}`,
          artist:
            index === 0
              ? "The Extended Symphonic Collective Featuring Guest Vocalists"
              : `Artist Ensemble ${index + 1}`,
          album:
            index === 0
              ? "Complete Midnight Anthology Deluxe Remastered Edition"
              : `Midnight Volume ${index + 1}`,
          durationSec: 185 + index * 17,
          explicit: index % 3 === 0,
          coverUrl:
            index === 1
              ? null
              : createOfflineCoverDataUri(
                  `T${index + 1}`,
                  COVER_COLORS[index % COVER_COLORS.length]!,
                ),
          previewUrl: isNoPreview ? null : `https://cdns-preview.dzcdn.net/stream/${id}.mp3`,
          previewSource: isNoPreview ? "none" : index % 2 === 0 ? "deezer" : "itunes",
          reason:
            index === 0
              ? "Longer curator note explaining how the layered synth progression and steady percussion sustain focus across the entire session."
              : "Matches the requested tempo and atmospheric balance.",
        });
      });

      const playlist = buildPlaylistFixture({
        title: "Responsive Tracklist Stress Test",
        tracks,
        attribution: {
          providers: ["deezer", "itunes"],
          deezer: { name: "Deezer", url: "https://www.deezer.com" },
          itunes: {
            name: "iTunes",
            notice: ITUNES_LITERAL_NOTICE,
            url: "https://www.apple.com/itunes/",
          },
        },
      });

      await page.route(GENERATE_ENDPOINT_PATTERN, async (route) => {
        if (await fulfillCorsPreflight(route)) return;
        await fulfillJsonPlaylist(route, playlist, `e2e-req-015-ca5-${viewport.width}`);
      });

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const composer = getComposerLocators(page, "en");
      await composer.textarea.fill("12 tracks for a long late-night coding session");
      await composer.submitButton.click();

      const dialog = page.getByRole("dialog", { name: playlist.title });
      await expect(dialog).toBeVisible();

      const tracklistRegion = dialog.getByRole("region", { name: EN_COPY.tracklistRegionLabel });
      await expect(tracklistRegion).toBeVisible();
      await expect(tracklistRegion.getByRole("list").getByRole("listitem")).toHaveCount(12);

      const first = tracklistRegion.getByRole("button", {
        name: /Play 30-second preview of An Extraordinarily/,
      });
      await first.click();
      const player = dialog.getByRole("region", { name: "Preview player" });
      await expect(player).toBeInViewport({ ratio: 0.99 });
      const pinned = await player.boundingBox();
      await player.getByRole("button", { name: "Pause preview" }).press("Space");
      await expect(first).toHaveAttribute("aria-pressed", "false");
      await player.getByRole("button", { name: "Play preview" }).press("Enter");
      const position = player.getByRole("slider", { name: "Preview position" });
      await position.press("PageUp");
      await expect(position).toHaveValue("3");
      await expect(player.getByText("0:03")).toBeVisible();
      const volume = player.getByRole("slider", { name: "Volume" });
      await volume.press("ArrowLeft");
      await player.getByRole("button", { name: "Mute", exact: true }).press("Space");
      await tracklistRegion
        .getByRole("button", { name: /Play 30-second preview of Nocturne Session Track 3 / })
        .click();
      await player.getByRole("button", { name: "Next preview" }).press("Enter");
      await expect(player.getByText("Nocturne Session Track 5")).toBeVisible();
      await expect(
        tracklistRegion.getByRole("button", { name: /Pause .*Nocturne Session Track 5 / }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(volume).toHaveValue("99");
      await expect(player.getByRole("button", { name: "Unmute" })).toBeVisible();
      await expect(position).toHaveValue("0");
      await tracklistRegion.evaluate((el) => {
        el.scrollTop = 0;
      });
      // Verify internal scroll works and does not overflow horizontally.
      const scrollMetrics = await tracklistRegion.evaluate((el) => {
        const before = el.scrollTop;
        el.scrollTop = el.scrollHeight;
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
        `${viewport.name}: tracklist should have usable viewport height`,
      ).toBeGreaterThan(40);
      expect(
        scrollMetrics.scrollHeight,
        `${viewport.name}: tracklist should scroll internally`,
      ).toBeGreaterThan(scrollMetrics.clientHeight);
      expect(
        scrollMetrics.after,
        `${viewport.name}: tracklist scrollTop should advance to bottom`,
      ).toBeGreaterThan(scrollMetrics.before);
      expect(
        scrollMetrics.scrollWidth,
        `${viewport.name}: tracklist should not overflow horizontally`,
      ).toBeLessThanOrEqual(scrollMetrics.clientWidth + 1);

      // Attribution footer at the end of the scrollable body is visible without clipping.
      const attributionFooter = dialog.getByRole("contentinfo", {
        name: EN_COPY.attributionRegionLabel,
      });
      await attributionFooter.scrollIntoViewIfNeeded();
      await expect(attributionFooter).toBeVisible();
      await expect(attributionFooter).toContainText("Deezer");
      await expect(attributionFooter).toContainText(ITUNES_LITERAL_NOTICE);

      await expect(attributionFooter).toBeInViewport();
      await expect(player).toBeInViewport({ ratio: 0.99 });
      expect((await player.boundingBox())?.y).toBeCloseTo(pinned!.y, 0);
      expect(await player.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await expectNoHorizontalOverflow(page, `${viewport.name} tracklist modal`);

      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      expectNoDiagnostics(diagnostics);
    });
  }
});
