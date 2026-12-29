import { describe, expect, it } from "vitest";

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
import type { ApiErrorCode, BackendErrorCode, ErrorDetail, ErrorEnvelope } from "./types";

const ALL_BACKEND_ERROR_CODES: readonly BackendErrorCode[] = [
  "VALIDATION_ERROR",
  "INSUFFICIENT_TRACKS",
  "RATE_LIMITED",
  "LLM_QUOTA_EXCEEDED",
  "LLM_UNAVAILABLE",
  "CATALOG_UNAVAILABLE",
  "REQUEST_TIMEOUT",
  "NOT_FOUND",
  "INTERNAL_ERROR",
];

const RETRYABILITY_BY_CODE: ReadonlyArray<{ code: ApiErrorCode; retryable: boolean }> = [
  { code: "VALIDATION_ERROR", retryable: false },
  { code: "NOT_FOUND", retryable: false },
  { code: "INSUFFICIENT_TRACKS", retryable: false },
  { code: "RATE_LIMITED", retryable: true },
  { code: "LLM_QUOTA_EXCEEDED", retryable: false },
  { code: "INTERNAL_ERROR", retryable: true },
  { code: "LLM_UNAVAILABLE", retryable: true },
  { code: "CATALOG_UNAVAILABLE", retryable: true },
  { code: "REQUEST_TIMEOUT", retryable: true },
  { code: "NETWORK_ERROR", retryable: true },
  { code: "ABORTED", retryable: false },
  { code: "INVALID_RESPONSE", retryable: false },
  { code: "UNKNOWN_ERROR", retryable: true },
];

const BACKEND_ERROR_CASES: ReadonlyArray<{
  code: BackendErrorCode;
  status: number;
  message: string;
  requestId: string;
  details?: ErrorDetail["details"];
  retryable: boolean;
}> = [
  {
    code: "VALIDATION_ERROR",
    status: 400,
    message: "Validation failed",
    requestId: "req-400",
    details: ["prompt must be at least 3 characters"],
    retryable: false,
  },
  {
    code: "NOT_FOUND",
    status: 404,
    message: "Route not found",
    requestId: "req-404",
    retryable: false,
  },
  {
    code: "INSUFFICIENT_TRACKS",
    status: 422,
    message: "Not enough verified tracks found",
    requestId: "req-422",
    details: { resolvedCount: 1 },
    retryable: false,
  },
  {
    code: "LLM_QUOTA_EXCEEDED",
    status: 429,
    message: "Upstream LLM quota exceeded",
    requestId: "req-429-quota",
    retryable: false,
  },
  {
    code: "INTERNAL_ERROR",
    status: 500,
    message: "Unexpected internal server error",
    requestId: "req-500",
    retryable: true,
  },
  {
    code: "LLM_UNAVAILABLE",
    status: 503,
    message: "LLM provider temporarily unavailable",
    requestId: "req-503-llm",
    retryable: true,
  },
  {
    code: "CATALOG_UNAVAILABLE",
    status: 503,
    message: "Music catalog temporarily unavailable",
    requestId: "req-503-catalog",
    retryable: true,
  },
  {
    code: "REQUEST_TIMEOUT",
    status: 504,
    message: "Request timed out",
    requestId: "req-504",
    retryable: true,
  },
];

