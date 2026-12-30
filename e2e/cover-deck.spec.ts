import { expect, test, type Locator, type Page } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;

const DESKTOP_VIEWPORT = { name: "desktop", width: 1280, height: 800 } as const;
const MOBILE_VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

type CoverAccent = "blue" | "coral" | "green" | "amber" | "orange";
type Locale = "en" | "es";

interface CoverExpectation {
  readonly id: string;
  readonly accent: CoverAccent;
  readonly en: { readonly title: string; readonly mood: string };
  readonly es: { readonly title: string; readonly mood: string };
}

const COVERS: readonly CoverExpectation[] = [
  {
    id: "midnight-drive",
    accent: "blue",
    en: { title: "Midnight Drive", mood: "Neon rain & synth pulse" },
    es: { title: "Ruta de Medianoche", mood: "Lluvia neón y pulso synth" },
  },
  {
    id: "golden-hour",
    accent: "orange",
    en: { title: "Golden Hour", mood: "Warm grooves & late sun" },
    es: { title: "Hora Dorada", mood: "Grooves cálidos al atardecer" },
  },
  {
    id: "velvet-focus",
    accent: "green",
    en: { title: "Velvet Focus", mood: "Deep emerald lo-fi flow" },
    es: { title: "Enfoque Terciopelo", mood: "Flujo lo-fi esmeralda" },
  },
  {
    id: "afterglow",
    accent: "coral",
    en: { title: "Afterglow", mood: "Electric coral rooftop" },
    es: { title: "Resplandor", mood: "Azotea coral eléctrica" },
  },
  {
    id: "sunburst-run",
    accent: "amber",
    en: { title: "Sunburst Run", mood: "High-tempo amber energy" },
    es: { title: "Impulso Solar", mood: "Energía ámbar de alto ritmo" },
  },
] as const;

const COPY = {
  en: {
    stageSlotLabel: "Featured album covers",
    previousCoverAction: "Previous album cover",
    hint: "Click, drag, or use arrow keys to flip",
    languageGroup: "Language",
    themeLabel: "Dark mode",
    nextCoverAction: (title: string, position: number, total: number) =>
      `Next album cover: ${title} (${position} of ${total})`,
    statusAnnouncement: (title: string, mood: string, position: number, total: number) =>
      `Showing ${title} — ${mood} (${position} of ${total})`,
  },
  es: {
    stageSlotLabel: "Portadas destacadas",
    previousCoverAction: "Portada anterior",
    hint: "Haz clic, arrastra o usa las flechas para pasar",
    languageGroup: "Idioma",
    themeLabel: "Modo oscuro",
    nextCoverAction: (title: string, position: number, total: number) =>
      `Siguiente portada: ${title} (${position} de ${total})`,
    statusAnnouncement: (title: string, mood: string, position: number, total: number) =>
      `Mostrando ${title} — ${mood} (${position} de ${total})`,
  },
} as const;

declare global {
  interface Window {
    __coverDeckNoReloadToken?: string;
  }
}

interface Diagnostics {
  consoleErrors: string[];
  hydrationWarnings: string[];
  pageErrors: string[];
  externalRequests: string[];
}

function getHttpOrigin(url: string): string | null {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return new URL(url).origin;
  }
  return null;
}

function trackDiagnostics(page: Page, baseURL?: string): Diagnostics {
  const diagnostics: Diagnostics = {
    consoleErrors: [],
    hydrationWarnings: [],
    pageErrors: [],
    externalRequests: [],
  };

  let allowedOrigin: string | null =
    (baseURL ? getHttpOrigin(baseURL) : null) ?? getHttpOrigin(page.url());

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

  page.on("request", (request) => {
    const url = request.url();
    const origin = getHttpOrigin(url);
    if (!origin) {
      return;
    }

    if (!allowedOrigin) {
      allowedOrigin = getHttpOrigin(page.url());
    }

    if (!allowedOrigin && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      allowedOrigin = origin;
    }

    if (allowedOrigin && origin !== allowedOrigin) {
      diagnostics.externalRequests.push(url);
    }
  });

  return diagnostics;
}

