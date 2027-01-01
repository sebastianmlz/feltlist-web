import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  FeltlistApiClient,
  GeneratePlaylistResponse,
  PlaylistFulfillment,
  PlaylistTrack,
} from "@/lib/api";
import { resetGlassCapabilitiesCache } from "@/lib/glass/capabilities";
import { DEFAULT_LOCALE, LanguageProvider, dictionaries, translate, useI18n } from "@/lib/i18n";

import { PlaylistModal, type PlaylistModalProps } from "./playlist-modal";
import { PlaylistProvider, usePlaylist, type PlaylistContextValue } from "./playlist-provider";
import { writeStoredSessionPlaylist } from "./playlist-session-storage";
import { PromptComposer } from "./prompt-composer";

let mockedPlaylistOverride: PlaylistContextValue | null = null;

vi.mock("./playlist-provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./playlist-provider")>();
  return {
    ...actual,
    usePlaylist: () => {
      const actualValue = actual.usePlaylist();
      return mockedPlaylistOverride ?? actualValue;
    },
  };
});

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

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
  const defaultTracks: GeneratePlaylistResponse["tracks"] = [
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
    {
      isrc: "USRC17607840",
      deezerTrackId: "3135557",
      title: "Harbor Glow",
      artist: "Coastline Echo",
      album: "Night Ferry",
      durationSec: 195,
      explicit: false,
      popularityRank: 310000,
      coverUrl: "https://cdn.example.com/track-2.jpg",
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/3135557",
      reason: "Warm synth pulse for cooling down",
    },
  ];
  const tracks = overrides.tracks ?? defaultTracks;

  return {
    title: "Morning Stride",
    moodSummary: "Upbeat indie rock paced for a brisk 30-minute run.",
    coverCollageUrls: ["https://cdn.example.com/cover-1.jpg"],
    totalDurationSec: tracks.reduce((sum, track) => sum + track.durationSec, 0),
    trackCount: tracks.length,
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
      resolvedCount: tracks.length,
      fallbackUsedCount: tracks.filter((track) => track.previewSource === "itunes").length,
      latencyMs: 1240,
    },
    tracks,
    ...overrides,
  };
}

function createMockClient() {
  const generatePlaylist = vi.fn<FeltlistApiClient["generatePlaylist"]>();
  const getHealth = vi.fn<FeltlistApiClient["getHealth"]>();
  const client: FeltlistApiClient = { generatePlaylist, getHealth };
  return { client, generatePlaylist, getHealth };
}

function createMockWebGL2Context(): WebGL2RenderingContext {
  const base: Record<string | symbol, unknown> = {
    canvas: null,
    getExtension: vi.fn((name: string) => {
      if (name === "WEBGL_lose_context") {
        return { loseContext: vi.fn(), restoreContext: vi.fn() };
      }
      return null;
    }),
    isContextLost: vi.fn(() => false),
    createShader: vi.fn(() => ({})),
    createProgram: vi.fn(() => ({})),
    createBuffer: vi.fn(() => ({})),
    createVertexArray: vi.fn(() => ({})),
    createTexture: vi.fn(() => ({})),
    createFramebuffer: vi.fn(() => ({})),
    getShaderParameter: vi.fn(() => true),
    getProgramParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ""),
    getProgramInfoLog: vi.fn(() => ""),
    getAttribLocation: vi.fn(() => 0),
    getUniformLocation: vi.fn(() => ({})),
    getError: vi.fn(() => 0),
    getParameter: vi.fn(() => 0),
  };

  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) {
        return target[prop];
      }
      if (typeof prop === "string" && /^[A-Z0-9_]+$/.test(prop)) {
        return 0;
      }
      const fn = vi.fn();
      target[prop] = fn;
      return fn;
    },
  }) as unknown as WebGL2RenderingContext;
}

function installMatchMediaMock(reducedMotionMatches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => {
      const isReducedMotion = query === REDUCED_MOTION_QUERY;
      return {
        matches: isReducedMotion ? reducedMotionMatches : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => true),
      } as unknown as MediaQueryList;
    }),
  });
}

function disableWebGL2Mock() {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
}

function enableWebGL2Mock() {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ) {
    if (contextId !== "webgl2") return null;
    const gl = createMockWebGL2Context();
    Object.assign(gl, { canvas: this });
    return gl;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
}

function readGlassMode(element: Element): string | null {
  return (
    element.getAttribute("data-glass-mode") ??
    element.querySelector("[data-glass-mode]")?.getAttribute("data-glass-mode") ??
    element.closest("[data-glass-mode]")?.getAttribute("data-glass-mode") ??
    null
  );
}

function resolveReferencedElements(ids: string | null): HTMLElement[] {
  if (!ids) return [];
  return ids
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id))
    .filter((element): element is HTMLElement => element !== null);
}

function getRenderedCoverSources(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("img")).map((img) => img.getAttribute("src") ?? "");
}

function createPartialFulfillment(
  overrides: Partial<PlaylistFulfillment> = {},
): PlaylistFulfillment {
  return {
    status: "partial",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: null,
    durationWithinTolerance: null,
    ...overrides,
  };
}

function resolveReferencedText(ids: string | null): string {
  return resolveReferencedElements(ids)
    .map((element) => element.textContent ?? "")
    .join(" ")
    .trim();
}

function findBackdropElement(): HTMLElement {
  const presentationNodes = screen.getAllByRole("presentation");
  const backdrop =
    presentationNodes.find((node) => !node.hasAttribute("data-base-ui-inert")) ??
    presentationNodes[0];

  if (!backdrop) {
    throw new Error("Expected dialog backdrop element with role='presentation'");
  }
  return backdrop;
}

function getReopenButton(label = dictionaries.en.composer.reopenLabel): HTMLButtonElement {
  return screen.getByRole("button", { name: new RegExp(label, "i") }) as HTMLButtonElement;
}

function expectSafeExternalLink(link: HTMLElement, expectedHref: string): void {
  expect(link.getAttribute("href")).toBe(expectedHref);
  expect(link.getAttribute("target")).toBe("_blank");
  const relTokens = (link.getAttribute("rel") ?? "").split(/\s+/).filter(Boolean);
  expect(relTokens).toContain("noopener");
  expect(relTokens).toContain("noreferrer");
}

function expectHasTabularNums(element: HTMLElement): void {
  expect(
    element.classList.contains("tabular-nums") || Boolean(element.closest(".tabular-nums")),
  ).toBe(true);
}

function expectExplicitBadge(container: HTMLElement, label: string): void {
  const badge = within(container).getByRole("img", { name: label });
  expect(badge.textContent).toBe("E");
}

function PlaylistObserver({ onUpdate }: { onUpdate: (value: PlaylistContextValue) => void }) {
  const value = usePlaylist();
  useEffect(() => {
    onUpdate(value);
  }, [onUpdate, value]);
  return null;
}

