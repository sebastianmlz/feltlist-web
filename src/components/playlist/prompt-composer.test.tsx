import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FeltlistApiError,
  type ApiErrorCode,
  type FeltlistApiClient,
  type GeneratePlaylistResponse,
} from "@/lib/api";
import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";
import {
  DEFAULT_LOCALE,
  LanguageProvider,
  dictionaries,
  translate,
  useI18n,
  type Locale,
} from "@/lib/i18n";

import { RETRY_COUNTDOWN_TICK_MS } from "./api-error-feedback";
import { LOADING_PROGRESS_STEPS, LOADING_STEP_INTERVAL_MS } from "./loading-progress";
import { PlaylistProvider, usePlaylist, type PlaylistContextValue } from "./playlist-provider";
import {
  PLAYLIST_SESSION_SCHEMA_VERSION,
  PLAYLIST_SESSION_STORAGE_KEY,
} from "./playlist-session-storage";
import { PromptComposer, type PromptComposerProps } from "./prompt-composer";
import {
  EXAMPLE_PROMPTS,
  PROMPT_MAX_LENGTH,
  PROMPT_MIN_LENGTH,
  type ExamplePromptItem,
} from "./prompt-validation";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createPlaylistFixture(
  overrides: Partial<GeneratePlaylistResponse> = {},
): GeneratePlaylistResponse {
  return {
    title: "Morning Stride",
    moodSummary: "Upbeat indie rock paced for a brisk 30-minute run.",
    coverCollageUrls: ["https://cdn.example.com/cover-1.jpg"],
    totalDurationSec: 1800,
    trackCount: 12,
    fulfillment: {
      status: "complete",
      reason: null,
      missingTracks: 0,
      missingDurationSec: 0,
      durationDeltaSec: 0,
      durationWithinTolerance: true,
    },
    constraintsApplied: {
      targetDurationSec: 1800,
      allowExplicit: false,
      popularityBalance: "balanced",
      moodTags: ["upbeat", "indie rock"],
    },
    attribution: {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
      itunes: {
        name: "iTunes",
        notice: "provided courtesy of iTunes",
        url: "https://www.apple.com/itunes/",
      },
    },
    metrics: {
      llmCalls: 1,
      retryCount: 0,
      retryOutcome: "not_needed",
      resolvedCount: 12,
      fallbackUsedCount: 1,
      latencyMs: 1240,
    },
    tracks: [
      {
        isrc: "USRC17607839",
        deezerTrackId: "3135556",
        title: "Sunlit Pace",
        artist: "The Runners",
        album: "Early Miles",
        durationSec: 210,
        explicit: false,
        popularityRank: 420000,
        coverUrl: "https://cdn.example.com/track-1.jpg",
        previewUrl: "https://cdn.example.com/preview-1.mp3",
        previewSource: "itunes",
        externalUrl: "https://www.deezer.com/track/3135556",
        reason: "Bright guitars and steady tempo",
      },
    ],
    ...overrides,
  };
}

function createMockClient() {
  const generatePlaylist = vi.fn<FeltlistApiClient["generatePlaylist"]>();
  const getHealth = vi.fn<FeltlistApiClient["getHealth"]>();
  const client: FeltlistApiClient = { generatePlaylist, getHealth };
  return { client, generatePlaylist, getHealth };
}

