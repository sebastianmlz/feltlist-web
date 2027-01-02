import { expect, test, type Locator } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import type { components } from "../src/lib/api/schema";
import { getDictionary } from "../src/lib/i18n/dictionaries";
import { API_URL } from "./support/api";
import { mockPreviewAudio } from "./support/audio";
import {
  createOfflineCoverDataUri,
  expectNoOfflineDiagnostics,
  fulfillCorsPreflight,
  fulfillJson,
  installOfflineGuard,
} from "./support/offline";

test.use({ serviceWorkers: "block", deviceScaleFactor: 1 });
test.describe.configure({ mode: "parallel" });

// Keep the real backdrop, shadows, artwork and canvases. Remove only the ink
// in the measured subtree so glyph antialiasing cannot pollute the background.
const mask = `
  [data-probe], [data-probe] *, [data-probe]::placeholder, [data-probe] *::placeholder {
    -webkit-text-fill-color: transparent !important;
    text-decoration-color: transparent !important;
    caret-color: transparent !important;
  }
  [data-probe] svg[stroke="currentColor"] { visibility:hidden !important }
  [data-probe]:focus-visible { outline:none !important }
  body:has([data-probe]:focus-visible) :is(input[type=range],svg[stroke="currentColor"]):not([data-probe]) { visibility:hidden !important }
  body:has([data-probe]:focus-visible) * { -webkit-text-fill-color:transparent !important }
`;

async function waitForDialogEntry(dialog: Locator) {
  await expect(dialog).toHaveCSS("opacity", "1");
  await dialog.evaluate(async (el) => {
    const animations = el
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation.playState === "running" &&
          Number.isFinite(animation.effect?.getComputedTiming().endTime),
      );
    await Promise.allSettled(animations.map((animation) => animation.finished));
  });
}

