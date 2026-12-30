import { expect, test, type Locator, type Page } from "@playwright/test";

const HYDRATION_WARNING_PATTERN = /hydrat|did not match|mismatch/i;
const TECHNICAL_JARGON_PATTERN =
  /\b(llm|llms|api|apis|openapi|json|http|https|webgl|endpoint|endpoints|pipeline|pipelines)\b/i;

const DEVELOPER_HANDLE = "sebastianmlz";
const PORTFOLIO_URL = "https://sebastianmlz.github.io/portfolio/";
const GITHUB_URL = "https://github.com/sebastianmlz";

const EN_COPY = {
  languageGroup: "Language",
  themeLabel: "Dark mode",
  story: {
    eyebrow: "How it works",
    heading: "Made for the way you actually listen",
    items: [
      {
        title: "Describe the moment, not a formula",
        body: "Write how you feel, what you are doing, or how much time you have — from a 25-minute evening walk to a late-night focus session.",
      },
      {
        title: "Real songs you can hear right away",
        body: "Every track is matched to a real catalog so you never hit dead links, with instant 30-second previews to check the vibe before saving.",
      },
      {
        title: "Clean when you need it, fresh when you want it",
        body: "Ask for a clean playlist for work or family, and get a natural balance between familiar favorites and new songs worth keeping.",
      },
    ],
  },
  footer: {
    ariaLabel: "Developer information",
    credit: `Crafted by ${DEVELOPER_HANDLE}`,
    portfolioLabel: "Portfolio",
    portfolioAriaLabel: "Visit sebastianmlz portfolio (opens in a new tab)",
    githubLabel: "GitHub",
    githubAriaLabel: "Visit sebastianmlz on GitHub (opens in a new tab)",
  },
} as const;

const ES_COPY = {
  languageGroup: "Idioma",
  themeLabel: "Modo oscuro",
  story: {
    eyebrow: "Cómo funciona",
    heading: "Pensado para cómo escuchas música de verdad",
    items: [
      {
        title: "Describe el momento, sin fórmulas",
        body: "Escribe cómo te sientes, qué estás haciendo o cuánto tiempo tienes: desde una caminata de 25 minutos hasta una noche de concentración.",
      },
      {
        title: "Canciones reales que puedes escuchar al instante",
        body: "Cada canción corresponde a un catálogo real para evitar enlaces rotos, con avances de 30 segundos para comprobar el ambiente al momento.",
      },
      {
        title: "Limpia cuando lo necesitas, fresca cuando buscas algo nuevo",
        body: "Pide una playlist sin letras explícitas para el trabajo o en familia, con un balance natural entre canciones familiares y hallazgos nuevos.",
      },
    ],
  },
  footer: {
    ariaLabel: "Información del desarrollador",
    credit: `Creado por ${DEVELOPER_HANDLE}`,
    portfolioLabel: "Portafolio",
    portfolioAriaLabel: "Visitar el portafolio de sebastianmlz (se abre en una nueva pestaña)",
    githubLabel: "GitHub",
    githubAriaLabel: "Visitar a sebastianmlz en GitHub (se abre en una nueva pestaña)",
  },
} as const;

type LandingCopy = typeof EN_COPY | typeof ES_COPY;

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 375, height: 812 },
  { name: "narrow mobile", width: 320, height: 568 },
] as const;

declare global {
  interface Window {
    __storyFooterNoReloadToken?: string;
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
): { enButton: Locator; esButton: Locator } {
  const group = root.getByRole("group", { name: groupLabel });
  return {
    enButton: group.getByRole("button", { name: /^(en|english)$/i }),
    esButton: group.getByRole("button", { name: /^(es|español)$/i }),
  };
}

function getStoryLocators(page: Page, copy: LandingCopy) {
  const main = page.getByRole("main");
  const section = main.getByRole("region", { name: copy.story.heading });
  return {
    main,
    section,
    eyebrow: section.getByText(copy.story.eyebrow, { exact: true }),
    heading: section.getByRole("heading", { level: 2, name: copy.story.heading }),
    articles: section.getByRole("article"),
  };
}

function getFooterLocators(page: Page, copy: LandingCopy) {
  const footer = page.getByRole("contentinfo", { name: copy.footer.ariaLabel });
  return {
    footer,
    credit: footer.getByText(copy.footer.credit, { exact: true }),
    portfolioLink: footer.getByRole("link", { name: copy.footer.portfolioAriaLabel }),
    githubLink: footer.getByRole("link", { name: copy.footer.githubAriaLabel }),
  };
}

async function getRequiredDocumentBox(locator: Locator, description: string): Promise<Rect> {
  const rect = await locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      x: box.left + window.scrollX,
      y: box.top + window.scrollY,
      width: box.width,
      height: box.height,
    };
  });
  expect(rect.width, `${description} should have positive width`).toBeGreaterThan(0);
  expect(rect.height, `${description} should have positive height`).toBeGreaterThan(0);
  return rect;
}