function PlaylistObserver({ onUpdate }: { onUpdate: (value: PlaylistContextValue) => void }) {
  const value = usePlaylist();
  useEffect(() => {
    onUpdate(value);
  }, [onUpdate, value]);
  return null;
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

interface RenderComposerOptions {
  composerProps?: PromptComposerProps;
  withLocaleControls?: boolean;
  defaultLocale?: Locale;
}

function renderComposer(options: RenderComposerOptions = {}) {
  const user = userEvent.setup();
  const { client, generatePlaylist, getHealth } = createMockClient();
  let latestPlaylistState: PlaylistContextValue | null = null;
  const handleUpdate = (value: PlaylistContextValue) => {
    latestPlaylistState = value;
  };

  const rendered = render(
    <LanguageProvider defaultLocale={options.defaultLocale ?? DEFAULT_LOCALE}>
      <PlaylistProvider client={client}>
        <PlaylistObserver onUpdate={handleUpdate} />
        {options.withLocaleControls && <LocaleControls />}
        <PromptComposer {...options.composerProps} />
      </PlaylistProvider>
    </LanguageProvider>,
  );

  return {
    ...rendered,
    user,
    client,
    generatePlaylist,
    getHealth,
    getPlaylistState: () => latestPlaylistState,
  };
}

function getTextarea(locale: Locale = "en"): HTMLTextAreaElement {
  return screen.getByRole("textbox", {
    name: dictionaries[locale].composer.inputLabel,
  }) as HTMLTextAreaElement;
}

function getSubmitButton(locale: Locale = "en", submitting = false): HTMLButtonElement {
  return screen.getByRole("button", {
    name: submitting
      ? dictionaries[locale].composer.submittingLabel
      : dictionaries[locale].composer.submitLabel,
  }) as HTMLButtonElement;
}

function getCancelButton(locale: Locale = "en"): HTMLButtonElement {
  return screen.getByRole("button", {
    name: dictionaries[locale].composer.cancelLabel,
  }) as HTMLButtonElement;
}

function queryCancelButton(locale: Locale = "en"): HTMLButtonElement | null {
  return screen.queryByRole("button", {
    name: dictionaries[locale].composer.cancelLabel,
  }) as HTMLButtonElement | null;
}

function getAuraRoot(container: HTMLElement): HTMLElement {
  const root = container.querySelector<HTMLElement>("[data-wrapped-loading]");
  expect(root).not.toBeNull();
  return root as HTMLElement;
}

function getChipButton(locale: Locale, item: ExamplePromptItem): HTMLButtonElement {
  return screen.getByRole("button", {
    name: translate(locale, item.labelKey),
  }) as HTMLButtonElement;
}

function getDescribedByText(element: HTMLElement): string {
  const ids = (element.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .map((id) => id.trim())
    .filter(Boolean);

  return ids
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ")
    .trim();
}

function getExampleAt(index: number): ExamplePromptItem {
  const item = EXAMPLE_PROMPTS[index];
  if (!item) {
    throw new Error(`Expected example prompt at index ${index}`);
  }
  return item;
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
  resetGlassCapabilitiesCache();
}

function resetDocumentAndStorage(): void {
  document.documentElement.lang = DEFAULT_LOCALE;
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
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
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetGlassCapabilitiesCache();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
  resetDocumentAndStorage();
});

describe("PromptComposer", () => {
  it("CA-1: renders all 4 example chips in English, fills and focuses the textarea on click, and never auto-submits", async () => {
    const { user, generatePlaylist } = renderComposer();

    expect(screen.getByText(dictionaries.en.composer.examplesLabel)).toBeDefined();
    expect(EXAMPLE_PROMPTS).toHaveLength(4);

    const textarea = getTextarea("en");
    for (const item of EXAMPLE_PROMPTS) {
      const chip = getChipButton("en", item);
      expect(chip).toBeDefined();

      await user.click(chip);

      expect(textarea.value).toBe(translate("en", item.promptKey));
      expect(document.activeElement).toBe(textarea);
      expect(generatePlaylist).not.toHaveBeenCalled();
    }
  });

  it("CA-1: activates example chips with Enter and Space without auto-submitting", async () => {
    const { user, generatePlaylist } = renderComposer();
    const textarea = getTextarea("en");
    const focusChipItem = getExampleAt(1);
    const sunsetChipItem = getExampleAt(2);

    const focusChip = getChipButton("en", focusChipItem);
    focusChip.focus();
    await user.keyboard("{Enter}");

    expect(textarea.value).toBe(translate("en", focusChipItem.promptKey));
    expect(document.activeElement).toBe(textarea);
    expect(generatePlaylist).not.toHaveBeenCalled();

    const sunsetChip = getChipButton("en", sunsetChipItem);
    sunsetChip.focus();
    await user.keyboard(" ");

    expect(textarea.value).toBe(translate("en", sunsetChipItem.promptKey));
    expect(document.activeElement).toBe(textarea);
    expect(generatePlaylist).not.toHaveBeenCalled();
  });

  it("CA-1: clears prior inline validation and API errors when an example chip is selected", async () => {
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    const textarea = getTextarea("en");
    const tooShortMessage = translate("en", "composer.tooShortError", {
      min: PROMPT_MIN_LENGTH,
    });

    await user.click(getSubmitButton("en"));
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(tooShortMessage);

    const firstChip = getExampleAt(0);
    await user.click(getChipButton("en", firstChip));

    expect(textarea.value).toBe(translate("en", firstChip.promptKey));
    expect(document.activeElement).toBe(textarea);
    expect(textarea.getAttribute("aria-invalid")).not.toBe("true");
    expect(screen.queryByText(tooShortMessage)).toBeNull();

    generatePlaylist.mockRejectedValueOnce(
      new FeltlistApiError({
        code: "LLM_UNAVAILABLE",
        message: "Upstream unavailable",
        status: 503,
      }),
    );

    await user.click(getSubmitButton("en"));
    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("error");
      expect(screen.getByRole("alert").textContent).toContain(
        dictionaries.en.composer.errors.llmUnavailable,
      );
    });

    const secondChip = getExampleAt(1);
    await user.click(getChipButton("en", secondChip));

    expect(textarea.value).toBe(translate("en", secondChip.promptKey));
    expect(document.activeElement).toBe(textarea);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(getPlaylistState()?.error).toBeNull();
  });

  it("CA-1: updates labels and example chips on en -> es -> en without clearing the user prompt", async () => {
    const { user } = renderComposer({ withLocaleControls: true });
    const customPrompt = "Warm electric piano grooves for an evening bike ride";

    const enTextarea = getTextarea("en");
    await user.click(enTextarea);
    await user.paste(customPrompt);

    expect(screen.getByText(dictionaries.en.composer.examplesLabel)).toBeDefined();
    expect(
      screen.getByText(translate("en", "composer.hint", { min: PROMPT_MIN_LENGTH })),
    ).toBeDefined();
    for (const item of EXAMPLE_PROMPTS) {
      expect(getChipButton("en", item)).toBeDefined();
    }

    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));

    expect(document.documentElement.lang).toBe("es");
    const esTextarea = getTextarea("es");
    expect(esTextarea.value).toBe(customPrompt);
    expect(getSubmitButton("es")).toBeDefined();
    expect(screen.getByText(dictionaries.es.composer.examplesLabel)).toBeDefined();
    expect(
      screen.getByText(translate("es", "composer.hint", { min: PROMPT_MIN_LENGTH })),
    ).toBeDefined();
    for (const item of EXAMPLE_PROMPTS) {
      expect(getChipButton("es", item)).toBeDefined();
    }

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));

    expect(document.documentElement.lang).toBe("en");
    expect(getTextarea("en").value).toBe(customPrompt);
    expect(getSubmitButton("en")).toBeDefined();
    expect(screen.getByText(dictionaries.en.composer.examplesLabel)).toBeDefined();
    for (const item of EXAMPLE_PROMPTS) {
      expect(getChipButton("en", item)).toBeDefined();
    }
  });

  it("CA-2: starts in a clean idle state with no validation error, no aria-invalid, and no HTML maxLength", () => {
    renderComposer();
    const textarea = getTextarea("en");

    expect(textarea.value).toBe("");
    expect(textarea.getAttribute("aria-invalid")).not.toBe("true");
    expect(textarea.hasAttribute("maxlength")).toBe(false);
    expect(textarea.name).toBe("prompt");
    expect(textarea.getAttribute("autocomplete")).toBe("off");
    expect(
      screen.getByText(translate("en", "composer.charCount", { count: 0, max: PROMPT_MAX_LENGTH })),
    ).toBeDefined();
    expect(
      screen.getByText(translate("en", "composer.hint", { min: PROMPT_MIN_LENGTH })),
    ).toBeDefined();
    expect(
      screen.queryByText(translate("en", "composer.tooShortError", { min: PROMPT_MIN_LENGTH })),
    ).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["empty string", ""],
    ["whitespace only", "   \n\t  "],
    ["two ASCII characters", "hi"],
    ["two ASCII characters with surrounding spaces", "  hi  "],
  ])(
    "CA-2: blocks %s submission with accessible inline guidance and no API call",
    async (_label, value) => {
      const { user, generatePlaylist } = renderComposer();
      const textarea = getTextarea("en");
      const tooShortMessage = translate("en", "composer.tooShortError", {
        min: PROMPT_MIN_LENGTH,
      });

      if (value) {
        await user.click(textarea);
        await user.paste(value);
      }

      await user.click(getSubmitButton("en"));

      expect(generatePlaylist).not.toHaveBeenCalled();
      expect(textarea.getAttribute("aria-invalid")).toBe("true");
      expect(getDescribedByText(textarea)).toContain(tooShortMessage);
    },
  );

  it("CA-2: shows live error and overflow count when pasting over 1000 code points without truncating and blocks submit", async () => {
    const { user, generatePlaylist } = renderComposer();
    const textarea = getTextarea("en");
    const overLimitPrompt = "a".repeat(PROMPT_MAX_LENGTH + 5);
    const tooLongMessage = translate("en", "composer.tooLongError", {
      overflow: 5,
      max: PROMPT_MAX_LENGTH,
    });

    await user.click(textarea);
    await user.paste(overLimitPrompt);

    expect(textarea.value).toBe(overLimitPrompt);
    expect(textarea.hasAttribute("maxlength")).toBe(false);
    expect(
      screen.getByText(
        translate("en", "composer.charCount", {
          count: PROMPT_MAX_LENGTH + 5,
          max: PROMPT_MAX_LENGTH,
        }),
      ),
    ).toBeDefined();
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(tooLongMessage);

    await user.click(getSubmitButton("en"));
    await user.click(textarea);
    await user.keyboard("{Enter}");

    expect(generatePlaylist).not.toHaveBeenCalled();
  });

  it("CA-2: counts non-BMP emojis by Unicode code points, accepts 3 emojis, and flags 1001 emojis with overflow 1", async () => {
    const playlist = createPlaylistFixture({ title: "Emoji Energy", trackCount: 5 });
    const { user, generatePlaylist } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(playlist);

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("🎧🎵🔥");

    expect(
      screen.getByText(translate("en", "composer.charCount", { count: 3, max: PROMPT_MAX_LENGTH })),
    ).toBeDefined();
    expect(textarea.getAttribute("aria-invalid")).not.toBe("true");

    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(generatePlaylist).toHaveBeenCalledTimes(1);
    });
    expect(generatePlaylist.mock.calls[0]?.[0]).toEqual({ prompt: "🎧🎵🔥" });

    const tooManyEmojis = `  ${"🎧".repeat(PROMPT_MAX_LENGTH + 1)}  `;
    await user.clear(textarea);
    await user.paste(tooManyEmojis);

    expect(textarea.value).toBe(tooManyEmojis);
    expect(
      screen.getByText(
        translate("en", "composer.charCount", {
          count: PROMPT_MAX_LENGTH + 1,
          max: PROMPT_MAX_LENGTH,
        }),
      ),
    ).toBeDefined();
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(
      translate("en", "composer.tooLongError", {
        overflow: 1,
        max: PROMPT_MAX_LENGTH,
      }),
    );

    await user.click(getSubmitButton("en"));
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
  });

  it("CA-2: clears too-short and too-long validation errors immediately once length returns to valid range", async () => {
    const { user } = renderComposer();
    const textarea = getTextarea("en");
    const tooShortMessage = translate("en", "composer.tooShortError", {
      min: PROMPT_MIN_LENGTH,
    });
    const tooLongMessage = translate("en", "composer.tooLongError", {
      overflow: 2,
      max: PROMPT_MAX_LENGTH,
    });

    await user.click(textarea);
    await user.paste("hi");
    await user.click(getSubmitButton("en"));
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(tooShortMessage);

    await user.type(textarea, "!");
    expect(textarea.getAttribute("aria-invalid")).not.toBe("true");
    expect(screen.queryByText(tooShortMessage)).toBeNull();

    await user.clear(textarea);
    await user.paste("x".repeat(PROMPT_MAX_LENGTH + 2));
    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(tooLongMessage);

    await user.clear(textarea);
    await user.paste("x".repeat(PROMPT_MAX_LENGTH));
    expect(textarea.getAttribute("aria-invalid")).not.toBe("true");
    expect(screen.queryByText(tooLongMessage)).toBeNull();
    expect(
      screen.getByText(
        translate("en", "composer.charCount", {
          count: PROMPT_MAX_LENGTH,
          max: PROMPT_MAX_LENGTH,
        }),
      ),
    ).toBeDefined();
  });

  it("CA-3: submits trimmed prompt via GlassActionButton, enters loading blocking duplicates and chips, and announces readySummary on success", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture({ title: "Morning Stride", trackCount: 12 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const textarea = getTextarea("en");
    const rawPrompt = "   30 minutes of upbeat indie rock   ";
    await user.click(textarea);
    await user.paste(rawPrompt);

    await user.click(getSubmitButton("en"));

    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(generatePlaylist.mock.calls[0]?.[0]).toEqual({
      prompt: "30 minutes of upbeat indie rock",
    });
    expect(generatePlaylist.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);

    const loadingButton = getSubmitButton("en", true);
    expect(loadingButton.getAttribute("aria-busy")).toBe("true");
    expect(getPlaylistState()?.status).toBe("loading");

    // Duplicate submissions and example chips are blocked while in flight.
    await user.click(loadingButton);
    await user.click(textarea);
    await user.keyboard("{Enter}");
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    for (const item of EXAMPLE_PROMPTS) {
      const chip = getChipButton("en", item);
      expect(chip.disabled || chip.getAttribute("aria-disabled") === "true").toBe(true);
    }

    await user.click(getChipButton("en", getExampleAt(0)));
    expect(textarea.value).toBe(rawPrompt);

    deferred.resolve(playlist);

    const summary = translate("en", "composer.readySummary", {
      title: playlist.title,
      count: playlist.trackCount,
    });
    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(screen.getByRole("status").textContent).toContain(summary);
    });

    await user.type(textarea, " for running");
    expect(textarea.value).toContain("for running");
    expect(screen.getByRole("status").textContent).toContain(summary);

    expect(getPlaylistState()?.playlist).toEqual(playlist);
    expect(getPlaylistState()?.lastPrompt).toBe("30 minutes of upbeat indie rock");
    expect(getSubmitButton("en").getAttribute("aria-busy")).not.toBe("true");
  });

  it("CA-3: announces readySummary for partial fulfillment responses and preserves fulfillment and attribution metadata", async () => {
    const partialPlaylist = createPlaylistFixture({
      title: "Coastal Drift",
      trackCount: 8,
      fulfillment: {
        status: "partial",
        reason: "insufficient_tracks",
        missingTracks: 2,
        missingDurationSec: 360,
        durationDeltaSec: -360,
        durationWithinTolerance: false,
      },
    });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(partialPlaylist);

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("dreamy synthwave for a coastal sunset drive");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(screen.getByRole("status").textContent).toContain(
        translate("en", "composer.readySummary", {
          title: partialPlaylist.title,
          count: partialPlaylist.trackCount,
        }),
      );
    });

    expect(getPlaylistState()?.playlist?.fulfillment).toEqual(partialPlaylist.fulfillment);
    expect(getPlaylistState()?.playlist?.attribution).toEqual(partialPlaylist.attribution);
  });

  it("CA-3: submits on Enter, Ctrl+Enter, and Meta+Enter while preserving Shift+Enter newlines and ignoring IME composition", async () => {
    const first = createPlaylistFixture({ title: "Enter Mix", trackCount: 6 });
    const second = createPlaylistFixture({ title: "Ctrl Mix", trackCount: 7 });
    const third = createPlaylistFixture({ title: "Meta Mix", trackCount: 8 });
    const { user, generatePlaylist } = renderComposer();
    generatePlaylist
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second)
      .mockResolvedValueOnce(third);

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("line one");
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    await user.paste("line two");

    expect(textarea.value).toBe("line one\nline two");
    expect(generatePlaylist).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: "Enter", isComposing: true });
    expect(generatePlaylist).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(generatePlaylist).toHaveBeenCalledTimes(1);
    });
    expect(generatePlaylist.mock.calls[0]?.[0]).toEqual({ prompt: "line one\nline two" });

    await user.clear(textarea);
    await user.paste("ctrl shortcut prompt");
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => {
      expect(generatePlaylist).toHaveBeenCalledTimes(2);
    });
    expect(generatePlaylist.mock.calls[1]?.[0]).toEqual({ prompt: "ctrl shortcut prompt" });

    await user.clear(textarea);
    await user.paste("meta shortcut prompt");
    await user.keyboard("{Meta>}{Enter}{/Meta}");
    await waitFor(() => {
      expect(generatePlaylist).toHaveBeenCalledTimes(3);
    });
    expect(generatePlaylist.mock.calls[2]?.[0]).toEqual({ prompt: "meta shortcut prompt" });
  });

  it("CA-3: preserves user prompt, exposes error in context, renders role='alert' fallback on API failure, and clears it on edit", async () => {
    const apiError = new FeltlistApiError({
      code: "LLM_UNAVAILABLE",
      message: "Service temporarily unavailable",
      status: 503,
      requestId: "req-503",
    });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockRejectedValueOnce(apiError);

    const textarea = getTextarea("en");
    const promptText = "cozy acoustic soul for a rainy afternoon";
    await user.click(textarea);
    await user.paste(promptText);
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("error");
      expect(screen.getByRole("alert").textContent).toContain(
        dictionaries.en.composer.errors.llmUnavailable,
      );
    });

    expect(textarea.value).toBe(promptText);
    expect(getPlaylistState()?.error).toBe(apiError);

    await user.type(textarea, " please");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(getPlaylistState()?.error).toBeNull();
  });

  it("CA-4: renders on Liquid Glass surfaces, forwards className, honors reduced motion, and announces Spanish validation and success", async () => {
    installReducedMotionMock(true);
    const playlist = createPlaylistFixture({ title: "Ruta Solar", trackCount: 9 });
    const { container, user, generatePlaylist } = renderComposer({
      composerProps: { className: "custom-composer" },
      defaultLocale: "es",
    });
    generatePlaylist.mockResolvedValueOnce(playlist);

    expect(container.querySelector(".custom-composer")).not.toBeNull();
    expect(container.querySelectorAll("[data-glass-mode]").length).toBeGreaterThanOrEqual(2);
    expect(getSubmitButton("es").getAttribute("data-glass-mode")).not.toBeNull();

    const textarea = getTextarea("es");
    await user.click(textarea);
    await user.paste("ab");
    await user.click(getSubmitButton("es"));

    expect(textarea.getAttribute("aria-invalid")).toBe("true");
    expect(getDescribedByText(textarea)).toContain(
      translate("es", "composer.tooShortError", { min: PROMPT_MIN_LENGTH }),
    );
    expect(generatePlaylist).not.toHaveBeenCalled();

    await user.clear(textarea);
    await user.paste("indie rock energético para correr 30 minutos");
    await user.click(getSubmitButton("es"));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(
        translate("es", "composer.readySummary", {
          title: playlist.title,
          count: playlist.trackCount,
        }),
      );
    });
  });
});