async function sample(target: Locator, state: string) {
  const page = target.page();
  const { width, height } = page.viewportSize()!;
  const box = await target.evaluate((el) => {
    el.setAttribute("data-probe", "");
    return (el instanceof HTMLTextAreaElement ? (el.closest("[data-glass-mode]") ?? el) : el)
      .getBoundingClientRect()
      .toJSON() as DOMRect;
  });
  const x = Math.max(0, Math.floor(box.left) - 12),
    y = Math.max(0, Math.floor(box.top) - 12);
  const clip = {
    x,
    y,
    width: Math.min(width, Math.ceil(box.right) + 12) - x,
    height: Math.min(height, Math.ceil(box.bottom) + 12) - y,
  };
  try {
    const png = await page.screenshot({ clip, style: mask, scale: "css" });
    return await target.evaluate(
      async (root, { png, clip, state }) => {
        const bitmap = await createImageBitmap(
          new Blob([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], { type: "image/png" }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const pixel = (x: number, y: number) => {
          const i = 4 * ((Math.floor(y) - clip.y) * canvas.width + Math.floor(x) - clip.x);
          return Array.from(pixels.subarray(i, i + 3));
        };
        function luminance(rgb: number[]) {
          const linear = rgb.map((v) =>
            v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
        }
        function mode(el: Element) {
          const glass = el.closest("[data-glass-mode]");
          if (!glass) return "none";
          const surface = glass.querySelector<HTMLCanvasElement>(
            ":scope > canvas[data-glass-canvas]",
          );
          const gl = surface?.getContext("webgl2");
          if (
            gl &&
            !gl.isContextLost() &&
            gl.getParameter(gl.CURRENT_PROGRAM) &&
            gl.drawingBufferWidth &&
            gl.drawingBufferHeight
          )
            return "webgl2";
          return glass.getAttribute("data-glass-mode") === "fallback" && !surface
            ? "fallback"
            : "unverified";
        }
        const results = new Map<
          string,
          { state: string; label: string; mode: string; fg: number[]; bg: number[]; ratio: number }
        >();
        function probe(
          el: Element,
          label: string,
          color: string,
          rects: DOMRect[],
          pseudo?: string,
        ) {
          const style = getComputedStyle(el, pseudo);
          if (
            style.display === "none" ||
            style.visibility !== "visible" ||
            el.closest(":disabled,[aria-disabled=true]")
          )
            return;
          let opacity = pseudo ? Number(style.opacity) : 1;
          let left = clip.x,
            top = clip.y,
            right = left + clip.width,
            bottom = top + clip.height;
          for (let node: Element | null = el; node; node = node.parentElement) {
            const css = getComputedStyle(node);
            opacity *= Number(css.opacity);
            if (css.overflow !== "visible") {
              const b = node.getBoundingClientRect();
              left = Math.max(left, b.left);
              top = Math.max(top, b.top);
              right = Math.min(right, b.right);
              bottom = Math.min(bottom, b.bottom);
            }
          }
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          const rgba = ctx.getImageData(0, 0, 1, 1).data;
          const alpha = (opacity * rgba[3]!) / 255;
          const glass = mode(el);
          const key = label + glass;
          function compare(fg: number[], bg: number[]) {
            const a = luminance(fg),
              b = luminance(bg);
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < (results.get(key)?.ratio ?? Infinity))
              results.set(key, { state, label, mode: glass, fg, bg, ratio });
          }
          for (const r of rects) {
            if (r.width < 2 || r.height < 2) continue;
            if (label === "focus") {
              // Sample underneath the masked outline, not a neighbouring
              // button. For a delegated box shadow sample the painted band
              // and the immediately adjacent backdrop instead.
              const outline =
                root instanceof HTMLTextAreaElement ? 0 : parseFloat(style.outlineWidth);
              const extent = outline
                ? parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth) / 2
                : 1;
              for (const fraction of [0.2, 0.35, 0.5, 0.65, 0.8]) {
                for (const [x, y, dx, dy] of [
                  [r.left + r.width * fraction, r.top, 0, -1],
                  [r.left + r.width * fraction, r.bottom, 0, 1],
                  [r.left, r.top + r.height * fraction, -1, 0],
                  [r.right, r.top + r.height * fraction, 1, 0],
                ] as const) {
                  // On circles/pills only the centre normal crosses the
                  // stroke at the expected offset, away from smoothed edges.
                  if (fraction !== 0.5 && (dx ? r.height : r.width) < 140) continue;
                  const at = (d: number) => pixel(x + dx * d, y + dy * d);
                  const adjacent = extent + (extent < 0 ? -2 : 2);
                  const inside = (d: number) =>
                    x + dx * d >= clip.x &&
                    x + dx * d < clip.x + clip.width &&
                    y + dy * d >= clip.y &&
                    y + dy * d < clip.y + clip.height;
                  if (!inside(extent)) continue;
                  if (el.matches("[role=region]") && !dx) continue;
                  if (outline) {
                    const bg = at(extent);
                    compare(
                      bg.map((c, i) => rgba[i]! * alpha + c * (1 - alpha)),
                      bg,
                    );
                  } else if (inside(adjacent)) compare(at(extent), at(adjacent));
                }
              }
            } else if (el instanceof HTMLInputElement && el.type === "range") {
              // Chromium's native thumb is 16 CSS pixels across at scale 1.
              const x = r.left + 8 + ((r.width - 16) * el.valueAsNumber) / Number(el.max || 100);
              compare(pixel(x, r.top + r.height / 2), pixel(x, r.top + 2));
            } else {
              for (
                let y = Math.ceil(Math.max(top, r.top + 1));
                y < Math.min(bottom - 1, r.bottom - 1);
                y++
              ) {
                for (
                  let x = Math.ceil(Math.max(left, r.left + 1));
                  x < Math.min(right - 1, r.right - 1);
                  x++
                ) {
                  const bg = pixel(x, y);
                  compare(
                    bg.map((c, i) => rgba[i]! * alpha + c * (1 - alpha)),
                    bg,
                  );
                }
              }
            }
          }
        }
        // The scrolling region can clip a row through the middle of a glyph.
        // Measure each row separately once scrolled into view.
        if (root.matches("[role=region]:focus-visible")) {
          probe(root, "focus", getComputedStyle(root).outlineColor, [root.getBoundingClientRect()]);
          return [...results.values()];
        }
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const el = node.parentElement!,
            label = node.textContent?.trim();
          if (!label || el.closest("svg,textarea") || el.getBoundingClientRect().width <= 1)
            continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          probe(el, label, getComputedStyle(el).color, Array.from(range.getClientRects()));
        }
        for (const el of [
          root,
          ...root.querySelectorAll("svg[stroke=currentColor],textarea,input[type=range]"),
        ]) {
          const rect = el.getBoundingClientRect();
          if (el instanceof HTMLTextAreaElement) {
            const pseudo = el.value ? undefined : "::placeholder";
            probe(
              el,
              pseudo ? "placeholder" : "prompt",
              getComputedStyle(el, pseudo).color,
              // Exclude the native scrollbar and bottom-right resize grip.
              [new DOMRect(rect.x, rect.y, rect.width - 18, rect.height)],
              pseudo,
            );
          } else if (el instanceof SVGSVGElement || el instanceof HTMLInputElement) {
            const name =
              el.closest("[aria-label]")?.getAttribute("aria-label") ?? root.textContent?.trim();
            probe(
              el,
              (el instanceof SVGSVGElement ? "icon " : "slider ") + name,
              getComputedStyle(el).color,
              [rect],
            );
          }
        }
        if (root.matches(":focus-visible")) {
          const ring =
            root instanceof HTMLTextAreaElement
              ? (root.closest("[data-glass-mode]") ?? root)
              : root;
          probe(ring, "focus", getComputedStyle(ring).outlineColor, [ring.getBoundingClientRect()]);
        }
        return [...results.values()];
      },
      { png: png.toString("base64"), clip, state },
    );
  } finally {
    await target.evaluate((el) => el.removeAttribute("data-probe"));
  }
}
const covers = ["#1257ad", "#752eb4", "#c32e77", "#078058"].map((fill, i) =>
  createOfflineCoverDataUri(String(i + 1), fill),
);
const sources = ["deezer", "none", "itunes", "none"] as const;
const trackReason = "Steady beat";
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
    allowExplicit: true,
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
    explicit: i === 0,
    reason: i === 0 ? trackReason : undefined,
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

