import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_API_BASE_URL,
  apiClient,
  createApiClient,
  createRequestId,
  generatePlaylist,
  getHealth,
  resolveApiBaseUrl,
} from "./client";
import {
  BACKEND_ERROR_CODES,
  FeltlistApiError,
  isBackendErrorCode,
  isFeltlistApiError,
  isRetryableErrorCode,
  mapFetchError,
  mapHttpErrorResponse,
  parseRetryAfter,
} from "./errors";
import * as apiBarrel from "./index";
import type {
  ApiClientConfig,
  ApiErrorCode,
  ApiRequestOptions,
  BackendErrorCode,
  ClientErrorCode,
  DeezerAttribution,
  ErrorDetail,
  ErrorEnvelope,
  FeltlistApiClient,
  FeltlistApiErrorOptions,
  GeneratePlaylistRequest,
  GeneratePlaylistResponse,
  HealthResponse,
  ItunesAttribution,
  PlaylistAttribution,
  PlaylistConstraintsApplied,
  PlaylistFulfillment,
  PlaylistMetrics,
  PlaylistTrack,
} from "./index";

const REQUEST_ID_PATTERN = /^[\w.:-]{1,128}$/;

const COMPLETE_PLAYLIST_RESPONSE: GeneratePlaylistResponse = {
  title: "Morning Run Indie",
  moodSummary: "Upbeat indie rock for a crisp morning run.",
  coverCollageUrls: [
    "https://cdn-images.dzcdn.net/images/cover/a/500x500.jpg",
    "https://cdn-images.dzcdn.net/images/cover/b/500x500.jpg",
  ],
  totalDurationSec: 390,
  trackCount: 2,
  fulfillment: {
    status: "complete",
    reason: null,
    missingTracks: 0,
    missingDurationSec: 0,
    durationDeltaSec: 0,
    durationWithinTolerance: true,
  },
  constraintsApplied: {
    targetDurationSec: 390,
    targetTrackCount: 2,
    allowExplicit: false,
    popularityBalance: "balanced",
    moodTags: ["indie", "upbeat", "running"],
    seedArtists: ["Two Door Cinema Club"],
    excludedArtists: [],
  },
  attribution: {
    providers: ["deezer"],
    deezer: {
      name: "Deezer",
      url: "https://www.deezer.com",
    },
  },
  metrics: {
    llmCalls: 1,
    retryCount: 0,
    retryOutcome: "not_needed",
    resolvedCount: 2,
    fallbackUsedCount: 0,
    latencyMs: 1850,
  },
  tracks: [
    {
      isrc: "GBCEL0900516",
      deezerTrackId: "123456",
      title: "What You Know",
      artist: "Two Door Cinema Club",
      album: "Tourist History",
      durationSec: 190,
      explicit: false,
      popularityRank: 120,
      coverUrl: "https://cdn-images.dzcdn.net/images/cover/a/500x500.jpg",
      previewUrl: "https://cdns-preview.dzcdn.net/stream/track-a.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/123456",
      reason: "High-tempo guitar opener",
    },
    {
      isrc: "USRC11100421",
      deezerTrackId: "654321",
      title: "Tongue Tied",
      artist: "Grouplove",
      album: "Never Trust a Happy Song",
      durationSec: 200,
      explicit: false,
      popularityRank: 180,
      coverUrl: "https://cdn-images.dzcdn.net/images/cover/b/500x500.jpg",
      previewUrl: "https://cdns-preview.dzcdn.net/stream/track-b.mp3",
      previewSource: "deezer",
      externalUrl: "https://www.deezer.com/track/654321",
    },
  ],
};

