import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LOCALE, LanguageProvider, dictionaries, translate, useI18n } from "@/lib/i18n";

import { DeveloperFooter, type DeveloperFooterProps } from "./developer-footer";
import { DEVELOPER_HANDLE, DEVELOPER_LINKS } from "./product-story-data";

function DeveloperFooterWithLanguageControls(props: DeveloperFooterProps = {}) {
  const { setLocale } = useI18n();

  return (
    <>
      <button type="button" onClick={() => setLocale("en")}>
        Switch locale to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch locale to ES
      </button>
      <DeveloperFooter {...props} />
    </>
  );
}

function renderDeveloperFooter(props: DeveloperFooterProps = {}) {
  return render(
    <LanguageProvider>
      <DeveloperFooter {...props} />
    </LanguageProvider>,
  );
}

function renderDeveloperFooterWithLocaleControls(props: DeveloperFooterProps = {}) {
  return render(
    <LanguageProvider>
      <DeveloperFooterWithLanguageControls {...props} />
    </LanguageProvider>,
  );
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when storage access is unavailable in a test.
  }
}

beforeEach(() => {
  resetDocumentAndStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetDocumentAndStorage();
});

describe("DeveloperFooter", () => {
  it("CA-2 / CA-4: renders a semantic contentinfo footer with localized aria-label, sebastianmlz credit, no h1, and no canvas", () => {
    renderDeveloperFooter({ className: "custom-footer" });

    const footer = screen.getByRole("contentinfo", { name: dictionaries.en.footer.ariaLabel });
    expect(footer.tagName).toBe("FOOTER");
    expect(footer.classList.contains("custom-footer")).toBe(true);

    const expectedCredit = translate("en", "footer.craftedBy", { author: DEVELOPER_HANDLE });
    expect(within(footer).getByText(expectedCredit)).toBeDefined();

    expect(within(footer).queryAllByRole("heading", { level: 1 })).toHaveLength(0);
    expect(within(footer).queryAllByRole("button")).toHaveLength(0);
    expect(within(footer).queryAllByRole("textbox")).toHaveLength(0);
    expect(footer.querySelector("canvas")).toBeNull();
  });

  it("CA-2: exposes exactly two accessible, focusable, secure external links for Portfolio and GitHub", () => {
    renderDeveloperFooter();

    const footer = screen.getByRole("contentinfo", { name: dictionaries.en.footer.ariaLabel });
    const allLinks = within(footer).getAllByRole("link");
    expect(allLinks).toHaveLength(DEVELOPER_LINKS.length);

    for (const item of DEVELOPER_LINKS) {
      const link = within(footer).getByRole("link", {
        name: translate("en", item.ariaLabelKey),
      });

      expect(link.getAttribute("href")).toBe(item.href);
      expect(link.getAttribute("target")).toBe("_blank");

      const relTokens = (link.getAttribute("rel") ?? "").split(/\s+/).filter(Boolean);
      expect(relTokens).toContain("noopener");
      expect(relTokens).toContain("noreferrer");

      expect(link.textContent).toContain(translate("en", item.labelKey));
      expect(link.getAttribute("tabindex")).not.toBe("-1");
      expect(link.closest('[aria-hidden="true"]')).toBeNull();
    }
  });

  it("CA-2: updates landmark label, author credit, and link labels/aria-labels immediately when switching en -> es -> en", async () => {
    const user = userEvent.setup();
    renderDeveloperFooterWithLocaleControls();

    const enCredit = translate("en", "footer.craftedBy", { author: DEVELOPER_HANDLE });
    const esCredit = translate("es", "footer.craftedBy", { author: DEVELOPER_HANDLE });

    expect(screen.getByRole("contentinfo", { name: dictionaries.en.footer.ariaLabel })).toBeDefined();
    expect(screen.getByText(enCredit)).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    expect(document.documentElement.lang).toBe("es");
    const esFooter = screen.getByRole("contentinfo", { name: dictionaries.es.footer.ariaLabel });
    expect(within(esFooter).getByText(esCredit)).toBeDefined();
    expect(within(esFooter).queryByText(enCredit)).toBeNull();

    for (const item of DEVELOPER_LINKS) {
      const esLink = within(esFooter).getByRole("link", {
        name: translate("es", item.ariaLabelKey),
      });
      expect(esLink.getAttribute("href")).toBe(item.href);
      expect(esLink.getAttribute("target")).toBe("_blank");
      expect(esLink.textContent).toContain(translate("es", item.labelKey));

      expect(
        within(esFooter).queryByRole("link", { name: translate("en", item.ariaLabelKey) }),
      ).toBeNull();
    }

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));

    expect(document.documentElement.lang).toBe("en");
    const restoredFooter = screen.getByRole("contentinfo", {
      name: dictionaries.en.footer.ariaLabel,
    });
    expect(within(restoredFooter).getByText(enCredit)).toBeDefined();
    for (const item of DEVELOPER_LINKS) {
      const enLink = within(restoredFooter).getByRole("link", {
        name: translate("en", item.ariaLabelKey),
      });
      expect(enLink.getAttribute("href")).toBe(item.href);
      expect(enLink.textContent).toContain(translate("en", item.labelKey));
    }
  });
});