for (const [width, height, locale, theme, motion] of [
  [1280, 800, "en", "dark", "no-preference"],
  [1280, 800, "es", "light", "no-preference"],
  [1280, 800, "es", "dark", "reduce"],
  [1280, 800, "en", "light", "reduce"],
  [375, 812, "en", "dark", "reduce"],
  [375, 812, "es", "light", "reduce"],
  [320, 568, "en", "dark", "reduce"],
  [320, 568, "es", "light", "reduce"],
] as const) {
  test(`CA-5: rendered contrast ${theme} ${locale} ${width}x${height} ${motion}`, async ({
    page,
  }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: motion });
    const diagnostics = await installOfflineGuard(page);
    await page.context().route("**/*", (route) => {
      diagnostics.externalRequests.push(route.request().url());
      return route.abort();
    });
    await mockPreviewAudio(page);
    const pending = Promise.withResolvers<void>();
    let posts = 0;
    await page.route(API_URL + "/playlists/generate", async (route) => {
      if (await fulfillCorsPreflight(route)) return;
      if (route.request().method() !== "POST") return route.fallback();
      posts++;
      await pending.promise;
      if (posts <= 2) {
        const code = posts === 1 ? "LLM_UNAVAILABLE" : "INSUFFICIENT_TRACKS";
        return fulfillJson(route, posts === 1 ? 503 : 422, {
          error: { code, message: code, requestId: "test-" + posts },
        });
      }
      return fulfillJson(route, 200, posts === 3 ? partial : playlist);
    });
    const copy = getDictionary(locale);
    const { composer, modal } = copy;
    const evidence: Awaited<ReturnType<typeof sample>> = [];
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    async function read(target: Locator, state: string) {
      await target.scrollIntoViewIfNeeded();
      const rows = await sample(target, state);
      expect.soft(rows.length, state).toBeGreaterThan(0);
      evidence.push(...rows);
      return rows;
    }
    async function focus(target: Locator, state: string) {
      await page.keyboard.press("Shift");
      await target.focus();
      await expect(target).toBeFocused();
      const rows = await read(target, state + " focus");
      expect
        .soft(
          rows.some((row) => row.label === "focus"),
          state + " indicator",
        )
        .toBe(true);
    }
    async function control(target: Locator, state: string) {
      await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await focus(target, state);
      await target.blur();
      // Exercise Chromium's actual CSS states without following a provider
      // link, starting a drag, submitting the form or dismissing the dialog.
      await target.evaluate((el) => el.setAttribute("data-interaction", ""));
      const { root } = await cdp.send("DOM.getDocument");
      const { nodeId } = await cdp.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector: "[data-interaction]",
      });
      for (const forcedPseudoClasses of [["hover"], ["hover", "active"], []]) {
        await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses });
        await target.evaluate(async (el) => {
          await Promise.all(
            el
              .getAnimations({ subtree: true })
              .filter((a) => a instanceof CSSTransition)
              .map((a) => a.finished.catch(() => {})),
          );
        });
        await read(target, state + " " + (forcedPseudoClasses.at(-1) ?? "rest"));
      }
      await target.evaluate((el) => el.removeAttribute("data-interaction"));
    }
    try {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      // Settle CSS endpoints, including transitions on outline-color during masking.
      await page.addStyleTag({ content: "* { transition-duration: 0s !important }" });
      const banner = page.getByRole("banner");
      const language = banner.getByRole("button", {
        name: locale === "es" ? "Español" : "English",
      });
      if (locale === "es") await language.click();
      await expect(language).toHaveAttribute("aria-pressed", "true");
      const toggle = banner.getByRole("button", { name: copy.theme.ariaLabel });
      if (theme === "light") await toggle.click();
      await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
      await page.mouse.move(0, 0);
      await read(banner, "navigation");
      await control(banner.getByRole("link"), "home");
      await control(language, "selected language");
      await control(
        banner.getByRole("button", { name: locale === "es" ? "English" : "Español" }),
        "other language",
      );
      await control(toggle, "theme");
      await read(page.getByRole("heading", { level: 1 }), "headline");
      await read(page.getByText(copy.home.tagline, { exact: true }), "tagline");
      await read(page.getByText(copy.hero.eyebrow, { exact: true }), "eyebrow");
      const deck = page.getByRole("region", { name: copy.hero.stageSlotLabel });
      const front = deck.getByRole("button", {
        name: locale === "en" ? /^Next album cover:/ : /^Siguiente portada:/,
      });
      for (let i = 1; i <= 5; i++) {
        await expect(front).toHaveAccessibleName(new RegExp("\\(" + i + " .+ 5\\)$"));
        await control(front, "Wrapped " + i);
        if (i < 5) {
          await front.press("ArrowRight");
          if (motion === "no-preference") await page.waitForTimeout(650);
        }
      }
      await control(deck.getByRole("button", { name: copy.deck.previousCoverAction }), "previous");
      await read(deck.getByText("5 / 5", { exact: true }), "position");
      await read(deck.getByText(copy.deck.hint, { exact: true }), "deck hint");
      const story = page.getByRole("region", { name: copy.story.heading });
      await read(story.getByRole("heading", { level: 2 }), "story");
      for (const article of await story.getByRole("article").all()) {
        await article.scrollIntoViewIfNeeded();
        await expect(article).toHaveCSS("opacity", "1");
        await read(article, "story step");
      }
      const footer = page.getByRole("contentinfo");
      await read(footer, "footer");
      for (const link of await footer.getByRole("link").all())
        await control(link, "footer " + (await link.innerText()));
      const form = page.getByRole("region", { name: copy.hero.composerSlotLabel });
      const field = form.getByRole("textbox", { name: composer.inputLabel });
      const generate = form.getByRole("button", { name: composer.submitLabel, exact: true });
      await read(form, "empty");
      await control(generate, "generate");
      await control(
        form.getByRole("group", { name: composer.examplesLabel }).getByRole("button").first(),
        "example",
      );
      await control(field, "placeholder");
      await field.press("Enter");
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await read(form, "too short");
      await focus(field, "invalid");
      await field.fill("a".repeat(1001));
      await read(form, "too long");
      await field.fill("Morning music for a run");
      await focus(field, "valid");
      await field.press("Enter");
      const cancel = form.getByRole("button", { name: composer.cancelLabel });
      await expect(cancel).toBeVisible();
      await expect(form.getByRole("status")).not.toBeEmpty();
      if (motion === "no-preference") await page.waitForTimeout(350);
      await read(form, "loading");
      await focus(field, "loading");
      await control(cancel, "cancel");
      pending.resolve();
      const alert = form.getByRole("alert");
      await expect(alert).toHaveAttribute("data-error-code", "LLM_UNAVAILABLE");
      await expect(alert).toContainText(composer.errors.llmUnavailable);
      await read(alert, "error");
      await control(alert.getByRole("button"), "retry");
      await alert.getByRole("button").click();
      await expect(alert).toHaveAttribute("data-error-code", "INSUFFICIENT_TRACKS");
      await expect(alert).toContainText(composer.errors.insufficientTracks);
      await read(alert, "warning");
      await field.press("Enter");
      const dialog = page.getByRole("dialog", { name: playlist.title });
      const header = dialog.getByRole("region", { name: modal.headerRegionLabel });
      const close = dialog.getByRole("button", { name: modal.closeLabel });
      const list = dialog.getByRole("region", { name: modal.tracklistRegionLabel });
      const rows = list.getByRole("listitem");
      const first = rows.first().getByRole("button");
      await expect(header.getByRole("status")).toBeVisible();
      await waitForDialogEntry(dialog);
      await read(header, "partial");
      await control(close, "close");
      await focus(list, "scroll region");
      await expect(
        rows.first().getByRole("img", { name: modal.tracklist.explicitLabel }),
      ).toBeVisible();
      const trackSamples = await read(rows.first(), "track");
      expect(trackSamples.map(({ label }) => label)).toEqual(
        expect.arrayContaining(["E", trackReason]),
      );
      await control(first, "preview");
      await expect(rows.nth(1).getByText(modal.tracklist.noPreviewBadge)).toBeVisible();
      await expect(rows.nth(1).getByRole("button")).toHaveCount(0);
      await read(rows.nth(1), "unavailable");
      await control(rows.nth(1).getByRole("link"), "external track");
      const iconShape = () =>
        first.evaluate((el) =>
          Array.from(el.querySelectorAll("svg > *"), (node) => node.outerHTML),
        );
      const idleIcon = await iconShape();
      await first.press("Space");
      await expect(first).toHaveAttribute("aria-pressed", "true");
      expect.soft(await iconShape()).not.toEqual(idleIcon);
      await read(rows.first(), "playing");
      const player = dialog.getByRole("region", { name: modal.playerRegionLabel });
      await expect(player.getByRole("slider", { name: modal.player.position })).toBeEnabled();
      await read(player, "player");
      for (const name of [modal.player.pause, modal.player.next, modal.player.mute])
        await control(player.getByRole("button", { name, exact: true }), name);
      for (const name of [modal.player.position, modal.player.volume])
        await control(player.getByRole("slider", { name }), name);
      const action = (name: string) => player.getByRole("button", { name, exact: true });
      await action(modal.player.pause).press("Space");
      await action(modal.player.mute).press("Space");
      await control(action(modal.player.play), modal.player.play);
      await control(action(modal.player.unmute), modal.player.unmute);
      await action(modal.player.unmute).press("Space");
      await action(modal.player.play).press("Space");
      const credits = list.getByRole("contentinfo");
      await read(credits, "credits");
      for (const link of await credits.getByRole("link").all()) {
        await expect(link).toHaveAttribute("href", /^https:\/\/www\.(deezer|apple)\.com/);
        await control(link, "credit " + (await link.innerText()));
      }
      await page.evaluate(() => {
        const { offlineAudioInstances } = window as typeof window & {
          offlineAudioInstances: HTMLAudioElement[];
        };
        offlineAudioInstances.find((audio) => !audio.paused)?.dispatchEvent(new Event("error"));
      });
      await expect(player.getByRole("alert")).toHaveText(modal.player.error);
      await read(player.getByRole("alert"), "audio error");
      await close.click();
      await expect(dialog).toBeHidden();
      await control(form.getByRole("button", { name: new RegExp(composer.reopenLabel) }), "reopen");
      await field.press("Enter");
      await expect(header).toBeVisible();
      await expect(header.getByRole("status")).toHaveCount(0);
      await waitForDialogEntry(dialog);
      await read(header, "complete");
      expectNoOfflineDiagnostics(diagnostics, {
        allowedConsoleErrorPattern: /Failed to load resource.*(503|422)/,
      });
      expect.soft(evidence.filter((row) => row.mode === "unverified")).toEqual([]);
      for (const state of [
        "theme rest",
        "selected language rest",
        "generate rest",
        "placeholder rest",
        "partial",
        "player",
        "complete",
      ]) {
        expect
          .soft(
            evidence.some(
              (row) =>
                row.state === state && row.mode === (motion === "reduce" ? "fallback" : "webgl2"),
            ),
            state,
          )
          .toBe(true);
      }
      expect(
        evidence.filter((row) => row.ratio < 4.5),
        "Contrast below 4.5:1",
      ).toEqual([]);
    } finally {
      pending.resolve();
      const path = info.outputPath("contrast.json");
      await writeFile(
        path,
        JSON.stringify({ width, height, locale, theme, motion, evidence }, null, 2),
      );
      await info.attach("contrast", { path, contentType: "application/json" });
    }
  });
}
