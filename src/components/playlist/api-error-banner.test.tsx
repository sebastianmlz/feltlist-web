import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BACKEND_ERROR_CODES,
  FeltlistApiError,
  type ApiErrorCode,
  type BackendErrorCode,
} from "@/lib/api";
import {
  DEFAULT_LOCALE,
  LanguageProvider,
  dictionaries,
  translate,
  useI18n,
  type Locale,
} from "@/lib/i18n";

import { ApiErrorBanner, type ApiErrorBannerProps } from "./api-error-banner";
import { getApiErrorFeedback } from "./api-error-feedback";

const ALL_DISPLAYABLE_CODES: readonly Exclude<ApiErrorCode, "ABORTED">[] = [
  ...BACKEND_ERROR_CODES,
  "NETWORK_ERROR",
  "INVALID_RESPONSE",
  "UNKNOWN_ERROR",
];

const RETRYABLE_CODES: readonly Exclude<ApiErrorCode, "ABORTED">[] = [
  "RATE_LIMITED",
  "LLM_UNAVAILABLE",
  "CATALOG_UNAVAILABLE",
  "REQUEST_TIMEOUT",
  "INTERNAL_ERROR",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
];

const NON_RETRYABLE_CODES: readonly Exclude<ApiErrorCode, "ABORTED">[] = [
  "VALIDATION_ERROR",
  "INSUFFICIENT_TRACKS",
  "LLM_QUOTA_EXCEEDED",
  "NOT_FOUND",
  "INVALID_RESPONSE",
];

const STATUS_BY_CODE: Record<ApiErrorCode, number | null> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  INSUFFICIENT_TRACKS: 422,
  RATE_LIMITED: 429,
  LLM_QUOTA_EXCEEDED: 429,
  INTERNAL_ERROR: 500,
  LLM_UNAVAILABLE: 503,
  CATALOG_UNAVAILABLE: 503,
  REQUEST_TIMEOUT: 504,
  NETWORK_ERROR: null,
  ABORTED: null,
  INVALID_RESPONSE: 200,
  UNKNOWN_ERROR: 520,
};

function makeApiError(
  code: ApiErrorCode,
  options?: {
    message?: string;
    retryAfterSeconds?: number | null;
    details?: string[] | Record<string, unknown>;
  },
): FeltlistApiError {
  return new FeltlistApiError({
    code,
    message: options?.message ?? `Raw technical message for ${code}`,
    status: STATUS_BY_CODE[code],
    retryAfterSeconds: options?.retryAfterSeconds ?? null,
    details: options?.details,
  });
}

function getExpectedMessage(code: Exclude<ApiErrorCode, "ABORTED">, locale: Locale): string {
  const feedback = getApiErrorFeedback(makeApiError(code));
  if (!feedback) {
    throw new Error(`Expected feedback mapping for error code ${code}`);
  }
  return translate(locale, feedback.messageKey);
}

function LocaleControls() {
  const { setLocale } = useI18n();
  return (
    <>
      <button type="button" onClick={() => setLocale("en")}>
        Switch locale to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch locale to ES
      </button>
    </>
  );
}

interface RenderBannerOptions {
  locale?: Locale;
  withLocaleControls?: boolean;
}

function renderBanner(props: ApiErrorBannerProps, options: RenderBannerOptions = {}) {
  const user = userEvent.setup();
  const locale = options.locale ?? DEFAULT_LOCALE;
  const rendered = render(
    <LanguageProvider defaultLocale={locale}>
      {options.withLocaleControls && <LocaleControls />}
      <ApiErrorBanner {...props} />
    </LanguageProvider>,
  );

  return {
    ...rendered,
    user,
    rerenderBanner(nextProps: ApiErrorBannerProps) {
      rendered.rerender(
        <LanguageProvider defaultLocale={locale}>
          {options.withLocaleControls && <LocaleControls />}
          <ApiErrorBanner {...nextProps} />
        </LanguageProvider>,
      );
    },
  };
}

function installReducedMotionMock(matches: boolean): void {
  const value = vi.fn((query: string) => {
    const isReducedMotionQuery =
      query.includes("prefers-reduced-motion") && query.includes("reduce");

    return {
      matches: isReducedMotionQuery ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    } as unknown as MediaQueryList;
  });

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value,
  });
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
  } catch {
    // Ignore when storage access is unavailable in a test.
  }
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  installReducedMotionMock(false);
  resetDocumentAndStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
  resetDocumentAndStorage();
});