function expectNoDiagnostics(diagnostics: Diagnostics): void {
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.consoleErrors, "Unexpected console errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
  expect(diagnostics.externalRequests, "Unexpected external network requests").toEqual([]);
}

function getDeckLocators(page: Page, locale: Locale = "en") {
  const copy = COPY[locale];
  const banner = page.getByRole("banner");
  const main = page.getByRole("main");
  const stageRegion = main.getByRole("region", { name: copy.stageSlotLabel });
  const deck = stageRegion.locator("[data-active-cover]");
  const halo = deck.locator('[data-deck-halo="true"]');
  const nextButton = stageRegion.getByRole("button", {
    name: locale === "en" ? /^Next album cover:/i : /^Siguiente portada:/i,
  });
  const previousButton = stageRegion.getByRole("button", {
    name: copy.previousCoverAction,
    exact: true,
  });
  const status = stageRegion.getByRole("status");
  const hint = stageRegion.getByText(copy.hint, { exact: true });

  return {
    banner,
    main,
    stageRegion,
    deck,
    halo,
    nextButton,
    previousButton,
    status,
    hint,
  };
}

function getLanguageControls(root: Locator | Page, groupLabel: string) {
  const group = root.getByRole("group", { name: groupLabel });
  return {
    group,
    enButton: group.getByRole("button", { name: /^(en|english)$/i }),
    esButton: group.getByRole("button", { name: /^(es|español)$/i }),
  };
}

