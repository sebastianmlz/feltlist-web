import { expect, test as base, type Locator, type Page } from "@playwright/test";

import { getDictionary } from "../src/lib/i18n/dictionaries";
import { API_URL, BASE_URL } from "./support/api";
import { mockPreviewAudio } from "./support/audio";
import {
  expectNoOfflineDiagnostics,
  fulfillCorsPreflight,
  fulfillJson,
  installOfflineGuard,
} from "./support/offline";

const test = base.extend({
  page: async ({ page, context }, runFixture) => {
    const diagnostics = await installOfflineGuard(page);
    // Also guard the first request of an unexpected popup.
    await context.route("**/*", async (route) => {
      diagnostics.externalRequests.push(route.request().url());
      await route.abort("blockedbyclient");
    });
    await mockPreviewAudio(page);
    await runFixture(page);
    expectNoOfflineDiagnostics(diagnostics, {
      allowedConsoleErrorPattern: /Failed to load resource.*(503|422)/,
    });
  },
});

test.use({ serviceWorkers: "block" });

async function expectFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toBeVisible();
  await expect.soft
    .poll(
      () =>
        target.evaluate((control) => {
          const root = document.documentElement;
          if (root.scrollWidth > root.clientWidth) return "horizontal overflow";
          if (!control.matches(":focus-visible")) return "no keyboard focus";
          const box = control.getBoundingClientRect();
          const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          if (!control.contains(hit)) return "covered control";

          // The field can delegate its ring to the surrounding Glass surface.
          for (let node: Element | null = control; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            const outline = parseFloat(style.outlineWidth);
            const ring = style.boxShadow.match(/0px 0px 0px ([1-9][\d.]*)px/);
            const extent =
              outline && style.outlineColor !== "rgba(0, 0, 0, 0)"
                ? outline + parseFloat(style.outlineOffset)
                : Number(ring?.[1] ?? 0);
            if (extent > 0) {
              const rect = node.getBoundingClientRect();
              if (
                rect.left < extent ||
                rect.top < extent ||
                rect.right + extent > root.clientWidth ||
                rect.bottom + extent > root.clientHeight
              )
                return `clipped indicator [${rect.left - extent}, ${rect.top - extent}, ${rect.right + extent}, ${rect.bottom + extent}] in ${root.clientWidth}×${root.clientHeight}`;
              return "visible";
            }
            if (!(control instanceof HTMLTextAreaElement)) break;
          }
          return "missing indicator";
        }),
      { message: target.toString(), timeout: 750 },
    )
    .toBe("visible");
}

async function tabTo(target: Locator, reverse = false) {
  const page = target.page();
  const key = reverse ? "Shift+Tab" : "Tab";
  await page.keyboard.press(key);
  // Report a stray tab stop, then keep testing the remaining keyboard path.
  if (!(await target.evaluate((node) => node === document.activeElement))) {
    const stop = await page.evaluate(() => {
      const node = document.activeElement;
      return [
        node?.tagName,
        node?.getAttribute("role"),
        node?.getAttribute("aria-label"),
        node?.textContent?.slice(0, 50),
      ];
    });
    await expect
      .soft(target, `Unexpected stop: ${JSON.stringify(stop)}`)
      .toBeFocused({ timeout: 100 });
    await page.keyboard.press(key);
  }
  await expectFocus(target);
}

async function openComposer(page: Page, locale: "en" | "es") {
  const copy = getDictionary(locale);
  const banner = page.getByRole("banner");
  const home = banner.getByRole("link", { name: getDictionary("en").nav.homeAriaLabel });
  const english = banner.getByRole("button", { name: "English" });
  const spanish = banner.getByRole("button", { name: "Español" });
  const theme = banner.getByRole("button", { name: copy.theme.ariaLabel });
  await page.goto(BASE_URL);
  await page.evaluate(() => document.fonts.ready);
  await tabTo(home);
  await tabTo(english);
  await tabTo(spanish);
  if (locale === "es") {
    await page.keyboard.press("Enter");
    await expect(spanish).toHaveAttribute("aria-pressed", "true");
    await expectFocus(spanish);
  }
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await tabTo(theme);
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await expectFocus(theme);
  if (locale === "en") {
    await page.keyboard.press("Enter");
    await expect(theme).toHaveAttribute("aria-pressed", "true");
    await expectFocus(theme);
  }
  const region = page.getByRole("region", { name: copy.hero.composerSlotLabel });
  const button = (name: string) => region.getByRole("button", { name, exact: true });
  const field = region.getByRole("textbox", { name: copy.composer.inputLabel });
  const examples = copy.composer.examples;
  await tabTo(field);
  return {
    field,
    region,
    button,
    copy,
    header: [banner.getByRole("link", { name: copy.nav.homeAriaLabel }), english, spanish, theme],
    generate: button(copy.composer.submitLabel),
    chips: [
      examples.morningRunLabel,
      examples.lateNightFocusLabel,
      examples.sunsetDriveLabel,
      examples.rainyCafeLabel,
    ].map(button),
  };
}