describe("error codes and FeltlistApiError", () => {
  it("CA-2: exposes all documented backend error codes and validates them", () => {
    expect(BACKEND_ERROR_CODES).toHaveLength(ALL_BACKEND_ERROR_CODES.length);
    expect(new Set(BACKEND_ERROR_CODES)).toEqual(new Set(ALL_BACKEND_ERROR_CODES));

    for (const code of ALL_BACKEND_ERROR_CODES) {
      expect(isBackendErrorCode(code)).toBe(true);
    }

    expect(isBackendErrorCode("NETWORK_ERROR")).toBe(false);
    expect(isBackendErrorCode("ABORTED")).toBe(false);
    expect(isBackendErrorCode("INVALID_RESPONSE")).toBe(false);
    expect(isBackendErrorCode("UNKNOWN_ERROR")).toBe(false);
    expect(isBackendErrorCode("validation_error")).toBe(false);
    expect(isBackendErrorCode("")).toBe(false);
    expect(isBackendErrorCode(null)).toBe(false);
    expect(isBackendErrorCode(undefined)).toBe(false);
    expect(isBackendErrorCode(429)).toBe(false);
  });

  it.each(RETRYABILITY_BY_CODE)(
    "CA-2: isRetryableErrorCode($code) returns $retryable",
    ({ code, retryable }) => {
      expect(isRetryableErrorCode(code)).toBe(retryable);
    },
  );

  it("CA-2: constructs FeltlistApiError with defaults, explicit overrides, and type guard", () => {
    const cause = new TypeError("underlying cause");
    const defaultError = new FeltlistApiError({
      code: "RATE_LIMITED",
      message: "Too many requests",
      status: 429,
      cause,
    });

    expect(defaultError).toBeInstanceOf(Error);
    expect(defaultError).toBeInstanceOf(FeltlistApiError);
    expect(isFeltlistApiError(defaultError)).toBe(true);
    expect(defaultError.code).toBe("RATE_LIMITED");
    expect(defaultError.message).toBe("Too many requests");
    expect(defaultError.status).toBe(429);
    expect(defaultError.requestId).toBeNull();
    expect(defaultError.retryAfterSeconds).toBeNull();
    expect(defaultError.retryable).toBe(true);
    expect(defaultError.cause).toBe(cause);

    const customError = new FeltlistApiError({
      code: "RATE_LIMITED",
      message: "Override",
      status: 429,
      requestId: "req-custom",
      details: { windowSec: 60 },
      retryAfterSeconds: 45,
      retryable: false,
    });

    expect(customError.requestId).toBe("req-custom");
    expect(customError.details).toEqual({ windowSec: 60 });
    expect(customError.retryAfterSeconds).toBe(45);
    expect(customError.retryable).toBe(false);

    expect(isFeltlistApiError(new Error("plain"))).toBe(false);
    expect(isFeltlistApiError({ code: "RATE_LIMITED", status: 429 })).toBe(false);
    expect(isFeltlistApiError(null)).toBe(false);
    expect(isFeltlistApiError(undefined)).toBe(false);
    expect(isFeltlistApiError("RATE_LIMITED")).toBe(false);
  });
});

describe("parseRetryAfter", () => {
  const fixedNowMs = Date.UTC(2026, 0, 1, 12, 0, 0);

  it("CA-2: parses non-negative integer seconds including zero and surrounding whitespace", () => {
    expect(parseRetryAfter("60", fixedNowMs)).toBe(60);
    expect(parseRetryAfter("0", fixedNowMs)).toBe(0);
    expect(parseRetryAfter("  45  ", fixedNowMs)).toBe(45);
  });

  it("CA-2: parses HTTP dates relative to nowMs, rounding up future dates and clamping past dates to 0", () => {
    expect(parseRetryAfter("Thu, 01 Jan 2026 12:01:30 GMT", fixedNowMs)).toBe(90);
    expect(parseRetryAfter("Thu, 01 Jan 2026 12:00:02 GMT", fixedNowMs + 500)).toBe(2);
    expect(parseRetryAfter("Thu, 01 Jan 2026 12:00:00 GMT", fixedNowMs)).toBe(0);
    expect(parseRetryAfter("Thu, 01 Jan 2026 11:55:00 GMT", fixedNowMs)).toBe(0);
  });

  it.each([null, "", "   ", "-5", "12.5", "60s", "not-a-date", "NaN"])(
    "CA-4: returns null for missing or malformed Retry-After value %j",
    (value) => {
      expect(parseRetryAfter(value, fixedNowMs)).toBeNull();
    },
  );
});