const PARTIAL_PLAYLIST_WITH_ITUNES_AND_NO_PREVIEW: GeneratePlaylistResponse = {
  ...COMPLETE_PLAYLIST_RESPONSE,
  title: "Rainy Night Focus",
  moodSummary: "Calm instrumental tracks with one fallback preview.",
  totalDurationSec: 210,
  trackCount: 2,
  fulfillment: {
    status: "partial",
    reason: "insufficient_tracks",
    missingTracks: 3,
    missingDurationSec: 540,
    durationDeltaSec: -540,
    durationWithinTolerance: false,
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
    llmCalls: 2,
    retryCount: 1,
    retryOutcome: "succeeded",
    resolvedCount: 2,
    fallbackUsedCount: 1,
    latencyMs: 3120,
  },
  tracks: [
    {
      isrc: "USNO11200001",
      deezerTrackId: "111222",
      title: "Quiet Rain",
      artist: "Ambient Trio",
      album: "Late Hours",
      durationSec: 120,
      explicit: false,
      popularityRank: 950,
      coverUrl: "https://cdn-images.dzcdn.net/images/cover/c/500x500.jpg",
      previewUrl: "https://audio-ssl.itunes.apple.com/preview-quiet-rain.m4a",
      previewSource: "itunes",
      externalUrl: "https://www.deezer.com/track/111222",
    },
    {
      isrc: null,
      deezerTrackId: "333444",
      title: "No Preview Track",
      artist: "Indie Duo",
      album: "Unpreviewed",
      durationSec: 90,
      explicit: false,
      popularityRank: 1200,
      coverUrl: null,
      previewUrl: null,
      previewSource: "none",
      externalUrl: "https://www.deezer.com/track/333444",
    },
  ],
};

const HEALTH_RESPONSE: HealthResponse = {
  status: "ok",
  version: "1.0.0",
  uptimeSec: 42,
};

function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function getCall(mockFetch: ReturnType<typeof vi.fn<typeof fetch>>, index = 0) {
  const call = mockFetch.mock.calls[index];
  if (!call) {
    throw new Error(`Expected fetch call at index ${index}`);
  }
  const [input, init] = call;
  const url = input instanceof Request ? input.url : String(input);
  const headers = new Headers(init?.headers);
  return { input, init, url, headers };
}

async function captureRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("Expected promise to reject");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolveApiBaseUrl and createRequestId", () => {
  it("CA-1: falls back to http://localhost:3001 when NEXT_PUBLIC_API_URL is missing or blank", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(DEFAULT_API_BASE_URL).toBe("http://localhost:3001");
    expect(resolveApiBaseUrl()).toBe("http://localhost:3001");

    vi.stubEnv("NEXT_PUBLIC_API_URL", "   ");
    expect(resolveApiBaseUrl()).toBe("http://localhost:3001");

    vi.stubEnv("NEXT_PUBLIC_API_URL", undefined as unknown as string);
    expect(resolveApiBaseUrl()).toBe("http://localhost:3001");
  });

  it("CA-1: uses NEXT_PUBLIC_API_URL and strips single or multiple trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.feltlist.dev");
    expect(resolveApiBaseUrl()).toBe("https://api.feltlist.dev");

    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.feltlist.dev/");
    expect(resolveApiBaseUrl()).toBe("https://api.feltlist.dev");

    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.feltlist.dev///");
    expect(resolveApiBaseUrl()).toBe("https://api.feltlist.dev");

    vi.stubEnv("NEXT_PUBLIC_API_URL", "  https://api.feltlist.dev/v1/  ");
    expect(resolveApiBaseUrl()).toBe("https://api.feltlist.dev/v1");
  });

  it("CA-1: prefers explicit override over NEXT_PUBLIC_API_URL and normalizes trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://env.feltlist.dev/");
    expect(resolveApiBaseUrl("https://override.feltlist.dev///")).toBe(
      "https://override.feltlist.dev",
    );
  });

  it("CA-3: createRequestId returns unique IDs matching the OpenAPI header pattern", () => {
    const first = createRequestId();
    const second = createRequestId();

    expect(first).toMatch(REQUEST_ID_PATTERN);
    expect(second).toMatch(REQUEST_ID_PATTERN);
    expect(first).not.toBe(second);
  });
});