function LocaleSwitcher() {
  const { setLocale } = useI18n();
  return (
    <div>
      <button type="button" onClick={() => setLocale("en")}>
        Switch to EN
      </button>
      <button type="button" onClick={() => setLocale("es")}>
        Switch to ES
      </button>
    </div>
  );
}

interface HarnessOptions {
  modalProps?: PlaylistModalProps;
  withComposer?: boolean;
}

function renderPlaylistModal(options: HarnessOptions = {}) {
  const user = userEvent.setup();
  const { client, generatePlaylist, getHealth } = createMockClient();
  let latestState: PlaylistContextValue | null = null;
  const handleUpdate = (value: PlaylistContextValue) => {
    latestState = value;
  };

  const renderTree = (modalProps?: PlaylistModalProps) => (
    <LanguageProvider defaultLocale={DEFAULT_LOCALE}>
      <PlaylistProvider client={client}>
        <PlaylistObserver onUpdate={handleUpdate} />
        {options.withComposer && <PromptComposer />}
        <PlaylistModal {...modalProps} />
      </PlaylistProvider>
    </LanguageProvider>
  );

  const rendered = render(renderTree(options.modalProps));

  return {
    ...rendered,
    rerenderModal: (modalProps?: PlaylistModalProps) => rendered.rerender(renderTree(modalProps)),
    user,
    client,
    generatePlaylist,
    getHealth,
    getPlaylistState: () => {
      if (!latestState) {
        throw new Error("Expected PlaylistObserver to capture playlist state");
      }
      return latestState;
    },
  };
}

function clearStorage(): void {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Ignore when storage access is unavailable.
  }
}

let originalMatchMediaDescriptor: PropertyDescriptor | undefined;

beforeEach(() => {
  mockedPlaylistOverride = null;
  originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  document.documentElement.lang = DEFAULT_LOCALE;
  clearStorage();
  resetGlassCapabilitiesCache();
  installMatchMediaMock(false);
  disableWebGL2Mock();
});

