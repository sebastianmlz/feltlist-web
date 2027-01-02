import { expect, test, type Page, type Locator, type Route } from "@playwright/test";
import type { components } from "../src/lib/api/schema";
import { getDictionary, translate } from "../src/lib/i18n/dictionaries";
import { API_URL } from "./support/api";
import { mockPreviewAudio, readPreviewAudio } from "./support/audio";
import {
  createOfflineCoverDataUri,
  expectNoOfflineDiagnostics,
  fulfillCorsPreflight,
  fulfillJson,
  installOfflineGuard,
} from "./support/offline";

test.use({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });

const covers = ["#1257ad", "#752eb4", "#c32e77", "#078058"].map((fill, i) =>
  createOfflineCoverDataUri(String(i + 1), fill),
);
const sources = ["deezer", "none", "itunes", "none"] as const;
const playlist = {
  title: "Sunrise Circuit",
  moodSummary: "Bright guitars and steady beats for an early run.",
  coverCollageUrls: covers,
  totalDurationSec: 1800,
  trackCount: 4,
  fulfillment: {
    status: "complete",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: 0,
    durationWithinTolerance: true,
  },
  constraintsApplied: {
    targetTrackCount: 4,
    targetDurationSec: 1800,
    allowExplicit: false,
    popularityBalance: "balanced",
    moodTags: ["upbeat"],
  },
  attribution: {
    providers: ["deezer", "itunes"],
    deezer: { name: "Deezer", url: "https://www.deezer.com" },
    itunes: {
      name: "iTunes",
      url: "https://www.apple.com/itunes/",
      notice: "provided courtesy of iTunes",
    },
  },
  metrics: {
    llmCalls: 1,
    retryCount: 0,
    retryOutcome: "not_needed",
    resolvedCount: 4,
    fallbackUsedCount: 1,
    latencyMs: 750,
  },
  tracks: sources.map((previewSource, i) => ({
    isrc: null,
    deezerTrackId: String(i + 1),
    title: `Lap ${i + 1}`,
    artist: "Daybreak",
    album: "First Light",
    durationSec: 450,
    explicit: false,
    popularityRank: 125000,
    coverUrl: covers[i]!,
    previewSource,
    previewUrl: previewSource === "none" ? null : `https://preview.feltlist.test/${i + 1}.mp3`,
    externalUrl: `https://www.deezer.com/track/${i + 1}`,
  })),
} satisfies components["schemas"]["GeneratePlaylistResponseDto"];

const partial = {
  ...playlist,
  fulfillment: {
    ...playlist.fulfillment,
    status: "partial",
    reason: "insufficient_tracks",
    missingTracks: 1,
  },
  constraintsApplied: { ...playlist.constraintsApplied, targetTrackCount: 5 },
} satisfies components["schemas"]["GeneratePlaylistResponseDto"];

async function openLanding(page: Page, respond: (route: Route, index: number) => Promise<void>) {
  const diagnostics = await installOfflineGuard(page);
  // Page routes handle the app and mocked API. Block unexpected popups too.
  await page.context().route("**/*", async (route) => {
    diagnostics.externalRequests.push(route.request().url());
    await route.abort("blockedbyclient");
  });
  await mockPreviewAudio(page);
  const posts: unknown[] = [];
  await page.route(`${API_URL}/playlists/generate`, async (route) => {
    if (await fulfillCorsPreflight(route)) return;
    if (route.request().method() !== "POST") return route.fallback();
    posts.push(route.request().postDataJSON());
    await respond(route, posts.length - 1);
  });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "en");
  await expect(html).toHaveCSS("color-scheme", "dark");
  const composer = page.getByRole("region", { name: "Prompt composer" });
  const dialog = page.getByRole("dialog", { name: playlist.title });
  return {
    diagnostics,
    posts,
    html,
    composer,
    input: composer.getByRole("textbox"),
    generate: composer.getByRole("button", { name: "Generate", exact: true }),
    dialog,
    rows: dialog.getByRole("region", { name: "Playlist tracks" }).getByRole("listitem"),
    player: dialog.getByRole("region", { name: "Preview player" }),
    close: dialog.getByRole("button", { name: "Close playlist" }),
  };
}

