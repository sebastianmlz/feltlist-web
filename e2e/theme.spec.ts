import { expect, test, type Page } from "@playwright/test";

const THEME_STORAGE_KEY = "feltlist-theme";
const TOGGLE_LABEL = "Dark mode";
const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;

interface ThemeSnapshot {
  hasDark: boolean;
  colorScheme: string;
}

interface ThemeAudit {
  atBodyStart: ThemeSnapshot | null;
  atDomContentLoaded: ThemeSnapshot | null;
  atFirstFrame: ThemeSnapshot | null;
  darkSeenAfterBodyStart: boolean;
}

declare global {
  interface Window {
    __themeAudit?: ThemeAudit;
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

async function readStoredTheme(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), THEME_STORAGE_KEY);
}

test.describe("001-theme-system", () => {
  test("CA-1: defaults to dark mode with clean storage and no console or hydration issues", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: TOGGLE_LABEL });

    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    expect(await readStoredTheme(page)).toBeNull();

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: switches immediately to light mode, persists in localStorage, and switches back", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: TOGGLE_LABEL });

    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveClass(/\bdark\b/);

    await toggle.click();

    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    expect(await readStoredTheme(page)).toBe("light");

    await toggle.click();

    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    expect(await readStoredTheme(page)).toBe("dark");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-3: supports Tab focus, Enter/Space activation, and coherent ARIA state", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: TOGGLE_LABEL });

    await expect(toggle).toBeVisible();
    const initialLabel = await toggle.getAttribute("aria-label");
    expect(initialLabel).toBe(TOGGLE_LABEL);

    let reachedByTab = false;
    for (let step = 0; step < 10; step += 1) {
      await page.keyboard.press("Tab");
      if (await toggle.evaluate((element) => element === document.activeElement)) {
        reachedByTab = true;
        break;
      }
    }

    expect(reachedByTab, "Theme toggle should be reachable via Tab navigation").toBe(true);
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Enter");

    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveAttribute("aria-label", TOGGLE_LABEL);
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    expect(await readStoredTheme(page)).toBe("light");

    await page.keyboard.press("Space");

    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAttribute("aria-label", TOGGLE_LABEL);
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    expect(await readStoredTheme(page)).toBe("dark");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-4: preserves light mode on reload before hydration with no flash or warnings", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.goto("/");

    const toggle = page.getByRole("button", { name: TOGGLE_LABEL });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(await readStoredTheme(page)).toBe("light");

    await page.addInitScript(() => {
      const readSnapshot = () => {
        const root = document.documentElement;
        return {
          hasDark: root.classList.contains("dark"),
          colorScheme: root.style.colorScheme,
        };
      };

      const audit: ThemeAudit = {
        atBodyStart: null,
        atDomContentLoaded: null,
        atFirstFrame: null,
        darkSeenAfterBodyStart: false,
      };
      window.__themeAudit = audit;

      const recordBodyStart = () => {
        if (!audit.atBodyStart && document.body) {
          audit.atBodyStart = readSnapshot();
          if (audit.atBodyStart.hasDark) {
            audit.darkSeenAfterBodyStart = true;
          }
        }
      };

      const observer = new MutationObserver(() => {
        recordBodyStart();
        if (audit.atBodyStart && document.documentElement?.classList.contains("dark")) {
          audit.darkSeenAfterBodyStart = true;
        }
      });

      observer.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style"],
      });

      document.addEventListener("DOMContentLoaded", () => {
        recordBodyStart();
        audit.atDomContentLoaded = readSnapshot();
        if (audit.atDomContentLoaded.hasDark) {
          audit.darkSeenAfterBodyStart = true;
        }
      });

      window.requestAnimationFrame(() => {
        recordBodyStart();
        audit.atFirstFrame = readSnapshot();
        if (audit.atFirstFrame.hasDark) {
          audit.darkSeenAfterBodyStart = true;
        }
      });
    });

    await page.reload();

    const html = page.locator("html");
    const reloadedToggle = page.getByRole("button", { name: TOGGLE_LABEL });

    await expect(reloadedToggle).toBeVisible();
    await expect(reloadedToggle).toHaveAttribute("aria-pressed", "false");
    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "light");
    expect(await readStoredTheme(page)).toBe("light");

    await page.waitForFunction(() => window.__themeAudit?.atFirstFrame !== null);
    const audit = await page.evaluate(() => window.__themeAudit);

    expect(audit?.atBodyStart).toEqual({ hasDark: false, colorScheme: "light" });
    expect(audit?.atDomContentLoaded).toEqual({ hasDark: false, colorScheme: "light" });
    expect(audit?.atFirstFrame).toEqual({ hasDark: false, colorScheme: "light" });
    expect(audit?.darkSeenAfterBodyStart).toBe(false);

    expectNoDiagnostics(diagnostics);
  });
});
