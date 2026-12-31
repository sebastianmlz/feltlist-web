import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type {
  GeneratePlaylistResponse,
  PlaylistConstraintsApplied,
  PlaylistFulfillment,
} from "@/lib/api";
import {
  DEFAULT_LOCALE,
  LanguageProvider,
  dictionaries,
  translate,
  useI18n,
  type Locale,
} from "@/lib/i18n";

import { CoverCollage } from "./cover-collage";
import { PlaylistHeader } from "./playlist-header";

const UNSAFE_OUTPUT_PATTERN = /(\bnull\b|\bundefined\b|\bNaN\b|\{\w+\})/;

const COVER_URLS = [
  "https://cdn.example.com/cover-1.jpg",
  "https://cdn.example.com/cover-2.jpg",
  "https://cdn.example.com/cover-3.jpg",
  "https://cdn.example.com/cover-4.jpg",
  "https://cdn.example.com/cover-5.jpg",
] as const;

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
      coverUrl: COVER_URLS[0],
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
      coverUrl: COVER_URLS[1],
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
    coverCollageUrls: [...COVER_URLS.slice(0, 4)],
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
      targetTrackCount: 10,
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

function createConstraints(
  overrides: Partial<PlaylistConstraintsApplied> = {},
): PlaylistConstraintsApplied {
  return {
    allowExplicit: true,
    popularityBalance: "balanced",
    moodTags: ["indie"],
    ...overrides,
  };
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

function renderWithLanguage(ui: ReactNode, locale: Locale = DEFAULT_LOCALE) {
  const user = userEvent.setup();
  const rendered = render(<LanguageProvider defaultLocale={locale}>{ui}</LanguageProvider>);
  return { ...rendered, user };
}

function getRenderedCoverSources(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("img")).map((img) => img.getAttribute("src") ?? "");
}

function clearStorage(): void {
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Ignore when storage access is unavailable.
  }
}

beforeEach(() => {
  document.documentElement.lang = DEFAULT_LOCALE;
  clearStorage();
});

afterEach(() => {
  cleanup();
  document.documentElement.lang = DEFAULT_LOCALE;
  clearStorage();
});