afterEach(() => {
  mockedPlaylistOverride = null;
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetGlassCapabilitiesCache();
  if (originalMatchMediaDescriptor) {
    Object.defineProperty(window, "matchMedia", originalMatchMediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
  document.documentElement.lang = DEFAULT_LOCALE;
  clearStorage();
});

describe("PlaylistModal", () => {
  it.each(["button", "escape", "backdrop"])(
    "stops a pending preview on %s dismissal and reopens idle",
    async (method) => {
      const pending = createDeferred<void>();
      const pause = vi.fn();
      const removeAttribute = vi.fn();
      vi.stubGlobal(
        "Audio",
        class extends EventTarget {
          play = () => pending.promise;
          pause = pause;
          removeAttribute = removeAttribute;
          load = vi.fn();
        },
      );
      const { user, generatePlaylist } = renderPlaylistModal({ withComposer: true });
      generatePlaylist.mockResolvedValueOnce(createPlaylistFixture());
      await user.click(screen.getByRole("textbox", { name: dictionaries.en.composer.inputLabel }));
      await user.paste("A bright playlist for a morning run");
      await user.click(screen.getByRole("button", { name: dictionaries.en.composer.submitLabel }));
      await user.click(
        await screen.findByRole("button", { name: /Play 30-second preview of Sunlit Pace/ }),
      );
      const player = { name: dictionaries.en.modal.playerRegionLabel };
      expect(within(screen.getByRole("region", player)).getByRole("status").textContent).toContain(
        "Loading",
      );
      if (method === "escape") await user.keyboard("{Escape}");
      else
        await user.click(
          method === "button"
            ? screen.getByRole("button", { name: dictionaries.en.modal.closeLabel })
            : findBackdropElement(),
        );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(pause).toHaveBeenCalledOnce();
      expect(removeAttribute).toHaveBeenCalledWith("src");
      await user.click(getReopenButton());
      await screen.findByRole("dialog");
      await act(async () => pending.resolve());
      expect(screen.queryByRole("region", player)).toBeNull();
      expect(generatePlaylist).toHaveBeenCalledOnce();
    },
  );

  it("CA-1: renders no dialog in idle or loading state and keeps Escape cancelling in PromptComposer", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const { user, generatePlaylist, getPlaylistState } = renderPlaylistModal({
      withComposer: true,
    });
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    expect(getPlaylistState().status).toBe("idle");
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();

    const textarea = screen.getByRole("textbox", {
      name: dictionaries.en.composer.inputLabel,
    });
    await user.click(textarea);
    await user.paste("30 minutes of upbeat indie rock for a morning run");
    await user.click(screen.getByRole("button", { name: dictionaries.en.composer.submitLabel }));

    expect(getPlaylistState().status).toBe("loading");
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();

    const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    await user.keyboard("{Escape}");

    expect(signal?.aborted).toBe(true);
    expect(getPlaylistState().status).toBe("idle");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      dictionaries.en.composer.cancelledStatus,
    );
  });

  it("CA-1: opens automatically on 200 OK showing title, moodSummary, track count, and tracks", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture();
    const { user, generatePlaylist, getPlaylistState } = renderPlaylistModal({
      withComposer: true,
    });
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const textarea = screen.getByRole("textbox", {
      name: dictionaries.en.composer.inputLabel,
    });
    await user.click(textarea);
    await user.paste("30 minutes of upbeat indie rock for a morning run");
    await user.click(screen.getByRole("button", { name: dictionaries.en.composer.submitLabel }));

    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => {
      deferred.resolve(playlist);
      await deferred.promise;
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    expect(getPlaylistState().isModalOpen).toBe(true);
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(readGlassMode(dialog)).toBe("fallback");

    const headerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });

    // CA-1: default PlaylistHeader renders collage, title, summary, metrics, duration, and chips.
    const collage = within(headerRegion).getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
    });
    expect(getRenderedCoverSources(collage)).toEqual(playlist.coverCollageUrls);

    const duration = within(headerRegion).getByText("6:45");
    expect(
      duration.classList.contains("tabular-nums") || Boolean(duration.closest(".tabular-nums")),
    ).toBe(true);

    const constraintsList = within(headerRegion).getByRole("list", {
      name: dictionaries.en.modal.header.constraintsListLabel,
    });
    expect(within(constraintsList).getByText("Target: 30 min")).toBeTruthy();
    expect(within(constraintsList).getByText("Clean only")).toBeTruthy();
    expect(within(constraintsList).getByText("Balanced mix")).toBeTruthy();

    // CA-1: title, moodSummary, and track count appear exactly once (no sr-only or body duplicate).
    const tracksCountText = translate("en", "modal.tracksCount", { count: playlist.trackCount });
    expect(within(dialog).queryAllByText(playlist.title)).toHaveLength(1);
    expect(within(dialog).queryAllByText(playlist.moodSummary)).toHaveLength(1);
    expect(within(dialog).queryAllByText(tracksCountText)).toHaveLength(1);
    expect(within(headerRegion).getByText(tracksCountText)).toBeTruthy();
    expect(within(tracklistRegion).queryByText(tracksCountText)).toBeNull();

    // CA-1: aria-labelledby and aria-describedby target the visible header title and summary.
    const visibleTitle = within(headerRegion).getByRole("heading", { name: playlist.title });
    const visibleSummary = within(headerRegion).getByText(playlist.moodSummary);
    const labelledByElements = resolveReferencedElements(dialog.getAttribute("aria-labelledby"));
    const describedByElements = resolveReferencedElements(dialog.getAttribute("aria-describedby"));
    expect(labelledByElements).toContain(visibleTitle);
    expect(describedByElements).toContain(visibleSummary);
    expect(visibleTitle.closest(".sr-only")).toBeNull();
    expect(visibleSummary.closest(".sr-only")).toBeNull();

    // CA-2: no partial fulfillment banner when fulfillment.status === "complete".
    expect(within(dialog).queryByRole("status")).toBeNull();
    expect(within(dialog).queryByText(dictionaries.en.modal.header.partialBannerTitle)).toBeNull();

    for (const track of playlist.tracks) {
      expect(within(tracklistRegion).getByText(track.title)).toBeTruthy();
      expect(within(tracklistRegion).getByText(new RegExp(track.artist))).toBeTruthy();
    }

    expect(
      within(dialog).queryByRole("region", { name: dictionaries.en.modal.playerRegionLabel }),
    ).toBeNull();
  });

  it("CA-1: closes via close button, Escape, and backdrop, preserving session playlist for zero-call reopen", async () => {
    const playlist = createPlaylistFixture();
    const { user, generatePlaylist, getPlaylistState } = renderPlaylistModal({
      withComposer: true,
    });
    generatePlaylist.mockResolvedValueOnce(playlist);

    const textarea = screen.getByRole("textbox", {
      name: dictionaries.en.composer.inputLabel,
    });
    await user.click(textarea);
    await user.paste("30 minutes of upbeat indie rock for a morning run");
    await user.click(screen.getByRole("button", { name: dictionaries.en.composer.submitLabel }));

    await screen.findByRole("dialog", { name: playlist.title });
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    // Close via close button.
    await user.click(screen.getByRole("button", { name: dictionaries.en.modal.closeLabel }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(getPlaylistState().hasSavedPlaylist).toBe(true);
    expect(getPlaylistState().playlist).toEqual(playlist);

    // Reopen with zero extra API calls, then close via Escape.
    await user.click(getReopenButton());
    const secondOpen = await screen.findByRole("dialog", { name: playlist.title });
    expect(getPlaylistState().isModalOpen).toBe(true);
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    // Clicking inside the dialog does not close it.
    await user.click(within(secondOpen).getByText(playlist.moodSummary));
    expect(getPlaylistState().isModalOpen).toBe(true);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(getPlaylistState().playlist).toEqual(playlist);

    // Reopen again with zero extra API calls, then close via backdrop click.
    await user.click(getReopenButton());
    await screen.findByRole("dialog", { name: playlist.title });
    expect(generatePlaylist).toHaveBeenCalledTimes(1);

    await user.click(findBackdropElement());
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(getPlaylistState().hasSavedPlaylist).toBe(true);
    expect(getPlaylistState().playlist).toEqual(playlist);
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
  });

  it("CA-1: renders no dialog when playlist is null even if open is attempted or isModalOpen is true", () => {
    const { generatePlaylist, getPlaylistState, unmount } = renderPlaylistModal();

    act(() => {
      getPlaylistState().openModal();
    });

    expect(getPlaylistState().playlist).toBeNull();
    expect(getPlaylistState().isModalOpen).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(generatePlaylist).not.toHaveBeenCalled();

    unmount();

    mockedPlaylistOverride = {
      status: "idle",
      playlist: null,
      lastPrompt: null,
      error: null,
      isModalOpen: true,
      hasSavedPlaylist: false,
      generate: vi.fn(async () => null),
      cancel: vi.fn(),
      clearError: vi.fn(),
      openModal: vi.fn(),
      registerReopenTrigger: vi.fn(),
      getModalFocusTarget: vi.fn(),
      closeModal: vi.fn(),
    };

    renderPlaylistModal();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("CA-1: renders localized emptyTracklist message when playlist.tracks is empty", async () => {
    const emptyPlaylist = createPlaylistFixture({
      title: "Empty Horizon",
      moodSummary: "No playable songs matched yet.",
      tracks: [],
      trackCount: 0,
      totalDurationSec: 0,
    });
    writeStoredSessionPlaylist({ prompt: "rare ambient silence", playlist: emptyPlaylist });

    const { getPlaylistState } = renderPlaylistModal();

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: emptyPlaylist.title });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    expect(within(tracklistRegion).getByText(dictionaries.en.modal.emptyTracklist)).toBeTruthy();
  });

  it("CA-1: supports renderHeader, renderTracklist, and renderFooter slots and runs onBeforeClose on close", async () => {
    const playlist = createPlaylistFixture();
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const renderHeader = vi.fn((active: GeneratePlaylistResponse) => (
      <div>Custom header for {active.title}</div>
    ));
    const renderTracklist = vi.fn((active: GeneratePlaylistResponse) => (
      <div>Custom tracklist with {active.tracks.length} items</div>
    ));
    const renderFooter = vi.fn((active: GeneratePlaylistResponse) => (
      <button type="button">Play preview of {active.tracks[0]?.title}</button>
    ));
    const onBeforeClose = vi.fn();

    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: {
        renderHeader,
        renderTracklist,
        renderFooter,
        onBeforeClose,
      },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    expect(renderHeader).toHaveBeenCalledWith(playlist);
    expect(renderTracklist).toHaveBeenCalledWith(playlist);
    expect(renderFooter).toHaveBeenCalledWith(playlist);

    const headerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    expect(within(headerRegion).getByText(`Custom header for ${playlist.title}`)).toBeTruthy();
    expect(
      within(headerRegion).queryByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeNull();
    expect(resolveReferencedText(dialog.getAttribute("aria-labelledby"))).toContain(playlist.title);
    expect(resolveReferencedText(dialog.getAttribute("aria-describedby"))).toContain(
      playlist.moodSummary,
    );

    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    expect(
      within(tracklistRegion).getByText(`Custom tracklist with ${playlist.tracks.length} items`),
    ).toBeTruthy();

    const footerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.playerRegionLabel,
    });
    expect(
      within(footerRegion).getByRole("button", { name: "Play preview of Sunlit Pace" }),
    ).toBeTruthy();

    // Clicking inside does not trigger onBeforeClose.
    await user.click(within(tracklistRegion).getByText("Custom tracklist with 2 items"));
    expect(onBeforeClose).not.toHaveBeenCalled();

    // Close button triggers onBeforeClose.
    await user.click(screen.getByRole("button", { name: dictionaries.en.modal.closeLabel }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onBeforeClose).toHaveBeenCalledTimes(1);

    // Escape triggers onBeforeClose.
    act(() => {
      getPlaylistState().openModal();
    });
    await screen.findByRole("dialog", { name: playlist.title });
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onBeforeClose).toHaveBeenCalledTimes(2);

    // Backdrop click triggers onBeforeClose.
    act(() => {
      getPlaylistState().openModal();
    });
    await screen.findByRole("dialog", { name: playlist.title });
    await user.click(findBackdropElement());
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onBeforeClose).toHaveBeenCalledTimes(3);
  });

  it("CA-2: restores focus to the re-mounted Open last playlist button after close button, Escape, and backdrop", async () => {
    const playlist = createPlaylistFixture();
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const { user, generatePlaylist } = renderPlaylistModal({ withComposer: true });

    const initialReopenButton = getReopenButton();

    // 1. Open from reopen button -> close with close button.
    await user.click(initialReopenButton);
    const firstDialog = await screen.findByRole("dialog", { name: playlist.title });
    await waitFor(() => {
      expect(firstDialog.contains(document.activeElement)).toBe(true);
    });
    expect(initialReopenButton.isConnected).toBe(false);

    await user.click(screen.getByRole("button", { name: dictionaries.en.modal.closeLabel }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const reopenAfterButtonClose = getReopenButton();
    expect(reopenAfterButtonClose).not.toBe(initialReopenButton);
    await waitFor(() => {
      expect(document.activeElement).toBe(reopenAfterButtonClose);
    });
    expect(document.activeElement).not.toBe(document.body);

    // 2. Open again -> close with Escape.
    await user.click(reopenAfterButtonClose);
    await screen.findByRole("dialog", { name: playlist.title });
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const reopenAfterEscape = getReopenButton();
    await waitFor(() => {
      expect(document.activeElement).toBe(reopenAfterEscape);
    });
    expect(document.activeElement).not.toBe(document.body);

    // 3. Open again -> close with backdrop click.
    await user.click(reopenAfterEscape);
    await screen.findByRole("dialog", { name: playlist.title });
    await user.click(findBackdropElement());
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    const reopenAfterBackdrop = getReopenButton();
    await waitFor(() => {
      expect(document.activeElement).toBe(reopenAfterBackdrop);
    });
    expect(document.activeElement).not.toBe(document.body);
    expect(generatePlaylist).not.toHaveBeenCalled();
  });

  it("CA-2: restores focus to the connected composer trigger when opened after 200 OK", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture();
    const { user, generatePlaylist } = renderPlaylistModal({ withComposer: true });
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const textarea = screen.getByRole("textbox", {
      name: dictionaries.en.composer.inputLabel,
    });
    const submitButton = screen.getByRole("button", {
      name: dictionaries.en.composer.submitLabel,
    });

    await user.click(textarea);
    await user.paste("30 minutes of upbeat indie rock for a morning run");
    await user.click(submitButton);

    await act(async () => {
      deferred.resolve(playlist);
      await deferred.promise;
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
    expect(submitButton.isConnected).toBe(true);

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(submitButton);
    });
    expect(document.activeElement).not.toBe(document.body);
  });

  it("CA-1: renders default PlaylistHeader with 4-cover collage, targetTrackCount chip, and fallback title when blank", async () => {
    const fourCovers = [
      "https://cdn.example.com/cover-1.jpg",
      "https://cdn.example.com/cover-2.jpg",
      "https://cdn.example.com/cover-3.jpg",
      "https://cdn.example.com/cover-4.jpg",
    ];
    const playlist = createPlaylistFixture({
      title: "   ",
      moodSummary: "   ",
      coverCollageUrls: fourCovers,
      totalDurationSec: 4325,
      constraintsApplied: {
        targetDurationSec: 3600,
        targetTrackCount: 12,
        allowExplicit: true,
        popularityBalance: "discovery",
        moodTags: ["indie"],
      },
    });
    writeStoredSessionPlaylist({ prompt: "hour of hidden gems", playlist });

    const { getPlaylistState } = renderPlaylistModal();
    act(() => {
      getPlaylistState().openModal();
    });

    const fallbackTitle = dictionaries.en.modal.dialogFallbackTitle;
    const dialog = await screen.findByRole("dialog", { name: fallbackTitle });
    const headerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });

    const collage = within(headerRegion).getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: fallbackTitle }),
    });
    expect(getRenderedCoverSources(collage)).toEqual(fourCovers);

    expect(within(dialog).queryAllByText(fallbackTitle)).toHaveLength(1);
    const visibleTitle = within(headerRegion).getByRole("heading", { name: fallbackTitle });
    expect(resolveReferencedElements(dialog.getAttribute("aria-labelledby"))).toContain(
      visibleTitle,
    );
    expect(visibleTitle.closest(".sr-only")).toBeNull();
    expect(resolveReferencedText(dialog.getAttribute("aria-describedby"))).toBe("");

    const duration = within(headerRegion).getByText("1:12:05");
    expect(
      duration.classList.contains("tabular-nums") || Boolean(duration.closest(".tabular-nums")),
    ).toBe(true);

    const constraintsList = within(headerRegion).getByRole("list", {
      name: dictionaries.en.modal.header.constraintsListLabel,
    });
    expect(within(constraintsList).getByText("Target: 1 h")).toBeTruthy();
    expect(within(constraintsList).getByText("Target: 12 tracks")).toBeTruthy();
    expect(within(constraintsList).queryByText("Clean only")).toBeNull();
    expect(within(constraintsList).getByText("Hidden gems")).toBeTruthy();
  });

  it("CA-2: shows non-blocking partial fulfillment banner and still lets users browse tracks and close the modal", async () => {
    const playlist = createPlaylistFixture({
      fulfillment: createPartialFulfillment({
        reason: "insufficient_tracks",
        missingTracks: 3,
      }),
    });
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const { user, getPlaylistState } = renderPlaylistModal({ withComposer: true });
    await user.click(getReopenButton());

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    const headerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });

    const banner = within(headerRegion).getByRole("status");
    expect(within(banner).getByText(dictionaries.en.modal.header.partialBannerTitle)).toBeTruthy();
    expect(
      within(banner).getByText(
        translate("en", "modal.header.partialInsufficientTracks", { count: 3 }),
      ),
    ).toBeTruthy();

    // Banner is non-blocking: tracklist remains navigable and modal still closes cleanly.
    expect(tracklistRegion.getAttribute("tabindex")).toBe("0");
    for (const track of playlist.tracks) {
      expect(within(tracklistRegion).getByText(track.title)).toBeTruthy();
    }

    await user.click(
      within(dialog).getByRole("button", { name: dictionaries.en.modal.closeLabel }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(getPlaylistState().isModalOpen).toBe(false);
  });

  it("CA-3: degrades cover collage cleanly inside PlaylistModal when coverCollageUrls is empty or images fail", async () => {
    const emptyCoverPlaylist = createPlaylistFixture({
      title: "No Covers Session",
      coverCollageUrls: [],
    });
    writeStoredSessionPlaylist({ prompt: "no covers", playlist: emptyCoverPlaylist });

    const { getPlaylistState, unmount } = renderPlaylistModal();
    act(() => {
      getPlaylistState().openModal();
    });

    const emptyDialog = await screen.findByRole("dialog", { name: emptyCoverPlaylist.title });
    const emptyHeader = within(emptyDialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    const emptyCollage = within(emptyHeader).getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: emptyCoverPlaylist.title }),
    });
    expect(getRenderedCoverSources(emptyCollage)).toEqual([]);

    unmount();

    const brokenUrls = [
      "https://cdn.example.com/ok-1.jpg",
      "https://cdn.example.com/broken-2.jpg",
      "https://cdn.example.com/ok-3.jpg",
      "https://cdn.example.com/ok-4.jpg",
    ];
    const brokenCoverPlaylist = createPlaylistFixture({
      title: "Broken Cover Session",
      coverCollageUrls: brokenUrls,
    });
    writeStoredSessionPlaylist({ prompt: "broken covers", playlist: brokenCoverPlaylist });

    const second = renderPlaylistModal();
    act(() => {
      second.getPlaylistState().openModal();
    });

    const brokenDialog = await screen.findByRole("dialog", { name: brokenCoverPlaylist.title });
    const brokenHeader = within(brokenDialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    const brokenCollage = within(brokenHeader).getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", {
        title: brokenCoverPlaylist.title,
      }),
    });
    const initialImages = Array.from(brokenCollage.querySelectorAll("img"));
    expect(initialImages).toHaveLength(4);

    fireEvent.error(initialImages[1]!);
    expect(getRenderedCoverSources(brokenCollage)).toEqual([
      brokenUrls[0],
      brokenUrls[2],
      brokenUrls[3],
    ]);

    for (const img of Array.from(brokenCollage.querySelectorAll("img"))) {
      fireEvent.error(img);
    }
    expect(getRenderedCoverSources(brokenCollage)).toEqual([]);
    expect(
      within(brokenHeader).getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", {
          title: brokenCoverPlaylist.title,
        }),
      }),
    ).toBeTruthy();
  });

  it.each([
    [0, "0 tracks", "0 canciones"],
    [1, "1 track", "1 canción"],
    [2, "2 tracks", "2 canciones"],
  ] as const)("CA-4: localizes the unique count in header for %i tracks", async (count, en, es) => {
    const playlist = createPlaylistFixture({
      tracks: createPlaylistFixture().tracks.slice(0, count),
    });
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });
    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: { renderFooter: () => <LocaleSwitcher /> },
    });
    act(() => getPlaylistState().openModal());
    const dialog = await screen.findByRole("dialog");
    const headerRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.headerRegionLabel,
    });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });

    expect(within(dialog).queryAllByText(en)).toHaveLength(1);
    expect(within(headerRegion).getByText(en)).toBeTruthy();
    expect(within(tracklistRegion).queryByText(en)).toBeNull();

    await user.click(within(dialog).getByRole("button", { name: "Switch to ES" }));

    const esHeaderRegion = within(dialog).getByRole("region", {
      name: dictionaries.es.modal.headerRegionLabel,
    });
    const esTracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.es.modal.tracklistRegionLabel,
    });
    expect(within(dialog).queryAllByText(es)).toHaveLength(1);
    expect(within(esHeaderRegion).getByText(es)).toBeTruthy();
    expect(within(esTracklistRegion).queryByText(es)).toBeNull();
  });

  it("CA-4: updates PlaylistHeader metrics, constraint chips, collage aria-label, and partial banner live on en <-> es toggle", async () => {
    const playlist = createPlaylistFixture({
      title: "Midnight Focus",
      totalDurationSec: 545,
      constraintsApplied: {
        targetDurationSec: 1800,
        targetTrackCount: 6,
        allowExplicit: false,
        popularityBalance: "discovery",
        moodTags: ["ambient"],
      },
      fulfillment: createPartialFulfillment({
        reason: "insufficient_duration",
        missingDurationSec: 300,
        durationDeltaSec: -300,
      }),
    });
    writeStoredSessionPlaylist({ prompt: "late night focus", playlist });

    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: {
        renderFooter: () => <LocaleSwitcher />,
      },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });

    // EN assertions.
    expect(within(dialog).queryAllByText("2 tracks")).toHaveLength(1);
    expect(within(dialog).getByText("9:05")).toBeTruthy();
    expect(
      within(dialog).getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText("Target: 30 min")).toBeTruthy();
    expect(within(dialog).getByText("Target: 6 tracks")).toBeTruthy();
    expect(within(dialog).getByText("Clean only")).toBeTruthy();
    expect(within(dialog).getByText("Hidden gems")).toBeTruthy();
    const enBanner = within(dialog).getByRole("status");
    expect(
      within(enBanner).getByText(dictionaries.en.modal.header.partialBannerTitle),
    ).toBeTruthy();
    expect(
      within(enBanner).getByText(
        translate("en", "modal.header.partialInsufficientDuration", { duration: "5 min" }),
      ),
    ).toBeTruthy();

    // Switch to ES.
    await user.click(within(dialog).getByRole("button", { name: "Switch to ES" }));

    expect(within(dialog).queryAllByText("2 canciones")).toHaveLength(1);
    expect(within(dialog).getByText("9:05")).toBeTruthy();
    expect(
      within(dialog).getByRole("img", {
        name: translate("es", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText("Meta: 30 min")).toBeTruthy();
    expect(within(dialog).getByText("Meta: 6 canciones")).toBeTruthy();
    expect(within(dialog).getByText("Solo limpias")).toBeTruthy();
    expect(within(dialog).getByText("Descubrimientos")).toBeTruthy();
    const esBanner = within(dialog).getByRole("status");
    expect(
      within(esBanner).getByText(dictionaries.es.modal.header.partialBannerTitle),
    ).toBeTruthy();
    expect(
      within(esBanner).getByText(
        translate("es", "modal.header.partialInsufficientDuration", { duration: "5 min" }),
      ),
    ).toBeTruthy();

    // Switch back to EN.
    await user.click(within(dialog).getByRole("button", { name: "Switch to EN" }));

    expect(within(dialog).queryAllByText("2 tracks")).toHaveLength(1);
    expect(
      within(dialog).getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText("Target: 30 min")).toBeTruthy();
    expect(within(dialog).getByText("Clean only")).toBeTruthy();
    expect(
      within(within(dialog).getByRole("status")).getByText(
        dictionaries.en.modal.header.partialBannerTitle,
      ),
    ).toBeTruthy();
  });

  it("CA-4: updates closeLabel and localized modal labels live when toggling en <-> es while open", async () => {
    const playlist = createPlaylistFixture();
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: {
        renderFooter: () => <LocaleSwitcher />,
      },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    expect(
      within(dialog).getByRole("button", { name: dictionaries.en.modal.closeLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.en.modal.headerRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.en.modal.tracklistRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.en.modal.playerRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(
        translate("en", "modal.tracksCount", { count: playlist.trackCount }),
      ),
    ).toBeTruthy();

    await user.click(within(dialog).getByRole("button", { name: "Switch to ES" }));

    expect(
      within(dialog).getByRole("button", { name: dictionaries.es.modal.closeLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.es.modal.headerRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.es.modal.tracklistRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.es.modal.playerRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(
        translate("es", "modal.tracksCount", { count: playlist.trackCount }),
      ),
    ).toBeTruthy();

    await user.click(within(dialog).getByRole("button", { name: "Switch to EN" }));

    expect(
      within(dialog).getByRole("button", { name: dictionaries.en.modal.closeLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("region", { name: dictionaries.en.modal.tracklistRegionLabel }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(
        translate("en", "modal.tracksCount", { count: playlist.trackCount }),
      ),
    ).toBeTruthy();
  });

  it("CA-4: updates emptyTracklist copy live when toggling en <-> es while open", async () => {
    const emptyPlaylist = createPlaylistFixture({
      title: "Empty Horizon",
      moodSummary: "No playable songs matched yet.",
      tracks: [],
      trackCount: 0,
      totalDurationSec: 0,
    });
    writeStoredSessionPlaylist({ prompt: "rare ambient silence", playlist: emptyPlaylist });

    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: {
        renderFooter: () => <LocaleSwitcher />,
      },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: emptyPlaylist.title });
    expect(within(dialog).getByText(dictionaries.en.modal.emptyTracklist)).toBeTruthy();

    await user.click(within(dialog).getByRole("button", { name: "Switch to ES" }));
    expect(within(dialog).getByText(dictionaries.es.modal.emptyTracklist)).toBeTruthy();
  });

  it("CA-4: respects forceFallback prop even when WebGL2 is available", async () => {
    enableWebGL2Mock();
    const playlist = createPlaylistFixture();
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const { getPlaylistState } = renderPlaylistModal({
      modalProps: { forceFallback: true },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    expect(readGlassMode(dialog)).toBe("fallback");
    expect(dialog.querySelector("canvas[data-glass-canvas='true']")).toBeNull();
  });

  it("CA-1: renders default PlaylistTracklist rows with cover, album, tabular-nums duration, explicit badge, reason, and safe external link", async () => {
    const explicitTrack: PlaylistTrack = {
      isrc: "USRC17607901",
      deezerTrackId: "4001",
      title: "Electric Stride",
      artist: "Signal Runners",
      album: "City Tempo",
      durationSec: 215,
      explicit: true,
      popularityRank: 510000,
      coverUrl: "https://cdn.example.com/electric-stride.jpg",
      previewUrl: "https://cdn.example.com/electric-stride.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/4001",
      reason: "Driving rhythm for peak momentum",
    };
    const cleanNoCoverTrack: PlaylistTrack = {
      isrc: "USRC17607902",
      deezerTrackId: "4002",
      title: "Quiet Lanterns",
      artist: "Harbor Drift",
      album: "Late Tide",
      durationSec: 184,
      explicit: false,
      popularityRank: 280000,
      coverUrl: null,
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/4002",
    };
    const playlist = createPlaylistFixture({
      tracks: [explicitTrack, cleanNoCoverTrack],
      trackCount: 2,
      totalDurationSec: explicitTrack.durationSec + cleanNoCoverTrack.durationSec,
    });
    writeStoredSessionPlaylist({ prompt: "run then wind down", playlist });

    const { getPlaylistState } = renderPlaylistModal();
    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });

    expect(
      within(dialog).queryByRole("region", { name: dictionaries.en.modal.playerRegionLabel }),
    ).toBeNull();

    const list = within(tracklistRegion).getByRole("list");
    expect(list.tagName).toBe("OL");
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);

    const firstRow = rows[0]!;
    expect(firstRow.querySelector("img")?.getAttribute("src")).toBe(explicitTrack.coverUrl);
    expect(within(firstRow).getByText(explicitTrack.title)).toBeTruthy();
    expect(within(firstRow).getByText(explicitTrack.artist)).toBeTruthy();
    expect(within(firstRow).getByText(explicitTrack.album)).toBeTruthy();
    expect(within(firstRow).getByText(explicitTrack.reason!)).toBeTruthy();
    expectHasTabularNums(within(firstRow).getByText("3:35"));
    expectExplicitBadge(firstRow, dictionaries.en.modal.tracklist.explicitLabel);
    expectSafeExternalLink(
      within(firstRow).getByRole("link", {
        name: translate("en", "modal.tracklist.openExternalAriaLabel", {
          title: explicitTrack.title,
          artist: explicitTrack.artist,
        }),
      }),
      explicitTrack.externalUrl,
    );

    const secondRow = rows[1]!;
    expect(secondRow.querySelector("img")).toBeNull();
    expect(within(secondRow).getByText(cleanNoCoverTrack.title)).toBeTruthy();
    expect(within(secondRow).getByText(cleanNoCoverTrack.artist)).toBeTruthy();
    expect(within(secondRow).getByText(cleanNoCoverTrack.album)).toBeTruthy();
    expectHasTabularNums(within(secondRow).getByText("3:04"));
    expect(
      within(secondRow).queryByRole("img", { name: dictionaries.en.modal.tracklist.explicitLabel }),
    ).toBeNull();
    expect(
      within(secondRow).getByText(dictionaries.en.modal.tracklist.noPreviewBadge),
    ).toBeTruthy();
    expectSafeExternalLink(
      within(secondRow).getByRole("link", {
        name: translate("en", "modal.tracklist.openExternalAriaLabel", {
          title: cleanNoCoverTrack.title,
          artist: cleanNoCoverTrack.artist,
        }),
      }),
      cleanNoCoverTrack.externalUrl,
    );
  });

  it("CA-2: forwards activeTrackId, isPlaying, and onToggleTrack to PlaylistTracklist and keeps no-preview tracks visible", async () => {
    const firstPlayable: PlaylistTrack = {
      isrc: "USRC17607911",
      deezerTrackId: "5001",
      title: "Sunlit Pace",
      artist: "The Runners",
      album: "Early Miles",
      durationSec: 210,
      explicit: false,
      popularityRank: 420000,
      coverUrl: "https://cdn.example.com/5001.jpg",
      previewUrl: "https://cdn.example.com/5001.mp3",
      previewSource: "itunes",
      externalUrl: "https://www.deezer.com/track/5001",
      reason: "Bright guitars and steady tempo",
    };
    const noPreviewTrack: PlaylistTrack = {
      isrc: "USRC17607912",
      deezerTrackId: "5002",
      title: "Harbor Glow",
      artist: "Coastline Echo",
      album: "Night Ferry",
      durationSec: 195,
      explicit: false,
      popularityRank: 310000,
      coverUrl: "https://cdn.example.com/5002.jpg",
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/5002",
      reason: "Warm synth pulse for cooling down",
    };
    const secondPlayable: PlaylistTrack = {
      isrc: "USRC17607913",
      deezerTrackId: "5003",
      title: "Afterglow Sprint",
      artist: "Neon Line",
      album: "Late Miles",
      durationSec: 200,
      explicit: false,
      popularityRank: 350000,
      coverUrl: "https://cdn.example.com/5003.jpg",
      previewUrl: "https://cdn.example.com/5003.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/5003",
    };
    const playlist = createPlaylistFixture({
      tracks: [firstPlayable, noPreviewTrack, secondPlayable],
      trackCount: 3,
      totalDurationSec: 605,
    });
    writeStoredSessionPlaylist({ prompt: "morning stride", playlist });

    const onToggleTrack = vi.fn<(track: PlaylistTrack) => void>();
    const { user, rerenderModal, getPlaylistState } = renderPlaylistModal({
      modalProps: {
        activeTrackId: firstPlayable.deezerTrackId,
        isPlaying: false,
        onToggleTrack,
      },
    });

    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    const tracklistRegion = within(dialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    const rows = within(within(tracklistRegion).getByRole("list")).getAllByRole("listitem");
    expect(rows).toHaveLength(3);

    const firstPlayButton = within(rows[0]!).getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: firstPlayable.title,
        artist: firstPlayable.artist,
      }),
    });
    expect(firstPlayButton.getAttribute("aria-pressed")).toBe("false");

    const thirdPlayButton = within(rows[2]!).getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: secondPlayable.title,
        artist: secondPlayable.artist,
      }),
    });
    expect(thirdPlayButton.getAttribute("aria-pressed")).toBe("false");

    expect(within(rows[1]!).getByText(noPreviewTrack.title)).toBeTruthy();
    expect(within(rows[1]!).queryByRole("button")).toBeNull();
    expect(within(rows[1]!).getByText(dictionaries.en.modal.tracklist.noPreviewBadge)).toBeTruthy();
    expect(
      within(rows[1]!).getByText(
        translate("en", "modal.tracklist.noPreviewAriaLabel", {
          title: noPreviewTrack.title,
        }),
      ),
    ).toBeTruthy();
    expectSafeExternalLink(
      within(rows[1]!).getByRole("link", {
        name: translate("en", "modal.tracklist.openExternalAriaLabel", {
          title: noPreviewTrack.title,
          artist: noPreviewTrack.artist,
        }),
      }),
      noPreviewTrack.externalUrl,
    );

    await user.click(firstPlayButton);
    expect(onToggleTrack).toHaveBeenCalledTimes(1);
    expect(onToggleTrack).toHaveBeenCalledWith(firstPlayable);

    rerenderModal({
      activeTrackId: firstPlayable.deezerTrackId,
      isPlaying: true,
      onToggleTrack,
    });

    const updatedDialog = screen.getByRole("dialog", { name: playlist.title });
    const updatedTracklistRegion = within(updatedDialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    const updatedRows = within(within(updatedTracklistRegion).getByRole("list")).getAllByRole(
      "listitem",
    );
    const firstPauseButton = within(updatedRows[0]!).getByRole("button", {
      name: translate("en", "modal.tracklist.pausePreviewLabel", {
        title: firstPlayable.title,
        artist: firstPlayable.artist,
      }),
    });
    expect(firstPauseButton.getAttribute("aria-pressed")).toBe("true");
    expect(
      within(updatedRows[2]!)
        .getByRole("button", {
          name: translate("en", "modal.tracklist.playPreviewLabel", {
            title: secondPlayable.title,
            artist: secondPlayable.artist,
          }),
        })
        .getAttribute("aria-pressed"),
    ).toBe("false");

    await user.click(firstPauseButton);
    expect(onToggleTrack).toHaveBeenCalledTimes(2);
    expect(onToggleTrack).toHaveBeenLastCalledWith(firstPlayable);
  });

  it("CA-3: renders Deezer attribution always and shows 'provided courtesy of iTunes' only when providers includes itunes", async () => {
    const deezerOnlyPlaylist = createPlaylistFixture({
      title: "Deezer Only Session",
      attribution: {
        providers: ["deezer"],
        deezer: { name: "Deezer", url: "https://www.deezer.com" },
        itunes: {
          name: "iTunes",
          notice: "provided courtesy of iTunes",
          url: "https://www.apple.com/itunes/",
        },
      },
    });
    writeStoredSessionPlaylist({ prompt: "deezer only", playlist: deezerOnlyPlaylist });

    const first = renderPlaylistModal();
    act(() => {
      first.getPlaylistState().openModal();
    });

    const deezerDialog = await screen.findByRole("dialog", { name: deezerOnlyPlaylist.title });
    const deezerTracklistRegion = within(deezerDialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    const deezerAttribution = within(deezerTracklistRegion).getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expectSafeExternalLink(
      within(deezerAttribution).getByRole("link", {
        name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
      }),
      "https://www.deezer.com",
    );
    expect(within(deezerAttribution).queryByText(/provided courtesy of iTunes/i)).toBeNull();
    expect(
      within(deezerAttribution).queryByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.en.modal.tracklist.itunesLinkAriaLabel}`,
      }),
    ).toBeNull();
    expect(
      within(deezerDialog).queryByRole("region", { name: dictionaries.en.modal.playerRegionLabel }),
    ).toBeNull();

    first.unmount();

    const mixedPlaylist = createPlaylistFixture({
      title: "Mixed Attribution Session",
      attribution: {
        providers: ["deezer", "itunes"],
        deezer: { name: "Deezer", url: "https://www.deezer.com" },
        itunes: {
          name: "iTunes",
          notice: "provided courtesy of iTunes",
          url: "https://www.apple.com/itunes/",
        },
      },
    });
    writeStoredSessionPlaylist({ prompt: "mixed providers", playlist: mixedPlaylist });

    const second = renderPlaylistModal({
      modalProps: { renderFooter: () => <LocaleSwitcher /> },
    });
    act(() => {
      second.getPlaylistState().openModal();
    });

    const mixedDialog = await screen.findByRole("dialog", { name: mixedPlaylist.title });
    const mixedTracklistRegion = within(mixedDialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    const enAttribution = within(mixedTracklistRegion).getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expectSafeExternalLink(
      within(enAttribution).getByRole("link", {
        name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
      }),
      "https://www.deezer.com",
    );
    expect(within(enAttribution).getByText("provided courtesy of iTunes")).toBeTruthy();
    expectSafeExternalLink(
      within(enAttribution).getByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.en.modal.tracklist.itunesLinkAriaLabel}`,
      }),
      "https://www.apple.com/itunes/",
    );

    await second.user.click(within(mixedDialog).getByRole("button", { name: "Switch to ES" }));

    const esTracklistRegion = within(mixedDialog).getByRole("region", {
      name: dictionaries.es.modal.tracklistRegionLabel,
    });
    const esAttribution = within(esTracklistRegion).getByRole("contentinfo", {
      name: dictionaries.es.modal.tracklist.attributionRegionLabel,
    });
    expect(
      within(esAttribution).getByText(dictionaries.es.modal.tracklist.poweredByDeezer),
    ).toBeTruthy();
    expect(within(esAttribution).getByText("provided courtesy of iTunes")).toBeTruthy();
    expectSafeExternalLink(
      within(esAttribution).getByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.es.modal.tracklist.itunesLinkAriaLabel}`,
      }),
      "https://www.apple.com/itunes/",
    );
  });

  it("CA-4: updates default tracklist controls, badges, and attribution live on en <-> es toggle", async () => {
    const playlist = createPlaylistFixture({
      tracks: [
        {
          ...createPlaylistFixture().tracks[0]!,
          explicit: true,
        },
        createPlaylistFixture().tracks[1]!,
      ],
    });
    writeStoredSessionPlaylist({ prompt: "morning indie run", playlist });

    const { user, getPlaylistState } = renderPlaylistModal({
      modalProps: { renderFooter: () => <LocaleSwitcher /> },
    });
    act(() => {
      getPlaylistState().openModal();
    });

    const dialog = await screen.findByRole("dialog", { name: playlist.title });
    const playableTrack = playlist.tracks[0]!;

    expect(
      within(dialog).getByRole("button", {
        name: translate("en", "modal.tracklist.playPreviewLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText(dictionaries.en.modal.tracklist.noPreviewBadge)).toBeTruthy();
    expectExplicitBadge(dialog, dictionaries.en.modal.tracklist.explicitLabel);

    await user.click(within(dialog).getByRole("button", { name: "Switch to ES" }));

    expect(
      within(dialog).getByRole("button", {
        name: translate("es", "modal.tracklist.playPreviewLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText(dictionaries.es.modal.tracklist.noPreviewBadge)).toBeTruthy();
    expectExplicitBadge(dialog, dictionaries.es.modal.tracklist.explicitLabel);
    expect(
      within(dialog).getByRole("link", {
        name: translate("es", "modal.tracklist.openExternalAriaLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("contentinfo", {
        name: dictionaries.es.modal.tracklist.attributionRegionLabel,
      }),
    ).toBeTruthy();
    expect(within(dialog).getByText("provided courtesy of iTunes")).toBeTruthy();
  });

  it("CA-5: preserves renderTracklist override, keeps attribution on empty tracks, and restores focus on close", async () => {
    const emptyPlaylist = createPlaylistFixture({
      title: "Empty Tracklist Attribution",
      tracks: [],
      trackCount: 0,
      totalDurationSec: 0,
      attribution: {
        providers: ["deezer"],
        deezer: { name: "Deezer", url: "https://www.deezer.com" },
      },
    });
    writeStoredSessionPlaylist({ prompt: "empty", playlist: emptyPlaylist });

    const emptyRun = renderPlaylistModal();
    act(() => {
      emptyRun.getPlaylistState().openModal();
    });
    const emptyDialog = await screen.findByRole("dialog", { name: emptyPlaylist.title });
    const emptyTracklistRegion = within(emptyDialog).getByRole("region", {
      name: dictionaries.en.modal.tracklistRegionLabel,
    });
    expect(
      within(emptyTracklistRegion).getByText(dictionaries.en.modal.emptyTracklist),
    ).toBeTruthy();
    expect(
      within(emptyTracklistRegion).getByRole("contentinfo", {
        name: dictionaries.en.modal.tracklist.attributionRegionLabel,
      }),
    ).toBeTruthy();
    expect(
      within(emptyDialog).queryByRole("region", { name: dictionaries.en.modal.playerRegionLabel }),
    ).toBeNull();
    emptyRun.unmount();

    const playlist = createPlaylistFixture();
    writeStoredSessionPlaylist({ prompt: "override check", playlist });
    const renderTracklist = vi.fn(() => <div>Custom overridden tracklist</div>);
    const onToggleTrack = vi.fn<(track: PlaylistTrack) => void>();
    const onBeforeClose = vi.fn();

    const overrideRun = renderPlaylistModal({
      withComposer: true,
      modalProps: {
        renderTracklist,
        activeTrackId: playlist.tracks[0]?.deezerTrackId,
        isPlaying: true,
        onToggleTrack,
        onBeforeClose,
      },
    });

    const reopenButton = getReopenButton();
    await overrideRun.user.click(reopenButton);
    const dialog = await screen.findByRole("dialog", { name: playlist.title });

    expect(renderTracklist).toHaveBeenCalledWith(playlist);
    expect(within(dialog).getByText("Custom overridden tracklist")).toBeTruthy();
    expect(within(dialog).queryByRole("contentinfo")).toBeNull();
    expect(
      within(dialog).queryByRole("button", {
        name: translate("en", "modal.tracklist.pausePreviewLabel", {
          title: playlist.tracks[0]!.title,
          artist: playlist.tracks[0]!.artist,
        }),
      }),
    ).toBeNull();
    expect(onToggleTrack).not.toHaveBeenCalled();

    await overrideRun.user.click(
      within(dialog).getByRole("button", { name: dictionaries.en.modal.closeLabel }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(onBeforeClose).toHaveBeenCalledTimes(1);
    const restoredReopenButton = getReopenButton();
    await waitFor(() => {
      expect(document.activeElement).toBe(restoredReopenButton);
    });
  });
});
