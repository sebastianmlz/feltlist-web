import { expect, test, type Locator, type Page } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;

const EN_COPY = {
  brandName: "FeltList",
  homeAriaLabel: "FeltList — Home",
  controlsLabel: "Display and language preferences",
  languageGroup: "Language",
  themeLabel: "Dark mode",
  switchToLight: "Switch to light mode",
  switchToDark: "Switch to dark mode",
} as const;

const ES_COPY = {
  brandName: "FeltList",
  homeAriaLabel: "FeltList — Inicio",
  controlsLabel: "Preferencias de apariencia e idioma",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  switchToLight: "Cambiar a modo claro",
  switchToDark: "Cambiar a modo oscuro",
} as const;

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

declare global {
  interface Window {
    __headerNoReloadToken?: string;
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

async function getRequiredBox(locator: Locator, description: string): Promise<Rect> {
  const box = await locator.boundingBox();
  expect(box, `${description} should have a visible bounding box`).not.toBeNull();
  return box as Rect;
}

function expectInsideBounds(inner: Rect, outer: Rect, label: string): void {
  const tolerance = 0.5;
  expect(inner.x, `${label} left edge should stay within bounds`).toBeGreaterThanOrEqual(
    outer.x - tolerance,
  );
  expect(inner.y, `${label} top edge should stay within bounds`).toBeGreaterThanOrEqual(
    outer.y - tolerance,
  );
  expect(
    inner.x + inner.width,
    `${label} right edge should stay within bounds`,
  ).toBeLessThanOrEqual(outer.x + outer.width + tolerance);
  expect(
    inner.y + inner.height,
    `${label} bottom edge should stay within bounds`,
  ).toBeLessThanOrEqual(outer.y + outer.height + tolerance);
}

function expectNoOverlap(a: Rect, b: Rect, label: string): void {
  const overlaps =
    a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  expect(overlaps, `${label} should not overlap`).toBe(false);
}

function verticalCenter(rect: Rect): number {
  return rect.y + rect.height / 2;
}

async function expectHeaderLayout(
  page: Page,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const viewportRect: Rect = { x: 0, y: 0, width: viewport.width, height: viewport.height };
  const banner = page.getByRole("banner");
  await expect(banner, `${label}: banner landmark should be visible`).toBeVisible();

  const brandLink = banner.getByRole("link", { name: EN_COPY.homeAriaLabel });
  const { group: languageGroup } = getLanguageControls(banner, EN_COPY.languageGroup);
  const themeButton = banner.getByRole("button", { name: EN_COPY.themeLabel });
  const mainHeading = page.getByRole("heading", { level: 1 });

  await expect(brandLink).toBeVisible();
  await expect(brandLink).toHaveAttribute("href", "/");
  await expect(brandLink).toContainText(EN_COPY.brandName);
  await expect(languageGroup).toBeVisible();
  await expect(themeButton).toBeVisible();
  await expect(mainHeading).toBeVisible();

  const bannerBox = await getRequiredBox(banner, `${label}: banner`);
  const brandBox = await getRequiredBox(brandLink, `${label}: brand link`);
  const languageBox = await getRequiredBox(languageGroup, `${label}: language toggle`);
  const themeBox = await getRequiredBox(themeButton, `${label}: theme toggle`);
  const headingBox = await getRequiredBox(mainHeading, `${label}: main h1`);

  expectInsideBounds(bannerBox, viewportRect, `${label}: banner inside viewport`);
  expectInsideBounds(brandBox, bannerBox, `${label}: brand link inside banner`);
  expectInsideBounds(languageBox, bannerBox, `${label}: language toggle inside banner`);
  expectInsideBounds(themeBox, bannerBox, `${label}: theme toggle inside banner`);

  expectNoOverlap(brandBox, languageBox, `${label}: brand link and language toggle`);
  expectNoOverlap(brandBox, themeBox, `${label}: brand link and theme toggle`);
  expectNoOverlap(languageBox, themeBox, `${label}: language toggle and theme toggle`);
  expectNoOverlap(bannerBox, headingBox, `${label}: banner and main h1`);

  expect(
    brandBox.x + brandBox.width,
    `${label}: brand link should precede language toggle`,
  ).toBeLessThanOrEqual(languageBox.x + 0.5);
  expect(
    languageBox.x + languageBox.width,
    `${label}: language toggle should precede theme toggle`,
  ).toBeLessThanOrEqual(themeBox.x + 0.5);

  expect(
    Math.abs(verticalCenter(bannerBox) - verticalCenter(brandBox)),
    `${label}: brand link should be centered in the banner`,
  ).toBeLessThanOrEqual(8);
  expect(
    Math.abs(verticalCenter(brandBox) - verticalCenter(languageBox)),
    `${label}: brand link and language toggle should be vertically aligned`,
  ).toBeLessThanOrEqual(8);
  expect(
    Math.abs(verticalCenter(languageBox) - verticalCenter(themeBox)),
    `${label}: language toggle and theme toggle should be vertically aligned`,
  ).toBeLessThanOrEqual(8);

  const overflow = await banner.evaluate((header) => ({
    headerScrollWidth: header.scrollWidth,
    headerClientWidth: header.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.headerScrollWidth,
    `${label}: banner should not overflow horizontally`,
  ).toBeLessThanOrEqual(overflow.headerClientWidth);
  expect(
    overflow.scrollWidth,
    `${label}: page should not overflow horizontally`,
  ).toBeLessThanOrEqual(overflow.clientWidth);
}

test.describe("005-top-navigation-bar", () => {
  for (const viewport of VIEWPORTS) {
    test(`CA-1, CA-3: aligns banner brand and controls with no overlap or overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in dark and light mode`, async ({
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
      await expectHeaderLayout(page, viewport, `${viewport.name} dark`);

      await themeButton.click();

      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(html).toHaveCSS("color-scheme", "light");
      await expect(themeButton).toHaveAttribute("aria-pressed", "false");
      await expectHeaderLayout(page, viewport, `${viewport.name} light`);

      expectNoDiagnostics(diagnostics);
    });
  }

  test("CA-1, CA-4: navigates brand -> language -> theme by keyboard and updates header ARIA, lang, and theme without reload", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");
    await page.evaluate(() => {
      window.__headerNoReloadToken = "kept";
    });

    const html = page.locator("html");
    const banner = page.getByRole("banner");
    const enBrandLink = banner.getByRole("link", { name: EN_COPY.homeAriaLabel });
    const enControls = getLanguageControls(banner, EN_COPY.languageGroup);
    const enThemeButton = banner.getByRole("button", { name: EN_COPY.themeLabel });

    await expect(banner).toBeVisible();
    await expect(enBrandLink).toHaveAttribute("href", "/");
    await expect(enBrandLink).toHaveAttribute("aria-label", EN_COPY.homeAriaLabel);
    await expect(banner.getByLabel(EN_COPY.controlsLabel)).toBeVisible();
    await expect(enControls.group).toBeVisible();
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(enControls.esButton).toHaveAttribute("aria-pressed", "false");
    await expect(enThemeButton).toHaveAttribute("aria-pressed", "true");
    await expect(enThemeButton).toHaveAttribute("title", EN_COPY.switchToLight);

    await page.keyboard.press("Tab");
    await expect(enBrandLink).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(enControls.enButton).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(enControls.esButton).toBeFocused();

    await page.keyboard.press("Enter");

    const esBrandLink = banner.getByRole("link", { name: ES_COPY.homeAriaLabel });
    const esControls = getLanguageControls(banner, ES_COPY.languageGroup);
    const esThemeButton = banner.getByRole("button", { name: ES_COPY.themeLabel });

    await expect(esControls.esButton).toBeFocused();
    await expect(html).toHaveAttribute("lang", "es");
    await expect(esBrandLink).toHaveAttribute("aria-label", ES_COPY.homeAriaLabel);
    await expect(banner.getByLabel(ES_COPY.controlsLabel)).toBeVisible();
    await expect(esControls.group).toHaveAttribute("aria-label", ES_COPY.languageGroup);
    await expect(esControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(esControls.enButton).toHaveAttribute("aria-pressed", "false");
    await expect(esThemeButton).toHaveAttribute("aria-label", ES_COPY.themeLabel);
    await expect(esThemeButton).toHaveAttribute("title", ES_COPY.switchToLight);
    await expect(esThemeButton).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => window.__headerNoReloadToken)).toBe("kept");

    await page.keyboard.press("Tab");
    await expect(esThemeButton).toBeFocused();

    await page.keyboard.press("Space");

    await expect(esThemeButton).toBeFocused();
    await expect(esThemeButton).toHaveAttribute("aria-label", ES_COPY.themeLabel);
    await expect(esThemeButton).toHaveAttribute("title", ES_COPY.switchToDark);
    await expect(esThemeButton).toHaveAttribute("aria-pressed", "false");
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    expect(await page.evaluate(() => window.__headerNoReloadToken)).toBe("kept");

    await page.keyboard.press("Enter");

    await expect(esThemeButton).toBeFocused();
    await expect(esThemeButton).toHaveAttribute("title", ES_COPY.switchToLight);
    await expect(esThemeButton).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    expect(await page.evaluate(() => window.__headerNoReloadToken)).toBe("kept");

    expectNoDiagnostics(diagnostics);
  });

  test('CA-2: renders header glass controls in fallback mode under reducedMotion: "reduce" and stays interactive', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const html = page.locator("html");
    const banner = page.getByRole("banner");
    const enControls = getLanguageControls(banner, EN_COPY.languageGroup);
    const themeButton = banner.getByRole("button", { name: EN_COPY.themeLabel });

    await expect(enControls.group).toHaveAttribute("data-glass-mode", "fallback");
    await expect(themeButton).toHaveAttribute("data-glass-mode", "fallback");

    await enControls.esButton.click();

    const esControls = getLanguageControls(banner, ES_COPY.languageGroup);
    const esThemeButton = banner.getByRole("button", { name: ES_COPY.themeLabel });

    await expect(html).toHaveAttribute("lang", "es");
    await expect(esControls.group).toHaveAttribute("data-glass-mode", "fallback");
    await expect(esThemeButton).toHaveAttribute("data-glass-mode", "fallback");

    await esThemeButton.click();

    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    await expect(esThemeButton).toHaveAttribute("aria-pressed", "false");
    await expect(esControls.group).toHaveAttribute("data-glass-mode", "fallback");
    await expect(esThemeButton).toHaveAttribute("data-glass-mode", "fallback");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-5: renders unique brand link, language group, theme button, and single h1 with no duplicates", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const banners = page.getByRole("banner");
    await expect(banners).toHaveCount(1);

    const banner = banners.first();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(banner.getByRole("heading", { level: 1 })).toHaveCount(0);

    await expect(banner.getByRole("link", { name: EN_COPY.homeAriaLabel })).toHaveCount(1);
    await expect(page.getByRole("group", { name: EN_COPY.languageGroup })).toHaveCount(1);
    await expect(page.getByRole("button", { name: EN_COPY.themeLabel })).toHaveCount(1);

    await expect(banner.getByRole("group", { name: EN_COPY.languageGroup })).toHaveCount(1);
    await expect(banner.getByRole("button", { name: EN_COPY.themeLabel })).toHaveCount(1);

    expectNoDiagnostics(diagnostics);
  });
});
