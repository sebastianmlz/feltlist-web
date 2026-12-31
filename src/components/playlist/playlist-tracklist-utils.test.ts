import { describe, expect, it } from "vitest";

import type { PlaylistAttribution } from "@/lib/api";

import { formatPlaylistDuration } from "./playlist-header-utils";
import {
  DEFAULT_DEEZER_URL,
  DEFAULT_ITUNES_NOTICE,
  DEFAULT_ITUNES_URL,
  formatTrackDuration,
  hasTrackPreview,
  normalizeTrackCoverUrl,
  normalizeTrackReason,
  resolveAttribution,
  sanitizeExternalUrl,
} from "./playlist-tracklist-utils";

describe("formatTrackDuration", () => {
  it("CA-1: re-exports formatPlaylistDuration for consistent duration formatting", () => {
    expect(formatTrackDuration).toBe(formatPlaylistDuration);
  });

  it("CA-1: formats zero, sub-minute, minute, and hour durations and sanitizes invalid values", () => {
    expect(formatTrackDuration(0)).toBe("0:00");
    expect(formatTrackDuration(45)).toBe("0:45");
    expect(formatTrackDuration(210)).toBe("3:30");
    expect(formatTrackDuration(3599)).toBe("59:59");
    expect(formatTrackDuration(3600)).toBe("1:00:00");
    expect(formatTrackDuration(3912)).toBe("1:05:12");
    expect(formatTrackDuration(-10)).toBe("0:00");
    expect(formatTrackDuration(Number.NaN)).toBe("0:00");
    expect(formatTrackDuration(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

describe("sanitizeExternalUrl", () => {
  it("CA-1: accepts uppercase data image URIs without changing their contents", () => {
    const uri = "DATA:IMAGE/svg+xml,%3Csvg%2F%3E";
    expect(normalizeTrackCoverUrl(uri)).toBe(uri);
  });

  it("CA-1: trims and accepts valid http and https URLs", () => {
    expect(sanitizeExternalUrl("https://www.deezer.com/track/123")).toBe(
      "https://www.deezer.com/track/123",
    );
    expect(sanitizeExternalUrl("  http://offline-preview.feltlist.test/audio/1.mp3  ")).toBe(
      "http://offline-preview.feltlist.test/audio/1.mp3",
    );
  });

  it.each([
    null,
    undefined,
    "",
    "   ",
    "not-a-url",
    "/relative/track/1",
    "//example.com/track/1",
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml;utf8,<svg></svg>",
    "vbscript:msgbox(1)",
    "ftp://example.com/track.mp3",
    "file:///etc/passwd",
  ])(
    "CA-1: rejects unsafe, malformed, or empty URL %j and returns null without fallback",
    (url) => {
      expect(sanitizeExternalUrl(url)).toBeNull();
    },
  );

  it("CA-3: returns the provided fallback when URL is missing, malformed, or unsafe", () => {
    expect(sanitizeExternalUrl(null, DEFAULT_DEEZER_URL)).toBe(DEFAULT_DEEZER_URL);
    expect(sanitizeExternalUrl("", DEFAULT_DEEZER_URL)).toBe(DEFAULT_DEEZER_URL);
    expect(sanitizeExternalUrl("javascript:alert(1)", DEFAULT_ITUNES_URL)).toBe(DEFAULT_ITUNES_URL);
    expect(sanitizeExternalUrl("data:text/html,boom", DEFAULT_ITUNES_URL)).toBe(DEFAULT_ITUNES_URL);
    expect(sanitizeExternalUrl("not a url", DEFAULT_DEEZER_URL)).toBe(DEFAULT_DEEZER_URL);
  });
});

describe("normalizeTrackCoverUrl", () => {
  it("CA-1: trims and accepts http, https, and data:image/ cover URLs", () => {
    expect(normalizeTrackCoverUrl("  https://cdn.example.com/cover.jpg  ")).toBe(
      "https://cdn.example.com/cover.jpg",
    );
    expect(normalizeTrackCoverUrl("http://offline-covers.feltlist.test/1.jpg")).toBe(
      "http://offline-covers.feltlist.test/1.jpg",
    );
    expect(
      normalizeTrackCoverUrl("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'/>"),
    ).toBe("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect(normalizeTrackCoverUrl("  data:image/png;base64,iVBORw0KGgo=  ")).toBe(
      "data:image/png;base64,iVBORw0KGgo=",
    );
  });

  it.each([
    null,
    undefined,
    "",
    "   ",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "data:text/plain,hello",
    "ftp://cdn.example.com/cover.jpg",
    "/relative/cover.jpg",
    "not-a-url",
  ])("CA-1: returns null for empty, malformed, or unsupported cover URL %j", (coverUrl) => {
    expect(normalizeTrackCoverUrl(coverUrl)).toBeNull();
  });
});

describe("normalizeTrackReason", () => {
  it("CA-1: trims and returns non-empty track reason copy", () => {
    expect(normalizeTrackReason("Matches your upbeat morning mood")).toBe(
      "Matches your upbeat morning mood",
    );
    expect(normalizeTrackReason("  Warm synth groove  ")).toBe("Warm synth groove");
  });

  it("CA-1: returns null for undefined, empty, or whitespace-only reasons", () => {
    expect(normalizeTrackReason(undefined)).toBeNull();
    expect(normalizeTrackReason("")).toBeNull();
    expect(normalizeTrackReason("   ")).toBeNull();
    expect(normalizeTrackReason("\t\n")).toBeNull();
  });
});

describe("hasTrackPreview", () => {
  it("CA-2: returns true for deezer and itunes tracks with valid http(s) preview URLs", () => {
    expect(
      hasTrackPreview({
        previewSource: "deezer",
        previewUrl: "https://cdns-preview.example.com/track-1.mp3",
      }),
    ).toBe(true);
    expect(
      hasTrackPreview({
        previewSource: "itunes",
        previewUrl: "  http://audio-ssl.example.com/preview-2.m4a  ",
      }),
    ).toBe(true);
  });

  it.each([
    {
      previewSource: "none" as const,
      previewUrl: null,
    },
    {
      previewSource: "none" as const,
      previewUrl: "https://cdns-preview.example.com/track-1.mp3",
    },
    {
      previewSource: "deezer" as const,
      previewUrl: null,
    },
    {
      previewSource: "itunes" as const,
      previewUrl: null,
    },
    {
      previewSource: "deezer" as const,
      previewUrl: "",
    },
    {
      previewSource: "itunes" as const,
      previewUrl: "   ",
    },
    {
      previewSource: "deezer" as const,
      previewUrl: "javascript:alert(1)",
    },
    {
      previewSource: "itunes" as const,
      previewUrl: "data:audio/mpeg;base64,AAAA",
    },
    {
      previewSource: "deezer" as const,
      previewUrl: "not-a-valid-url",
    },
  ])("CA-2: returns false for inconsistent, empty, or unsafe preview %j", (track) => {
    expect(hasTrackPreview(track)).toBe(false);
  });
});

describe("resolveAttribution", () => {
  it("CA-3: exports default legal attribution constants", () => {
    expect(DEFAULT_DEEZER_URL).toBe("https://www.deezer.com");
    expect(DEFAULT_ITUNES_URL).toBe("https://www.apple.com/itunes/");
    expect(DEFAULT_ITUNES_NOTICE).toBe("provided courtesy of iTunes");
  });

  it("CA-3: always resolves Deezer and omits iTunes when providers only includes deezer", () => {
    const attribution: PlaylistAttribution = {
      providers: ["deezer"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com/en/",
      },
    };

    expect(resolveAttribution(attribution)).toEqual({
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com/en/",
      },
      itunes: null,
    });
  });

  it("CA-3: omits iTunes when providers does not include itunes even if the itunes object is present", () => {
    const attribution: PlaylistAttribution = {
      providers: ["deezer"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
      itunes: {
        name: "iTunes",
        notice: "provided courtesy of iTunes",
        url: "https://www.apple.com/itunes/",
      },
    };

    expect(resolveAttribution(attribution).itunes).toBeNull();
  });

  it("CA-3: resolves both Deezer and iTunes when providers includes itunes with complete metadata", () => {
    const attribution: PlaylistAttribution = {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com/en/",
      },
      itunes: {
        name: "iTunes",
        notice: "  provided courtesy of iTunes  ",
        url: "https://music.apple.com/us/browse",
      },
    };

    expect(resolveAttribution(attribution)).toEqual({
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com/en/",
      },
      itunes: {
        name: "iTunes",
        notice: "provided courtesy of iTunes",
        url: "https://music.apple.com/us/browse",
      },
    });
  });

  it("CA-3: falls back to default iTunes notice and URL when providers includes itunes but itunes details are omitted or blank", () => {
    const missingItunes: PlaylistAttribution = {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
    };

    expect(resolveAttribution(missingItunes)).toEqual({
      deezer: {
        name: "Deezer",
        url: DEFAULT_DEEZER_URL,
      },
      itunes: {
        name: "iTunes",
        notice: DEFAULT_ITUNES_NOTICE,
        url: DEFAULT_ITUNES_URL,
      },
    });

    const blankNotice: PlaylistAttribution = {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
      itunes: {
        name: "iTunes",
        notice: "   ",
        url: "https://www.apple.com/itunes/",
      },
    };

    expect(resolveAttribution(blankNotice).itunes).toEqual({
      name: "iTunes",
      notice: DEFAULT_ITUNES_NOTICE,
      url: DEFAULT_ITUNES_URL,
    });
  });

  it("CA-3: sanitizes invalid or unsafe Deezer and iTunes URLs to provider defaults", () => {
    const unsafeAttribution: PlaylistAttribution = {
      providers: ["deezer", "itunes"],
      deezer: {
        name: "Deezer",
        url: "javascript:alert(1)",
      },
      itunes: {
        name: "iTunes",
        notice: "provided courtesy of iTunes",
        url: "data:text/html,<script>alert(1)</script>",
      },
    };

    expect(resolveAttribution(unsafeAttribution)).toEqual({
      deezer: {
        name: "Deezer",
        url: DEFAULT_DEEZER_URL,
      },
      itunes: {
        name: "iTunes",
        notice: DEFAULT_ITUNES_NOTICE,
        url: DEFAULT_ITUNES_URL,
      },
    });
  });

  it("CA-3: keeps Deezer attribution even when providers only lists itunes", () => {
    const itunesOnly: PlaylistAttribution = {
      providers: ["itunes"],
      deezer: {
        name: "Deezer",
        url: "",
      },
      itunes: {
        name: "iTunes",
        notice: "provided courtesy of iTunes",
        url: "https://www.apple.com/itunes/",
      },
    };

    expect(resolveAttribution(itunesOnly)).toEqual({
      deezer: {
        name: "Deezer",
        url: DEFAULT_DEEZER_URL,
      },
      itunes: {
        name: "iTunes",
        notice: DEFAULT_ITUNES_NOTICE,
        url: DEFAULT_ITUNES_URL,
      },
    });
  });
});