describe("mapHttpErrorResponse", () => {
  const fixedNowMs = Date.UTC(2026, 0, 1, 12, 0, 0);

  it.each(BACKEND_ERROR_CASES)(
    "CA-2: maps $status $code envelope to FeltlistApiError with retryable=$retryable",
    ({ code, status, message, requestId, details, retryable }) => {
      const body: ErrorEnvelope = {
        error: {
          code,
          message,
          requestId,
          ...(details !== undefined ? { details } : {}),
        },
      };

      const mapped = mapHttpErrorResponse({ status, body, nowMs: fixedNowMs });

      expect(isFeltlistApiError(mapped)).toBe(true);
      expect(mapped.code).toBe(code);
      expect(mapped.status).toBe(status);
      expect(mapped.message).toBe(message);
      expect(mapped.requestId).toBe(requestId);
      expect(mapped.details).toEqual(details);
      expect(mapped.retryAfterSeconds).toBeNull();
      expect(mapped.retryable).toBe(retryable);
    },
  );

  it("CA-2: maps 429 RATE_LIMITED with Retry-After seconds as retryable with countdown", () => {
    const body: ErrorEnvelope = {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests",
        requestId: "req-429-rate",
      },
    };
    const headers = new Headers({
      "Retry-After": "30",
      "X-Request-Id": "req-header-ignored",
    });

    const mapped = mapHttpErrorResponse({ status: 429, body, headers, nowMs: fixedNowMs });

    expect(isFeltlistApiError(mapped)).toBe(true);
    expect(mapped.code).toBe("RATE_LIMITED");
    expect(mapped.status).toBe(429);
    expect(mapped.message).toBe("Too many requests");
    expect(mapped.requestId).toBe("req-429-rate");
    expect(mapped.retryAfterSeconds).toBe(30);
    expect(mapped.retryable).toBe(true);
  });

  it("CA-2: maps 429 RATE_LIMITED with HTTP-date and invalid Retry-After headers deterministically", () => {
    const body: ErrorEnvelope = {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests",
        requestId: "req-429-date",
      },
    };

    const withDate = mapHttpErrorResponse({
      status: 429,
      body,
      headers: new Headers({ "Retry-After": "Thu, 01 Jan 2026 12:00:15 GMT" }),
      nowMs: fixedNowMs,
    });
    expect(withDate.retryAfterSeconds).toBe(15);
    expect(withDate.retryable).toBe(true);

    const withInvalid = mapHttpErrorResponse({
      status: 429,
      body,
      headers: new Headers({ "Retry-After": "invalid-value" }),
      nowMs: fixedNowMs,
    });
    expect(withInvalid.retryAfterSeconds).toBeNull();
    expect(withInvalid.retryable).toBe(true);
  });

  it.each([
    { status: 400, expectedCode: "VALIDATION_ERROR" as ApiErrorCode, retryable: false },
    { status: 404, expectedCode: "NOT_FOUND" as ApiErrorCode, retryable: false },
    { status: 422, expectedCode: "INSUFFICIENT_TRACKS" as ApiErrorCode, retryable: false },
    { status: 429, expectedCode: "RATE_LIMITED" as ApiErrorCode, retryable: true },
    { status: 500, expectedCode: "INTERNAL_ERROR" as ApiErrorCode, retryable: true },
    { status: 502, expectedCode: "UNKNOWN_ERROR" as ApiErrorCode, retryable: true },
    { status: 503, expectedCode: "UNKNOWN_ERROR" as ApiErrorCode, retryable: true },
    { status: 504, expectedCode: "REQUEST_TIMEOUT" as ApiErrorCode, retryable: true },
  ])(
    "CA-4: falls back to $expectedCode for non-JSON HTTP $status body",
    ({ status, expectedCode, retryable }) => {
      const headers = status === 429 ? new Headers({ "Retry-After": "12" }) : new Headers();

      const mapped = mapHttpErrorResponse({
        status,
        body: "<html><body>Proxy error</body></html>",
        headers,
        fallbackRequestId: "req-fallback",
        nowMs: fixedNowMs,
      });

      expect(isFeltlistApiError(mapped)).toBe(true);
      expect(mapped.code).toBe(expectedCode);
      expect(mapped.status).toBe(status);
      expect(mapped.message.trim().length).toBeGreaterThan(0);
      expect(mapped.requestId).toBe("req-fallback");
      expect(mapped.retryable).toBe(retryable);
      expect(mapped.retryAfterSeconds).toBe(status === 429 ? 12 : null);
    },
  );

  it("CA-4: handles malformed envelope bodies without throwing", () => {
    for (const invalidBody of [
      null,
      undefined,
      { message: "raw error" },
      { error: { code: "NOT_A_REAL_CODE", message: "unknown" } },
    ]) {
      const mapped = mapHttpErrorResponse({ status: 502, body: invalidBody });

      expect(isFeltlistApiError(mapped)).toBe(true);
      expect(mapped.code).toBe("UNKNOWN_ERROR");
      expect(mapped.status).toBe(502);
      expect(mapped.message.trim().length).toBeGreaterThan(0);
      expect(mapped.retryable).toBe(true);
    }
  });

  it("CA-3: resolves requestId in order JSON error.requestId -> X-Request-Id header -> fallbackRequestId -> null", () => {
    const fromJson = mapHttpErrorResponse({
      status: 500,
      body: {
        error: {
          code: "INTERNAL_ERROR",
          message: "Boom",
          requestId: "req-from-json",
        },
      },
      headers: new Headers({ "X-Request-Id": "req-from-header" }),
      fallbackRequestId: "req-from-fallback",
    });
    expect(fromJson.requestId).toBe("req-from-json");

    const fromHeader = mapHttpErrorResponse({
      status: 503,
      body: "<html>Unavailable</html>",
      headers: new Headers({ "X-Request-Id": "req-from-header" }),
      fallbackRequestId: "req-from-fallback",
    });
    expect(fromHeader.requestId).toBe("req-from-header");

    const fromFallback = mapHttpErrorResponse({
      status: 503,
      body: null,
      headers: new Headers(),
      fallbackRequestId: "req-from-fallback",
    });
    expect(fromFallback.requestId).toBe("req-from-fallback");

    const missing = mapHttpErrorResponse({
      status: 503,
      body: null,
    });
    expect(missing.requestId).toBeNull();
  });
});

