import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FeltlistApiError, type FeltlistApiClient, type GeneratePlaylistResponse } from "@/lib/api";

import { PlaylistProvider, usePlaylist } from "./playlist-provider";
import { PROMPT_MAX_LENGTH } from "./prompt-validation";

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

function createMockClient() {
  const generatePlaylist = vi.fn<FeltlistApiClient["generatePlaylist"]>();
  const getHealth = vi.fn<FeltlistApiClient["getHealth"]>();
  const client: FeltlistApiClient = { generatePlaylist, getHealth };
  return { client, generatePlaylist, getHealth };
}

function createWrapper(client: FeltlistApiClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <PlaylistProvider client={client}>{children}</PlaylistProvider>;
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PlaylistProvider and usePlaylist", () => {
  it("CA-3: throws a descriptive error when usePlaylist is called outside PlaylistProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => usePlaylist())).toThrow(/usePlaylist.*PlaylistProvider/i);
  });

  it("CA-3: trims valid prompt, passes AbortSignal, transitions idle -> loading -> success, and exposes playlist and lastPrompt", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const playlist = createPlaylistFixture();
    const { client, generatePlaylist, getHealth } = createMockClient();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    expect(result.current.status).toBe("idle");
    expect(result.current.playlist).toBeNull();
    expect(result.current.lastPrompt).toBeNull();
    expect(result.current.error).toBeNull();

    let requestPromise!: Promise<GeneratePlaylistResponse | null>;
    act(() => {
      requestPromise = result.current.generate("   30 minutes of upbeat indie rock   ");
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.error).toBeNull();
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(getHealth).not.toHaveBeenCalled();

    const [payload, options] = generatePlaylist.mock.calls[0]!;
    expect(payload).toEqual({ prompt: "30 minutes of upbeat indie rock" });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(options?.signal?.aborted).toBe(false);

    let resolved: GeneratePlaylistResponse | null = null;
    await act(async () => {
      deferred.resolve(playlist);
      resolved = await requestPromise;
    });

    expect(resolved).toEqual(playlist);
    expect(result.current.status).toBe("success");
    expect(result.current.playlist).toEqual(playlist);
    expect(result.current.lastPrompt).toBe("30 minutes of upbeat indie rock");
    expect(result.current.error).toBeNull();
  });

  it("CA-3: preserves partial fulfillment and attribution metadata intact on success", async () => {
    const partialPlaylist = createPlaylistFixture({
      title: "Short Sunset Mix",
      fulfillment: {
        status: "partial",
        reason: "insufficient_tracks",
        missingTracks: 2,
        missingDurationSec: 360,
        durationDeltaSec: -360,
        durationWithinTolerance: false,
      },
    });
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockResolvedValueOnce(partialPlaylist);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    await act(async () => {
      await result.current.generate("sunset coastal synthwave");
    });

    expect(result.current.status).toBe("success");
    expect(result.current.playlist?.fulfillment).toEqual(partialPlaylist.fulfillment);
    expect(result.current.playlist?.attribution).toEqual(partialPlaylist.attribution);
  });

  it("CA-3: blocks concurrent generate calls while status is loading", async () => {
    const firstDeferred = createDeferred<GeneratePlaylistResponse>();
    const firstPlaylist = createPlaylistFixture({ title: "First Mix" });
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockReturnValueOnce(firstDeferred.promise);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let firstPromise!: Promise<GeneratePlaylistResponse | null>;
    let secondResult: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      firstPromise = result.current.generate("first valid prompt");
      secondResult = await result.current.generate("second valid prompt");
    });

    expect(secondResult).toBeNull();
    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(generatePlaylist.mock.calls[0]?.[0]).toEqual({ prompt: "first valid prompt" });
    expect(result.current.status).toBe("loading");

    await act(async () => {
      firstDeferred.resolve(firstPlaylist);
      await firstPromise;
    });

    expect(result.current.status).toBe("success");
    expect(result.current.playlist).toEqual(firstPlaylist);
    expect(result.current.lastPrompt).toBe("first valid prompt");
  });

  it.each([
    ["empty string", ""],
    ["whitespace only", "   \n\t  "],
    ["two ASCII chars", "ab"],
    ["two ASCII chars with spaces", "  ab  "],
    ["1001 ASCII chars", "a".repeat(PROMPT_MAX_LENGTH + 1)],
    ["1001 emojis with surrounding spaces", `  ${"🎧".repeat(PROMPT_MAX_LENGTH + 1)}  `],
  ])("CA-3: ignores invalid prompt (%s) without calling the API client", async (_label, input) => {
    const { client, generatePlaylist } = createMockClient();

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let response: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      response = await result.current.generate(input);
    });

    expect(response).toBeNull();
    expect(generatePlaylist).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.playlist).toBeNull();
    expect(result.current.lastPrompt).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("CA-3: accepts 3 non-BMP emojis as a valid minimum-length prompt", async () => {
    const playlist = createPlaylistFixture({ title: "Emoji Vibes" });
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockResolvedValueOnce(playlist);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let response: GeneratePlaylistResponse | null = null;
    await act(async () => {
      response = await result.current.generate("  🎧🎵🔥  ");
    });

    expect(generatePlaylist).toHaveBeenCalledTimes(1);
    expect(generatePlaylist.mock.calls[0]?.[0]).toEqual({ prompt: "🎧🎵🔥" });
    expect(response).toEqual(playlist);
    expect(result.current.status).toBe("success");
    expect(result.current.playlist).toEqual(playlist);
    expect(result.current.lastPrompt).toBe("🎧🎵🔥");
  });

  it("CA-3: transitions to error on FeltlistApiError rejection and clears error with clearError()", async () => {
    const apiError = new FeltlistApiError({
      code: "RATE_LIMITED",
      message: "Too many requests",
      status: 429,
      requestId: "req-429",
      retryAfterSeconds: 30,
    });
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockRejectedValueOnce(apiError);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let response: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      response = await result.current.generate("late night ambient focus");
    });

    expect(response).toBeNull();
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe(apiError);
    expect(result.current.playlist).toBeNull();

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.status).toBe("idle");
  });

  it("CA-5: cancel() aborts the active signal, returns status to idle without error, and ignores a late resolution", async () => {
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const latePlaylist = createPlaylistFixture({ title: "Stale Mix" });
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let pendingPromise!: Promise<GeneratePlaylistResponse | null>;
    act(() => {
      pendingPromise = result.current.generate("rainy afternoon jazz");
    });

    const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    expect(result.current.status).toBe("loading");

    act(() => {
      result.current.cancel();
    });

    expect(signal?.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
    expect(result.current.playlist).toBeNull();

    let resolved: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      deferred.resolve(latePlaylist);
      resolved = await pendingPromise;
    });

    expect(resolved).toBeNull();
    expect(result.current.status).toBe("idle");
    expect(result.current.playlist).toBeNull();
    expect(result.current.lastPrompt).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it.each([
    [
      "ABORTED",
      new FeltlistApiError({
        code: "ABORTED",
        message: "Request aborted",
        status: null,
      }),
    ],
    [
      "NETWORK_ERROR",
      new FeltlistApiError({
        code: "NETWORK_ERROR",
        message: "Network request failed",
        status: null,
      }),
    ],
  ])(
    "CA-5: cancel() ignores a late %s rejection without setting error state",
    async (_code, lateError) => {
      const deferred = createDeferred<GeneratePlaylistResponse>();
      const { client, generatePlaylist } = createMockClient();
      generatePlaylist.mockReturnValueOnce(deferred.promise);

      const { result } = renderHook(() => usePlaylist(), {
        wrapper: createWrapper(client),
      });

      let pendingPromise!: Promise<GeneratePlaylistResponse | null>;
      act(() => {
        pendingPromise = result.current.generate("cozy acoustic soul");
      });

      const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;

      act(() => {
        result.current.cancel();
      });

      expect(signal?.aborted).toBe(true);
      expect(result.current.status).toBe("idle");
      expect(result.current.error).toBeNull();

      let resolved: GeneratePlaylistResponse | null | undefined;
      await act(async () => {
        deferred.reject(lateError);
        resolved = await pendingPromise;
      });

      expect(resolved).toBeNull();
      expect(result.current.status).toBe("idle");
      expect(result.current.error).toBeNull();
      expect(result.current.playlist).toBeNull();
    },
  );

  it("CA-5: cancel() preserves a previously loaded playlist when aborting a follow-up request", async () => {
    const firstPlaylist = createPlaylistFixture({ title: "Saved Mix" });
    const secondDeferred = createDeferred<GeneratePlaylistResponse>();
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockResolvedValueOnce(firstPlaylist);
    generatePlaylist.mockReturnValueOnce(secondDeferred.promise);

    const { result } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    await act(async () => {
      await result.current.generate("first saved prompt");
    });

    expect(result.current.status).toBe("success");
    expect(result.current.playlist).toEqual(firstPlaylist);

    let secondPromise!: Promise<GeneratePlaylistResponse | null>;
    act(() => {
      secondPromise = result.current.generate("second cancelled prompt");
    });

    const secondSignal = generatePlaylist.mock.calls[1]?.[1]?.signal;

    act(() => {
      result.current.cancel();
    });

    expect(secondSignal?.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
    expect(result.current.playlist).toEqual(firstPlaylist);

    await act(async () => {
      secondDeferred.resolve(createPlaylistFixture({ title: "Discarded Mix" }));
      await secondPromise;
    });

    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
    expect(result.current.playlist).toEqual(firstPlaylist);
  });

  it("CA-5: aborts in-flight request on unmount without leaks or stale state errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const { result, unmount } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let pendingPromise!: Promise<GeneratePlaylistResponse | null>;
    act(() => {
      pendingPromise = result.current.generate("evening drive synthwave");
    });

    const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);

    let settled: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      deferred.resolve(createPlaylistFixture({ title: "Late Unmounted Mix" }));
      settled = await pendingPromise;
    });

    expect(settled).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("CA-5: aborts in-flight request on unmount and swallows late ABORTED rejection cleanly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deferred = createDeferred<GeneratePlaylistResponse>();
    const { client, generatePlaylist } = createMockClient();
    generatePlaylist.mockReturnValueOnce(deferred.promise);

    const { result, unmount } = renderHook(() => usePlaylist(), {
      wrapper: createWrapper(client),
    });

    let pendingPromise!: Promise<GeneratePlaylistResponse | null>;
    act(() => {
      pendingPromise = result.current.generate("midnight lo-fi study");
    });

    const signal = generatePlaylist.mock.calls[0]?.[1]?.signal;
    unmount();

    expect(signal?.aborted).toBe(true);

    let settled: GeneratePlaylistResponse | null | undefined;
    await act(async () => {
      deferred.reject(
        new FeltlistApiError({
          code: "ABORTED",
          message: "Request aborted",
          status: null,
        }),
      );
      settled = await pendingPromise;
    });

    expect(settled).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
