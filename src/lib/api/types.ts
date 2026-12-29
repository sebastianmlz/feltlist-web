import type { components } from "./schema";

export type HealthResponse = components["schemas"]["HealthResponseDto"];
export type GeneratePlaylistRequest = components["schemas"]["GeneratePlaylistRequestDto"];
export type GeneratePlaylistResponse = components["schemas"]["GeneratePlaylistResponseDto"];
export type PlaylistTrack = components["schemas"]["PlaylistTrackDto"];
export type PlaylistFulfillment = components["schemas"]["PlaylistFulfillmentDto"];
export type PlaylistConstraintsApplied = components["schemas"]["PlaylistConstraintsAppliedDto"];
export type PlaylistAttribution = components["schemas"]["PlaylistAttributionDto"];
export type DeezerAttribution = components["schemas"]["DeezerAttributionDto"];
export type ItunesAttribution = components["schemas"]["ItunesAttributionDto"];
export type PlaylistMetrics = components["schemas"]["PlaylistMetricsDto"];
export type ErrorDetail = components["schemas"]["ErrorDetailDto"];
export type ErrorEnvelope = components["schemas"]["ErrorEnvelopeDto"];
export type BackendErrorCode = ErrorDetail["code"];

export type ClientErrorCode = "NETWORK_ERROR" | "ABORTED" | "INVALID_RESPONSE" | "UNKNOWN_ERROR";

export type ApiErrorCode = BackendErrorCode | ClientErrorCode;

export interface ApiRequestOptions {
  signal?: AbortSignal;
  requestId?: string;
}

export interface ApiClientConfig {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}