describe("mapFetchError", () => {
  it("CA-2: returns the same FeltlistApiError instance unchanged", () => {
    const existing = new FeltlistApiError({
      code: "INVALID_RESPONSE",
      message: "Bad JSON",
      status: 200,
      requestId: "req-existing",
    });

    expect(mapFetchError(existing, { requestId: "req-other" })).toBe(existing);
  });

  it("CA-3: maps DOMException AbortError to non-retryable ABORTED error", () => {
    const abortError = new DOMException("The operation was aborted.", "AbortError");
    const mapped = mapFetchError(abortError, { requestId: "req-abort" });

    expect(isFeltlistApiError(mapped)).toBe(true);
    expect(mapped.code).toBe("ABORTED");
    expect(mapped.status).toBeNull();
    expect(mapped.requestId).toBe("req-abort");
    expect(mapped.retryAfterSeconds).toBeNull();
    expect(mapped.retryable).toBe(false);
    expect(mapped.cause).toBe(abortError);
  });

  it("CA-3: maps any error to ABORTED when signal.aborted is true", () => {
    const controller = new AbortController();
    controller.abort();
    const cause = new Error("canceled");

    const mapped = mapFetchError(cause, { signal: controller.signal, requestId: "req-sig" });

    expect(isFeltlistApiError(mapped)).toBe(true);
    expect(mapped.code).toBe("ABORTED");
    expect(mapped.status).toBeNull();
    expect(mapped.requestId).toBe("req-sig");
    expect(mapped.retryAfterSeconds).toBeNull();
    expect(mapped.retryable).toBe(false);
    expect(mapped.cause).toBe(cause);
  });

  it("CA-2: maps network TypeError to retryable NETWORK_ERROR", () => {
    const networkError = new TypeError("Failed to fetch");
    const mapped = mapFetchError(networkError, { requestId: "req-net" });

    expect(isFeltlistApiError(mapped)).toBe(true);
    expect(mapped.code).toBe("NETWORK_ERROR");
    expect(mapped.status).toBeNull();
    expect(mapped.requestId).toBe("req-net");
    expect(mapped.retryAfterSeconds).toBeNull();
    expect(mapped.retryable).toBe(true);
    expect(mapped.cause).toBe(networkError);
  });
});