function expectNoOverlap(a: Rect, b: Rect, label: string): void {
  const tolerance = 0.5;
  const overlaps =
    a.x < b.x + b.width - tolerance &&
    a.x + a.width > b.x + tolerance &&
    a.y < b.y + b.height - tolerance &&
    a.y + a.height > b.y + tolerance;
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

async function expectNoInteractiveControls(region: Locator, label: string): Promise<void> {
  const interactiveRoles = [
    "button",
    "link",
    "textbox",
    "searchbox",
    "combobox",
    "checkbox",
    "radio",
    "switch",
    "slider",
  ] as const;

  for (const role of interactiveRoles) {
    await expect(region.getByRole(role), `${label} should not expose ${role} controls`).toHaveCount(
      0,
    );
  }
}

async function expectFullyOpaque(locator: Locator, label: string): Promise<void> {
  await expect
    .poll(
      async () =>
        locator.evaluate((element) => Number.parseFloat(window.getComputedStyle(element).opacity)),
      { message: `${label} should settle at full opacity (never trapped at 0)` },
    )
    .toBeCloseTo(1, 2);
}

async function expectStoryAndFooterCopy(
  page: Page,
  copy: LandingCopy,
  otherCopy: LandingCopy,
  label: string,
): Promise<void> {
  const story = getStoryLocators(page, copy);
  const footer = getFooterLocators(page, copy);

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(story.section).toBeVisible();
  await expect(story.section.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(story.eyebrow).toBeVisible();
  await expect(story.section.getByRole("heading", { name: copy.story.eyebrow })).toHaveCount(0);
  await expect(story.heading).toBeVisible();
  await expect(story.section.getByRole("heading", { level: 3 })).toHaveCount(3);
  await expect(story.articles).toHaveCount(3);

  for (const item of copy.story.items) {
    await expect(story.section.getByRole("heading", { level: 3, name: item.title })).toBeVisible();
    await expect(story.section.getByText(item.body, { exact: true })).toBeVisible();
  }

  const storyText = (await story.section.textContent()) ?? "";
  expect(storyText, `${label}: story copy should avoid technical jargon`).not.toMatch(
    TECHNICAL_JARGON_PATTERN,
  );
  await expectNoInteractiveControls(story.section, `${label}: ProductStory`);

  await expect(page.getByText(otherCopy.story.eyebrow, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: otherCopy.story.heading })).toHaveCount(
    0,
  );
  for (const item of otherCopy.story.items) {
    await expect(page.getByRole("heading", { level: 3, name: item.title })).toHaveCount(0);
    await expect(page.getByText(item.body, { exact: true })).toHaveCount(0);
  }

  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.getByRole("main").getByRole("contentinfo")).toHaveCount(0);
  await expect(footer.footer).toBeVisible();
  await expect(footer.footer.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(footer.credit).toBeVisible();
  await expect(footer.footer.getByRole("link")).toHaveCount(2);

  await expect(footer.portfolioLink).toBeVisible();
  await expect(footer.portfolioLink).toContainText(copy.footer.portfolioLabel);
  await expect(footer.portfolioLink).toHaveAttribute("href", PORTFOLIO_URL);
  await expect(footer.portfolioLink).toHaveAttribute("target", "_blank");
  const portfolioRel = ((await footer.portfolioLink.getAttribute("rel")) ?? "")
    .split(/\s+/)
    .filter(Boolean);
  expect(portfolioRel, `${label}: portfolio link rel`).toEqual(
    expect.arrayContaining(["noopener", "noreferrer"]),
  );

  await expect(footer.githubLink).toBeVisible();
  await expect(footer.githubLink).toContainText(copy.footer.githubLabel);
  await expect(footer.githubLink).toHaveAttribute("href", GITHUB_URL);
  await expect(footer.githubLink).toHaveAttribute("target", "_blank");
  const githubRel = ((await footer.githubLink.getAttribute("rel")) ?? "")
    .split(/\s+/)
    .filter(Boolean);
  expect(githubRel, `${label}: github link rel`).toEqual(
    expect.arrayContaining(["noopener", "noreferrer"]),
  );

  await expect(page.getByRole("contentinfo", { name: otherCopy.footer.ariaLabel })).toHaveCount(0);
  await expect(page.getByText(otherCopy.footer.credit, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: otherCopy.footer.portfolioAriaLabel })).toHaveCount(
    0,
  );
  await expect(page.getByRole("link", { name: otherCopy.footer.githubAriaLabel })).toHaveCount(0);
}