describe("PromptComposer — 010-wrapped-loading-motion", () => {
  it("CA-1: activates WrappedLoadingAura and GlassActionButton loading state during in-flight generation, blocks duplicate submits and chips, and returns to idle on success", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture({ title: "Wrapped Flow", trackCount: 10 });
    const { container, user, generatePlaylist } = renderComposer();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const aura = getAuraRoot(container);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");
    expect(queryCancelButton("en")).toBeNull();

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("High-energy synth pop for a night sprint");
    await user.click(getSubmitButton("en"));

    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("animated");
    expect(textarea.readOnly).toBe(true);

    const loadingButton = getSubmitButton("en", true);
    expect(loadingButton.getAttribute("aria-busy")).toBe("true");
    expect(loadingButton.getAttribute("data-loading")).toBe("true");
    expect(getCancelButton("en")).toBeDefined();

    // Duplicate click or Enter must not trigger another request.
    await user.click(loadingButton);
    await user.click(textarea);
    await user.keyboard("{Enter}");
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    for (const item of EXAMPLE_PROMPTS) {
      const chip = getChipButton("en", item);
      expect(chip.disabled || chip.getAttribute("aria-disabled") === "true").toBe(true);
    }

    deferred.resolve(playlist);

    await waitFor(() => {
      expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    });
    expect(queryCancelButton("en")).toBeNull();
    expect(getSubmitButton("en").getAttribute("aria-busy")).not.toBe("true");
    expect(textarea.readOnly).toBe(false);
  });

  it("CA-2: rotates bilingual progress messages in a single polite role='status' region, translates live on EN <-> ES without cancelling, and stops cleanly on success", async () => {
    vi.useFakeTimers();
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture({ title: "Midnight Pulse", trackCount: 11 });
    const { generatePlaylist } = renderComposer({
      withLocaleControls: true,
    });
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const textarea = getTextarea("en");
    fireEvent.change(textarea, {
      target: { value: "Moody electronic tracks for coding late at night" },
    });
    fireEvent.click(getSubmitButton("en"));

    const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    // Strictly a single role="status" node with aria-live="polite".
    const statusNodes = screen.getAllByRole("status");
    expect(statusNodes).toHaveLength(1);
    const statusRegion = statusNodes[0]!;
    expect(statusRegion.getAttribute("aria-live")).toBe("polite");

    expect(LOADING_PROGRESS_STEPS).toHaveLength(4);
    expect(statusRegion.textContent).toBe(dictionaries.en.composer.loadingSteps.readingMood);
    expect(getCancelButton("en")).toBeDefined();

    // Advance to step 1 in EN.
    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(statusRegion.textContent).toBe(dictionaries.en.composer.loadingSteps.matchingTracks);

    // Switch EN -> ES mid-flight without cancelling or restarting the request.
    fireEvent.click(screen.getByRole("button", { name: "Switch locale to ES" }));
    expect(signal?.aborted).toBe(false);
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(statusRegion.textContent).toBe(dictionaries.es.composer.loadingSteps.matchingTracks);
    expect(getCancelButton("es")).toBeDefined();

    // Advance to step 2 and step 3 in ES.
    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(statusRegion.textContent).toBe(dictionaries.es.composer.loadingSteps.fittingDuration);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(statusRegion.textContent).toBe(dictionaries.es.composer.loadingSteps.checkingPreviews);

    // Switch ES -> EN mid-flight and cycle back to step 0.
    fireEvent.click(screen.getByRole("button", { name: "Switch locale to EN" }));
    expect(statusRegion.textContent).toBe(dictionaries.en.composer.loadingSteps.checkingPreviews);
    expect(getCancelButton("en")).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(statusRegion.textContent).toBe(dictionaries.en.composer.loadingSteps.readingMood);

    // Resolve and verify readySummary replaces progress and timer stops.
    await act(async () => {
      deferred.resolve(playlist);
      await Promise.resolve();
    });

    const expectedSummary = translate("en", "composer.readySummary", {
      title: playlist.title,
      count: playlist.trackCount,
    });
    expect(statusRegion.textContent).toContain(expectedSummary);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 3);
    });
    expect(statusRegion.textContent).toContain(expectedSummary);
  });

  it("CA-3: clicking Cancel aborts the active signal, returns to idle with focus on textarea, preserves prompt, announces cancelledStatus, discards late responses, and restarts at step 0 on retry", async () => {
    vi.useFakeTimers();
    const firstDeferred = createDeferred<GeneratePlaylistResponse>();
    const secondDeferred = createDeferred<GeneratePlaylistResponse>();
    const secondPlaylist = createPlaylistFixture({ title: "Second Wind", trackCount: 8 });
    const { container, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist
      .mockReturnValueOnce(firstDeferred.promise)
      .mockReturnValueOnce(secondDeferred.promise);

    const aura = getAuraRoot(container);
    const textarea = getTextarea("en");
    const originalPrompt = "Warm soul grooves for cooking dinner";
    fireEvent.change(textarea, { target: { value: originalPrompt } });
    fireEvent.click(getSubmitButton("en"));

    const firstSignal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    expect(firstSignal).toBeInstanceOf(AbortSignal);
    expect(firstSignal?.aborted).toBe(false);

    // Advance to step 2 before cancelling to verify next run resets to step 0.
    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 2);
    });
    expect(screen.getByRole("status").textContent).toBe(
      dictionaries.en.composer.loadingSteps.fittingDuration,
    );

    fireEvent.click(getCancelButton("en"));

    expect(firstSignal?.aborted).toBe(true);
    expect(getPlaylistState()?.status).toBe("idle");
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(queryCancelButton("en")).toBeNull();
    expect(textarea.value).toBe(originalPrompt);
    expect(document.activeElement).toBe(textarea);
    expect(screen.getByRole("status").textContent).toBe(dictionaries.en.composer.cancelledStatus);
    expect(screen.queryByRole("alert")).toBeNull();

    // Late resolution of the cancelled request must be ignored.
    await act(async () => {
      firstDeferred.resolve(createPlaylistFixture({ title: "Stale Playlist", trackCount: 99 }));
      await Promise.resolve();
    });
    expect(getPlaylistState()?.status).toBe("idle");
    expect(getPlaylistState()?.playlist).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(dictionaries.en.composer.cancelledStatus);

    // Editing the prompt clears the cancelled notice.
    fireEvent.change(textarea, { target: { value: `${originalPrompt} with friends` } });
    expect(screen.getByRole("status").textContent?.trim()).toBe("");

    // Immediate resubmission starts cleanly from step 0.
    fireEvent.click(getSubmitButton("en"));
    expect(generatePlaylist).toHaveBeenCalledTimes(2);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(screen.getByRole("status").textContent).toBe(
      dictionaries.en.composer.loadingSteps.readingMood,
    );

    await act(async () => {
      secondDeferred.resolve(secondPlaylist);
      await Promise.resolve();
    });
    expect(getPlaylistState()?.status).toBe("success");
    expect(getPlaylistState()?.playlist).toEqual(secondPlaylist);
    expect(screen.getByRole("status").textContent).toContain(
      translate("en", "composer.readySummary", {
        title: secondPlaylist.title,
        count: secondPlaylist.trackCount,
      }),
    );
  });

  it("CA-3: pressing Escape inside the composer cancels the in-flight request, returns focus to textarea, discards late rejection, and preserves any previously loaded playlist", async () => {
    const firstPlaylist = createPlaylistFixture({ title: "Existing Mix", trackCount: 7 });
    const secondDeferred = createDeferred<GeneratePlaylistResponse>();
    const { container, user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist
      .mockResolvedValueOnce(firstPlaylist)
      .mockReturnValueOnce(secondDeferred.promise);

    const aura = getAuraRoot(container);
    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("First acoustic session");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(getPlaylistState()?.playlist).toEqual(firstPlaylist);
    });

    await user.clear(textarea);
    await user.paste("Second late-night jazz session");
    await user.click(getSubmitButton("en"));

    const secondSignal = generatePlaylist.mock.calls[1]?.[1]?.signal;
    expect(secondSignal).toBeInstanceOf(AbortSignal);
    expect(secondSignal?.aborted).toBe(false);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");

    const cancelButton = getCancelButton("en");
    cancelButton.focus();
    expect(document.activeElement).toBe(cancelButton);

    await user.keyboard("{Escape}");

    expect(secondSignal?.aborted).toBe(true);
    expect(getPlaylistState()?.status).toBe("idle");
    expect(getPlaylistState()?.playlist).toEqual(firstPlaylist);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(queryCancelButton("en")).toBeNull();
    expect(textarea.value).toBe("Second late-night jazz session");
    expect(document.activeElement).toBe(textarea);
    expect(screen.getByRole("status").textContent).toBe(dictionaries.en.composer.cancelledStatus);
    expect(screen.queryByRole("alert")).toBeNull();

    // Late rejection of the aborted request must not show an error alert.
    await act(async () => {
      secondDeferred.reject(
        new FeltlistApiError({
          code: "LLM_UNAVAILABLE",
          message: "Late upstream error",
          status: 503,
        }),
      );
      await Promise.resolve();
    });

    expect(getPlaylistState()?.status).toBe("idle");
    expect(getPlaylistState()?.error).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("CA-3: stops WrappedLoadingAura and progress rotation and hides Cancel when API fails during loading", async () => {
    vi.useFakeTimers();
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const { container, generatePlaylist } = renderComposer();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const aura = getAuraRoot(container);
    const textarea = getTextarea("en");
    const userPrompt = "Chill ambient soundscapes for reading";
    fireEvent.change(textarea, { target: { value: userPrompt } });
    fireEvent.click(getSubmitButton("en"));

    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(getCancelButton("en")).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe(
      dictionaries.en.composer.loadingSteps.readingMood,
    );

    await act(async () => {
      deferred.reject(
        new FeltlistApiError({
          code: "LLM_UNAVAILABLE",
          message: "Service temporarily unavailable",
          status: 503,
        }),
      );
      await Promise.resolve();
    });

    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(queryCancelButton("en")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      dictionaries.en.composer.errors.llmUnavailable,
    );
    expect(textarea.value).toBe(userPrompt);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 2);
    });
    expect(screen.getByRole("status").textContent?.trim()).toBe("");
  });

  it("CA-4: honors prefers-reduced-motion: reduce with data-motion-mode='reduced' while keeping progress rotation and Cancel functional", () => {
    vi.useFakeTimers();
    installReducedMotionMock(true);
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const { container, generatePlaylist } = renderComposer();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const aura = getAuraRoot(container);
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(aura.getAttribute("data-motion-mode")).toBe("reduced");

    const textarea = getTextarea("en");
    fireEvent.change(textarea, { target: { value: "Calm acoustic guitar for Sunday morning" } });
    fireEvent.click(getSubmitButton("en"));

    expect(aura.getAttribute("data-wrapped-loading")).toBe("active");
    expect(aura.getAttribute("data-motion-mode")).toBe("reduced");
    expect(screen.getByRole("status").textContent).toBe(
      dictionaries.en.composer.loadingSteps.readingMood,
    );

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(screen.getByRole("status").textContent).toBe(
      dictionaries.en.composer.loadingSteps.matchingTracks,
    );

    fireEvent.click(getCancelButton("en"));
    expect(aura.getAttribute("data-wrapped-loading")).toBe("idle");
    expect(document.activeElement).toBe(textarea);
    expect(screen.getByRole("status").textContent).toBe(dictionaries.en.composer.cancelledStatus);
  });
});