describe("PlaylistHeader", () => {
  it("CA-1: renders title, moodSummary, trackCount, formatted duration with tabular-nums, and applied constraint chips", () => {
    const playlist = createPlaylistFixture({
      totalDurationSec: 405,
      trackCount: 2,
      constraintsApplied: createConstraints({
        targetDurationSec: 1800,
        targetTrackCount: 10,
        allowExplicit: false,
        popularityBalance: "discovery",
      }),
    });

    renderWithLanguage(<PlaylistHeader playlist={playlist} />);

    expect(screen.getByRole("heading", { level: 2, name: playlist.title })).toBeTruthy();

    const summary = screen.getByText(playlist.moodSummary);
    expect(summary.tagName).toBe("P");

    expect(screen.getByText("2 tracks")).toBeTruthy();

    const duration = screen.getByText("6:45");
    expect(
      duration.classList.contains("tabular-nums") || duration.closest(".tabular-nums"),
    ).toBeTruthy();

    expect(screen.getByText("Target: 30 min")).toBeTruthy();
    expect(screen.getByText("Target: 10 tracks")).toBeTruthy();
    expect(screen.getByText("Clean only")).toBeTruthy();
    expect(screen.getByText("Hidden gems")).toBeTruthy();

    expect(
      screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
  });

  it("CA-1: falls back to modal.dialogFallbackTitle when title is empty or whitespace and omits blank moodSummary", () => {
    for (const blankTitle of ["", "   "]) {
      const { unmount } = renderWithLanguage(
        <PlaylistHeader
          playlist={createPlaylistFixture({
            title: blankTitle,
            moodSummary: "   ",
          })}
        />,
      );

      expect(
        screen.getByRole("heading", {
          level: 2,
          name: dictionaries.en.modal.dialogFallbackTitle,
        }),
      ).toBeTruthy();
      expect(
        screen.getByRole("img", {
          name: translate("en", "modal.header.collageAriaLabel", {
            title: dictionaries.en.modal.dialogFallbackTitle,
          }),
        }),
      ).toBeTruthy();
      expect(screen.queryByText("Upbeat indie rock paced for a brisk 30-minute run.")).toBeNull();

      unmount();
    }
  });

  it.each([
    [0, 0, "0 tracks", "0:00"],
    [1, 210, "1 track", "3:30"],
    [14, 4325, "14 tracks", "1:12:05"],
  ] as const)(
    "CA-1: formats trackCount (%i) with singular/plural and totalDurationSec (%i) as %s / %s",
    (trackCount, totalDurationSec, expectedCount, expectedDuration) => {
      renderWithLanguage(
        <PlaylistHeader
          playlist={createPlaylistFixture({
            trackCount,
            totalDurationSec,
          })}
        />,
      );

      expect(screen.getByText(expectedCount)).toBeTruthy();
      const duration = screen.getByText(expectedDuration);
      expect(
        duration.classList.contains("tabular-nums") || duration.closest(".tabular-nums"),
      ).toBeTruthy();
    },
  );

  it("CA-1: shows only applicable constraint chips for targetDurationSec, targetTrackCount, allowExplicit, and popularityBalance", () => {
    const { rerender } = renderWithLanguage(
      <PlaylistHeader
        playlist={createPlaylistFixture({
          constraintsApplied: createConstraints({
            targetDurationSec: 0,
            targetTrackCount: 1,
            allowExplicit: true,
            popularityBalance: "hits",
          }),
        })}
      />,
    );

    expect(screen.queryByText(/Target: \d+ (s|min|h)/)).toBeNull();
    expect(screen.getByText("Target: 1 track")).toBeTruthy();
    expect(screen.queryByText("Clean only")).toBeNull();
    expect(screen.getByText("Popular hits")).toBeTruthy();

    rerender(
      <LanguageProvider defaultLocale="en">
        <PlaylistHeader
          playlist={createPlaylistFixture({
            constraintsApplied: createConstraints({
              targetDurationSec: undefined,
              targetTrackCount: undefined,
              allowExplicit: true,
              popularityBalance: "balanced",
            }),
          })}
        />
      </LanguageProvider>,
    );

    expect(screen.queryByText(/^Target:/)).toBeNull();
    expect(screen.queryByText("Clean only")).toBeNull();
    expect(screen.getByText("Balanced mix")).toBeTruthy();

    rerender(
      <LanguageProvider defaultLocale="en">
        <PlaylistHeader
          playlist={createPlaylistFixture({
            constraintsApplied: createConstraints({
              targetDurationSec: 4500,
              targetTrackCount: 0,
              allowExplicit: false,
              popularityBalance: "discovery",
            }),
          })}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText("Target: 1 h 15 min")).toBeTruthy();
    expect(screen.queryByText(/Target: \d+ track/)).toBeNull();
    expect(screen.getByText("Clean only")).toBeTruthy();
    expect(screen.getByText("Hidden gems")).toBeTruthy();
  });

  it("CA-1: supports configurable TitleComponent and DescriptionComponent without requiring Dialog.Root", () => {
    function CustomTitle({ children, ...props }: ComponentPropsWithoutRef<"h1">) {
      return (
        <h1 data-testid="custom-title" {...props}>
          {children}
        </h1>
      );
    }

    function CustomDescription({ children, ...props }: ComponentPropsWithoutRef<"div">) {
      return (
        <div data-testid="custom-description" {...props}>
          {children}
        </div>
      );
    }

    const playlist = createPlaylistFixture();
    const { rerender } = renderWithLanguage(
      <PlaylistHeader
        playlist={playlist}
        TitleComponent={CustomTitle}
        DescriptionComponent={CustomDescription}
      />,
    );

    const title = screen.getByRole("heading", { level: 1, name: playlist.title });
    expect(title.getAttribute("data-testid")).toBe("custom-title");
    expect(screen.getByTestId("custom-description").textContent).toBe(playlist.moodSummary);

    rerender(
      <LanguageProvider defaultLocale="en">
        <PlaylistHeader
          playlist={createPlaylistFixture({ moodSummary: "" })}
          TitleComponent={CustomTitle}
          DescriptionComponent={CustomDescription}
        />
      </LanguageProvider>,
    );

    expect(screen.queryByTestId("custom-description")).toBeNull();
  });

  it("CA-2: does not render a partial fulfillment banner when fulfillment.status is complete", () => {
    renderWithLanguage(
      <PlaylistHeader
        playlist={createPlaylistFixture({
          fulfillment: {
            status: "complete",
            reason: null,
            missingTracks: 0,
            missingDurationSec: 0,
            durationDeltaSec: 0,
            durationWithinTolerance: true,
          },
        })}
      />,
    );

    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText(dictionaries.en.modal.header.partialBannerTitle)).toBeNull();
  });

  it.each([
    {
      label: "insufficient_tracks (singular)",
      fulfillment: createPartialFulfillment({
        reason: "insufficient_tracks",
        missingTracks: 1,
      }),
      expectedBody: dictionaries.en.modal.header.partialInsufficientTracksSingular,
    },
    {
      label: "insufficient_tracks (plural)",
      fulfillment: createPartialFulfillment({
        reason: "insufficient_tracks",
        missingTracks: 3,
      }),
      expectedBody: translate("en", "modal.header.partialInsufficientTracks", { count: 3 }),
    },
    {
      label: "insufficient_tracks (zero generic)",
      fulfillment: createPartialFulfillment({
        reason: "insufficient_tracks",
        missingTracks: 0,
      }),
      expectedBody: dictionaries.en.modal.header.partialInsufficientTracksGeneric,
    },
    {
      label: "insufficient_duration (with missingDurationSec)",
      fulfillment: createPartialFulfillment({
        reason: "insufficient_duration",
        missingDurationSec: 300,
        durationDeltaSec: -300,
      }),
      expectedBody: translate("en", "modal.header.partialInsufficientDuration", {
        duration: "5 min",
      }),
    },
    {
      label: "insufficient_duration (generic)",
      fulfillment: createPartialFulfillment({
        reason: "insufficient_duration",
        missingDurationSec: 0,
        durationDeltaSec: null,
      }),
      expectedBody: dictionaries.en.modal.header.partialInsufficientDurationGeneric,
    },
    {
      label: "duration_exceeds_target (with positive delta)",
      fulfillment: createPartialFulfillment({
        reason: "duration_exceeds_target",
        durationDeltaSec: 240,
      }),
      expectedBody: translate("en", "modal.header.partialDurationExceeds", {
        duration: "4 min",
      }),
    },
    {
      label: "duration_exceeds_target (generic)",
      fulfillment: createPartialFulfillment({
        reason: "duration_exceeds_target",
        durationDeltaSec: null,
      }),
      expectedBody: dictionaries.en.modal.header.partialDurationExceedsGeneric,
    },
    {
      label: "duration_outside_tolerance (with delta)",
      fulfillment: createPartialFulfillment({
        reason: "duration_outside_tolerance",
        durationDeltaSec: -180,
        durationWithinTolerance: false,
      }),
      expectedBody: translate("en", "modal.header.partialDurationOutsideTolerance", {
        duration: "3 min",
      }),
    },
    {
      label: "duration_outside_tolerance (generic)",
      fulfillment: createPartialFulfillment({
        reason: "duration_outside_tolerance",
        durationDeltaSec: null,
        durationWithinTolerance: false,
      }),
      expectedBody: dictionaries.en.modal.header.partialDurationOutsideToleranceGeneric,
    },
    {
      label: "null reason (generic)",
      fulfillment: createPartialFulfillment({ reason: null }),
      expectedBody: dictionaries.en.modal.header.partialGeneric,
    },
  ])(
    "CA-2: renders non-blocking role=status banner for $label",
    ({ fulfillment, expectedBody }) => {
      renderWithLanguage(<PlaylistHeader playlist={createPlaylistFixture({ fulfillment })} />);

      const banner = screen.getByRole("status");
      expect(
        within(banner).getByText(dictionaries.en.modal.header.partialBannerTitle),
      ).toBeTruthy();
      expect(within(banner).getByText(expectedBody)).toBeTruthy();
      expect(banner.textContent ?? "").not.toMatch(UNSAFE_OUTPUT_PATTERN);
    },
  );

  it("CA-4: updates metrics, constraint chips, collage aria-label, and partial banner live on en <-> es toggle", async () => {
    const playlist = createPlaylistFixture({
      title: "Midnight Focus",
      trackCount: 3,
      totalDurationSec: 545,
      constraintsApplied: createConstraints({
        targetDurationSec: 1800,
        targetTrackCount: 6,
        allowExplicit: false,
        popularityBalance: "discovery",
      }),
      fulfillment: createPartialFulfillment({
        reason: "insufficient_tracks",
        missingTracks: 3,
      }),
    });

    const { user } = renderWithLanguage(
      <div>
        <PlaylistHeader playlist={playlist} />
        <LocaleSwitcher />
      </div>,
    );

    expect(screen.getByText("3 tracks")).toBeTruthy();
    expect(screen.getByText("9:05")).toBeTruthy();
    expect(screen.getByText("Target: 30 min")).toBeTruthy();
    expect(screen.getByText("Target: 6 tracks")).toBeTruthy();
    expect(screen.getByText("Clean only")).toBeTruthy();
    expect(screen.getByText("Hidden gems")).toBeTruthy();
    expect(
      screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    const enBanner = screen.getByRole("status");
    expect(
      within(enBanner).getByText(dictionaries.en.modal.header.partialBannerTitle),
    ).toBeTruthy();
    expect(
      within(enBanner).getByText(
        translate("en", "modal.header.partialInsufficientTracks", { count: 3 }),
      ),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to ES" }));

    expect(screen.getByText("3 canciones")).toBeTruthy();
    expect(screen.getByText("9:05")).toBeTruthy();
    expect(screen.getByText("Meta: 30 min")).toBeTruthy();
    expect(screen.getByText("Meta: 6 canciones")).toBeTruthy();
    expect(screen.getByText("Solo limpias")).toBeTruthy();
    expect(screen.getByText("Descubrimientos")).toBeTruthy();
    expect(
      screen.getByRole("img", {
        name: translate("es", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    const esBanner = screen.getByRole("status");
    expect(
      within(esBanner).getByText(dictionaries.es.modal.header.partialBannerTitle),
    ).toBeTruthy();
    expect(
      within(esBanner).getByText(
        translate("es", "modal.header.partialInsufficientTracks", { count: 3 }),
      ),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to EN" }));

    expect(screen.getByText("3 tracks")).toBeTruthy();
    expect(screen.getByText("Target: 30 min")).toBeTruthy();
    expect(screen.getByText("Clean only")).toBeTruthy();
    expect(screen.getByText("Hidden gems")).toBeTruthy();
    expect(
      screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: playlist.title }),
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("status")).getByText(dictionaries.en.modal.header.partialBannerTitle),
    ).toBeTruthy();
  });
});

describe("CoverCollage", () => {
  it.each([
    [4, COVER_URLS.slice(0, 4)],
    [3, COVER_URLS.slice(0, 3)],
    [2, COVER_URLS.slice(0, 2)],
    [1, COVER_URLS.slice(0, 1)],
    [0, []],
  ] as const)(
    "CA-3: renders accessible collage container for %i valid cover URL(s)",
    (count, urls) => {
      renderWithLanguage(<CoverCollage urls={urls} playlistTitle="Golden Hour" />);

      const collage = screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: "Golden Hour" }),
      });
      expect(collage).toBeTruthy();
      expect(getRenderedCoverSources(collage)).toEqual([...urls]);
      expect(count).toBe(urls.length);
    },
  );

  it("CA-3: trims whitespace, discards empty entries, and caps collage images to 4 URLs", () => {
    renderWithLanguage(
      <CoverCollage
        urls={[
          "   ",
          `  ${COVER_URLS[0]}  `,
          "",
          COVER_URLS[1],
          COVER_URLS[2],
          COVER_URLS[3],
          COVER_URLS[4],
        ]}
        playlistTitle="Afterglow"
      />,
    );

    const collage = screen.getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: "Afterglow" }),
    });
    expect(getRenderedCoverSources(collage)).toEqual(COVER_URLS.slice(0, 4));
  });

  it("CA-3: removes a broken cover image on error and falls back cleanly when all images fail", () => {
    renderWithLanguage(<CoverCollage urls={COVER_URLS.slice(0, 4)} playlistTitle="Velvet Focus" />);

    const collage = screen.getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: "Velvet Focus" }),
    });
    const initialImages = Array.from(collage.querySelectorAll("img"));
    expect(initialImages).toHaveLength(4);

    // One image fails: only that broken image is removed.
    fireEvent.error(initialImages[1]!);
    expect(getRenderedCoverSources(collage)).toEqual([COVER_URLS[0], COVER_URLS[2], COVER_URLS[3]]);

    // Remaining images fail: collage stays mounted with zero broken <img> tags.
    for (const img of Array.from(collage.querySelectorAll("img"))) {
      fireEvent.error(img);
    }
    expect(
      screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: "Velvet Focus" }),
      }),
    ).toBeTruthy();
    expect(getRenderedCoverSources(collage)).toEqual([]);
  });

  it("CA-3: resets failed image state when switching to a new playlist with different cover URLs", () => {
    const { rerender } = renderWithLanguage(
      <CoverCollage urls={[COVER_URLS[0], COVER_URLS[1]]} playlistTitle="First Playlist" />,
    );

    const firstCollage = screen.getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: "First Playlist" }),
    });
    fireEvent.error(firstCollage.querySelectorAll("img")[0]!);
    expect(getRenderedCoverSources(firstCollage)).toEqual([COVER_URLS[1]]);

    // New playlist with completely different URLs.
    rerender(
      <LanguageProvider defaultLocale="en">
        <CoverCollage urls={[COVER_URLS[2], COVER_URLS[3]]} playlistTitle="Second Playlist" />
      </LanguageProvider>,
    );
    const secondCollage = screen.getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: "Second Playlist" }),
    });
    expect(getRenderedCoverSources(secondCollage)).toEqual([COVER_URLS[2], COVER_URLS[3]]);

    // Switching to another URL set that reuses the previously failed URL must retry rendering it.
    rerender(
      <LanguageProvider defaultLocale="en">
        <CoverCollage urls={[COVER_URLS[0], COVER_URLS[2]]} playlistTitle="Third Playlist" />
      </LanguageProvider>,
    );
    const thirdCollage = screen.getByRole("img", {
      name: translate("en", "modal.header.collageAriaLabel", { title: "Third Playlist" }),
    });
    expect(getRenderedCoverSources(thirdCollage)).toEqual([COVER_URLS[0], COVER_URLS[2]]);
  });

  it("CA-4: updates collage aria-label live when toggling en <-> es", async () => {
    const { user } = renderWithLanguage(
      <div>
        <CoverCollage urls={COVER_URLS.slice(0, 2)} playlistTitle="Sunset Drive" />
        <LocaleSwitcher />
      </div>,
    );

    expect(
      screen.getByRole("img", {
        name: translate("en", "modal.header.collageAriaLabel", { title: "Sunset Drive" }),
      }),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to ES" }));

    expect(
      screen.getByRole("img", {
        name: translate("es", "modal.header.collageAriaLabel", { title: "Sunset Drive" }),
      }),
    ).toBeTruthy();
  });
});