describe("createApiClient — successful responses", () => {
  it("CA-1: generatePlaylist sends POST /playlists/generate with JSON headers, body, and explicit X-Request-Id", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        jsonResponse(COMPLETE_PLAYLIST_RESPONSE, 200, { "X-Request-Id": "req-explicit-123" }),
      );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev///",
      fetch: mockFetch,
    });
    const payload: GeneratePlaylistRequest = {
      prompt: "30 minutes of upbeat indie rock for a morning run",
    };

    const result = await client.generatePlaylist(payload, { requestId: "req-explicit-123" });

    expect(result).toEqual(COMPLETE_PLAYLIST_RESPONSE);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const { url, init, headers } = getCall(mockFetch);
    expect(url).toBe("https://api.feltlist.dev/playlists/generate");
    expect(init?.method).toBe("POST");
    expect(headers.get("Content-Type")).toContain("application/json");
    expect(headers.get("Accept")).toContain("application/json");
    expect(headers.get("X-Request-Id")).toBe("req-explicit-123");
    expect(typeof init?.body).toBe("string");
    expect(JSON.parse(init?.body as string)).toEqual(payload);
  });

  it("CA-3: generatePlaylist auto-generates X-Request-Id when omitted or blank", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(COMPLETE_PLAYLIST_RESPONSE))
      .mockResolvedValueOnce(jsonResponse(COMPLETE_PLAYLIST_RESPONSE));
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    await client.generatePlaylist({ prompt: "late night synthwave" });
    await client.generatePlaylist({ prompt: "late night synthwave" }, { requestId: "   " });

    const firstId = getCall(mockFetch, 0).headers.get("X-Request-Id");
    const secondId = getCall(mockFetch, 1).headers.get("X-Request-Id");

    expect(firstId).toMatch(REQUEST_ID_PATTERN);
    expect(secondId).toMatch(REQUEST_ID_PATTERN);
    expect(firstId).not.toBe(secondId);
  });

  it("CA-1: generatePlaylist preserves partial fulfillment, null previewUrl, and iTunes attribution", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(PARTIAL_PLAYLIST_WITH_ITUNES_AND_NO_PREVIEW));
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev/",
      fetch: mockFetch,
    });

    const result = await client.generatePlaylist({ prompt: "calm rainy night focus" });

    expect(result).toEqual(PARTIAL_PLAYLIST_WITH_ITUNES_AND_NO_PREVIEW);
    expect(result.fulfillment.status).toBe("partial");
    expect(result.attribution.itunes).toEqual({
      name: "iTunes",
      notice: "provided courtesy of iTunes",
      url: "https://www.apple.com/itunes/",
    });
    expect(result.tracks[1]?.previewUrl).toBeNull();
    expect(result.tracks[1]?.previewSource).toBe("none");
    expect(result.tracks[1]?.externalUrl).toBe("https://www.deezer.com/track/333444");
  });

  it("CA-1: resolves NEXT_PUBLIC_API_URL dynamically without double slashes when baseUrl is omitted", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://dynamic.feltlist.dev/");
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(HEALTH_RESPONSE));
    const client = createApiClient({ fetch: mockFetch });

    const health = await client.getHealth();

    expect(health).toEqual(HEALTH_RESPONSE);
    expect(getCall(mockFetch).url).toBe("https://dynamic.feltlist.dev/health");
  });

  it("CA-1: getHealth sends GET /health with Accept and X-Request-Id headers and returns typed payload", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(HEALTH_RESPONSE, 200, { "X-Request-Id": "req-health-1" }));
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev/",
      fetch: mockFetch,
    });

    const health = await client.getHealth({ requestId: "req-health-1" });

    expect(health).toEqual(HEALTH_RESPONSE);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const { url, init, headers } = getCall(mockFetch);
    expect(url).toBe("https://api.feltlist.dev/health");
    expect((init?.method ?? "GET").toUpperCase()).toBe("GET");
    expect(headers.get("Accept")).toContain("application/json");
    expect(headers.get("X-Request-Id")).toBe("req-health-1");
  });
});

