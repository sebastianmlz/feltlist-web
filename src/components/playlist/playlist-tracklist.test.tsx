import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlaylistAttribution, PlaylistTrack } from "@/lib/api";
import {
  DEFAULT_LOCALE,
  LanguageProvider,
  dictionaries,
  translate,
  useI18n,
  type Locale,
} from "@/lib/i18n";

import { PlaylistTracklist } from "./playlist-tracklist";
import {
  DEFAULT_DEEZER_URL,
  DEFAULT_ITUNES_NOTICE,
  DEFAULT_ITUNES_URL,
} from "./playlist-tracklist-utils";
import { ProviderAttribution } from "./provider-attribution";
import { TrackRow } from "./track-row";

const UNSAFE_OUTPUT_PATTERN = /(\bnull\b|\bundefined\b|\bNaN\b|\{\w+\})/;

function createTrackFixture(overrides: Partial<PlaylistTrack> = {}): PlaylistTrack {
  return {
    isrc: "USRC17607839",
    deezerTrackId: "3135556",
    title: "Sunlit Pace",
    artist: "The Runners",
    album: "Early Miles",
    durationSec: 210,
    explicit: false,
    popularityRank: 420000,
    coverUrl: "https://cdn.example.com/cover-1.jpg",
    previewUrl: "https://cdn.example.com/preview-1.mp3",
    previewSource: "deezer",
    externalUrl: "https://www.deezer.com/track/3135556",
    reason: "Bright guitars and steady tempo",
    ...overrides,
  };
}

function createDeezerOnlyAttribution(
  overrides: Partial<PlaylistAttribution> = {},
): PlaylistAttribution {
  return {
    providers: ["deezer"],
    deezer: {
      name: "Deezer",
      url: "https://www.deezer.com",
    },
    ...overrides,
  };
}

