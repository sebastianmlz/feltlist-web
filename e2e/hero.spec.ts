import { expect, test, type Locator, type Page } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;

const EN_COPY = {
  eyebrow: "Mood-to-playlist studio",
  headline: "Turn a mood into a real playlist",
  tagline:
    "Turn a mood, moment, or time limit into a verified playlist of real tracks with 30-second previews.",
  composerSlotLabel: "Prompt composer",
  stageSlotLabel: "Featured album covers",
  languageGroup: "Language",
  themeLabel: "Dark mode",
} as const;

const ES_COPY = {
  eyebrow: "Estudio de playlists por estado de ánimo",
  headline: "Convierte tu estado de ánimo en una playlist real",
  tagline:
    "Convierte tu estado de ánimo, un momento o el tiempo que tienes en una playlist verificada con canciones reales y avances de 30 segundos.",
  composerSlotLabel: "Compositor de prompt",
  stageSlotLabel: "Portadas destacadas",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
} as const;

type HeroCopy = typeof EN_COPY | typeof ES_COPY;

const DESKTOP_VIEWPORT = { name: "desktop", width: 1280, height: 800 } as const;
const MOBILE_VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

declare global {
  interface Window {
    __heroNoReloadToken?: string;
  }
}

interface Diagnostics {
  consoleErrors: string[];
  hydrationWarnings: string[];
  pageErrors: string[];
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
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
  expect(diagnostics.consoleErrors, "Unexpected console errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
}

function getLanguageControls(
  root: Locator | Page,
  groupLabel: string,
): { group: Locator; enButton: Locator; esButton: Locator } {
  const group = root.getByRole("group", { name: groupLabel });
  return {
    group,
    enButton: group.getByRole("button", { name: /^(en|english)$/i }),
    esButton: group.getByRole("button", { name: /^(es|español)$/i }),
  };
}

function getHeroLocators(page: Page, copy: HeroCopy) {
  const main = page.getByRole("main");
  const heroSection = main.getByRole("region", { name: copy.headline });
  return {
    banner: page.getByRole("banner"),
    main,
    heroSection,
    eyebrow: heroSection.getByText(copy.eyebrow, { exact: true }),
    heading: heroSection.getByRole("heading", { level: 1, name: copy.headline }),
    tagline: heroSection.getByText(copy.tagline, { exact: true }),
    composerRegion: heroSection.getByRole("region", { name: copy.composerSlotLabel }),
    stageRegion: heroSection.getByRole("region", { name: copy.stageSlotLabel }),
  };
}

async function getRequiredBox(locator: Locator, description: string): Promise<Rect> {
  const box = await locator.boundingBox();
  expect(box, `${description} should have a visible bounding box`).not.toBeNull();
  const rect = box as Rect;
  expect(rect.width, `${description} should have positive width`).toBeGreaterThan(0);
  expect(rect.height, `${description} should have positive height`).toBeGreaterThan(0);
  return rect;
}

function expectNoOverlap(a: Rect, b: Rect, label: string): void {
  const overlaps =
    a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  expect(overlaps, `${label} should not overlap`).toBe(false);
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

async function expectNoFakeInteractiveControls(region: Locator, label: string): Promise<void> {
  const interactiveRoles = [
    "button",
    "link",
    "textbox",
    "combobox",
    "checkbox",
    "radio",
    "switch",
    "slider",
  ] as const;

  for (const role of interactiveRoles) {
    await expect(
      region.getByRole(role),
      `${label} should not expose fake ${role} controls`,
    ).toHaveCount(0);
  }
}

async function expectHeroCopyVisible(
  page: Page,
  copy: HeroCopy,
  otherCopy: HeroCopy,
): Promise<void> {
  const hero = getHeroLocators(page, copy);

  await expect(hero.main).toBeVisible();
  await expect(hero.heroSection).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(hero.heading).toBeVisible();
  await expect(hero.eyebrow).toBeVisible();
  await expect(hero.tagline).toBeVisible();
  await expect(hero.composerRegion).toBeVisible();
  await expect(hero.stageRegion).toBeVisible();

  await expect(page.getByText(otherCopy.eyebrow, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: otherCopy.headline })).toHaveCount(0);
  await expect(page.getByText(otherCopy.tagline, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: otherCopy.composerSlotLabel })).toHaveCount(0);
  await expect(page.getByRole("region", { name: otherCopy.stageSlotLabel })).toHaveCount(0);
}