describe("createApiClient — HTTP error mapping and malformed responses", () => {
  const errorCases: ReadonlyArray<{
    label: string;
    status: number;
    code: BackendErrorCode;
    message: string;
    requestId: string;
    details?: ErrorDetail["details"];
    extraHeaders?: HeadersInit;
    expectedRetryAfterSeconds: number | null;
    expectedRetryable: boolean;
  }> = [
    {
      label: "400 VALIDATION_ERROR",
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Prompt must be at least 3 characters",
      requestId: "req-400",
      details: ["prompt must be longer than or equal to 3 characters"],
      expectedRetryAfterSeconds: null,
      expectedRetryable: false,
    },
    {
      label: "422 INSUFFICIENT_TRACKS",
      status: 422,
      code: "INSUFFICIENT_TRACKS",
      message: "Could not resolve enough verified tracks",
      requestId: "req-422",
      details: { resolvedCount: 0 },
      expectedRetryAfterSeconds: null,
      expectedRetryable: false,
    },
    {
      label: "429 RATE_LIMITED with Retry-After",
      status: 429,
      code: "RATE_LIMITED",
      message: "Too many requests",
      requestId: "req-429-rate",
      extraHeaders: { "Retry-After": "45" },
      expectedRetryAfterSeconds: 45,
      expectedRetryable: true,
    },
    {
      label: "429 LLM_QUOTA_EXCEEDED without Retry-After",
      status: 429,
      code: "LLM_QUOTA_EXCEEDED",
      message: "LLM quota exceeded",
      requestId: "req-429-quota",
      expectedRetryAfterSeconds: null,
      expectedRetryable: false,
    },
    {
      label: "500 INTERNAL_ERROR",
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Internal server error",
      requestId: "req-500",
      expectedRetryAfterSeconds: null,
      expectedRetryable: true,
    },
    {
      label: "503 LLM_UNAVAILABLE",
      status: 503,
      code: "LLM_UNAVAILABLE",
      message: "LLM provider unavailable",
      requestId: "req-503-llm",
      expectedRetryAfterSeconds: null,
      expectedRetryable: true,
    },
    {
      label: "503 CATALOG_UNAVAILABLE",
      status: 503,
      code: "CATALOG_UNAVAILABLE",
      message: "Catalog provider unavailable",
      requestId: "req-503-catalog",
      expectedRetryAfterSeconds: null,
      expectedRetryable: true,
    },
    {
      label: "504 REQUEST_TIMEOUT",
      status: 504,
      code: "REQUEST_TIMEOUT",
      message: "Upstream request timed out",
      requestId: "req-504",
      expectedRetryAfterSeconds: null,
      expectedRetryable: true,
    },
  ];

  it.each(errorCases)(
    "CA-2: generatePlaylist maps $label to FeltlistApiError",
    async ({
      status,
      code,
      message,
      requestId,
      details,
      extraHeaders,
      expectedRetryAfterSeconds,
      expectedRetryable,
    }) => {
      const envelope: ErrorEnvelope = {
        error: {
          code,
          message,
          requestId,
          ...(details !== undefined ? { details } : {}),
        },
      };
      const mockFetch = vi
        .fn<typeof fetch>()
        .mockResolvedValue(jsonResponse(envelope, status, extraHeaders));
      const client = createApiClient({
        baseUrl: "https://api.feltlist.dev",
        fetch: mockFetch,
      });

      const rejected = await captureRejection(
        client.generatePlaylist({ prompt: "test prompt" }, { requestId: "req-sent" }),
      );

      expect(isFeltlistApiError(rejected)).toBe(true);
      if (!isFeltlistApiError(rejected)) return;
      expect(rejected.code).toBe(code);
      expect(rejected.status).toBe(status);
      expect(rejected.message).toBe(message);
      expect(rejected.requestId).toBe(requestId);
      expect(rejected.details).toEqual(details);
      expect(rejected.retryAfterSeconds).toBe(expectedRetryAfterSeconds);
      expect(rejected.retryable).toBe(expectedRetryable);
    },
  );

  it("CA-2: generatePlaylist handles 502 HTML non-JSON error preserving X-Request-Id header", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("<html><body>502 Bad Gateway</body></html>", {
        status: 502,
        headers: {
          "Content-Type": "text/html",
          "X-Request-Id": "req-proxy-502",
        },
      }),
    );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(
      client.generatePlaylist({ prompt: "test prompt" }, { requestId: "req-sent-502" }),
    );

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("UNKNOWN_ERROR");
    expect(rejected.status).toBe(502);
    expect(rejected.requestId).toBe("req-proxy-502");
    expect(rejected.retryAfterSeconds).toBeNull();
    expect(rejected.retryable).toBe(true);
  });

  it("CA-3: generatePlaylist falls back to sent requestId when error response omits X-Request-Id", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("<html><body>Gateway Timeout</body></html>", {
        status: 504,
        headers: { "Content-Type": "text/html" },
      }),
    );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(
      client.generatePlaylist({ prompt: "test prompt" }, { requestId: "req-sent-504" }),
    );

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("REQUEST_TIMEOUT");
    expect(rejected.status).toBe(504);
    expect(rejected.requestId).toBe("req-sent-504");
    expect(rejected.retryable).toBe(true);
  });

  const { tracks, attribution } = PARTIAL_PLAYLIST_WITH_ITUNES_AND_NO_PREVIEW;
  it.each([
    ["missing externalUrl", { tracks: [tracks[0], { ...tracks[1], externalUrl: undefined }] }],
    ["invalid previewUrl", { tracks: [{ ...tracks[0], previewUrl: 42 }, tracks[1]] }],
    ["unknown previewSource", { tracks: [{ ...tracks[0], previewSource: "other" }, tracks[1]] }],
    ["unknown provider", { attribution: { ...attribution, providers: ["deezer", "other"] } }],
    ["missing Deezer credit", { attribution: { ...attribution, deezer: undefined } }],
    [
      "incorrect Deezer name",
      { attribution: { ...attribution, deezer: { ...attribution.deezer, name: "other" } } },
    ],
    [
      "missing iTunes notice",
      { attribution: { ...attribution, itunes: { ...attribution.itunes, notice: undefined } } },
    ],
  ] as const)("CA-4: rejects 200 OK with %s", async (_, overrides) => {
    const body = { ...PARTIAL_PLAYLIST_WITH_ITUNES_AND_NO_PREVIEW, ...overrides };
    const client = createApiClient({
      fetch: vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(body)),
    });

    const error = await captureRejection(client.generatePlaylist({ prompt: "rainy night" }));

    expect(error).toBeInstanceOf(FeltlistApiError);
    expect(error).toMatchObject({ code: "INVALID_RESPONSE", status: 200, retryable: false });
  });

  it("CA-4: generatePlaylist throws INVALID_RESPONSE when 200 OK body is malformed JSON", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("{not-valid-json", {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "X-Request-Id": "req-invalid-json",
        },
      }),
    );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(
      client.generatePlaylist({ prompt: "test prompt" }, { requestId: "req-sent-invalid" }),
    );

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("INVALID_RESPONSE");
    expect(rejected.status).toBe(200);
    expect(rejected.requestId).toBe("req-invalid-json");
    expect(rejected.retryAfterSeconds).toBeNull();
    expect(rejected.retryable).toBe(false);
  });

  it("CA-4: getHealth throws INVALID_RESPONSE when 200 OK body is malformed JSON", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("not-json", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(client.getHealth({ requestId: "req-health-bad" }));

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("INVALID_RESPONSE");
    expect(rejected.status).toBe(200);
    expect(rejected.requestId).toBe("req-health-bad");
    expect(rejected.retryable).toBe(false);
  });
});