async function expectActiveCover(page: Page, index: number, locale: Locale = "en"): Promise<void> {
  const cover = COVERS[index]!;
  const copy = COPY[locale];
  const localized = cover[locale];
  const position = index + 1;
  const total = COVERS.length;
  const loc = getDeckLocators(page, locale);

  await expect(loc.deck).toBeVisible();
  await expect(loc.deck).toHaveAttribute("data-active-cover", cover.id);
  await expect(loc.deck).toHaveAttribute("data-active-accent", cover.accent);
  await expect(loc.halo).toHaveAttribute("data-accent", cover.accent);
  await expect(loc.halo).toHaveAttribute("aria-hidden", "true");
  await expect(loc.nextButton).toHaveAttribute(
    "aria-label",
    copy.nextCoverAction(localized.title, position, total),
  );
  await expect(loc.previousButton).toBeVisible();
  await expect(loc.status).toHaveText(
    copy.statusAnnouncement(localized.title, localized.mood, position, total),
  );
  await expect(loc.hint).toBeVisible();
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

async function expectDeckAboveTheFold(page: Page, label: string): Promise<void> {
  const { banner, deck } = getDeckLocators(page, "en");
  const bannerBox = await banner.boundingBox();
  const deckBox = await deck.boundingBox();

  expect(bannerBox, `${label}: banner should have a bounding box`).not.toBeNull();
  expect(deckBox, `${label}: deck should have a bounding box`).not.toBeNull();

  const b = bannerBox!;
  const d = deckBox!;
  expect(d.width, `${label}: deck width should be positive`).toBeGreaterThan(0);
  expect(d.height, `${label}: deck height should be positive`).toBeGreaterThan(0);
  expect(d.y, `${label}: deck should sit below banner`).toBeGreaterThanOrEqual(b.y + b.height);
  expect(d.y + d.height, `${label}: deck should remain above the fold`).toBeLessThanOrEqual(
    DESKTOP_VIEWPORT.height,
  );
  expect(d.x, `${label}: deck left edge should stay within viewport`).toBeGreaterThanOrEqual(0);
  expect(
    d.x + d.width,
    `${label}: deck right edge should stay within viewport`,
  ).toBeLessThanOrEqual(DESKTOP_VIEWPORT.width);
}

async function dragFrontCoverLeft(nextButton: Locator): Promise<void> {
  const box = await nextButton.boundingBox();
  expect(box, "active cover button should have a visible bounding box").not.toBeNull();
  const rect = box!;
  const startX = rect.x + rect.width / 2;
  const startY = rect.y + rect.height / 2;

  await nextButton.page().mouse.move(startX, startY);
  await nextButton.page().mouse.down();
  await nextButton.page().mouse.move(startX - 120, startY, { steps: 12 });
  await nextButton.page().mouse.up();
}

test.describe("007-interactive-cover-deck", () => {
  test("CA-1, CA-5: mounts inside Featured album covers and cycles seamlessly via click, keyboard, and drag", async ({
    page,
    baseURL,
  }) => {
    const diagnostics = trackDiagnostics(page, baseURL);

    await page.setViewportSize({ width: DESKTOP_VIEWPORT.width, height: DESKTOP_VIEWPORT.height });
    await page.goto("/");

    const loc = getDeckLocators(page, "en");
    await expect(loc.stageRegion).toBeVisible();
    await expect(loc.deck).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(loc.stageRegion.getByRole("heading", { level: 1 })).toHaveCount(0);
    await expect(loc.stageRegion.getByRole("button")).toHaveCount(2);

    // Cycle through every cover by click and wrap back to the first cover.
    await expectActiveCover(page, 0, "en");
    for (let step = 1; step <= COVERS.length; step += 1) {
      await loc.nextButton.click();
      await expectActiveCover(page, step % COVERS.length, "en");
    }

    // Keyboard navigation: ArrowRight, ArrowLeft (with wrap), Enter, and Space.
    await loc.nextButton.focus();
    await expect(loc.nextButton).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expectActiveCover(page, 1, "en");

    await page.keyboard.press("ArrowLeft");
    await expectActiveCover(page, 0, "en");

    await page.keyboard.press("ArrowLeft");
    await expectActiveCover(page, COVERS.length - 1, "en");

    await page.keyboard.press("Enter");
    await expectActiveCover(page, 0, "en");

    await page.keyboard.press("Space");
    await expectActiveCover(page, 1, "en");

    // Drag / swipe gesture on the active cover advances by exactly one card (no duplicate click).
    await dragFrontCoverLeft(loc.nextButton);
    await expectActiveCover(page, 2, "en");

    // Previous cover button click retreats the active cover.
    await loc.previousButton.click();
    await expectActiveCover(page, 1, "en");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: updates reactive halo accent across dark and light modes above the fold without overflow on desktop", async ({
    page,
    baseURL,
  }) => {
    const diagnostics = trackDiagnostics(page, baseURL);

    await page.setViewportSize({ width: DESKTOP_VIEWPORT.width, height: DESKTOP_VIEWPORT.height });
    await page.goto("/");

    const html = page.locator("html");
    const loc = getDeckLocators(page, "en");

    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expectDeckAboveTheFold(page, "desktop dark");
    await expectNoHorizontalOverflow(page, "desktop dark");

    for (let i = 0; i < COVERS.length; i += 1) {
      await expectActiveCover(page, i, "en");
      await expectNoHorizontalOverflow(page, `desktop dark cover ${i + 1}`);
      if (i < COVERS.length - 1) {
        await loc.nextButton.click();
      }
    }

    await loc.banner.getByRole("button", { name: COPY.en.themeLabel }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    await expectDeckAboveTheFold(page, "desktop light");
    await expectNoHorizontalOverflow(page, "desktop light");

    // Wrap from last cover back to first in light mode, then advance one more.
    await loc.nextButton.click();
    await expectActiveCover(page, 0, "en");
    await expectNoHorizontalOverflow(page, "desktop light cover 1");

    await loc.nextButton.click();
    await expectActiveCover(page, 1, "en");
    await expectNoHorizontalOverflow(page, "desktop light cover 2");

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-2: keeps deck contained with no horizontal overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in dark and light mode`, async ({
      page,
      baseURL,
    }) => {
      const diagnostics = trackDiagnostics(page, baseURL);

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const loc = getDeckLocators(page, "en");

      await expect(html).toHaveClass(/\bdark\b/);
      await expectActiveCover(page, 0, "en");
      await expectNoHorizontalOverflow(page, `${viewport.name} dark cover 1`);

      await loc.nextButton.click();
      await expectActiveCover(page, 1, "en");
      await expectNoHorizontalOverflow(page, `${viewport.name} dark cover 2`);

      await loc.banner.getByRole("button", { name: COPY.en.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expectActiveCover(page, 1, "en");
      await expectNoHorizontalOverflow(page, `${viewport.name} light cover 2`);

      await loc.nextButton.click();
      await expectActiveCover(page, 2, "en");
      await expectNoHorizontalOverflow(page, `${viewport.name} light cover 3`);

      expectNoDiagnostics(diagnostics);
    });
  }

  test("CA-3: honors prefers-reduced-motion: reduce and cycles cleanly without console or hydration errors", async ({
    page,
    baseURL,
  }) => {
    const diagnostics = trackDiagnostics(page, baseURL);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: DESKTOP_VIEWPORT.width, height: DESKTOP_VIEWPORT.height });
    await page.goto("/");

    const loc = getDeckLocators(page, "en");
    await expect(loc.deck).toHaveAttribute("data-reduced-motion", "true");
    await expectActiveCover(page, 0, "en");

    await loc.nextButton.click();
    await expectActiveCover(page, 1, "en");

    await loc.nextButton.focus();
    await page.keyboard.press("ArrowRight");
    await expectActiveCover(page, 2, "en");

    await page.keyboard.press("ArrowLeft");
    await expectActiveCover(page, 1, "en");

    await page.keyboard.press("Enter");
    await expectActiveCover(page, 2, "en");

    await page.keyboard.press("Space");
    await expectActiveCover(page, 3, "en");

    await expect(loc.deck).toHaveAttribute("data-reduced-motion", "true");
    expectNoDiagnostics(diagnostics);
  });

  test("CA-4: switches EN -> ES -> EN from TopNav updating labels immediately without losing active cover or reloading", async ({
    page,
    baseURL,
  }) => {
    const diagnostics = trackDiagnostics(page, baseURL);

    await page.setViewportSize({ width: DESKTOP_VIEWPORT.width, height: DESKTOP_VIEWPORT.height });
    await page.goto("/");

    await page.evaluate(() => {
      window.__coverDeckNoReloadToken = "kept";
    });

    const html = page.locator("html");
    const enLoc = getDeckLocators(page, "en");

    await expect(html).toHaveAttribute("lang", "en");
    await enLoc.nextButton.click();
    await enLoc.nextButton.click();
    await expectActiveCover(page, 2, "en");

    // EN -> ES
    await getLanguageControls(enLoc.banner, COPY.en.languageGroup).esButton.click();
    await expect(html).toHaveAttribute("lang", "es");
    await expectActiveCover(page, 2, "es");
    await expect(page.getByRole("region", { name: COPY.en.stageSlotLabel })).toHaveCount(0);
    await expect(page.getByText(COPY.en.hint, { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => window.__coverDeckNoReloadToken)).toBe("kept");

    // ES -> EN
    const esLoc = getDeckLocators(page, "es");
    await getLanguageControls(esLoc.banner, COPY.es.languageGroup).enButton.click();
    await expect(html).toHaveAttribute("lang", "en");
    await expectActiveCover(page, 2, "en");
    await expect(page.getByRole("region", { name: COPY.es.stageSlotLabel })).toHaveCount(0);
    await expect(page.getByText(COPY.es.hint, { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => window.__coverDeckNoReloadToken)).toBe("kept");

    expectNoDiagnostics(diagnostics);
  });
});