async function expectDesktopSplitLayout(page: Page, copy: HeroCopy, label: string): Promise<void> {
  const hero = getHeroLocators(page, copy);

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(hero.heroSection).toBeVisible();
  await expect(hero.eyebrow).toBeVisible();
  await expect(hero.heading).toBeVisible();
  await expect(hero.tagline).toBeVisible();
  await expect(hero.composerRegion).toBeVisible();
  await expect(hero.stageRegion).toBeVisible();

  await expectNoFakeInteractiveControls(hero.composerRegion, `${label}: composer slot`);
  await expectNoFakeInteractiveControls(hero.stageRegion, `${label}: stage slot`);

  await page.evaluate(() => document.fonts.ready);
  const bannerBox = await getRequiredBox(hero.banner, `${label}: banner`);
  const sectionBox = await getRequiredBox(hero.heroSection, `${label}: hero section`);
  const eyebrowBox = await getRequiredBox(hero.eyebrow, `${label}: eyebrow`);
  const headingBox = await getRequiredBox(hero.heading, `${label}: h1`);
  const taglineBox = await getRequiredBox(hero.tagline, `${label}: tagline`);
  const composerBox = await getRequiredBox(hero.composerRegion, `${label}: composer slot`);
  const stageBox = await getRequiredBox(hero.stageRegion, `${label}: stage slot`);

  const leftColumn = [
    ["eyebrow", eyebrowBox],
    ["h1", headingBox],
    ["tagline", taglineBox],
    ["composer slot", composerBox],
  ] as const;

  let previousBottom = bannerBox.y + bannerBox.height;
  for (const [name, box] of leftColumn) {
    expect(box.y, `${label}: ${name} should follow previous content`).toBeGreaterThanOrEqual(
      previousBottom,
    );
    previousBottom = box.y + box.height;
    expect(stageBox.x, `${label}: stage should sit right of ${name}`).toBeGreaterThanOrEqual(
      box.x + box.width,
    );
  }

  for (const [name, box] of [
    ["hero section", sectionBox],
    ...leftColumn,
    ["stage slot", stageBox],
  ] as const) {
    expect(box.y, `${label}: ${name} should appear below banner`).toBeGreaterThanOrEqual(
      bannerBox.y + bannerBox.height,
    );
    expect(
      box.y + box.height,
      `${label}: ${name} should be visible above the fold`,
    ).toBeLessThanOrEqual(DESKTOP_VIEWPORT.height);
    expect(box.x, `${label}: ${name} left edge should stay within viewport`).toBeGreaterThanOrEqual(
      0,
    );
    expect(
      box.x + box.width,
      `${label}: ${name} right edge should stay within viewport`,
    ).toBeLessThanOrEqual(DESKTOP_VIEWPORT.width);
  }

  await expectNoHorizontalOverflow(page, label);
}

async function expectMobileStackedLayout(
  page: Page,
  copy: HeroCopy,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const tolerance = 0.5;
  const hero = getHeroLocators(page, copy);

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(hero.heroSection).toBeVisible();
  await expect(hero.eyebrow).toBeVisible();
  await expect(hero.heading).toBeVisible();
  await expect(hero.tagline).toBeVisible();
  await expect(hero.composerRegion).toBeVisible();
  await expect(hero.stageRegion).toBeVisible();

  await expectNoFakeInteractiveControls(hero.composerRegion, `${label}: composer slot`);
  await expectNoFakeInteractiveControls(hero.stageRegion, `${label}: stage slot`);

  const bannerBox = await getRequiredBox(hero.banner, `${label}: banner`);
  const eyebrowBox = await getRequiredBox(hero.eyebrow, `${label}: eyebrow`);
  const headingBox = await getRequiredBox(hero.heading, `${label}: h1`);
  const taglineBox = await getRequiredBox(hero.tagline, `${label}: tagline`);
  const composerBox = await getRequiredBox(hero.composerRegion, `${label}: composer slot`);
  const stageBox = await getRequiredBox(hero.stageRegion, `${label}: stage slot`);

  // Natural vertical stacking order: editorial column first, stage below.
  expect(headingBox.y, `${label}: h1 should follow eyebrow`).toBeGreaterThanOrEqual(
    eyebrowBox.y + eyebrowBox.height - tolerance,
  );
  expect(taglineBox.y, `${label}: tagline should follow h1`).toBeGreaterThanOrEqual(
    headingBox.y + headingBox.height - tolerance,
  );
  expect(composerBox.y, `${label}: composer slot should follow tagline`).toBeGreaterThanOrEqual(
    taglineBox.y + taglineBox.height - tolerance,
  );
  expect(
    stageBox.y,
    `${label}: stage slot should stack below composer slot`,
  ).toBeGreaterThanOrEqual(composerBox.y + composerBox.height - tolerance);

  for (const [name, box] of [
    ["eyebrow", eyebrowBox],
    ["h1", headingBox],
    ["tagline", taglineBox],
    ["composer slot", composerBox],
    ["stage slot", stageBox],
  ] as const) {
    expectNoOverlap(bannerBox, box, `${label}: banner and ${name}`);
    expect(box.x, `${label}: ${name} left edge should stay within viewport`).toBeGreaterThanOrEqual(
      -tolerance,
    );
    expect(
      box.x + box.width,
      `${label}: ${name} right edge should stay within viewport`,
    ).toBeLessThanOrEqual(viewport.width + tolerance);
  }

  expectNoOverlap(composerBox, stageBox, `${label}: composer slot and stage slot`);
  await expectNoHorizontalOverflow(page, label);
}