describe("createApiClient — cancellation and network errors", () => {
  it("CA-3: rejects with non-retryable ABORTED error when AbortSignal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException("The operation was aborted.", "AbortError"));
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(
      client.generatePlaylist(
        { prompt: "test prompt" },
        { signal: controller.signal, requestId: "req-pre-aborted" },
      ),
    );

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("ABORTED");
    expect(rejected.status).toBeNull();
    expect(rejected.requestId).toBe("req-pre-aborted");
    expect(rejected.retryAfterSeconds).toBeNull();
    expect(rejected.retryable).toBe(false);
  });

  it("CA-3: propagates AbortSignal to fetch and rejects with ABORTED when aborted in flight", async () => {
    const controller = new AbortController();
    const mockFetch = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) {
            reject(new Error("Expected AbortSignal to be passed to fetch"));
            return;
          }
          signal.addEventListener(
            "abort",
            () => {
              reject(new DOMException("The operation was aborted.", "AbortError"));
            },
            { once: true },
          );
        }),
    );
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const pending = client.generatePlaylist(
      { prompt: "test prompt" },
      { signal: controller.signal, requestId: "req-inflight-abort" },
    );

    expect(getCall(mockFetch).init?.signal).toBe(controller.signal);
    controller.abort();

    const rejected = await captureRejection(pending);

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("ABORTED");
    expect(rejected.status).toBeNull();
    expect(rejected.requestId).toBe("req-inflight-abort");
    expect(rejected.retryAfterSeconds).toBeNull();
    expect(rejected.retryable).toBe(false);
  });

  it("CA-2: maps network failure TypeError to retryable NETWORK_ERROR preserving cause", async () => {
    const networkFailure = new TypeError("Failed to fetch");
    const mockFetch = vi.fn<typeof fetch>().mockRejectedValue(networkFailure);
    const client = createApiClient({
      baseUrl: "https://api.feltlist.dev",
      fetch: mockFetch,
    });

    const rejected = await captureRejection(
      client.generatePlaylist({ prompt: "test prompt" }, { requestId: "req-net-err" }),
    );

    expect(isFeltlistApiError(rejected)).toBe(true);
    if (!isFeltlistApiError(rejected)) return;
    expect(rejected.code).toBe("NETWORK_ERROR");
    expect(rejected.status).toBeNull();
    expect(rejected.requestId).toBe("req-net-err");
    expect(rejected.retryAfterSeconds).toBeNull();
    expect(rejected.retryable).toBe(true);
    expect(rejected.cause).toBe(networkFailure);
  });
});