async function checkLink(link: Locator, href: string) {
  await expect(link).toHaveAttribute("href", href);
  // Observe native Enter activation without navigating to the provider.
  await link.evaluate((node) =>
    node.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        if (event.isTrusted) node.setAttribute("data-keyboard-activated", "true");
      },
      { once: true },
    ),
  );
  await link.page().keyboard.press("Enter");
  await expect(link).toHaveAttribute("data-keyboard-activated", "true");
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
  { width: 320, height: 568 },
]) {
  for (const locale of ["en", "es"] as const) {
    test.describe(`${viewport.width}×${viewport.height} ${locale}`, () => {
      test.use({ viewport, reducedMotion: viewport.width === 1280 ? "no-preference" : "reduce" });

      test("CA-1: traverses every control both ways and cycles the deck by keyboard", async ({
        page,
      }) => {
        const { header, field, generate, chips, copy } = await openComposer(page, locale);
        for (const control of [generate, ...chips]) await tabTo(control);
        const deck = page.getByRole("region", { name: copy.hero.stageSlotLabel });
        const front = deck.getByRole("button", {
          name: locale === "en" ? /^Next album cover:/ : /^Siguiente portada:/,
        });
        const previous = deck.getByRole("button", { name: copy.deck.previousCoverAction });
        const position = async (index: number) => {
          const suffix = `(${index} ${locale === "en" ? "of" : "de"} 5)`;
          await expect(front).toHaveAccessibleName(
            new RegExp(`\\(${index} ${locale === "en" ? "of" : "de"} 5\\)$`),
          );
          await expect(deck.getByRole("status")).toContainText(suffix);
        };
        await tabTo(front);
        await position(1);
        for (const [key, index] of [
          ["ArrowLeft", 5],
          ["Enter", 1],
          ["Space", 2],
          ["ArrowRight", 3],
          ["ArrowDown", 4],
          ["ArrowUp", 3],
        ] as const) {
          await page.keyboard.press(key);
          await position(index);
          await expectFocus(front);
        }
        await tabTo(previous);
        await page.keyboard.press("Space");
        await position(2);
        const footer = page.getByRole("contentinfo");
        const portfolio = footer.getByRole("link", { name: copy.footer.portfolioAriaLabel });
        const github = footer.getByRole("link", { name: copy.footer.githubAriaLabel });
        await tabTo(portfolio);
        await checkLink(portfolio, "https://sebastianmlz.github.io/portfolio/");
        await tabTo(github);
        await checkLink(github, "https://github.com/sebastianmlz");
        for (const control of [
          ...header,
          field,
          generate,
          ...chips,
          front,
          previous,
          portfolio,
        ].reverse()) {
          await tabTo(control, true);
        }
      });

      test("CA-2: validates, submits once, cancels both ways, edits and retries", async ({
        page,
      }) => {
        const posts: unknown[] = [];
        const pending: Array<() => void> = [];
        await page.route(`${API_URL}/playlists/generate`, async (route) => {
          if (await fulfillCorsPreflight(route)) return;
          if (route.request().method() !== "POST") return route.fallback();
          posts.push(route.request().postDataJSON());
          if (posts.length <= 2) {
            await new Promise<void>((resolve) => pending.push(resolve));
            return route.abort();
          }
          const retry = posts.length === 5;
          await fulfillJson(route, retry ? 422 : 503, {
            error: {
              code: retry ? "INSUFFICIENT_TRACKS" : "LLM_UNAVAILABLE",
              message: "Offline",
              requestId: "8b2c4e2a-5f2b-4d7c-9c2a-1e8b3c4d5e6f",
            },
          });
        });
        const { field, region, generate, button, copy } = await openComposer(page, locale);
        const { composer } = copy;
        await page.keyboard.press("Enter");
        await expect(field).toHaveAttribute("aria-invalid", "true");
        await expect(field).toHaveAccessibleDescription(/3/);
        await tabTo(generate);
        await tabTo(button(composer.examples.morningRunLabel));
        await page.keyboard.press("Space");
        await expectFocus(field);
        await expect(field).toHaveValue(composer.examples.morningRunPrompt);
        await page.keyboard.press("Shift+Enter");
        await page.keyboard.type("guitar");
        const prompt = composer.examples.morningRunPrompt + "\nguitar";
        await expect(field).toHaveValue(prompt);
        await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
        await expect(field).toBeEditable();
        expect(posts).toEqual([]);
        for (const key of ["Escape", "Space"]) {
          await page.keyboard.press("Enter");
          await expect.poll(() => pending.length).toBe(1);
          await expect(button(composer.submittingLabel)).toBeDisabled();
          await expect(button(composer.examples.morningRunLabel)).toBeDisabled();
          await page.keyboard.press("Enter");
          await field.dispatchEvent("keydown", { key: "Escape", isComposing: true });
          await expect(field).not.toBeEditable();
          if (key === "Space") await tabTo(button(composer.cancelLabel));
          await page.keyboard.press(key);
          pending.shift()?.();
          await expect(region.getByRole("status")).toHaveText(composer.cancelledStatus);
          await expectFocus(field);
          await expect(field).toHaveValue(prompt);
          await expect(field).toBeEditable();
        }
        const alert = region.getByRole("alert");
        await page.keyboard.press("Enter");
        await expect(alert).toContainText(composer.errors.llmUnavailable);
        await expectFocus(field);
        await page.keyboard.type(" solo");
        await expect(alert).toHaveCount(0);
        await page.keyboard.press("Enter");
        await expect(alert).toContainText(composer.errors.llmUnavailable);
        await tabTo(generate);
        const retry = button(composer.errors.retryAction);
        await tabTo(retry);
        await page.keyboard.press("Enter");
        await expect(alert).toContainText(composer.errors.insufficientTracks);
        await expect(retry).toHaveCount(0);
        const edited = { prompt: prompt + " solo" };
        await expectFocus(field);
        await expect(field).toHaveValue(edited.prompt);
        await page.keyboard.press("Control+End");
        await page.keyboard.type(" acoustic");
        await expect(field).toHaveValue(edited.prompt + " acoustic");
        await expect(alert).toHaveCount(0);
        expect(posts).toEqual([{ prompt }, { prompt }, { prompt }, edited, edited]);
      });
    });
  }
}