function isButtonDisabled(button: HTMLButtonElement): boolean {
  return button.disabled || button.getAttribute("aria-disabled") === "true";
}

describe("PromptComposer — 011-api-error-feedback", () => {
  it.each<{
    code: Exclude<ApiErrorCode, "ABORTED">;
    status: number | null;
    expectedEn: string;
    expectedEs: string;
    canRetry: boolean;
  }>([
    {
      code: "VALIDATION_ERROR",
      status: 400,
      expectedEn: dictionaries.en.composer.errors.validationError,
      expectedEs: dictionaries.es.composer.errors.validationError,
      canRetry: false,
    },
    {
      code: "INSUFFICIENT_TRACKS",
      status: 422,
      expectedEn: dictionaries.en.composer.errors.insufficientTracks,
      expectedEs: dictionaries.es.composer.errors.insufficientTracks,
      canRetry: false,
    },
    {
      code: "LLM_QUOTA_EXCEEDED",
      status: 429,
      expectedEn: dictionaries.en.composer.errors.llmQuotaExceeded,
      expectedEs: dictionaries.es.composer.errors.llmQuotaExceeded,
      canRetry: false,
    },
    {
      code: "CATALOG_UNAVAILABLE",
      status: 503,
      expectedEn: dictionaries.en.composer.errors.catalogUnavailable,
      expectedEs: dictionaries.es.composer.errors.catalogUnavailable,
      canRetry: true,
    },
    {
      code: "REQUEST_TIMEOUT",
      status: 504,
      expectedEn: dictionaries.en.composer.errors.requestTimeout,
      expectedEs: dictionaries.es.composer.errors.requestTimeout,
      canRetry: true,
    },
    {
      code: "NETWORK_ERROR",
      status: null,
      expectedEn: dictionaries.en.composer.errors.networkError,
      expectedEs: dictionaries.es.composer.errors.networkError,
      canRetry: true,
    },
  ])(
    "CA-1 / CA-3: renders distinct localized banner for $code, translates live on EN <-> ES, preserves prompt, and clears on edit",
    async ({ code, status, expectedEn, expectedEs, canRetry }) => {
      const apiError = new FeltlistApiError({
        code,
        message: `Technical failure: ${code}`,
        status,
      });
      const { user, generatePlaylist, getPlaylistState } = renderComposer({
        withLocaleControls: true,
      });
      generatePlaylist.mockRejectedValueOnce(apiError);

      const promptText = "Upbeat indie synth for a twilight walk";
      const textarea = getTextarea("en");
      await user.click(textarea);
      await user.paste(promptText);
      await user.click(getSubmitButton("en"));

      await waitFor(() => {
        expect(getPlaylistState()?.status).toBe("error");
        expect(screen.getByRole("alert")).toBeDefined();
      });

      const enAlert = screen.getByRole("alert");
      expect(enAlert.getAttribute("data-error-code")).toBe(code);
      expect(enAlert.textContent).toContain(expectedEn);
      expect(enAlert.querySelector("[data-retry-countdown]")).toBeNull();
      expect(textarea.value).toBe(promptText);
      expect(isButtonDisabled(getSubmitButton("en"))).toBe(false);

      const enRetry = within(enAlert).queryByRole("button", {
        name: dictionaries.en.composer.errors.retryAction,
      });
      if (canRetry) {
        expect(enRetry).not.toBeNull();
        expect(isButtonDisabled(enRetry as HTMLButtonElement)).toBe(false);
      } else {
        expect(enRetry).toBeNull();
      }

      // Live locale switch translates the alert and preserves the prompt.
      await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));
      const esAlert = screen.getByRole("alert");
      expect(esAlert.getAttribute("data-error-code")).toBe(code);
      expect(esAlert.textContent).toContain(expectedEs);
      expect(getTextarea("es").value).toBe(promptText);

      if (canRetry) {
        expect(
          within(esAlert).getByRole("button", {
            name: dictionaries.es.composer.errors.retryAction,
          }),
        ).toBeDefined();
      } else {
        expect(within(esAlert).queryByRole("button")).toBeNull();
      }

      // Editing clears the banner cleanly for errors without active cooldown.
      await user.type(getTextarea("es"), " suave");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(getPlaylistState()?.error).toBeNull();
      expect(getTextarea("es").value).toBe(`${promptText} suave`);
    },
  );

  it("returns focus to the prompt for keyboard edits when a retry fails with 422", async () => {
    const { user, generatePlaylist } = renderComposer();
    generatePlaylist
      .mockRejectedValueOnce(
        new FeltlistApiError({ code: "LLM_UNAVAILABLE", message: "Unavailable", status: 503 }),
      )
      .mockRejectedValueOnce(
        new FeltlistApiError({ code: "INSUFFICIENT_TRACKS", message: "Too few", status: 422 }),
      );

    const textarea = getTextarea("en");
    await user.type(textarea, "Soft jazz{Enter}");
    const retry = await screen.findByRole("button", {
      name: dictionaries.en.composer.errors.retryAction,
    });
    retry.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("alert").textContent).toContain(
      dictionaries.en.composer.errors.insufficientTracks,
    );
    expect(document.activeElement).toBe(textarea);
    await user.keyboard("{End} piano");
    expect(textarea.value).toBe("Soft jazz piano");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("CA-3: clicking inline Try again on a retryable error clears the banner and retries the preserved prompt", async () => {
    const playlist = createPlaylistFixture({ title: "Recovered Mix", trackCount: 6 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist
      .mockRejectedValueOnce(
        new FeltlistApiError({
          code: "CATALOG_UNAVAILABLE",
          message: "Catalog temporarily down",
          status: 503,
        }),
      )
      .mockResolvedValueOnce(playlist);

    const promptText = "Warm acoustic folk for a Sunday morning";
    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste(promptText);
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(screen.getByRole("alert").getAttribute("data-error-code")).toBe("CATALOG_UNAVAILABLE");
    });

    const retryButton = within(screen.getByRole("alert")).getByRole("button", {
      name: dictionaries.en.composer.errors.retryAction,
    });
    await user.click(retryButton);

    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(screen.queryByRole("alert")).toBeNull();
    });

    expect(generatePlaylist).toHaveBeenCalledTimes(2);
    expect(generatePlaylist.mock.calls[1]?.[0]).toEqual({ prompt: promptText });
    expect(screen.getByRole("status").textContent).toContain(
      translate("en", "composer.readySummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
  });

  it("CA-2 / CA-3: enforces 429 RATE_LIMITED Retry-After countdown, blocks Generate/Try again/Enter while allowing prompt edits and live locale switches, then re-enables at 0", async () => {
    vi.useFakeTimers();
    const playlist = createPlaylistFixture({ title: "After Cooldown", trackCount: 10 });
    const { generatePlaylist, getPlaylistState } = renderComposer({
      withLocaleControls: true,
    });
    generatePlaylist
      .mockRejectedValueOnce(
        new FeltlistApiError({
          code: "RATE_LIMITED",
          message: "Rate limit exceeded",
          status: 429,
          retryAfterSeconds: 3,
        }),
      )
      .mockResolvedValueOnce(playlist);

    const textarea = getTextarea("en");
    const initialPrompt = "Electronic pulse for a night bike ride";
    fireEvent.change(textarea, { target: { value: initialPrompt } });
    fireEvent.click(getSubmitButton("en"));

    await act(async () => {
      await Promise.resolve();
    });

    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(getPlaylistState()?.status).toBe("error");

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(alert.textContent).toContain(dictionaries.en.composer.errors.rateLimited);

    const countdown3 = alert.querySelector("[data-retry-countdown]");
    expect(countdown3?.getAttribute("data-retry-countdown")).toBe("3");
    expect(countdown3?.getAttribute("aria-live")).toBe("off");
    expect(countdown3?.textContent).toContain(
      translate("en", "composer.errors.retryCountdown", { seconds: 3 }),
    );

    // Submit button, Try again button, and keyboard submit shortcuts are locked.
    const lockedSubmit = getSubmitButton("en");
    const lockedRetry = within(alert).getByRole("button", {
      name: dictionaries.en.composer.errors.retryAction,
    }) as HTMLButtonElement;
    expect(isButtonDisabled(lockedSubmit)).toBe(true);
    expect(isButtonDisabled(lockedRetry)).toBe(true);

    fireEvent.click(lockedSubmit);
    fireEvent.click(lockedRetry);
    fireEvent.keyDown(textarea, { key: "Enter" });
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(textarea, { key: "Enter", metaKey: true });
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    // Prompt remains editable during cooldown without cancelling or clearing the countdown.
    expect(textarea.readOnly).toBe(false);
    expect(textarea.disabled).toBe(false);
    const editedPrompt = `${initialPrompt}, no explicit lyrics`;
    fireEvent.change(textarea, { target: { value: editedPrompt } });
    expect(textarea.value).toBe(editedPrompt);
    expect(screen.getByRole("alert").getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(
      screen
        .getByRole("alert")
        .querySelector("[data-retry-countdown]")
        ?.getAttribute("data-retry-countdown"),
    ).toBe("3");

    // Advance 1 second: 3 -> 2.
    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });
    expect(
      screen
        .getByRole("alert")
        .querySelector("[data-retry-countdown]")
        ?.getAttribute("data-retry-countdown"),
    ).toBe("2");

    // Switch EN -> ES mid-countdown without resetting the counter or losing edits.
    fireEvent.click(screen.getByRole("button", { name: "Switch locale to ES" }));
    const esAlert = screen.getByRole("alert");
    expect(esAlert.textContent).toContain(dictionaries.es.composer.errors.rateLimited);
    const esCountdown2 = esAlert.querySelector("[data-retry-countdown]");
    expect(esCountdown2?.getAttribute("data-retry-countdown")).toBe("2");
    expect(esCountdown2?.textContent).toContain(
      translate("es", "composer.errors.retryCountdown", { seconds: 2 }),
    );
    expect(getTextarea("es").value).toBe(editedPrompt);
    expect(isButtonDisabled(getSubmitButton("es"))).toBe(true);

    // Selecting an example chip during active cooldown updates prompt without clearing cooldown.
    const secondChip = getExampleAt(1);
    fireEvent.click(getChipButton("es", secondChip));
    const chipPrompt = translate("es", secondChip.promptKey);
    expect(getTextarea("es").value).toBe(chipPrompt);
    expect(screen.getByRole("alert").getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(
      screen
        .getByRole("alert")
        .querySelector("[data-retry-countdown]")
        ?.getAttribute("data-retry-countdown"),
    ).toBe("2");

    // Advance 2 -> 1 -> 0.
    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });
    expect(
      screen
        .getByRole("alert")
        .querySelector("[data-retry-countdown]")
        ?.getAttribute("data-retry-countdown"),
    ).toBe("1");

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });

    const readyAlert = screen.getByRole("alert");
    expect(readyAlert.querySelector("[data-retry-countdown]")).toBeNull();
    expect(readyAlert.textContent).toContain(dictionaries.es.composer.errors.retryReady);

    const unlockedSubmit = getSubmitButton("es");
    const unlockedRetry = within(readyAlert).getByRole("button", {
      name: dictionaries.es.composer.errors.retryAction,
    }) as HTMLButtonElement;
    expect(isButtonDisabled(unlockedSubmit)).toBe(false);
    expect(isButtonDisabled(unlockedRetry)).toBe(false);

    // Retry immediately after reaching 0 succeeds and clears the banner.
    fireEvent.click(unlockedRetry);
    await act(async () => {
      await Promise.resolve();
    });

    expect(generatePlaylist).toHaveBeenCalledTimes(2);
    expect(generatePlaylist.mock.calls[1]?.[0]).toEqual({ prompt: chipPrompt });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      translate("es", "composer.readySummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
  });

  it("CA-3: clears a completed 429 RATE_LIMITED banner when editing after countdown reaches 0", async () => {
    vi.useFakeTimers();
    const { generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockRejectedValueOnce(
      new FeltlistApiError({
        code: "RATE_LIMITED",
        message: "Too many requests",
        status: 429,
        retryAfterSeconds: 1,
      }),
    );

    const textarea = getTextarea("en");
    fireEvent.change(textarea, { target: { value: "Soft jazz for rainy evening" } });
    fireEvent.click(getSubmitButton("en"));

    await act(async () => {
      await Promise.resolve();
    });

    expect(
      screen
        .getByRole("alert")
        .querySelector("[data-retry-countdown]")
        ?.getAttribute("data-retry-countdown"),
    ).toBe("1");

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });

    expect(screen.getByRole("alert").querySelector("[data-retry-countdown]")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      dictionaries.en.composer.errors.retryReady,
    );

    fireEvent.change(textarea, { target: { value: "Soft jazz for rainy evening, instrumental" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(getPlaylistState()?.error).toBeNull();
  });

  it.each<number | null>([null, 0])(
    "CA-2: does not start a countdown or lock submit when 429 RATE_LIMITED arrives with retryAfterSeconds=%s",
    async (retryAfterSeconds) => {
      const playlist = createPlaylistFixture({ title: "Immediate Retry", trackCount: 5 });
      const { user, generatePlaylist } = renderComposer();
      generatePlaylist
        .mockRejectedValueOnce(
          new FeltlistApiError({
            code: "RATE_LIMITED",
            message: "Too many requests",
            status: 429,
            retryAfterSeconds,
          }),
        )
        .mockResolvedValueOnce(playlist);

      const textarea = getTextarea("en");
      await user.click(textarea);
      await user.paste("Funky basslines for cooking");
      await user.click(getSubmitButton("en"));

      await waitFor(() => {
        expect(screen.getByRole("alert").getAttribute("data-error-code")).toBe("RATE_LIMITED");
      });

      const alert = screen.getByRole("alert");
      expect(alert.querySelector("[data-retry-countdown]")).toBeNull();
      expect(isButtonDisabled(getSubmitButton("en"))).toBe(false);

      const retryButton = within(alert).getByRole("button", {
        name: dictionaries.en.composer.errors.retryAction,
      }) as HTMLButtonElement;
      expect(isButtonDisabled(retryButton)).toBe(false);

      await user.click(retryButton);
      await waitFor(() => {
        expect(screen.queryByRole("alert")).toBeNull();
      });
      expect(generatePlaylist).toHaveBeenCalledTimes(2);
    },
  );

  it("CA-4: keeps error banner, countdown, and retry functional under prefers-reduced-motion: reduce", async () => {
    vi.useFakeTimers();
    installReducedMotionMock(true);
    const { generatePlaylist } = renderComposer();
    generatePlaylist.mockRejectedValueOnce(
      new FeltlistApiError({
        code: "RATE_LIMITED",
        message: "Rate limited",
        status: 429,
        retryAfterSeconds: 2,
      }),
    );

    const textarea = getTextarea("en");
    fireEvent.change(textarea, { target: { value: "Calm piano for reading at dusk" } });
    fireEvent.click(getSubmitButton("en"));

    await act(async () => {
      await Promise.resolve();
    });

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(
      alert.querySelector("[data-retry-countdown]")?.getAttribute("data-retry-countdown"),
    ).toBe("2");
    expect(isButtonDisabled(getSubmitButton("en"))).toBe(true);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 2);
    });

    expect(screen.getByRole("alert").querySelector("[data-retry-countdown]")).toBeNull();
    expect(isButtonDisabled(getSubmitButton("en"))).toBe(false);
  });
});