async function expectStoryAndFooterLayout(
  page: Page,
  copy: LandingCopy,
  otherCopy: LandingCopy,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const tolerance = 0.5;
  const story = getStoryLocators(page, copy);
  const footer = getFooterLocators(page, copy);

  await expect(story.section).toBeVisible();
  await story.section.scrollIntoViewIfNeeded();
  await expectStoryAndFooterCopy(page, copy, otherCopy, label);

  await page.evaluate(() => document.fonts.ready);

  for (let index = 0; index < copy.story.items.length; index += 1) {
    const article = story.articles.nth(index);
    await article.scrollIntoViewIfNeeded();
    await expectFullyOpaque(article, `${label}: story item ${index + 1}`);
  }

  await footer.footer.scrollIntoViewIfNeeded();
  const isOutsideMain = await footer.footer.evaluate(
    (element) => element.tagName === "FOOTER" && element.closest("main") === null,
  );
  expect(isOutsideMain, `${label}: footer must be a <footer> outside <main>`).toBe(true);

  const [sectionBox, footerBox, creditBox, portfolioBox, githubBox, articleBoxes] =
    await Promise.all([
      getRequiredDocumentBox(story.section, `${label}: ProductStory section`),
      getRequiredDocumentBox(footer.footer, `${label}: DeveloperFooter`),
      getRequiredDocumentBox(footer.credit, `${label}: footer credit`),
      getRequiredDocumentBox(footer.portfolioLink, `${label}: portfolio link`),
      getRequiredDocumentBox(footer.githubLink, `${label}: github link`),
      Promise.all(
        copy.story.items.map((_, index) =>
          getRequiredDocumentBox(story.articles.nth(index), `${label}: story item ${index + 1}`),
        ),
      ),
    ]);

  for (let i = 0; i < articleBoxes.length; i += 1) {
    for (let j = i + 1; j < articleBoxes.length; j += 1) {
      expectNoOverlap(
        articleBoxes[i] as Rect,
        articleBoxes[j] as Rect,
        `${label}: story item ${i + 1} and story item ${j + 1}`,
      );
    }
  }

  expectNoOverlap(sectionBox, footerBox, `${label}: ProductStory and DeveloperFooter`);
  expectNoOverlap(creditBox, portfolioBox, `${label}: footer credit and portfolio link`);
  expectNoOverlap(creditBox, githubBox, `${label}: footer credit and github link`);
  expectNoOverlap(portfolioBox, githubBox, `${label}: portfolio link and github link`);

  for (const [name, box] of [
    ["ProductStory section", sectionBox],
    ["DeveloperFooter", footerBox],
    ["footer credit", creditBox],
    ["portfolio link", portfolioBox],
    ["github link", githubBox],
  ] as const) {
    expect(box.x, `${label}: ${name} left edge should stay within viewport`).toBeGreaterThanOrEqual(
      -tolerance,
    );
    expect(
      box.x + box.width,
      `${label}: ${name} right edge should stay within viewport`,
    ).toBeLessThanOrEqual(viewport.width + tolerance);
  }

  await expectNoHorizontalOverflow(page, label);
}

