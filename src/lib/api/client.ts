import { FeltlistApiError, mapFetchError, mapHttpErrorResponse } from "./errors";
import type {
  ApiClientConfig,
  ApiRequestOptions,
  GeneratePlaylistRequest,
  GeneratePlaylistResponse,
  HealthResponse,
  PlaylistAttribution,
  PlaylistTrack,
} from "./types";

export const DEFAULT_API_BASE_URL = "http://localhost:3001";

export interface FeltlistApiClient {
  generatePlaylist: (
    payload: GeneratePlaylistRequest,
    options?: ApiRequestOptions,
  ) => Promise<GeneratePlaylistResponse>;
  getHealth: (options?: ApiRequestOptions) => Promise<HealthResponse>;
}

export function resolveApiBaseUrl(override?: string): string {
  const url = override?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim();
  return url?.replace(/\/+$/, "") || DEFAULT_API_BASE_URL;
}

export function createRequestId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(new Uint32Array(4)).join("-");
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHealthResponse(body: unknown): body is HealthResponse {
  return (
    isRecord(body) &&
    body.status === "ok" &&
    typeof body.version === "string" &&
    typeof body.uptimeSec === "number"
  );
}

function isPlaylistTrack(track: unknown): track is PlaylistTrack {
  return (
    isRecord(track) &&
    (track.isrc === null || typeof track.isrc === "string") &&
    typeof track.deezerTrackId === "string" &&
    typeof track.title === "string" &&
    typeof track.artist === "string" &&
    typeof track.album === "string" &&
    typeof track.durationSec === "number" &&
    typeof track.explicit === "boolean" &&
    typeof track.popularityRank === "number" &&
    (track.coverUrl === null || typeof track.coverUrl === "string") &&
    (track.previewUrl === null || typeof track.previewUrl === "string") &&
    (track.previewSource === "deezer" ||
      track.previewSource === "itunes" ||
      track.previewSource === "none") &&
    typeof track.externalUrl === "string" &&
    (track.reason === undefined || typeof track.reason === "string")
  );
}

function isPlaylistAttribution(value: unknown): value is PlaylistAttribution {
  if (!isRecord(value)) return false;
  const { providers, deezer, itunes } = value;
  return (
    Array.isArray(providers) &&
    providers.every((provider) => provider === "deezer" || provider === "itunes") &&
    isRecord(deezer) &&
    deezer.name === "Deezer" &&
    typeof deezer.url === "string" &&
    (itunes === undefined ||
      (isRecord(itunes) &&
        itunes.name === "iTunes" &&
        typeof itunes.notice === "string" &&
        typeof itunes.url === "string"))
  );
}

export function isPlaylistResponse(body: unknown): body is GeneratePlaylistResponse {
  return (
    isRecord(body) &&
    typeof body.title === "string" &&
    typeof body.moodSummary === "string" &&
    Array.isArray(body.coverCollageUrls) &&
    typeof body.totalDurationSec === "number" &&
    typeof body.trackCount === "number" &&
    isRecord(body.fulfillment) &&
    (body.fulfillment.status === "complete" || body.fulfillment.status === "partial") &&
    isRecord(body.constraintsApplied) &&
    isPlaylistAttribution(body.attribution) &&
    isRecord(body.metrics) &&
    Array.isArray(body.tracks) &&
    body.tracks.every(isPlaylistTrack)
  );
}

export function createApiClient(config: ApiClientConfig = {}): FeltlistApiClient {
  async function request<T>(
    path: string,
    isValid: (body: unknown) => body is T,
    options?: ApiRequestOptions,
    payload?: GeneratePlaylistRequest,
  ): Promise<T> {
    const signal = options?.signal;
    const requestId = options?.requestId?.trim() || createRequestId();
    const headers = new Headers({ Accept: "application/json", "X-Request-Id": requestId });
    if (payload) headers.set("Content-Type", "application/json");

    let response: Response;
    let text: string;
    try {
      signal?.throwIfAborted();
      const fetch = config.fetch ?? globalThis.fetch;
      response = await fetch(resolveApiBaseUrl(config.baseUrl) + path, {
        method: payload ? "POST" : "GET",
        headers,
        signal,
        body: JSON.stringify(payload),
      });
      text = await response.text();
      signal?.throwIfAborted();
    } catch (error) {
      throw mapFetchError(error, { signal, requestId });
    }

    let body: unknown;
    let cause: unknown;
    try {
      body = JSON.parse(text);
    } catch (error) {
      cause = error;
    }

    if (!response.ok) {
      throw mapHttpErrorResponse({
        status: response.status,
        headers: response.headers,
        body,
        fallbackRequestId: requestId,
      });
    }
    if (!isValid(body)) {
      throw new FeltlistApiError({
        code: "INVALID_RESPONSE",
        message: "Invalid API response",
        status: response.status,
        requestId: response.headers.get("X-Request-Id") || requestId,
        cause,
      });
    }
    return body;
  }

  return {
    generatePlaylist: (payload, options) =>
      request("/playlists/generate", isPlaylistResponse, options, payload),
    getHealth: (options) => request("/health", isHealthResponse, options),
  };
}

export const apiClient = createApiClient();
export const { generatePlaylist, getHealth } = apiClient;