function getReopenButton(locale: Locale = "en"): HTMLButtonElement {
  return screen.getByRole("button", {
    name: new RegExp(dictionaries[locale].composer.reopenLabel, "i"),
  }) as HTMLButtonElement;
}

function queryReopenButton(locale: Locale = "en"): HTMLButtonElement | null {
  return screen.queryByRole("button", {
    name: new RegExp(dictionaries[locale].composer.reopenLabel, "i"),
  }) as HTMLButtonElement | null;
}

describe("PromptComposer — 012-session-playlist-reopen", () => {
  it("CA-1: hides the reopen button initially and while open, persists session entry on 200 OK, shows it after closeModal(), and restores closed after remount", async () => {
    const playlist = createPlaylistFixture({ title: "Morning Stride", trackCount: 12 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(playlist);

    expect(getPlaylistState()?.hasSavedPlaylist).toBe(false);
    expect(getPlaylistState()?.isModalOpen).toBe(false);
    expect(queryReopenButton("en")).toBeNull();

    const textarea = getTextarea("en");
    const rawPrompt = "  30 minutes of upbeat indie rock for a morning run  ";
    await user.click(textarea);
    await user.paste(rawPrompt);
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });

    expect(getPlaylistState()?.hasSavedPlaylist).toBe(true);
    expect(queryReopenButton("en")).toBeNull();

    const rawStored = window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY);
    expect(rawStored).not.toBeNull();
    expect(JSON.parse(rawStored as string)).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "30 minutes of upbeat indie rock for a morning run",
      playlist,
    });

    act(() => {
      getPlaylistState()?.closeModal();
    });

    expect(getPlaylistState()?.isModalOpen).toBe(false);
    expect(getPlaylistState()?.hasSavedPlaylist).toBe(true);
    expect(getPlaylistState()?.playlist).toEqual(playlist);
    expect(getPlaylistState()?.lastPrompt).toBe(
      "30 minutes of upbeat indie rock for a morning run",
    );

    const reopenButton = getReopenButton("en");
    expect(reopenButton.disabled).toBe(false);
    expect(reopenButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );

    // Simulate a same-tab reload by unmounting and remounting with a fresh provider & client.
    cleanup();
    const remounted = renderComposer();

    expect(remounted.generatePlaylist).not.toHaveBeenCalled();
    expect(remounted.getPlaylistState()?.status).toBe("idle");
    expect(remounted.getPlaylistState()?.hasSavedPlaylist).toBe(true);
    expect(remounted.getPlaylistState()?.isModalOpen).toBe(false);
    expect(remounted.getPlaylistState()?.playlist).toEqual(playlist);

    const restoredButton = getReopenButton("en");
    expect(restoredButton.disabled).toBe(false);
    expect(restoredButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
  });

  it("CA-2: reopens saved playlist on click, Enter, and Space with zero extra API calls, hides while open, and translates live on EN <-> ES", async () => {
    const playlist = createPlaylistFixture({ title: "Coastal Echo", trackCount: 9 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer({
      withLocaleControls: true,
    });
    generatePlaylist.mockResolvedValueOnce(playlist);

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("Dreamy synthwave for a coastal sunset drive");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    act(() => {
      getPlaylistState()?.closeModal();
    });

    expect(screen.getByRole("status").textContent).toBe("");
    const enButton = getReopenButton("en");
    expect(enButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );

    // Live locale toggle EN -> ES -> EN updates label and summary without losing saved playlist.
    await user.click(screen.getByRole("button", { name: "Switch locale to ES" }));
    const esButton = getReopenButton("es");
    expect(esButton.textContent).toContain(
      translate("es", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
    expect(getPlaylistState()?.playlist).toEqual(playlist);

    await user.click(screen.getByRole("button", { name: "Switch locale to EN" }));
    const backToEnButton = getReopenButton("en");
    expect(backToEnButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );

    // Activate by click.
    await user.click(backToEnButton);
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    expect(screen.getByRole("status").textContent).toBe(
      translate("en", "composer.readySummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
    expect(queryReopenButton("en")).toBeNull();
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    // Activate by Enter.
    act(() => {
      getPlaylistState()?.closeModal();
    });
    const buttonForEnter = getReopenButton("en");
    buttonForEnter.focus();
    await user.keyboard("{Enter}");
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    expect(queryReopenButton("en")).toBeNull();
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    // Activate by Space.
    act(() => {
      getPlaylistState()?.closeModal();
    });
    const buttonForSpace = getReopenButton("en");
    buttonForSpace.focus();
    await user.keyboard(" ");
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    expect(queryReopenButton("en")).toBeNull();
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
  });

  it("CA-3: disables reopen button while loading, preserves previous playlist on error or cancel, and replaces it cleanly on new 200 OK", async () => {
    const firstPlaylist = createPlaylistFixture({ title: "First Mix", trackCount: 6 });
    const secondPlaylist = createPlaylistFixture({
      title: "Second Mix",
      trackCount: 11,
      fulfillment: {
        status: "partial",
        reason: "insufficient_tracks",
        missingTracks: 1,
        missingDurationSec: 180,
        durationDeltaSec: -180,
        durationWithinTolerance: false,
      },
    });
    const errorDeferred = createDeferred<GeneratePlaylistResponse>();
    const cancelDeferred = createDeferred<GeneratePlaylistResponse>();
    const replaceDeferred = createDeferred<GeneratePlaylistResponse>();

    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist
      .mockResolvedValueOnce(firstPlaylist)
      .mockReturnValueOnce(errorDeferred.promise)
      .mockReturnValueOnce(cancelDeferred.promise)
      .mockReturnValueOnce(replaceDeferred.promise);

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("First upbeat indie session");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });

    act(() => {
      getPlaylistState()?.closeModal();
    });
    expect(getReopenButton("en").textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: firstPlaylist.title,
        count: firstPlaylist.trackCount,
      }),
    );

    // Start second generation and verify reopen button is disabled while loading.
    await user.clear(textarea);
    await user.paste("Second generation that will fail");
    await user.click(getSubmitButton("en"));

    expect(getPlaylistState()?.status).toBe("loading");
    expect(getPlaylistState()?.isModalOpen).toBe(false);
    const disabledDuringErrorRun = getReopenButton("en");
    expect(isButtonDisabled(disabledDuringErrorRun)).toBe(true);
    await user.click(disabledDuringErrorRun);
    expect(getPlaylistState()?.isModalOpen).toBe(false);

    // Fail second generation: previous playlist must remain intact and reopenable.
    await act(async () => {
      errorDeferred.reject(
        new FeltlistApiError({
          code: "LLM_UNAVAILABLE",
          message: "Upstream unavailable",
          status: 503,
        }),
      );
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeDefined();
    });
    const afterErrorButton = getReopenButton("en");
    expect(isButtonDisabled(afterErrorButton)).toBe(false);
    expect(afterErrorButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: firstPlaylist.title,
        count: firstPlaylist.trackCount,
      }),
    );
    await user.click(afterErrorButton);
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    expect(getPlaylistState()?.playlist).toEqual(firstPlaylist);
    expect(generatePlaylist).toHaveBeenCalledTimes(2);

    // Start third generation and cancel: first playlist remains intact.
    act(() => {
      getPlaylistState()?.closeModal();
    });
    await user.clear(textarea);
    await user.paste("Third generation that will be cancelled");
    await user.click(getSubmitButton("en"));

    expect(isButtonDisabled(getReopenButton("en"))).toBe(true);
    await user.click(getCancelButton("en"));

    expect(getPlaylistState()?.status).toBe("idle");
    expect(getPlaylistState()?.playlist).toEqual(firstPlaylist);
    expect(isButtonDisabled(getReopenButton("en"))).toBe(false);
    expect(getReopenButton("en").textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: firstPlaylist.title,
        count: firstPlaylist.trackCount,
      }),
    );

    // Start fourth generation and resolve: replaces saved playlist in memory and sessionStorage.
    await user.clear(textarea);
    await user.paste("Fourth generation replacing cache");
    await user.click(getSubmitButton("en"));

    replaceDeferred.resolve(secondPlaylist);
    await waitFor(() => {
      expect(getPlaylistState()?.status).toBe("success");
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });
    expect(queryReopenButton("en")).toBeNull();

    act(() => {
      getPlaylistState()?.closeModal();
    });
    expect(getReopenButton("en").textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: secondPlaylist.title,
        count: secondPlaylist.trackCount,
      }),
    );
    expect(
      JSON.parse(window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY) as string),
    ).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "Fourth generation replacing cache",
      playlist: secondPlaylist,
    });
  });

  it("CA-3: reopens the saved playlist without another request during a 429 Retry-After cooldown", async () => {
    const playlist = createPlaylistFixture();
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(playlist).mockRejectedValueOnce(
      new FeltlistApiError({
        code: "RATE_LIMITED",
        message: "Too many requests",
        status: 429,
        retryAfterSeconds: 30,
      }),
    );

    const prompt = "Indie rock for a morning run";
    const textarea = getTextarea();
    await user.type(textarea, prompt);
    await user.click(getSubmitButton());
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    const stored = window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY);
    expect(stored).not.toBeNull();
    act(() => {
      getPlaylistState()?.closeModal();
    });

    await user.clear(textarea);
    await user.type(textarea, "Jazz for a quiet evening");
    await user.click(getSubmitButton());
    expect(screen.getByRole("alert").getAttribute("data-error-code")).toBe("RATE_LIMITED");
    expect(isButtonDisabled(getSubmitButton())).toBe(true);
    expect(generatePlaylist).toHaveBeenCalledTimes(2);

    const reopenButton = getReopenButton();
    expect(isButtonDisabled(reopenButton)).toBe(false);
    await user.click(reopenButton);
    expect(getPlaylistState()).toMatchObject({ isModalOpen: true, playlist, lastPrompt: prompt });
    expect(window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY)).toBe(stored);
    expect(generatePlaylist).toHaveBeenCalledTimes(2);
  });

  it("CA-4: ignores corrupt sessionStorage on startup without errors or ghost reopen button, and allows generating and reopening afterward", async () => {
    window.sessionStorage.setItem(PLAYLIST_SESSION_STORAGE_KEY, "{not-valid-json");
    const playlist = createPlaylistFixture({ title: "Fresh Start", trackCount: 5 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(playlist);

    expect(getPlaylistState()?.hasSavedPlaylist).toBe(false);
    expect(queryReopenButton("en")).toBeNull();

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("Warm jazz grooves after corrupt storage");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });

    act(() => {
      getPlaylistState()?.closeModal();
    });
    expect(getReopenButton("en").textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );
  });

  it("CA-4: falls back cleanly to in-memory reopen when sessionStorage throws SecurityError and honors prefers-reduced-motion: reduce", async () => {
    installReducedMotionMock(true);
    const securityError = new DOMException("Storage denied", "SecurityError");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw securityError;
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw securityError;
    });

    const playlist = createPlaylistFixture({ title: "Memory Only Mix", trackCount: 7 });
    const { user, generatePlaylist, getPlaylistState } = renderComposer();
    generatePlaylist.mockResolvedValueOnce(playlist);

    expect(queryReopenButton("en")).toBeNull();

    const textarea = getTextarea("en");
    await user.click(textarea);
    await user.paste("Calm ambient piano with blocked storage");
    await user.click(getSubmitButton("en"));

    await waitFor(() => {
      expect(getPlaylistState()?.isModalOpen).toBe(true);
    });

    act(() => {
      getPlaylistState()?.closeModal();
    });
    const reopenButton = getReopenButton("en");
    expect(reopenButton.textContent).toContain(
      translate("en", "composer.reopenSummary", {
        title: playlist.title,
        count: playlist.trackCount,
      }),
    );

    await user.click(reopenButton);
    expect(getPlaylistState()?.isModalOpen).toBe(true);
    expect(getPlaylistState()?.playlist).toEqual(playlist);
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
  });
});