function createFullAttribution(overrides: Partial<PlaylistAttribution> = {}): PlaylistAttribution {
  return {
    providers: ["deezer", "itunes"],
    deezer: {
      name: "Deezer",
      url: "https://www.deezer.com",
    },
    itunes: {
      name: "iTunes",
      notice: DEFAULT_ITUNES_NOTICE,
      url: "https://www.apple.com/itunes/",
    },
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

function expectExplicitBadge(container: HTMLElement, locale: Locale): void {
  const explicitLabel = dictionaries[locale].modal.tracklist.explicitLabel;
  const badge = within(container).getByText("E");
  const hasAccessibleLabel =
    badge.getAttribute("aria-label") === explicitLabel ||
    badge.closest(`[aria-label="${explicitLabel}"]`) !== null ||
    within(container).queryByText(explicitLabel) !== null;
  expect(hasAccessibleLabel).toBe(true);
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

describe("TrackRow", () => {
  it("CA-1: renders cover, title, artist, album, tabular-nums duration, explicit badge, reason, and safe external link", () => {
    const track = createTrackFixture({
      explicit: true,
      durationSec: 225,
      reason: "Crisp drums for an energetic start",
    });

    const { container } = renderWithLanguage(
      <ol>
        <TrackRow track={track} index={0} />
      </ol>,
    );

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe(track.coverUrl);

    expect(screen.getByText(track.title)).toBeTruthy();
    expect(screen.getByText(track.artist)).toBeTruthy();
    expect(screen.getByText(track.album)).toBeTruthy();
    expect(screen.getByText(track.reason!)).toBeTruthy();

    const duration = screen.getByText("3:45");
    expectHasTabularNums(duration);

    expectExplicitBadge(container, "en");

    const externalLink = screen.getByRole("link", {
      name: translate("en", "modal.tracklist.openExternalAriaLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    expectSafeExternalLink(externalLink, track.externalUrl);
    expect(container.textContent ?? "").not.toMatch(UNSAFE_OUTPUT_PATTERN);
  });

  it("CA-1: omits explicit badge for clean tracks and omits reason when undefined or whitespace", () => {
    const { container, rerender } = renderWithLanguage(
      <ol>
        <TrackRow track={createTrackFixture({ explicit: false, reason: undefined })} index={0} />
      </ol>,
    );

    expect(within(container).queryByText("E")).toBeNull();
    expect(within(container).queryByText(dictionaries.en.modal.tracklist.explicitLabel)).toBeNull();
    expect(screen.queryByText("Bright guitars and steady tempo")).toBeNull();

    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ explicit: false, reason: "   " })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    expect(within(container).queryByText("E")).toBeNull();
    expect(container.textContent ?? "").not.toMatch(UNSAFE_OUTPUT_PATTERN);
  });

  it.each([
    [0, "0:00"],
    [45, "0:45"],
    [3912, "1:05:12"],
  ] as const)("CA-1: formats durationSec (%i) as %s with tabular-nums", (durationSec, expected) => {
    renderWithLanguage(
      <ol>
        <TrackRow track={createTrackFixture({ durationSec })} index={0} />
      </ol>,
    );

    const duration = screen.getByText(expected);
    expectHasTabularNums(duration);
  });

  it("CA-1: omits external link when externalUrl is unsafe or empty", () => {
    const { rerender } = renderWithLanguage(
      <ol>
        <TrackRow track={createTrackFixture({ externalUrl: "javascript:alert(1)" })} index={0} />
      </ol>,
    );

    expect(screen.queryByRole("link")).toBeNull();

    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ externalUrl: "   " })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("CA-1: falls back cleanly when coverUrl is null, invalid, or fails to load, and resets for a new coverUrl", () => {
    const { container, rerender } = renderWithLanguage(
      <ol>
        <TrackRow track={createTrackFixture({ coverUrl: null })} index={0} />
      </ol>,
    );

    expect(container.querySelector("img")).toBeNull();

    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ coverUrl: "javascript:alert(1)" })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    expect(container.querySelector("img")).toBeNull();

    const firstUrl = "https://cdn.example.com/first-cover.jpg";
    const secondUrl = "https://cdn.example.com/second-cover.jpg";

    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ coverUrl: firstUrl })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    const firstImg = container.querySelector("img");
    expect(firstImg?.getAttribute("src")).toBe(firstUrl);
    fireEvent.error(firstImg!);
    expect(container.querySelector("img")).toBeNull();

    // Switching to a different coverUrl resets the error state.
    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ coverUrl: secondUrl })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    expect(container.querySelector("img")?.getAttribute("src")).toBe(secondUrl);

    // Switching back to the previously failed coverUrl retries rendering it cleanly.
    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={createTrackFixture({ coverUrl: firstUrl })} index={0} />
        </ol>
      </LanguageProvider>,
    );

    expect(container.querySelector("img")?.getAttribute("src")).toBe(firstUrl);
  });

  it("CA-2: renders accessible play/pause button reflecting isActive and isPlaying and calls onToggleTrack", async () => {
    const track = createTrackFixture({
      title: "Midnight Sprint",
      artist: "Neon Echo",
      previewSource: "itunes",
      previewUrl: "https://audio.example.com/midnight-sprint.m4a",
    });
    const onToggleTrack = vi.fn();

    const { user, rerender } = renderWithLanguage(
      <ol>
        <TrackRow
          track={track}
          index={0}
          isActive={false}
          isPlaying={false}
          onToggleTrack={onToggleTrack}
        />
      </ol>,
    );

    const playButton = screen.getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    expect(playButton.getAttribute("aria-pressed")).toBe("false");

    await user.click(playButton);
    expect(onToggleTrack).toHaveBeenCalledTimes(1);
    expect(onToggleTrack).toHaveBeenCalledWith(track);

    // Active but paused stays aria-pressed="false" with play label.
    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow
            track={track}
            index={0}
            isActive
            isPlaying={false}
            onToggleTrack={onToggleTrack}
          />
        </ol>
      </LanguageProvider>,
    );
    const pausedButton = screen.getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    expect(pausedButton.getAttribute("aria-pressed")).toBe("false");

    // Active and playing exposes aria-pressed="true" and pause label.
    rerender(
      <LanguageProvider defaultLocale="en">
        <ol>
          <TrackRow track={track} index={0} isActive isPlaying onToggleTrack={onToggleTrack} />
        </ol>
      </LanguageProvider>,
    );
    const pauseButton = screen.getByRole("button", {
      name: translate("en", "modal.tracklist.pausePreviewLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    expect(pauseButton.getAttribute("aria-pressed")).toBe("true");

    await user.click(pauseButton);
    expect(onToggleTrack).toHaveBeenCalledTimes(2);
    expect(onToggleTrack).toHaveBeenLastCalledWith(track);
  });

  it("CA-2: keeps play button safe when onToggleTrack is omitted", async () => {
    const track = createTrackFixture();
    const { user } = renderWithLanguage(
      <ol>
        <TrackRow track={track} index={0} />
      </ol>,
    );

    const playButton = screen.getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    await expect(user.click(playButton)).resolves.toBeUndefined();
  });

  it.each([
    ["previewUrl is null", { previewUrl: null, previewSource: "deezer" as const }],
    ["previewUrl is whitespace", { previewUrl: "   ", previewSource: "itunes" as const }],
    [
      "previewUrl is unsafe",
      { previewUrl: "javascript:alert(1)", previewSource: "deezer" as const },
    ],
    [
      "previewSource is none",
      { previewUrl: "https://cdn.example.com/preview.mp3", previewSource: "none" as const },
    ],
  ])("CA-2: shows no-preview state without active play button when %s", (_label, overrides) => {
    const track = createTrackFixture({
      title: "Harbor Glow",
      artist: "Coastline Echo",
      ...overrides,
    });

    const { container } = renderWithLanguage(
      <ol>
        <TrackRow track={track} index={0} onToggleTrack={vi.fn()} />
      </ol>,
    );

    expect(screen.getByText(track.title)).toBeTruthy();
    expect(screen.getByText(track.artist)).toBeTruthy();
    expect(screen.getByText(track.album)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(dictionaries.en.modal.tracklist.noPreviewBadge)).toBeTruthy();

    const expectedAria = translate("en", "modal.tracklist.noPreviewAriaLabel", {
      title: track.title,
    });
    expect(
      within(container).queryByLabelText(expectedAria) ??
        within(container).queryByText(expectedAria),
    ).toBeTruthy();

    const externalLink = screen.getByRole("link", {
      name: translate("en", "modal.tracklist.openExternalAriaLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    expectSafeExternalLink(externalLink, track.externalUrl);
  });

  it("CA-4: supports keyboard operation for play button and external link", async () => {
    const track = createTrackFixture();
    const onToggleTrack = vi.fn();

    const { user } = renderWithLanguage(
      <ol>
        <TrackRow track={track} index={0} onToggleTrack={onToggleTrack} />
      </ol>,
    );

    const playButton = screen.getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });
    const externalLink = screen.getByRole("link", {
      name: translate("en", "modal.tracklist.openExternalAriaLabel", {
        title: track.title,
        artist: track.artist,
      }),
    });

    playButton.focus();
    expect(document.activeElement).toBe(playButton);

    await user.keyboard("{Enter}");
    expect(onToggleTrack).toHaveBeenCalledTimes(1);

    await user.keyboard(" ");
    expect(onToggleTrack).toHaveBeenCalledTimes(2);

    await user.tab();
    expect(document.activeElement).toBe(externalLink);
  });
});

describe("ProviderAttribution", () => {
  it("CA-3: shows Deezer credit and omits iTunes notice when providers only includes deezer", () => {
    const attribution = createDeezerOnlyAttribution({
      itunes: {
        name: "iTunes",
        notice: DEFAULT_ITUNES_NOTICE,
        url: "https://www.apple.com/itunes/",
      },
    });

    renderWithLanguage(<ProviderAttribution attribution={attribution} />);

    const region = screen.getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expect(within(region).getByText(dictionaries.en.modal.tracklist.poweredByDeezer)).toBeTruthy();

    const deezerLink = within(region).getByRole("link", {
      name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
    });
    expectSafeExternalLink(deezerLink, attribution.deezer.url);
    expect(deezerLink.textContent).toContain("Deezer");

    expect(within(region).queryByText(new RegExp(DEFAULT_ITUNES_NOTICE, "i"))).toBeNull();
    expect(
      within(region).queryByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.en.modal.tracklist.itunesLinkAriaLabel}`,
      }),
    ).toBeNull();
  });

  it("CA-3: shows Deezer and literal 'provided courtesy of iTunes' notice in both en and es when providers includes itunes", async () => {
    const attribution = createFullAttribution({
      deezer: { name: "Deezer", url: "https://www.deezer.com/en/" },
      itunes: {
        name: "iTunes",
        notice: DEFAULT_ITUNES_NOTICE,
        url: "https://www.apple.com/itunes/",
      },
    });

    const { user } = renderWithLanguage(
      <div>
        <ProviderAttribution attribution={attribution} />
        <LocaleSwitcher />
      </div>,
    );

    const enRegion = screen.getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expect(
      within(enRegion).getByText(dictionaries.en.modal.tracklist.poweredByDeezer),
    ).toBeTruthy();
    expectSafeExternalLink(
      within(enRegion).getByRole("link", {
        name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
      }),
      attribution.deezer.url,
    );
    expect(within(enRegion).getByText(DEFAULT_ITUNES_NOTICE)).toBeTruthy();
    expectSafeExternalLink(
      within(enRegion).getByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.en.modal.tracklist.itunesLinkAriaLabel}`,
      }),
      attribution.itunes!.url,
    );

    await user.click(screen.getByRole("button", { name: "Switch to ES" }));

    const esRegion = screen.getByRole("contentinfo", {
      name: dictionaries.es.modal.tracklist.attributionRegionLabel,
    });
    expect(
      within(esRegion).getByText(dictionaries.es.modal.tracklist.poweredByDeezer),
    ).toBeTruthy();
    expect(
      within(esRegion).getByRole("link", {
        name: dictionaries.es.modal.tracklist.deezerLinkAriaLabel,
      }),
    ).toBeTruthy();
    expect(within(esRegion).getByText(DEFAULT_ITUNES_NOTICE)).toBeTruthy();
    expectSafeExternalLink(
      within(esRegion).getByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.es.modal.tracklist.itunesLinkAriaLabel}`,
      }),
      attribution.itunes!.url,
    );
  });

  it("CA-3: falls back to safe URLs and default iTunes notice when attribution fields are missing or unsafe", () => {
    const attribution: PlaylistAttribution = {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "javascript:alert(1)",
      },
    };

    renderWithLanguage(<ProviderAttribution attribution={attribution} />);

    const region = screen.getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expectSafeExternalLink(
      within(region).getByRole("link", {
        name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
      }),
      DEFAULT_DEEZER_URL,
    );
    expect(within(region).getByText(DEFAULT_ITUNES_NOTICE)).toBeTruthy();
    expectSafeExternalLink(
      within(region).getByRole("link", {
        name: `provided courtesy of iTunes — ${dictionaries.en.modal.tracklist.itunesLinkAriaLabel}`,
      }),
      DEFAULT_ITUNES_URL,
    );
  });
});

describe("PlaylistTracklist", () => {
  it("CA-1, CA-2, CA-3: renders ordered list of tracks, isolates cover errors per row, syncs activeTrackId/isPlaying, and shows attribution", async () => {
    const playableFirst = createTrackFixture({
      deezerTrackId: "101",
      title: "First Light",
      artist: "Solaris",
      album: "Dawn",
      coverUrl: "https://cdn.example.com/101.jpg",
      previewUrl: "https://cdn.example.com/101.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/101",
    });
    const noPreviewSecond = createTrackFixture({
      deezerTrackId: "102",
      title: "Silent Drift",
      artist: "Harbor Mist",
      album: "Tides",
      explicit: true,
      coverUrl: "https://cdn.example.com/102.jpg",
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/102",
    });
    const playableThird = createTrackFixture({
      deezerTrackId: "103",
      title: "Night Pulse",
      artist: "Velvet Grid",
      album: "Afterhours",
      coverUrl: "https://cdn.example.com/103.jpg",
      previewUrl: "https://cdn.example.com/103.m4a",
      previewSource: "itunes",
      externalUrl: "https://www.deezer.com/track/103",
    });
    const onToggleTrack = vi.fn();

    const { user, container } = renderWithLanguage(
      <PlaylistTracklist
        tracks={[playableFirst, noPreviewSecond, playableThird]}
        attribution={createFullAttribution()}
        activeTrackId={playableThird.deezerTrackId}
        isPlaying
        onToggleTrack={onToggleTrack}
      />,
    );

    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);

    expect(within(items[0]!).getByText(playableFirst.title)).toBeTruthy();
    expect(within(items[1]!).getByText(noPreviewSecond.title)).toBeTruthy();
    expect(within(items[2]!).getByText(playableThird.title)).toBeTruthy();

    // Cover failure on first row does not affect remaining rows.
    const firstRowImg = items[0]!.querySelector("img");
    expect(firstRowImg?.getAttribute("src")).toBe(playableFirst.coverUrl);
    fireEvent.error(firstRowImg!);
    expect(items[0]!.querySelector("img")).toBeNull();
    expect(items[1]!.querySelector("img")?.getAttribute("src")).toBe(noPreviewSecond.coverUrl);
    expect(items[2]!.querySelector("img")?.getAttribute("src")).toBe(playableThird.coverUrl);

    // First playable track is inactive.
    const firstButton = within(items[0]!).getByRole("button", {
      name: translate("en", "modal.tracklist.playPreviewLabel", {
        title: playableFirst.title,
        artist: playableFirst.artist,
      }),
    });
    expect(firstButton.getAttribute("aria-pressed")).toBe("false");

    // Second track has no preview and keeps its external link.
    expect(within(items[1]!).queryByRole("button")).toBeNull();
    expect(
      within(items[1]!).getByText(dictionaries.en.modal.tracklist.noPreviewBadge),
    ).toBeTruthy();
    expectExplicitBadge(items[1]!, "en");
    expectSafeExternalLink(
      within(items[1]!).getByRole("link", {
        name: translate("en", "modal.tracklist.openExternalAriaLabel", {
          title: noPreviewSecond.title,
          artist: noPreviewSecond.artist,
        }),
      }),
      noPreviewSecond.externalUrl,
    );

    // Third track matches activeTrackId and isPlaying.
    const thirdButton = within(items[2]!).getByRole("button", {
      name: translate("en", "modal.tracklist.pausePreviewLabel", {
        title: playableThird.title,
        artist: playableThird.artist,
      }),
    });
    expect(thirdButton.getAttribute("aria-pressed")).toBe("true");

    await user.click(firstButton);
    expect(onToggleTrack).toHaveBeenCalledTimes(1);
    expect(onToggleTrack).toHaveBeenCalledWith(playableFirst);

    const attribution = screen.getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expect(within(attribution).getByText(DEFAULT_ITUNES_NOTICE)).toBeTruthy();
    expect(container.textContent ?? "").not.toMatch(UNSAFE_OUTPUT_PATTERN);
  });

  it("CA-4: updates tracklist labels, explicit badge, no-preview badge, and attribution live on en <-> es toggle", async () => {
    const playableTrack = createTrackFixture({
      deezerTrackId: "201",
      title: "Golden Echo",
      artist: "Lumen",
      explicit: true,
    });
    const noPreviewTrack = createTrackFixture({
      deezerTrackId: "202",
      title: "Still Water",
      artist: "Aura",
      previewUrl: null,
      previewSource: "none",
    });

    const { user } = renderWithLanguage(
      <div>
        <PlaylistTracklist
          tracks={[playableTrack, noPreviewTrack]}
          attribution={createFullAttribution()}
          activeTrackId={playableTrack.deezerTrackId}
          isPlaying
        />
        <LocaleSwitcher />
      </div>,
    );

    expect(
      screen.getByRole("button", {
        name: translate("en", "modal.tracklist.pausePreviewLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    expect(screen.getByText(dictionaries.en.modal.tracklist.noPreviewBadge)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to ES" }));

    expect(
      screen.getByRole("button", {
        name: translate("es", "modal.tracklist.pausePreviewLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    expect(screen.getByText(dictionaries.es.modal.tracklist.noPreviewBadge)).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: translate("es", "modal.tracklist.openExternalAriaLabel", {
          title: playableTrack.title,
          artist: playableTrack.artist,
        }),
      }),
    ).toBeTruthy();
    const listItems = within(screen.getByRole("list")).getAllByRole("listitem");
    expectExplicitBadge(listItems[0]!, "es");
    const attribution = screen.getByRole("contentinfo", {
      name: dictionaries.es.modal.tracklist.attributionRegionLabel,
    });
    expect(within(attribution).getByText(DEFAULT_ITUNES_NOTICE)).toBeTruthy();
    expect(
      within(attribution).getByText(dictionaries.es.modal.tracklist.poweredByDeezer),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to EN" }));

    expect(screen.getByText(dictionaries.en.modal.tracklist.noPreviewBadge)).toBeTruthy();
    expect(
      screen.getByRole("contentinfo", {
        name: dictionaries.en.modal.tracklist.attributionRegionLabel,
      }),
    ).toBeTruthy();
  });

  it("CA-3, CA-4: renders emptyTracklist message while preserving attribution when tracks is empty", async () => {
    const { user } = renderWithLanguage(
      <div>
        <PlaylistTracklist tracks={[]} attribution={createDeezerOnlyAttribution()} />
        <LocaleSwitcher />
      </div>,
    );

    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText(dictionaries.en.modal.emptyTracklist)).toBeTruthy();

    const enAttribution = screen.getByRole("contentinfo", {
      name: dictionaries.en.modal.tracklist.attributionRegionLabel,
    });
    expect(
      within(enAttribution).getByRole("link", {
        name: dictionaries.en.modal.tracklist.deezerLinkAriaLabel,
      }),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Switch to ES" }));

    expect(screen.getByText(dictionaries.es.modal.emptyTracklist)).toBeTruthy();
    expect(
      screen.getByRole("contentinfo", {
        name: dictionaries.es.modal.tracklist.attributionRegionLabel,
      }),
    ).toBeTruthy();
  });
});