describe("ApiErrorBanner", () => {
  it("CA-1: renders nothing when error is null or ABORTED", () => {
    const onRetry = vi.fn();
    const { rerenderBanner } = renderBanner({ error: null, onRetry });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();

    rerenderBanner({
      error: makeApiError("ABORTED"),
      remainingSeconds: 5,
      countdownReady: true,
      onRetry,
    });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each<Locale>(["en", "es"])(
    "CA-1: renders role='alert', aria-atomic='false', data-error-code, and distinct localized copy for every code in %s",
    (locale) => {
      const seenMessages = new Map<BackendErrorCode, string>();

      for (const code of ALL_DISPLAYABLE_CODES) {
        const expectedMessage = getExpectedMessage(code, locale);
        const { unmount } = renderBanner({ error: makeApiError(code) }, { locale });

        const alerts = screen.getAllByRole("alert");
        expect(alerts).toHaveLength(1);
        const alert = alerts[0]!;

        expect(alert.getAttribute("aria-atomic")).toBe("false");
        expect(alert.getAttribute("data-error-code")).toBe(code);
        expect(alert.textContent).toContain(expectedMessage);

        if (BACKEND_ERROR_CODES.includes(code as BackendErrorCode)) {
          seenMessages.set(code as BackendErrorCode, expectedMessage);
        }

        unmount();
      }

      expect(new Set(seenMessages.values()).size).toBe(BACKEND_ERROR_CODES.length);
      expect(seenMessages.get("RATE_LIMITED")).not.toBe(seenMessages.get("LLM_QUOTA_EXCEEDED"));
      expect(getExpectedMessage("NETWORK_ERROR", locale)).not.toBe(
        getExpectedMessage("INVALID_RESPONSE", locale),
      );
    },
  );

  it("CA-1: does not leak raw backend error messages or validation details into the alert", () => {
    const rawMessage = "HTTP 400 validation failed: prompt length < 3";
    const rawDetail = "body.prompt: must contain at least 3 chars";
    const { rerenderBanner } = renderBanner(
      {
        error: makeApiError("VALIDATION_ERROR", {
          message: rawMessage,
          details: [rawDetail],
        }),
      },
      { locale: "es" },
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(dictionaries.es.composer.errors.validationError);
    expect(alert.textContent).not.toContain(rawMessage);
    expect(alert.textContent).not.toContain(rawDetail);

    rerenderBanner({
      error: makeApiError("VALIDATION_ERROR", {
        message: rawMessage,
        details: [rawDetail],
      }),
    });
    expect(screen.getByRole("alert").textContent).not.toContain(rawMessage);
  });

  it("CA-1: translates visible error message, countdown, and retry button live when locale changes", async () => {
    const onRetry = vi.fn();
    const { user } = renderBanner(
      {
        error: makeApiError("RATE_LIMITED", { retryAfterSeconds: 4 }),
        remainingSeconds: 4,
        countdownReady: false,
        onRetry,
      },
      { locale: "en", withLocaleControls: true },
    );

    let alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(dictionaries.en.composer.errors.rateLimited);
    expect(alert.textContent).toContain(
      translate("en", "composer.errors.retryCountdown", { seconds: 4 }),
    );

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(alert.textContent).toContain(dictionaries.es.composer.errors.rateLimited);
    expect(alert.textContent).toContain(
      translate("es", "composer.errors.retryCountdown", { seconds: 4 }),
    );
    expect(within(alert).getByRole("button").hasAttribute("disabled")).toBe(true);
  });

  it("CA-2: displays a non-live tabular countdown element and disables retry while remainingSeconds > 0 on RATE_LIMITED", async () => {
    const onRetry = vi.fn();
    const { user, rerenderBanner } = renderBanner(
      {
        error: makeApiError("RATE_LIMITED", { retryAfterSeconds: 5 }),
        remainingSeconds: 5,
        countdownReady: false,
        onRetry,
      },
      { locale: "en" },
    );

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(alert.textContent).toContain(dictionaries.en.composer.errors.rateLimited);
    expect(alert.textContent).not.toContain(dictionaries.en.composer.errors.retryReady);

    const countdown = alert.querySelector("[data-retry-countdown]");
    expect(countdown).not.toBeNull();
    expect(countdown?.getAttribute("data-retry-countdown")).toBe("5");
    expect(countdown?.getAttribute("aria-live")).toBe("off");
    expect(countdown?.textContent).toContain(
      translate("en", "composer.errors.retryCountdown", { seconds: 5 }),
    );

    const retryButton = within(alert).getByRole("button") as HTMLButtonElement;
    expect(retryButton.disabled).toBe(true);
    await user.click(retryButton);
    expect(onRetry).not.toHaveBeenCalled();

    rerenderBanner({
      error: makeApiError("RATE_LIMITED", { retryAfterSeconds: 5 }),
      remainingSeconds: 2,
      countdownReady: false,
      onRetry,
    });

    const updatedCountdown = screen.getByRole("alert").querySelector("[data-retry-countdown]");
    expect(updatedCountdown?.getAttribute("data-retry-countdown")).toBe("2");
    expect(updatedCountdown?.getAttribute("aria-live")).toBe("off");
    expect(updatedCountdown?.textContent).toContain(
      translate("en", "composer.errors.retryCountdown", { seconds: 2 }),
    );
    expect(
      (within(screen.getByRole("alert")).getByRole("button") as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it.each<Locale>(["en", "es"])(
    "CA-2: shows retryReady and enables Try again button to invoke onRetry when countdown completes in %s",
    async (locale) => {
      const onRetry = vi.fn();
      const { user } = renderBanner(
        {
          error: makeApiError("RATE_LIMITED", { retryAfterSeconds: 3 }),
          remainingSeconds: 0,
          countdownReady: true,
          onRetry,
        },
        { locale },
      );

      const alert = screen.getByRole("alert");
      expect(alert.getAttribute("data-error-code")).toBe("RATE_LIMITED");
      expect(alert.querySelector("[data-retry-countdown]")).toBeNull();
      expect(alert.textContent).toContain(dictionaries[locale].composer.errors.retryReady);

      const retryButton = within(alert).getByRole("button", {
        name: dictionaries[locale].composer.errors.retryAction,
      }) as HTMLButtonElement;
      expect(retryButton.type).toBe("button");
      expect(retryButton.disabled).toBe(false);

      await user.click(retryButton);
      expect(onRetry).toHaveBeenCalledTimes(1);
    },
  );

  it("CA-2: shows no countdown and keeps retry enabled on RATE_LIMITED without an active cooldown", async () => {
    const onRetry = vi.fn();
    const { user } = renderBanner(
      {
        error: makeApiError("RATE_LIMITED", { retryAfterSeconds: null }),
        remainingSeconds: 0,
        countdownReady: false,
        onRetry,
      },
      { locale: "en" },
    );

    const alert = screen.getByRole("alert");
    expect(alert.querySelector("[data-retry-countdown]")).toBeNull();
    expect(alert.textContent).not.toContain(dictionaries.en.composer.errors.retryReady);

    const retryButton = within(alert).getByRole("button", {
      name: dictionaries.en.composer.errors.retryAction,
    }) as HTMLButtonElement;
    expect(retryButton.disabled).toBe(false);

    await user.click(retryButton);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("CA-2: does not display a countdown for LLM_QUOTA_EXCEEDED even if remainingSeconds is positive", () => {
    const onRetry = vi.fn();
    renderBanner({
      error: makeApiError("LLM_QUOTA_EXCEEDED"),
      remainingSeconds: 5,
      countdownReady: false,
      onRetry,
    });

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-error-code")).toBe("LLM_QUOTA_EXCEEDED");
    expect(alert.querySelector("[data-retry-countdown]")).toBeNull();
    expect(within(alert).queryByRole("button")).toBeNull();
  });

  it.each<Exclude<ApiErrorCode, "ABORTED">>(RETRYABLE_CODES)(
    "CA-2: renders an enabled retry button calling onRetry for retryable error %s when onRetry is provided",
    async (code) => {
      const onRetry = vi.fn();
      const { user } = renderBanner({ error: makeApiError(code), onRetry }, { locale: "en" });

      const alert = screen.getByRole("alert");
      const retryButton = within(alert).getByRole("button", {
        name: dictionaries.en.composer.errors.retryAction,
      }) as HTMLButtonElement;

      expect(retryButton.type).toBe("button");
      expect(retryButton.disabled).toBe(false);

      await user.click(retryButton);
      expect(onRetry).toHaveBeenCalledTimes(1);
    },
  );

  it("CA-2: omits the retry button for retryable errors when onRetry is not provided", () => {
    renderBanner({ error: makeApiError("LLM_UNAVAILABLE") });

    const alert = screen.getByRole("alert");
    expect(within(alert).queryByRole("button")).toBeNull();
  });

  it.each<Exclude<ApiErrorCode, "ABORTED">>(NON_RETRYABLE_CODES)(
    "CA-2: omits the retry button for non-retryable error %s even when onRetry is provided",
    (code) => {
      const onRetry = vi.fn();
      renderBanner({ error: makeApiError(code), onRetry });

      const alert = screen.getByRole("alert");
      expect(alert.getAttribute("data-error-code")).toBe(code);
      expect(within(alert).queryByRole("button")).toBeNull();
    },
  );

  it("CA-4: respects prefers-reduced-motion, hides decorative icons from assistive tech, and forwards optional className", () => {
    installReducedMotionMock(true);
    const onRetry = vi.fn();
    renderBanner({
      error: makeApiError("CATALOG_UNAVAILABLE"),
      onRetry,
      className: "custom-error-banner",
    });

    const alert = screen.getByRole("alert");
    expect(alert.classList.contains("custom-error-banner")).toBe(true);
    expect(alert.getAttribute("aria-atomic")).toBe("false");
    expect(alert.getAttribute("data-error-code")).toBe("CATALOG_UNAVAILABLE");
    expect(alert.textContent).toContain(dictionaries.en.composer.errors.catalogUnavailable);

    for (const svg of Array.from(alert.querySelectorAll("svg"))) {
      expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
    }

    const retryButton = within(alert).getByRole("button", {
      name: dictionaries.en.composer.errors.retryAction,
    }) as HTMLButtonElement;
    expect(retryButton.type).toBe("button");
    expect(retryButton.disabled).toBe(false);
  });
});