test.describe("006-hero-split-layout", () => {
  test("CA-1, CA-3: fits the entire desktop Hero above the fold in en and es in dark and light mode (1280x800)", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.setViewportSize({ width: DESKTOP_VIEWPORT.width, height: DESKTOP_VIEWPORT.height });
    await page.goto("/");

    const html = page.locator("html");
    const themeButton = page.getByRole("banner").getByRole("button", { name: EN_COPY.themeLabel });

    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expectDesktopSplitLayout(page, EN_COPY, "desktop dark (en)");

    await themeButton.click();

    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    await expectDesktopSplitLayout(page, EN_COPY, "desktop light (en)");

    const banner = page.getByRole("banner");
    await getLanguageControls(banner, EN_COPY.languageGroup).esButton.click();
    await expect(html).toHaveAttribute("lang", "es");
    await expect(html).toHaveCSS("color-scheme", "light");
    await expectDesktopSplitLayout(page, ES_COPY, "desktop light (es)");

    await banner.getByRole("button", { name: ES_COPY.themeLabel }).click();
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expectDesktopSplitLayout(page, ES_COPY, "desktop dark (es)");

    expectNoDiagnostics(diagnostics);
  });

  for (const viewport of MOBILE_VIEWPORTS) {
    test(`CA-1, CA-3: stacks editorial column above stage slot with no overlap or overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in dark and light mode`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const banner = page.getByRole("banner");
      const themeButton = banner.getByRole("button", { name: EN_COPY.themeLabel });

      await expect(html).toHaveClass(/\bdark\b/);
      await expect(html).toHaveCSS("color-scheme", "dark");
      await expectMobileStackedLayout(page, EN_COPY, viewport, `${viewport.name} dark (en)`);

      await themeButton.click();

      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(html).toHaveCSS("color-scheme", "light");
      await expectMobileStackedLayout(page, EN_COPY, viewport, `${viewport.name} light (en)`);

      const { esButton } = getLanguageControls(banner, EN_COPY.languageGroup);
      await esButton.click();
      await expect(html).toHaveAttribute("lang", "es");
      await expectMobileStackedLayout(page, ES_COPY, viewport, `${viewport.name} light (es)`);

      expectNoDiagnostics(diagnostics);
    });
  }

  test("CA-2: switches Hero editorial copy and slot accessible names immediately between en and es without reload", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");
    await page.evaluate(() => {
      window.__heroNoReloadToken = "kept";
    });

    const html = page.locator("html");
    const enControls = getLanguageControls(page.getByRole("banner"), EN_COPY.languageGroup);

    await expect(html).toHaveAttribute("lang", "en");
    await expectHeroCopyVisible(page, EN_COPY, ES_COPY);

    await enControls.esButton.click();

    await expect(html).toHaveAttribute("lang", "es");
    await expectHeroCopyVisible(page, ES_COPY, EN_COPY);
    expect(await page.evaluate(() => window.__heroNoReloadToken)).toBe("kept");

    const esControls = getLanguageControls(page.getByRole("banner"), ES_COPY.languageGroup);
    await esControls.enButton.click();

    await expect(html).toHaveAttribute("lang", "en");
    await expectHeroCopyVisible(page, EN_COPY, ES_COPY);
    expect(await page.evaluate(() => window.__heroNoReloadToken)).toBe("kept");

    expectNoDiagnostics(diagnostics);
  });

  test('CA-4: exposes accessible hero landmark, single h1, and visible slots under reducedMotion: "reduce" without console or hydration issues', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const hero = getHeroLocators(page, EN_COPY);

    await expect(hero.banner.getByRole("heading", { level: 1 })).toHaveCount(0);
    await expect(hero.main.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

    await expect(hero.heroSection).toBeVisible();
    await expect(hero.composerRegion).toBeVisible();
    await expect(hero.stageRegion).toBeVisible();
    await getRequiredBox(hero.composerRegion, "reduced-motion composer slot");
    await getRequiredBox(hero.stageRegion, "reduced-motion stage slot");

    const { esButton } = getLanguageControls(hero.banner, EN_COPY.languageGroup);
    await esButton.click();
    await expectHeroCopyVisible(page, ES_COPY, EN_COPY);

    await hero.banner.getByRole("button", { name: ES_COPY.themeLabel }).click();
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await expectHeroCopyVisible(page, ES_COPY, EN_COPY);

    expectNoDiagnostics(diagnostics);
  });
});
