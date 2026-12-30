import { expect, test, type Locator, type Page } from "@playwright/test";

const LOCALE_STORAGE_KEY = "feltlist-locale";
const THEME_STORAGE_KEY = "feltlist-theme";
const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;

const EN_COPY = {
  brandName: "FeltList",
  heroHeadline: "Turn a mood into a real playlist",
  tagline:
    "Turn a mood, moment, or time limit into a verified playlist of real tracks with 30-second previews.",
  languageGroup: "Language",
  themeLabel: "Dark mode",
  switchToLight: "Switch to light mode",
  switchToDark: "Switch to dark mode",
} as const;

const ES_COPY = {
  brandName: "FeltList",
  tagline:
    "Convierte tu estado de ánimo, un momento o el tiempo que tienes en una playlist verificada con canciones reales y avances de 30 segundos.",
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  switchToLight: "Cambiar a modo claro",
  switchToDark: "Cambiar a modo oscuro",
} as const;

interface LocaleAudit {
  atBodyStart: string | null;
  atDomContentLoaded: string | null;
  atFirstFrame: string | null;
  enSeenAfterBodyStart: boolean;
}

declare global {
  interface Window {
    __localeAudit?: LocaleAudit;
    __noReloadToken?: string;
  }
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

function expectNoDiagnostics(diagnostics: Diagnostics): void {
  expect(diagnostics.pageErrors, "Unexpected uncaught page errors").toEqual([]);
  expect(diagnostics.consoleErrors, "Unexpected console errors").toEqual([]);
  expect(diagnostics.hydrationWarnings, "Unexpected hydration warnings").toEqual([]);
}

async function readStoredLocale(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), LOCALE_STORAGE_KEY);
}

async function readStoredTheme(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), THEME_STORAGE_KEY);
}

function getLanguageControls(
  page: Page,
  groupLabel: string,
): { group: Locator; enButton: Locator; esButton: Locator } {
  const group = page.getByRole("group", { name: groupLabel });
  return {
    group,
    enButton: group.getByRole("button", { name: /^(en|english)$/i }),
    esButton: group.getByRole("button", { name: /^(es|español)$/i }),
  };
}