test.describe("008-landing-story-footer", () => {
  for (const viewport of VIEWPORTS) {
    test(`CA-1, CA-4: renders 3 editorial story sections and sober footer without overlap or overflow on ${viewport.name} (${viewport.width}x${viewport.height}) in dark and light mode`, async ({
      page,
    }) => {
      const diagnostics = trackDiagnostics(page);

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");

      const html = page.locator("html");
      const banner = page.getByRole("banner");

      await expect(html).toHaveClass(/\bdark\b/);
      await expect(html).toHaveCSS("color-scheme", "dark");
      await expectStoryAndFooterLayout(page, EN_COPY, ES_COPY, viewport, `${viewport.name} dark`);

      await banner.getByRole("button", { name: EN_COPY.themeLabel }).click();
      await expect(html).not.toHaveClass(/\bdark\b/);
      await expect(html).toHaveCSS("color-scheme", "light");
      await expectStoryAndFooterLayout(page, EN_COPY, ES_COPY, viewport, `${viewport.name} light`);

      await getLanguageControls(banner, EN_COPY.languageGroup).esButton.click();
      await expect(html).toHaveAttribute("lang", "es");
      await expectStoryAndFooterLayout(
        page,
        ES_COPY,
        EN_COPY,
        viewport,
        `${viewport.name} light (es)`,
      );

      expectNoDiagnostics(diagnostics);
    });
  }

  test("CA-1, CA-2: updates ProductStory and DeveloperFooter immediately across EN -> ES -> EN without reload", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.evaluate(() => {
      window.__storyFooterNoReloadToken = "kept";
    });

    const html = page.locator("html");
    const banner = page.getByRole("banner");

    await expect(html).toHaveAttribute("lang", "en");
    await expectStoryAndFooterCopy(page, EN_COPY, ES_COPY, "initial en");

    await getLanguageControls(banner, EN_COPY.languageGroup).esButton.click();

    await expect(html).toHaveAttribute("lang", "es");
    await expectStoryAndFooterCopy(page, ES_COPY, EN_COPY, "switched es");
    expect(await page.evaluate(() => window.__storyFooterNoReloadToken)).toBe("kept");

    await getLanguageControls(banner, ES_COPY.languageGroup).enButton.click();

    await expect(html).toHaveAttribute("lang", "en");
    await expectStoryAndFooterCopy(page, EN_COPY, ES_COPY, "restored en");
    expect(await page.evaluate(() => window.__storyFooterNoReloadToken)).toBe("kept");

    expectNoDiagnostics(diagnostics);
  });

  test("CA-2: exposes single contentinfo footer outside main with keyboard-reachable Portfolio and GitHub links", async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const footer = getFooterLocators(page, EN_COPY);

    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("main").getByRole("contentinfo")).toHaveCount(0);
    await expect(footer.footer).toBeVisible();
    await expect(footer.credit).toBeVisible();

    let reachedPortfolio = false;
    let reachedGithub = false;

    for (let step = 0; step < 30 && !(reachedPortfolio && reachedGithub); step += 1) {
      await page.keyboard.press("Tab");
      const focusedHref = await page.evaluate(() => {
        const active = document.activeElement;
        return active instanceof HTMLAnchorElement ? active.getAttribute("href") : null;
      });
      if (focusedHref === PORTFOLIO_URL) {
        reachedPortfolio = true;
        await expect(footer.portfolioLink).toBeFocused();
      }
      if (focusedHref === GITHUB_URL) {
        reachedGithub = true;
        await expect(footer.githubLink).toBeFocused();
      }
    }

    expect(reachedPortfolio, "Portfolio link should be reachable via Tab").toBe(true);
    expect(reachedGithub, "GitHub link should be reachable via Tab").toBe(true);

    expectNoDiagnostics(diagnostics);
  });

  test('CA-3: honors reducedMotion: "reduce" with immediate visibility and no console or hydration issues', async ({
    page,
  }) => {
    const diagnostics = trackDiagnostics(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const story = getStoryLocators(page, EN_COPY);
    const footer = getFooterLocators(page, EN_COPY);

    await expect(story.section).toHaveAttribute("data-reduced-motion", "true");
    await expect(story.section).toBeVisible();
    await expect(story.articles).toHaveCount(3);

    for (let index = 0; index < EN_COPY.story.items.length; index += 1) {
      const article = story.articles.nth(index);
      await expect(article).toBeVisible();
      const opacity = await article.evaluate((element) =>
        Number.parseFloat(window.getComputedStyle(element).opacity),
      );
      expect(opacity, `reduced-motion story item ${index + 1} should render at opacity 1`).toBe(1);
    }

    await expect(footer.footer).toBeVisible();
    await expect(footer.credit).toBeVisible();
    await expect(footer.portfolioLink).toBeVisible();
    await expect(footer.githubLink).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);

    expectNoDiagnostics(diagnostics);
  });
});