async function readUnreleasedAudio(page: Page) {
  const instances = await readPreviewAudio(page);
  return instances.filter(({ paused, src }) => !paused || src !== "");
}

async function checkAttribution(dialog: Locator, player: Locator) {
  const footer = dialog.getByRole("contentinfo", { name: "Music catalog attribution" });
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeInViewport();
  await expect(footer.getByRole("link", { name: /Visit Deezer/ })).toHaveAttribute(
    "href",
    playlist.attribution.deezer.url,
  );
  await expect(footer).toContainText("provided courtesy of iTunes");
  await expect(player).toBeInViewport({ ratio: 0.99 });
}

async function checkCollage(dialog: Locator) {
  const collage = dialog.getByRole("img", { name: `Album cover collage for ${playlist.title}` });
  await expect(collage).toBeVisible();
  await expect
    .poll(() =>
      collage.evaluate((el) => {
        const images = Array.from(el.querySelectorAll("img"));
        const loaded = images.filter((img) => img.complete && img.naturalWidth > 0);
        const boxes = loaded.map((img) => img.getBoundingClientRect());
        return {
          sources: loaded.map((img) => img.src).sort(),
          columns: new Set(boxes.map((box) => box.x)).size,
          rows: new Set(boxes.map((box) => box.y)).size,
        };
      }),
    )
    .toEqual({ sources: [...covers].sort(), columns: 2, rows: 2 });
}

test("CA-2 / CA-1: generate from a chip, control previews and reopen the saved playlist across reload", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { diagnostics, posts, composer, input, generate, dialog, rows, player, close } =
    await openLanding(page, async (route) => {
      await pending;
      await fulfillJson(route, 200, playlist);
    });
  const prompt = "30 minutes of upbeat indie rock for a morning run, no explicit lyrics";
  await composer.getByRole("button", { name: "30 min morning run" }).click();
  await expect(input).toHaveValue(prompt);
  expect(posts).toEqual([]);
  await generate.click();
  try {
    await expect(composer.getByRole("button", { name: /Generating/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(composer.locator("[data-wrapped-loading]")).toHaveAttribute(
      "data-wrapped-loading",
      "active",
    );
    await expect(composer.getByRole("status")).toHaveText("Reading your mood…");
    await expect(composer.getByRole("status")).toHaveText("Matching real tracks…");
    await expect.poll(() => posts).toEqual([{ prompt }]);
  } finally {
    release();
  }
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog.getByRole("heading", { name: playlist.title })).toBeVisible();
  await expect(dialog.getByText(playlist.moodSummary)).toBeVisible();
  await checkCollage(dialog);
  const constraints = dialog.getByRole("list", { name: "Applied constraints" });
  for (const text of ["Target: 30 min", "Target: 4 tracks", "Clean only"])
    await expect(constraints.getByText(text, { exact: true })).toBeVisible();
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1).getByText("No preview")).toBeVisible();
  const first = rows.first().getByRole("button");
  const playLabel = "Play 30-second preview of Lap 1 by Daybreak";
  await expect(first).toHaveAccessibleName(playLabel);
  await first.click();
  await expect(first).toHaveAccessibleName("Pause preview of Lap 1 by Daybreak");
  await expect(player.getByText("Lap 1")).toBeVisible();
  await expect(player).toBeInViewport({ ratio: 0.99 });
  const firstAudio = { src: playlist.tracks[0]!.previewUrl, paused: false };
  await expect.poll(() => readUnreleasedAudio(page)).toEqual([firstAudio]);
  await player.getByRole("button", { name: "Pause preview" }).click();
  await expect(first).toHaveAccessibleName(playLabel);
  await expect.poll(() => readUnreleasedAudio(page)).toEqual([{ ...firstAudio, paused: true }]);
  await player.getByRole("button", { name: "Play preview" }).click();
  await expect(first).toHaveAccessibleName("Pause preview of Lap 1 by Daybreak");
  await expect.poll(() => readUnreleasedAudio(page)).toEqual([firstAudio]);
  const next = player.getByRole("button", { name: "Next preview" });
  await next.click();
  await expect(first).toHaveAccessibleName(playLabel);
  await expect(rows.nth(2).getByRole("button")).toHaveAccessibleName(
    "Pause preview of Lap 3 by Daybreak",
  );
  await expect(player.getByText("Lap 3")).toBeVisible();
  await expect(next).toBeDisabled();
  await expect
    .poll(() => readUnreleasedAudio(page))
    .toEqual([{ src: playlist.tracks[2]!.previewUrl, paused: false }]);
  await checkAttribution(dialog, player);
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
  for (const [reload, dismiss] of [
    [false, "Escape"],
    [true, "backdrop"],
  ] as const) {
    if (reload) await page.reload();
    await composer.getByRole("button", { name: /Open last playlist/ }).click();
    await expect(dialog).toBeVisible();
    await expect(rows).toHaveCount(4);
    await expect(first).toHaveAccessibleName(playLabel);
    await expect(player).toHaveCount(0);
    expect(await readUnreleasedAudio(page)).toEqual([]);
    await first.click();
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([firstAudio]);
    if (dismiss === "Escape") {
      await page.keyboard.press("Escape");
    } else {
      const box = await dialog.boundingBox();
      if (!box || box.x <= 0) throw new Error("No visible backdrop beside the playlist");
      await page.mouse.click(box.x / 2, box.y + box.height / 2);
    }
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
    expect(posts).toEqual([{ prompt }]);
  }
  expectNoOfflineDiagnostics(diagnostics);
});