test.describe("002-i18n-system", () => {
  test("CA-1: defaults to English with clean storage and no console or hydration issues", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const html = page.locator("html");
    const { group, enButton, esButton } = getLanguageControls(page, EN_COPY.languageGroup);

    await expect(html).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: EN_COPY.heroHeadline })).toBeVisible();
    await expect(page.getByText(EN_COPY.tagline)).toBeVisible();
    await expect(page.getByText(ES_COPY.tagline)).toBeHidden();
    await expect(group).toBeVisible();
    await expect(enButton).toHaveAttribute("aria-pressed", "true");
    await expect(esButton).toHaveAttribute("aria-pressed", "false");
    expect(await readStoredLocale(page)).toBeNull();

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: switches immediately between English and Spanish without reload and persists in localStorage", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");
    await page.evaluate(() => {
      window.__noReloadToken = "kept";
    });

    const html = page.locator("html");
    const enControls = getLanguageControls(page, EN_COPY.languageGroup);

    await expect(html).toHaveAttribute("lang", "en");
    await expect(page.getByText(EN_COPY.tagline)).toBeVisible();
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(enControls.esButton).toHaveAttribute("aria-pressed", "false");

    await enControls.esButton.click();

    const esControls = getLanguageControls(page, ES_COPY.languageGroup);
    await expect(esControls.group).toBeVisible();
    await expect(html).toHaveAttribute("lang", "es");
    await expect(page.getByText(ES_COPY.tagline)).toBeVisible();
    await expect(page.getByText(EN_COPY.tagline)).toBeHidden();
    await expect(esControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(esControls.enButton).toHaveAttribute("aria-pressed", "false");
    expect(await readStoredLocale(page)).toBe("es");
    expect(await page.evaluate(() => window.__noReloadToken)).toBe("kept");

    // Clicking the already active language is idempotent.
    await esControls.esButton.click();
    await expect(html).toHaveAttribute("lang", "es");
    await expect(esControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(esControls.enButton).toHaveAttribute("aria-pressed", "false");
    expect(await readStoredLocale(page)).toBe("es");

    await esControls.enButton.click();

    await expect(enControls.group).toBeVisible();
    await expect(html).toHaveAttribute("lang", "en");
    await expect(page.getByText(EN_COPY.tagline)).toBeVisible();
    await expect(page.getByText(ES_COPY.tagline)).toBeHidden();
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(enControls.esButton).toHaveAttribute("aria-pressed", "false");
    expect(await readStoredLocale(page)).toBe("en");
    expect(await page.evaluate(() => window.__noReloadToken)).toBe("kept");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: supports Tab focus, Enter/Space activation, and coherent ARIA state", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const html = page.locator("html");
    const enControls = getLanguageControls(page, EN_COPY.languageGroup);

    await expect(enControls.group).toBeVisible();
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(enControls.esButton).toHaveAttribute("aria-pressed", "false");

    let reachedEsByTab = false;
    for (let step = 0; step < 10; step += 1) {
      await page.keyboard.press("Tab");
      if (await enControls.esButton.evaluate((element) => element === document.activeElement)) {
        reachedEsByTab = true;
        break;
      }
    }

    expect(reachedEsByTab, "ES language button should be reachable via Tab navigation").toBe(true);
    await expect(enControls.esButton).toBeFocused();

    await page.keyboard.press("Enter");

    const esControls = getLanguageControls(page, ES_COPY.languageGroup);
    await expect(esControls.group).toBeVisible();
    await expect(esControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(esControls.enButton).toHaveAttribute("aria-pressed", "false");
    await expect(html).toHaveAttribute("lang", "es");
    await expect(page.getByText(ES_COPY.tagline)).toBeVisible();
    expect(await readStoredLocale(page)).toBe("es");

    await page.keyboard.press("Shift+Tab");
    await expect(esControls.enButton).toBeFocused();

    await page.keyboard.press("Space");

    await expect(enControls.group).toBeVisible();
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(enControls.esButton).toHaveAttribute("aria-pressed", "false");
    await expect(html).toHaveAttribute("lang", "en");
    await expect(page.getByText(EN_COPY.tagline)).toBeVisible();
    expect(await readStoredLocale(page)).toBe("en");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-4: persists Spanish on reload before hydration with no warnings", async ({ page }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const initialControls = getLanguageControls(page, EN_COPY.languageGroup);
    await initialControls.esButton.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    expect(await readStoredLocale(page)).toBe("es");

    await page.addInitScript(() => {
      const audit: LocaleAudit = {
        atBodyStart: null,
        atDomContentLoaded: null,
        atFirstFrame: null,
        enSeenAfterBodyStart: false,
      };
      window.__localeAudit = audit;

      const recordBodyStart = () => {
        if (!audit.atBodyStart && document.body) {
          audit.atBodyStart = document.documentElement.lang;
          if (audit.atBodyStart === "en") {
            audit.enSeenAfterBodyStart = true;
          }
        }
      };

      const observer = new MutationObserver(() => {
        recordBodyStart();
        if (audit.atBodyStart && document.documentElement.lang === "en") {
          audit.enSeenAfterBodyStart = true;
        }
      });

      observer.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["lang"],
      });

      document.addEventListener("DOMContentLoaded", () => {
        recordBodyStart();
        audit.atDomContentLoaded = document.documentElement.lang;
        if (audit.atDomContentLoaded === "en") {
          audit.enSeenAfterBodyStart = true;
        }
      });

      window.requestAnimationFrame(() => {
        recordBodyStart();
        audit.atFirstFrame = document.documentElement.lang;
        if (audit.atFirstFrame === "en") {
          audit.enSeenAfterBodyStart = true;
        }
      });
    });

    await page.reload();

    const html = page.locator("html");
    const reloadedControls = getLanguageControls(page, ES_COPY.languageGroup);

    await expect(reloadedControls.group).toBeVisible();
    await expect(reloadedControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(reloadedControls.enButton).toHaveAttribute("aria-pressed", "false");
    await expect(html).toHaveAttribute("lang", "es");
    await expect(page.getByText(ES_COPY.tagline)).toBeVisible();
    await expect(page.getByText(EN_COPY.tagline)).toBeHidden();
    expect(await readStoredLocale(page)).toBe("es");

    await page.waitForFunction(() => window.__localeAudit?.atFirstFrame !== null);
    const audit = await page.evaluate(() => window.__localeAudit);

    expect(audit?.atBodyStart).toBe("es");
    expect(audit?.atDomContentLoaded).toBe("es");
    expect(audit?.atFirstFrame).toBe("es");
    expect(audit?.enSeenAfterBodyStart).toBe(false);

    expectNoDiagnostics(diagnostics);
  });

  test("CA-4: synchronizes active locale when another tab updates or clears storage", async ({
    context,
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");
    const otherPage = await context.newPage();
    await otherPage.goto("/");

    const html = page.locator("html");
    const enControls = getLanguageControls(page, EN_COPY.languageGroup);
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveAttribute("lang", "en");

    await otherPage.evaluate((key) => {
      window.localStorage.setItem(key, "es");
    }, LOCALE_STORAGE_KEY);

    const esControls = getLanguageControls(page, ES_COPY.languageGroup);
    await expect(html).toHaveAttribute("lang", "es");
    await expect(esControls.esButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(ES_COPY.tagline)).toBeVisible();

    await otherPage.evaluate((key) => {
      window.localStorage.removeItem(key);
    }, LOCALE_STORAGE_KEY);

    await expect(html).toHaveAttribute("lang", "en");
    await expect(enControls.enButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(EN_COPY.tagline)).toBeVisible();

    await otherPage.close();
    expectNoDiagnostics(diagnostics);
  });

  test("CA-5: updates ThemeToggle accessible labels in Spanish and preserves English defaults", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const html = page.locator("html");
    const enThemeToggle = page.getByRole("button", { name: EN_COPY.themeLabel });
    const enControls = getLanguageControls(page, EN_COPY.languageGroup);

    await expect(enThemeToggle).toBeVisible();
    await expect(enThemeToggle).toHaveAttribute("aria-pressed", "true");
    await expect(enThemeToggle).toHaveAttribute("title", EN_COPY.switchToLight);
    await expect(html).toHaveClass(/\bdark\b/);

    await enControls.esButton.click();

    const esThemeToggle = page.getByRole("button", { name: ES_COPY.themeLabel });
    await expect(enThemeToggle).toHaveCount(0);
    await expect(esThemeToggle).toBeVisible();
    await expect(esThemeToggle).toHaveAttribute("aria-pressed", "true");
    await expect(esThemeToggle).toHaveAttribute("title", ES_COPY.switchToLight);

    await esThemeToggle.click();

    await expect(esThemeToggle).toHaveAttribute("aria-pressed", "false");
    await expect(esThemeToggle).toHaveAttribute("title", ES_COPY.switchToDark);
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    expect(await readStoredTheme(page)).toBe("light");

    await esThemeToggle.click();

    await expect(esThemeToggle).toHaveAttribute("aria-pressed", "true");
    await expect(esThemeToggle).toHaveAttribute("title", ES_COPY.switchToLight);
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    expect(await readStoredTheme(page)).toBe("dark");

    const esControls = getLanguageControls(page, ES_COPY.languageGroup);
    await esControls.enButton.click();

    await expect(esThemeToggle).toHaveCount(0);
    await expect(enThemeToggle).toBeVisible();
    await expect(enThemeToggle).toHaveAttribute("aria-pressed", "true");
    await expect(enThemeToggle).toHaveAttribute("title", EN_COPY.switchToLight);

    expectNoDiagnostics(diagnostics);
  });
});
