import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isPlaylistResponse, type GeneratePlaylistResponse } from "@/lib/api";

import {
  PLAYLIST_SESSION_SCHEMA_VERSION,
  PLAYLIST_SESSION_STORAGE_KEY,
  clearStoredSessionPlaylist,
  isStoredSessionPlaylist,
  readStoredSessionPlaylist,
  writeStoredSessionPlaylist,
  type StoredSessionPlaylist,
} from "./playlist-session-storage";

function createCompletePlaylistFixture(
  overrides: Partial<GeneratePlaylistResponse> = {},
): GeneratePlaylistResponse {
  return {
    title: "Morning Stride",
    moodSummary: "Upbeat indie rock paced for a brisk 30-minute run.",
    coverCollageUrls: ["https://cdn.example.com/cover-1.jpg"],
    totalDurationSec: 1800,
    trackCount: 1,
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
      resolvedCount: 1,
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

function createPartialPlaylistFixture(): GeneratePlaylistResponse {
  return createCompletePlaylistFixture({
    title: "Late Night Rain",
    moodSummary: "Quiet ambient piano for unwinding after midnight.",
    totalDurationSec: 900,
    trackCount: 2,
    fulfillment: {
      status: "partial",
      reason: "insufficient_tracks",
      missingTracks: 2,
      missingDurationSec: 360,
      durationDeltaSec: -360,
      durationWithinTolerance: false,
    },
    attribution: {
      providers: ["deezer"],
      deezer: {
        name: "Deezer",
        url: "https://www.deezer.com",
      },
    },
    tracks: [
      {
        isrc: "GBAYE0601498",
        deezerTrackId: "9988776",
        title: "Windowpane",
        artist: "Quiet Keys",
        album: "After Midnight",
        durationSec: 450,
        explicit: false,
        popularityRank: 180000,
        coverUrl: "https://cdn.example.com/track-2.jpg",
        previewUrl: "https://cdn.example.com/preview-2.mp3",
        previewSource: "deezer",
        externalUrl: "https://www.deezer.com/track/9988776",
      },
      {
        isrc: null,
        deezerTrackId: "9988777",
        title: "Distant Thunder",
        artist: "Still Hours",
        album: "After Midnight",
        durationSec: 450,
        explicit: false,
        popularityRank: 95000,
        coverUrl: null,
        previewUrl: null,
        previewSource: "none",
        externalUrl: "https://www.deezer.com/track/9988777",
      },
    ],
  });
}

function createSecurityError(): DOMException {
  return new DOMException("The operation is insecure.", "SecurityError");
}

function createQuotaExceededError(): DOMException {
  return new DOMException("The quota has been exceeded.", "QuotaExceededError");
}

describe("isPlaylistResponse (exported from @/lib/api)", () => {
  it("CA-1: accepts valid complete and partial GeneratePlaylistResponse payloads", () => {
    expect(isPlaylistResponse(createCompletePlaylistFixture())).toBe(true);
    expect(isPlaylistResponse(createPartialPlaylistFixture())).toBe(true);
  });

  it.each([
    ["null", null],
    ["primitive", "playlist"],
    ["array", []],
    ["missing tracks", { ...createCompletePlaylistFixture(), tracks: undefined }],
    [
      "invalid fulfillment status",
      {
        ...createCompletePlaylistFixture(),
        fulfillment: {
          ...createCompletePlaylistFixture().fulfillment,
          status: "unknown",
        },
      },
    ],
    ["missing attribution", { ...createCompletePlaylistFixture(), attribution: undefined }],
    [
      "invalid track previewSource",
      {
        ...createCompletePlaylistFixture(),
        tracks: [
          {
            ...createCompletePlaylistFixture().tracks[0],
            previewSource: "spotify",
          },
        ],
      },
    ],
    [
      "track missing externalUrl",
      {
        ...createCompletePlaylistFixture(),
        tracks: [
          {
            ...createCompletePlaylistFixture().tracks[0],
            externalUrl: undefined,
          },
        ],
      },
    ],
  ])("CA-4: rejects invalid playlist payload (%s)", (_label, candidate) => {
    expect(isPlaylistResponse(candidate)).toBe(false);
  });
});

describe("playlist-session-storage", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it("CA-1: exposes the expected storage key and schema version", () => {
    expect(PLAYLIST_SESSION_STORAGE_KEY).toBe("feltlist-last-playlist");
    expect(PLAYLIST_SESSION_SCHEMA_VERSION).toBe(1);
  });

  it("CA-1: validates well-formed StoredSessionPlaylist envelopes with complete and partial responses", () => {
    const completeEnvelope: StoredSessionPlaylist = {
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "30 minutes of upbeat indie rock",
      playlist: createCompletePlaylistFixture(),
    };
    const partialEnvelope: StoredSessionPlaylist = {
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "late night ambient piano",
      playlist: createPartialPlaylistFixture(),
    };

    expect(isStoredSessionPlaylist(completeEnvelope)).toBe(true);
    expect(isStoredSessionPlaylist(partialEnvelope)).toBe(true);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["primitive", "invalid"],
    ["array", []],
    [
      "wrong schema version",
      {
        version: 2,
        prompt: "chill beats",
        playlist: createCompletePlaylistFixture(),
      },
    ],
    [
      "string schema version",
      {
        version: "1",
        prompt: "chill beats",
        playlist: createCompletePlaylistFixture(),
      },
    ],
    [
      "missing schema version",
      {
        prompt: "chill beats",
        playlist: createCompletePlaylistFixture(),
      },
    ],
    [
      "missing prompt",
      {
        version: 1,
        playlist: createCompletePlaylistFixture(),
      },
    ],
    [
      "non-string prompt",
      {
        version: 1,
        prompt: 123,
        playlist: createCompletePlaylistFixture(),
      },
    ],
    [
      "playlist missing tracks",
      {
        version: 1,
        prompt: "chill beats",
        playlist: {
          ...createCompletePlaylistFixture(),
          tracks: undefined,
        },
      },
    ],
    [
      "playlist missing attribution",
      {
        version: 1,
        prompt: "chill beats",
        playlist: {
          ...createCompletePlaylistFixture(),
          attribution: null,
        },
      },
    ],
    [
      "playlist with invalid fulfillment status",
      {
        version: 1,
        prompt: "chill beats",
        playlist: {
          ...createCompletePlaylistFixture(),
          fulfillment: {
            ...createCompletePlaylistFixture().fulfillment,
            status: "pending",
          },
        },
      },
    ],
  ])("CA-4: isStoredSessionPlaylist rejects %s", (_label, candidate) => {
    expect(isStoredSessionPlaylist(candidate)).toBe(false);
  });

  it("CA-1: returns null when sessionStorage is empty", () => {
    expect(readStoredSessionPlaylist()).toBeNull();
  });

  it("CA-1: round-trips a complete playlist with Deezer and iTunes attribution", () => {
    const playlist = createCompletePlaylistFixture();

    writeStoredSessionPlaylist({
      prompt: "30 minutes of upbeat indie rock",
      playlist,
    });

    const raw = window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "30 minutes of upbeat indie rock",
      playlist,
    });

    expect(readStoredSessionPlaylist()).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "30 minutes of upbeat indie rock",
      playlist,
    });
  });

  it("CA-1: round-trips a partial playlist and preserves tracks with previewUrl null", () => {
    const partialPlaylist = createPartialPlaylistFixture();

    writeStoredSessionPlaylist({
      prompt: "late night ambient piano",
      playlist: partialPlaylist,
    });

    const restored = readStoredSessionPlaylist();
    expect(restored).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "late night ambient piano",
      playlist: partialPlaylist,
    });
    expect(restored?.playlist.fulfillment.status).toBe("partial");
    expect(restored?.playlist.tracks[1]?.previewUrl).toBeNull();
    expect(restored?.playlist.tracks[1]?.previewSource).toBe("none");
  });

  it("CA-1: overwrites the previous entry cleanly on subsequent writes", () => {
    const firstPlaylist = createCompletePlaylistFixture({ title: "First Mix" });
    const secondPlaylist = createPartialPlaylistFixture();

    writeStoredSessionPlaylist({ prompt: "first prompt", playlist: firstPlaylist });
    writeStoredSessionPlaylist({ prompt: "second prompt", playlist: secondPlaylist });

    expect(readStoredSessionPlaylist()).toEqual({
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt: "second prompt",
      playlist: secondPlaylist,
    });
  });

  it("CA-1: clearStoredSessionPlaylist removes only the playlist entry and is safe when absent", () => {
    window.sessionStorage.setItem("unrelated-key", "keep-me");
    writeStoredSessionPlaylist({
      prompt: "morning jog",
      playlist: createCompletePlaylistFixture(),
    });

    clearStoredSessionPlaylist();

    expect(readStoredSessionPlaylist()).toBeNull();
    expect(window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY)).toBeNull();
    expect(window.sessionStorage.getItem("unrelated-key")).toBe("keep-me");

    expect(() => clearStoredSessionPlaylist()).not.toThrow();
  });

  it.each([
    ["malformed JSON", "{not-valid-json"],
    [
      "unknown schema version",
      JSON.stringify({
        version: 99,
        prompt: "chill beats",
        playlist: createCompletePlaylistFixture(),
      }),
    ],
    [
      "missing prompt",
      JSON.stringify({
        version: 1,
        playlist: createCompletePlaylistFixture(),
      }),
    ],
    [
      "non-string prompt",
      JSON.stringify({
        version: 1,
        prompt: { text: "chill beats" },
        playlist: createCompletePlaylistFixture(),
      }),
    ],
    [
      "payload failing isPlaylistResponse",
      JSON.stringify({
        version: 1,
        prompt: "chill beats",
        playlist: {
          title: "Broken Mix",
          tracks: [],
        },
      }),
    ],
  ])("CA-4: returns null silently when sessionStorage contains %s", (_label, rawValue) => {
    window.sessionStorage.setItem(PLAYLIST_SESSION_STORAGE_KEY, rawValue);

    expect(() => readStoredSessionPlaylist()).not.toThrow();
    expect(readStoredSessionPlaylist()).toBeNull();
  });

  it("CA-4: degrades silently when Storage methods throw SecurityError or QuotaExceededError", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw createSecurityError();
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw createQuotaExceededError();
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw createSecurityError();
    });

    expect(() => readStoredSessionPlaylist()).not.toThrow();
    expect(readStoredSessionPlaylist()).toBeNull();

    expect(() =>
      writeStoredSessionPlaylist({
        prompt: "quota test",
        playlist: createCompletePlaylistFixture(),
      }),
    ).not.toThrow();

    expect(() => clearStoredSessionPlaylist()).not.toThrow();
  });

  it("CA-4: degrades silently when setItem throws SecurityError", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw createSecurityError();
    });

    expect(() =>
      writeStoredSessionPlaylist({
        prompt: "security test",
        playlist: createCompletePlaylistFixture(),
      }),
    ).not.toThrow();
  });

  it("CA-4: degrades silently when accessing window.sessionStorage throws SecurityError", () => {
    vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
      throw createSecurityError();
    });

    expect(readStoredSessionPlaylist()).toBeNull();
    expect(() =>
      writeStoredSessionPlaylist({
        prompt: "blocked storage",
        playlist: createCompletePlaylistFixture(),
      }),
    ).not.toThrow();
    expect(() => clearStoredSessionPlaylist()).not.toThrow();
  });

  it("CA-4: is SSR-safe when window is undefined", () => {
    vi.stubGlobal("window", undefined);

    expect(readStoredSessionPlaylist()).toBeNull();
    expect(() =>
      writeStoredSessionPlaylist({
        prompt: "ssr prompt",
        playlist: createCompletePlaylistFixture(),
      }),
    ).not.toThrow();
    expect(() => clearStoredSessionPlaylist()).not.toThrow();
  });
});