describe("src/lib/api barrel exports", () => {
  it("CA-1: re-exports client helpers, error utilities, and public types from index.ts", () => {
    expect(apiBarrel.DEFAULT_API_BASE_URL).toBe(DEFAULT_API_BASE_URL);
    expect(apiBarrel.resolveApiBaseUrl).toBe(resolveApiBaseUrl);
    expect(apiBarrel.createRequestId).toBe(createRequestId);
    expect(apiBarrel.createApiClient).toBe(createApiClient);
    expect(apiBarrel.apiClient).toBe(apiClient);
    expect(apiBarrel.generatePlaylist).toBe(generatePlaylist);
    expect(apiBarrel.getHealth).toBe(getHealth);
    expect(apiBarrel.BACKEND_ERROR_CODES).toBe(BACKEND_ERROR_CODES);
    expect(apiBarrel.FeltlistApiError).toBe(FeltlistApiError);
    expect(apiBarrel.isBackendErrorCode).toBe(isBackendErrorCode);
    expect(apiBarrel.isFeltlistApiError).toBe(isFeltlistApiError);
    expect(apiBarrel.isRetryableErrorCode).toBe(isRetryableErrorCode);
    expect(apiBarrel.parseRetryAfter).toBe(parseRetryAfter);
    expect(apiBarrel.mapHttpErrorResponse).toBe(mapHttpErrorResponse);
    expect(apiBarrel.mapFetchError).toBe(mapFetchError);

    // Compile-time verification that all public types are re-exported from index.ts.
    const _typeCheck: {
      config?: ApiClientConfig;
      errorCode?: ApiErrorCode;
      requestOptions?: ApiRequestOptions;
      backendErrorCode?: BackendErrorCode;
      clientErrorCode?: ClientErrorCode;
      deezer?: DeezerAttribution;
      errorDetail?: ErrorDetail;
      errorEnvelope?: ErrorEnvelope;
      client?: FeltlistApiClient;
      errorOptions?: FeltlistApiErrorOptions;
      request?: GeneratePlaylistRequest;
      response?: GeneratePlaylistResponse;
      health?: HealthResponse;
      itunes?: ItunesAttribution;
      attribution?: PlaylistAttribution;
      constraints?: PlaylistConstraintsApplied;
      fulfillment?: PlaylistFulfillment;
      metrics?: PlaylistMetrics;
      track?: PlaylistTrack;
    } = {};
    expect(_typeCheck).toBeDefined();
  });
});
