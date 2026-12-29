import type { ApiErrorCode, BackendErrorCode, ErrorDetail } from "./types";

const backendRetryability = {
  VALIDATION_ERROR: false,
  NOT_FOUND: false,
  INSUFFICIENT_TRACKS: false,
  RATE_LIMITED: true,
  LLM_QUOTA_EXCEEDED: false,
  INTERNAL_ERROR: true,
  LLM_UNAVAILABLE: true,
  CATALOG_UNAVAILABLE: true,
  REQUEST_TIMEOUT: true,
} satisfies Record<BackendErrorCode, boolean>;

const retryability: Record<ApiErrorCode, boolean> = {
  ...backendRetryability,
  NETWORK_ERROR: true,
  ABORTED: false,
  INVALID_RESPONSE: false,
  UNKNOWN_ERROR: true,
};

export function isBackendErrorCode(value: unknown): value is BackendErrorCode {
  return typeof value === "string" && Object.hasOwn(backendRetryability, value);
}

export const BACKEND_ERROR_CODES: readonly BackendErrorCode[] =
  Object.keys(backendRetryability).filter(isBackendErrorCode);

export function isRetryableErrorCode(code: ApiErrorCode): boolean {
  return retryability[code];
}

export interface FeltlistApiErrorOptions {
  code: ApiErrorCode;
  message: string;
  status: number | null;
  requestId?: string | null;
  details?: ErrorDetail["details"];
  retryAfterSeconds?: number | null;
  retryable?: boolean;
  cause?: unknown;
}

export class FeltlistApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;
  readonly requestId: string | null;
  readonly details?: ErrorDetail["details"];
  readonly retryAfterSeconds: number | null;
  readonly retryable: boolean;
  override readonly cause?: unknown;

  constructor(options: FeltlistApiErrorOptions) {
    super(options.message);
    this.name = "FeltlistApiError";
    this.code = options.code;
    this.status = options.status;
    this.requestId = options.requestId ?? null;
    this.details = options.details;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.retryable = options.retryable ?? isRetryableErrorCode(options.code);
    this.cause = options.cause;
  }
}

export function isFeltlistApiError(error: unknown): error is FeltlistApiError {
  return error instanceof FeltlistApiError;
}

export function parseRetryAfter(headerValue: string | null, nowMs = Date.now()): number | null {
  const value = headerValue?.trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }

  // Date.parse also accepts signed and fractional numbers as calendar dates.
  const imf = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;
  const rfc850 = /^[A-Z][a-z]+, \d{2}-[A-Z][a-z]{2}-\d{2} \d{2}:\d{2}:\d{2} GMT$/;
  const asctime = /^[A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d{2}:\d{2}:\d{2} \d{4}$/;
  const legacy = asctime.test(value);
  if (!legacy && !imf.test(value) && !rfc850.test(value)) return null;
  const dateMs = Date.parse(legacy ? value + " GMT" : value);
  return Number.isFinite(dateMs) ? Math.max(0, Math.ceil((dateMs - nowMs) / 1000)) : null;
}

const fallbackCodes: Partial<Record<number, BackendErrorCode>> = {
  400: "VALIDATION_ERROR",
  404: "NOT_FOUND",
  422: "INSUFFICIENT_TRACKS",
  429: "RATE_LIMITED",
  500: "INTERNAL_ERROR",
  504: "REQUEST_TIMEOUT",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDetails(value: unknown): ErrorDetail["details"] {
  if (isRecord(value)) return value;
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value;
}

export function mapHttpErrorResponse(input: {
  status: number;
  body: unknown;
  headers?: Headers;
  fallbackRequestId?: string | null;
  nowMs?: number;
}): FeltlistApiError {
  const { status, body, headers, fallbackRequestId, nowMs } = input;
  const error = isRecord(body) && isRecord(body.error) ? body.error : undefined;
  const code = isBackendErrorCode(error?.code)
    ? error.code
    : (fallbackCodes[status] ?? "UNKNOWN_ERROR");
  const requestId = typeof error?.requestId === "string" ? error.requestId.trim() : null;
  const message = typeof error?.message === "string" ? error.message : null;

  return new FeltlistApiError({
    code,
    status,
    message: message?.trim() ? message : "HTTP " + status,
    requestId: requestId || headers?.get("X-Request-Id") || fallbackRequestId || null,
    details: readDetails(error?.details),
    retryAfterSeconds:
      code === "RATE_LIMITED" ? parseRetryAfter(headers?.get("Retry-After") ?? null, nowMs) : null,
  });
}

export function mapFetchError(
  error: unknown,
  options?: { signal?: AbortSignal; requestId?: string | null },
): FeltlistApiError {
  if (isFeltlistApiError(error)) return error;
  const aborted = options?.signal?.aborted || (isRecord(error) && error.name === "AbortError");
  return new FeltlistApiError({
    code: aborted ? "ABORTED" : "NETWORK_ERROR",
    message: aborted ? "Request aborted" : "Network request failed",
    status: null,
    requestId: options?.requestId,
    cause: error,
  });
}