async function checkErrorRecovery(page: Page) {
  const failures = [
    [422, "INSUFFICIENT_TRACKS"],
    [429, "RATE_LIMITED"],
    [504, "REQUEST_TIMEOUT"],
  ] as const;
  await page.clock.install();
  const { diagnostics, posts, html, input, generate, dialog } = await openLanding(
    page,
    async (route, index) => {
      const failure = failures[index];
      if (!failure) return fulfillJson(route, 200, partial);
      const [status, code] = failure;
      return fulfillJson(
        route,
        status,
        { error: { code, message: code, requestId: `test-${status}` } },
        status === 429 ? { "Retry-After": "2" } : {},
      );
    },
  );
  const original = "Indie sunrise run";
  const revised = "Upbeat sunrise run";
  const edited = "Five tracks for a sunrise run";
  const alert = page
    .getByRole("region", { name: /^(Prompt composer|Compositor de prompt)$/ })
    .getByRole("alert");
  const retry = alert.getByRole("button", { name: "Try again" });
  await input.fill(original);
  await generate.click();
  await expect(alert).toContainText("We could not find enough matching tracks");
  await checkWidth(html);
  await checkWidth(alert);
  await expect(input).toHaveValue(original);
  await expect(retry).toHaveCount(0);
  await input.fill(revised);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
  await generate.click();
  await expect(alert).toContainText("Too many playlist requests");
  await expect(alert).toContainText("Try again in 2s");
  await checkWidth(html);
  await checkWidth(alert);
  await expect(generate).toBeDisabled();
  await expect(retry).toBeDisabled();
  await input.fill(edited);
  await input.press("Enter");
  await expect(input).toHaveValue(edited);
  await expect(generate).toBeDisabled();
  await page.clock.runFor(1100);
  await expect(alert).toContainText("Try again in 1s");
  await page
    .getByRole("group", { name: "Language" })
    .getByRole("button", { name: /^(ES|Español)$/i })
    .click();
  await expect(html).toHaveAttribute("lang", "es");
  await expect(alert).toContainText("Hay demasiadas solicitudes");
  await expect(alert).toContainText("Intenta de nuevo en 1s");
  await checkWidth(html);
  await checkWidth(alert);
  const retryEs = alert.getByRole("button", { name: "Intentar de nuevo" });
  await expect(retryEs).toBeDisabled();
  const submitEs = page.getByRole("button", { name: "Generar", exact: true });
  await expect(submitEs).toBeDisabled();
  await page.clock.runFor(900);
  await expect(alert).toContainText("Ya puedes intentarlo de nuevo.");
  await expect(submitEs).toBeEnabled();
  await expect(retryEs).toBeEnabled();
  expect(posts).toEqual([{ prompt: original }, { prompt: revised }]);
  await page.clock.resume();
  await retryEs.click();
  await expect(alert).toContainText("La generación tardó más de lo esperado");
  await checkWidth(html);
  await checkWidth(alert);
  await expect(page.getByRole("textbox")).toHaveValue(edited);
  const theme = page.getByRole("button", { name: "Modo oscuro" });
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await theme.click();
  await expect(html).toHaveCSS("color-scheme", "light");
  await checkWidth(html);
  await checkWidth(alert);
  await retryEs.click();
  await expect(dialog).toBeVisible();
  const banner = dialog.getByRole("region", { name: "Resumen de la playlist" }).getByRole("status");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Coincidencia parcial");
  await expect(banner).toContainText("Encontramos 1 canción menos de lo pedido");
  await checkWidth(html);
  await checkWidth(dialog);
  await checkWidth(banner);
  const rows = dialog
    .getByRole("region", { name: "Canciones de la playlist" })
    .getByRole("listitem");
  await expect(
    rows.first().getByRole("button", { name: /Reproducir avance de 30 segundos/ }),
  ).toBeEnabled();
  const silent = rows.nth(1);
  await expect(silent.getByText("Sin avance")).toBeVisible();
  await expect(silent.getByRole("button")).toHaveCount(0);
  const link = silent.getByRole("link");
  await expect(link).toHaveAttribute("href", playlist.tracks[1]!.externalUrl);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await dialog.getByRole("button", { name: "Cerrar playlist" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(alert).toHaveCount(0);
  await expect(html).toHaveAttribute("lang", "es");
  await expect(html).toHaveCSS("color-scheme", "light");
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await checkWidth(html);
  expect(posts).toEqual([original, revised, edited, edited].map((prompt) => ({ prompt })));
  expectNoOfflineDiagnostics(diagnostics, {
    allowedConsoleErrorPattern:
      /^Failed to load resource: the server responded with a status of (422|429|504)\b/,
  });
}

async function checkWidth(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(0);
}

for (const [width, height] of [
  [1280, 800],
  [375, 812],
  [320, 568],
] as const) {
  test(`CA-3 / CA-1: recover from 422, 429 and 504 in Spanish with a partial playlist in light mode at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await checkErrorRecovery(page);
  });

  test(`CA-4 / CA-1: generate, play, scroll and close with reduced motion at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { diagnostics, posts, html, composer, input, generate, dialog, rows, player, close } =
      await openLanding(page, (route) => fulfillJson(route, 200, playlist));
    await expect(composer.locator("[data-wrapped-loading]")).toHaveAttribute(
      "data-motion-mode",
      "reduced",
    );
    await checkWidth(html);
    const prompt = "Early morning running music";
    await input.fill(prompt);
    await generate.click();
    await expect(dialog).toBeVisible();
    await checkWidth(dialog);
    await rows
      .first()
      .getByRole("button", { name: /Play 30-second preview/ })
      .click();
    await expect(player.getByRole("button", { name: "Pause preview" })).toBeVisible();
    await expect(player).toBeInViewport({ ratio: 0.99 });
    const pinned = await player.boundingBox();
    await checkAttribution(dialog, player);
    expect((await player.boundingBox())?.y).toBeCloseTo(pinned!.y, 0);
    for (const area of [
      html,
      dialog,
      player,
      dialog.getByRole("region", { name: "Playlist tracks" }),
    ])
      await checkWidth(area);
    await close.click();
    await expect(dialog).toHaveCount(0);
    await checkWidth(html);
    expect(posts).toEqual([{ prompt }]);
    expectNoOfflineDiagnostics(diagnostics);
  });
}

// Start before the action so even the first opening and last closing frames count.
async function observeMotion(page: Page, selector: string) {
  const observer = await page.evaluateHandle((selector) => {
    let frames = 0;
    let transformed = false;
    const initialX = new WeakMap<Element, number>();
    let movedRight = false;
    let faded = false;
    let animating = false;
    let id: number;
    function sample() {
      const nodes = document.querySelectorAll(selector);
      if (nodes.length) frames++;
      for (const node of nodes) {
        const style = getComputedStyle(node);
        const matrix = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
        transformed ||= !matrix.isIdentity;
        const startX = initialX.get(node);
        if (startX === undefined) initialX.set(node, matrix.m41);
        else movedRight ||= matrix.m41 > startX;
        faded ||= Number(style.opacity) < 1;
        animating ||= node.getAnimations().some((a) => a.playState === "running");
      }
      id = requestAnimationFrame(sample);
    }
    sample();
    return () => {
      cancelAnimationFrame(id);
      return { frames, transformed, movedRight, faded, animating };
    };
  }, selector);
  return async () => {
    const result = await observer.evaluate(async (stop) => {
      for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
      return stop();
    });
    await observer.dispose();
    expect(result.frames).toBeGreaterThan(0);
    return result;
  };
}

for (const [mode, locale, theme, width, height] of [
  ["normal", "en", "dark", 1280, 800],
  ["initial", "en", "dark", 1280, 800],
  ["live", "es", "light", 1280, 800],
  ["initial", "es", "light", 375, 812],
  ["live", "en", "dark", 320, 568],
] as const) {
  test(`CA-6: ${mode} motion for deck, story and playlist in ${locale} ${theme} at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: mode === "initial" ? "reduce" : "no-preference" });
    const gate = Promise.withResolvers<void>();
    const { diagnostics, posts, html, dialog } = await openLanding(page, async (route) => {
      await gate.promise;
      await fulfillJson(route, 200, playlist);
    });
    const copy = getDictionary(locale);
    const banner = page.getByRole("banner");
    if (locale === "es") await banner.getByRole("button", { name: "Español" }).click();
    if (theme === "light") await banner.getByRole("button", { name: copy.theme.ariaLabel }).click();
    await expect(html).toHaveCSS("color-scheme", theme);
    const field = page.getByRole("textbox", { name: copy.composer.inputLabel });
    const prompt = "Morning music for a run";
    const reduced = mode !== "normal";
    const still = { transformed: false, movedRight: false, faded: false, animating: false };
    try {
      await field.fill(prompt);
      await field.press("Enter");
      await expect.poll(() => posts).toEqual([{ prompt }]);
      if (mode === "live") await page.emulateMedia({ reducedMotion: "reduce" });
      const deck = page.getByRole("region", { name: copy.hero.stageSlotLabel });
      const front = deck.getByRole("button", {
        name: locale === "en" ? /^Next album cover:/ : /^Siguiente portada:/,
      });
      await expect(deck.locator("[data-active-cover]")).toHaveAttribute(
        "data-reduced-motion",
        String(reduced),
      );
      const name = await front.getAttribute("aria-label");
      await front.scrollIntoViewIfNeeded();
      const finishFront = await observeMotion(
        page,
        "[data-active-cover] :is(div:has(> button[aria-describedby]), button[aria-describedby] > span)",
      );
      // Sample the layer itself too, since it stays empty in reduced mode.
      const exitLayer = "[data-cover-exit-layer]";
      const finishExit = await observeMotion(page, `${exitLayer}, ${exitLayer} > *`);
      await front.press("ArrowRight");
      await expect(front).not.toHaveAccessibleName(name!);
      const [cover, exit] = await Promise.all([finishFront(), finishExit()]);
      if (reduced) {
        expect(cover).toMatchObject(still);
        expect(exit).toMatchObject(still);
      } else {
        expect(cover.transformed).toBe(true);
        expect(exit.movedRight, "Outgoing cover flies right on ArrowRight").toBe(true);
      }

      const articles = page.getByRole("article");
      await expect(articles).toHaveCount(3);
      const finishStory = await observeMotion(page, "article");
      for (const article of await articles.all()) {
        await article.scrollIntoViewIfNeeded();
        await expect(article.getByRole("heading")).toBeInViewport();
        await expect(article).toHaveCSS("opacity", "1");
      }
      const story = await finishStory();
      if (reduced) expect(story).toMatchObject(still);
      else
        expect
          .soft(story.transformed || story.faded || story.animating, "Story reveals on scroll")
          .toBe(true);
      await expect(page.getByRole("button", { name: copy.composer.cancelLabel })).toBeVisible();
      await checkWidth(html);
    } catch (error) {
      gate.resolve();
      throw error;
    }
    const finishOpen = await observeMotion(page, '[role="dialog"]');
    gate.resolve();
    await expect(dialog).toBeVisible();
    const opening = await finishOpen();
    if (reduced) expect(opening).toMatchObject(still);
    else expect(opening.transformed).toBe(true);
    const { modal } = copy;
    const list = dialog.getByRole("region", { name: modal.tracklistRegionLabel });
    await expect(dialog.getByRole("button", { name: modal.closeLabel })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(list).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(list.getByRole("listitem").first().getByRole("button")).toBeFocused();
    await page.keyboard.press("Space");
    await expect
      .poll(() => readUnreleasedAudio(page))
      .toEqual([{ src: playlist.tracks[0]!.previewUrl, paused: false }]);
    await checkWidth(dialog);
    const finishClose = await observeMotion(page, '[role="dialog"]');
    await page.keyboard.press("Escape");
    await expect(page.locator('[role="dialog"], [data-base-ui-portal]')).toHaveCount(0);
    const closing = await finishClose();
    if (reduced) expect(closing).toMatchObject(still);
    else expect(closing.transformed).toBe(true);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
    await expect(field).toBeFocused();
    expect(posts).toEqual([{ prompt }]);
    expectNoOfflineDiagnostics(diagnostics);
  });
}

async function checkKeyboardFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toBeVisible();
  await expect.soft
    .poll(
      () =>
        target.evaluate((el) => {
          if (!el.matches(":focus-visible")) return "missing keyboard focus";
          const rect = el.getBoundingClientRect();
          // Sample both ends so a pinned player cannot cover part of a focused row action.
          for (const y of [rect.top + 2, rect.bottom - 2]) {
            if (!el.contains(document.elementFromPoint(rect.left + rect.width / 2, y)))
              return "clipped or covered";
          }
          return "visible";
        }),
      { message: target.toString(), timeout: 800 },
    )
    .toBe("visible");
}

async function tabThrough(stops: Locator[], reverse = false) {
  for (const stop of stops) {
    await stop.page().keyboard.press(reverse ? "Shift+Tab" : "Tab");
    await checkKeyboardFocus(stop);
  }
}

// Bound each pass by the expected enabled stops, including the return to its origin.
async function checkCycle(start: Locator, rest: Locator[]) {
  await checkKeyboardFocus(start);
  await tabThrough([...rest, start]);
  await tabThrough([...rest].reverse().concat(start), true);
}

function audioSettings(page: Page) {
  return page.evaluate(() => {
    const { offlineAudioInstances } = window as typeof window & {
      offlineAudioInstances: HTMLAudioElement[];
    };
    return offlineAudioInstances
      .filter((audio) => audio.src)
      .map(({ currentTime, muted, volume }) => ({ currentTime, muted, volume }));
  });
}

for (const [width, height, locale, theme] of [
  [1280, 800, "en", "dark"],
  [1280, 800, "es", "light"],
  [1280, 800, "en", "light"],
  [1280, 800, "es", "dark"],
  [375, 812, "en", "dark"],
  [375, 812, "es", "light"],
  [320, 568, "en", "dark"],
  [320, 568, "es", "light"],
] as const) {
  test(`CA-3 / CA-4: keyboard playlist cycle, player and reopen in ${locale} ${theme} at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: width < 1280 ? "reduce" : "no-preference" });
    const copy = getDictionary(locale);
    const { modal } = copy;
    const { player: labels, tracklist } = modal;
    const prompt = "Morning music for a run";
    const { promise, resolve } = Promise.withResolvers<void>();
    const { diagnostics, posts, html, dialog } = await openLanding(page, async (route) => {
      await promise;
      await fulfillJson(route, 200, partial);
    });
    const key = (name: string) => page.keyboard.press(name);
    const banner = page.getByRole("banner");
    await tabThrough([
      banner.getByRole("link", { name: getDictionary("en").nav.homeAriaLabel }),
      banner.getByRole("button", { name: "English" }),
      banner.getByRole("button", { name: "Español" }),
    ]);
    if (locale === "es") await key("Enter");
    await expect(html).toHaveAttribute("lang", locale);
    await tabThrough([banner.getByRole("button", { name: copy.theme.ariaLabel })]);
    if (theme === "light") await key("Space");
    await expect(html).toHaveCSS("color-scheme", theme);
    const field = page.getByRole("textbox", { name: copy.composer.inputLabel });
    await tabThrough([field]);
    await page.keyboard.insertText(prompt);
    await key("Enter");
    try {
      await expect(page.getByRole("button", { name: copy.composer.cancelLabel })).toBeVisible();
      await checkWidth(html);
      await expect.poll(() => posts).toEqual([{ prompt }]);
    } finally {
      resolve();
    }

    const close = dialog.getByRole("button", { name: modal.closeLabel });
    const list = dialog.getByRole("region", { name: modal.tracklistRegionLabel });
    const rows = list.getByRole("listitem");
    const player = dialog.getByRole("region", { name: modal.playerRegionLabel });
    const credits = list.getByRole("contentinfo", { name: tracklist.attributionRegionLabel });
    const deezer = credits.getByRole("link", { name: tracklist.deezerLinkAriaLabel });
    const itunes = credits.getByRole("link", { name: /provided courtesy of iTunes/ });
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(player).toHaveCount(0);
    await expect(deezer).toHaveAttribute("href", playlist.attribution.deezer.url);
    await expect(itunes).toHaveAttribute("href", playlist.attribution.itunes.url);
    const actions: Locator[] = [];
    for (const [i, track] of playlist.tracks.entries()) {
      const row = rows.nth(i);
      const link = row.getByRole("link", {
        name: translate(locale, "modal.tracklist.openExternalAriaLabel", {
          title: track.title,
          artist: track.artist,
        }),
      });
      await expect(link).toHaveAttribute("href", track.externalUrl);
      if (track.previewUrl) {
        const toggle = row.getByRole("button");
        await expect(toggle).toHaveAccessibleName(
          translate(locale, "modal.tracklist.playPreviewLabel", {
            title: track.title,
            artist: track.artist,
          }),
        );
        actions.push(toggle);
      } else {
        await expect(row.getByText(tracklist.noPreviewBadge, { exact: true })).toBeVisible();
        await expect(row.getByRole("button")).toHaveCount(0);
      }
      actions.push(link);
    }
    const first = rows.first().getByRole("button");
    const tail = [...actions.slice(1), deezer, itunes];
    await checkCycle(close, [list, first, ...tail]);
    await tabThrough([list, first]);
    await key("Space");
    const button = (name: string) => player.getByRole("button", { name, exact: true });
    const pause = button(labels.pause);
    const next = button(labels.next);
    const position = player.getByRole("slider", { name: labels.position });
    const mute = button(labels.mute);
    const volume = player.getByRole("slider", { name: labels.volume });
    const active = { src: playlist.tracks[0]!.previewUrl, paused: false };
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([active]);
    await expect(position).toBeEnabled();
    for (const area of [html, dialog, list, player]) await checkWidth(area);
    await checkCycle(first, [...tail, pause, next, position, mute, volume, close, list]);
    await tabThrough([...tail, pause]);
    await key("Space");
    await checkKeyboardFocus(button(labels.play));
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([{ ...active, paused: true }]);
    await key("Enter");
    await checkKeyboardFocus(pause);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([active]);
    await tabThrough([next, position]);
    const time = (elapsed: string) =>
      translate(locale, "modal.player.time", { elapsed, total: "0:30" });
    await expect(position).toHaveAttribute("aria-valuetext", time("0:00"));
    for (let i = 0; i < 10; i++) await key("ArrowRight");
    await expect(position).toHaveAttribute("aria-valuetext", time("0:01"));
    await expect
      .poll(() => audioSettings(page))
      .toEqual([{ currentTime: 1, volume: 1, muted: false }]);
    await tabThrough([mute]);
    await key("Space");
    await checkKeyboardFocus(button(labels.unmute));
    await expect.poll(() => audioSettings(page)).toMatchObject([{ muted: true }]);
    await key("Enter");
    await checkKeyboardFocus(mute);
    await expect.poll(() => audioSettings(page)).toMatchObject([{ muted: false }]);
    await tabThrough([volume]);
    await expect(volume).toHaveAttribute("aria-valuetext", "100%");
    await key("ArrowLeft");
    await expect(volume).toHaveAttribute("aria-valuetext", "99%");
    await expect.poll(() => audioSettings(page)).toMatchObject([{ volume: 0.99 }]);
    await tabThrough([mute, position, next], true);
    await key("Enter");
    await expect(next).toBeDisabled();
    await expect
      .poll(() => readUnreleasedAudio(page))
      .toEqual([{ src: playlist.tracks[2]!.previewUrl, paused: false }]);
    // Chromium can defer blur of a newly disabled button until the next paint.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await expect
      .soft(
        dialog.locator(
          ":focus-visible:enabled, a:focus-visible, [tabindex]:focus-visible:not(:disabled)",
        ),
        "Focus after Next becomes disabled",
      )
      .toHaveCount(1, { timeout: 800 });
    // Allow focus recovery to any enabled control, then verify Next is skipped.
    for (let i = 0; i < 16 && !(await pause.evaluate((el) => el.matches(":focus"))); i++) {
      await key("Tab");
      await expect(dialog.locator(":focus")).toHaveCount(1);
    }
    await checkKeyboardFocus(pause);
    const finishPreview = (event: "ended" | "error") =>
      page.evaluate((type) => {
        const { offlineAudioInstances } = window as typeof window & {
          offlineAudioInstances: HTMLAudioElement[];
        };
        offlineAudioInstances.find((audio) => !audio.paused)?.dispatchEvent(new Event(type));
      }, event);
    for (const event of ["ended", "error"] as const) {
      await tabThrough([position]);
      await finishPreview(event);
      await expect(position).toBeDisabled();
      await checkKeyboardFocus(button(labels.play));
      await key("Space");
      await expect(position).toBeEnabled();
      await checkKeyboardFocus(pause);
    }
    await tabThrough([position]);
    await key("Escape");
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
    await checkKeyboardFocus(field);
    const reopen = page.getByRole("button", { name: new RegExp(copy.composer.reopenLabel) });
    await tabThrough([
      page.getByRole("button", { name: copy.composer.submitLabel, exact: true }),
      reopen,
    ]);
    await key("Enter");
    await expect(player).toHaveCount(0);
    await checkCycle(close, [list, first, ...tail]);
    await tabThrough([list, first]);
    await key("Enter");
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([active]);
    await finishPreview("error");
    await expect(player.getByRole("alert")).toHaveText(labels.error);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
    await checkKeyboardFocus(first);
    await key("Space");
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([active]);
    await tabThrough([list, close], true);
    await key("Space");
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => readUnreleasedAudio(page)).toEqual([]);
    await checkKeyboardFocus(reopen);
    expect(posts).toEqual([{ prompt }]);
    expectNoOfflineDiagnostics(diagnostics);
  });
}
