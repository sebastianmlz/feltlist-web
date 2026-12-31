import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKEND_ERROR_CODES, FeltlistApiError, type BackendErrorCode } from "@/lib/api";

import {
  RETRY_COUNTDOWN_TICK_MS,
  getApiErrorFeedback,
  useRetryCountdown,
  type ApiErrorFeedback,
  type RetryCountdownState,
} from "./api-error-feedback";

const BACKEND_STATUS: Record<BackendErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  INSUFFICIENT_TRACKS: 422,
  RATE_LIMITED: 429,
  LLM_QUOTA_EXCEEDED: 429,
  INTERNAL_ERROR: 500,
  LLM_UNAVAILABLE: 503,
  CATALOG_UNAVAILABLE: 503,
  REQUEST_TIMEOUT: 504,
};

function makeBackendError(
  code: BackendErrorCode,
  options?: { retryAfterSeconds?: number | null },
): FeltlistApiError {
  return new FeltlistApiError({
    code,
    message: `Mock ${code}`,
    status: BACKEND_STATUS[code],
    retryAfterSeconds: options?.retryAfterSeconds ?? null,
  });
}

describe("api-error-feedback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("CA-1: exposes the default countdown tick interval of 1000ms", () => {
    expect(RETRY_COUNTDOWN_TICK_MS).toBe(1000);
  });

  it("CA-1: maps all 9 backend error codes to unique message keys, tones, and retry flags", () => {
    const expectedByCode: Record<BackendErrorCode, Omit<ApiErrorFeedback, "retryAfterSeconds">> = {
      VALIDATION_ERROR: {
        code: "VALIDATION_ERROR",
        messageKey: "composer.errors.validationError",
        tone: "warning",
        canRetry: false,
      },
      INSUFFICIENT_TRACKS: {
        code: "INSUFFICIENT_TRACKS",
        messageKey: "composer.errors.insufficientTracks",
        tone: "warning",
        canRetry: false,
      },
      RATE_LIMITED: {
        code: "RATE_LIMITED",
        messageKey: "composer.errors.rateLimited",
        tone: "warning",
        canRetry: true,
      },
      LLM_QUOTA_EXCEEDED: {
        code: "LLM_QUOTA_EXCEEDED",
        messageKey: "composer.errors.llmQuotaExceeded",
        tone: "warning",
        canRetry: false,
      },
      LLM_UNAVAILABLE: {
        code: "LLM_UNAVAILABLE",
        messageKey: "composer.errors.llmUnavailable",
        tone: "error",
        canRetry: true,
      },
      CATALOG_UNAVAILABLE: {
        code: "CATALOG_UNAVAILABLE",
        messageKey: "composer.errors.catalogUnavailable",
        tone: "error",
        canRetry: true,
      },
      REQUEST_TIMEOUT: {
        code: "REQUEST_TIMEOUT",
        messageKey: "composer.errors.requestTimeout",
        tone: "error",
        canRetry: true,
      },
      NOT_FOUND: {
        code: "NOT_FOUND",
        messageKey: "composer.errors.notFound",
        tone: "error",
        canRetry: false,
      },
      INTERNAL_ERROR: {
        code: "INTERNAL_ERROR",
        messageKey: "composer.errors.internalError",
        tone: "error",
        canRetry: true,
      },
    };

    const messageKeys: string[] = [];

    for (const code of BACKEND_ERROR_CODES) {
      const error = makeBackendError(code, {
        retryAfterSeconds: code === "RATE_LIMITED" ? 5 : null,
      });
      const feedback = getApiErrorFeedback(error);

      expect(feedback).toEqual<ApiErrorFeedback>({
        ...expectedByCode[code],
        retryAfterSeconds: code === "RATE_LIMITED" ? 5 : null,
      });

      if (feedback) {
        messageKeys.push(feedback.messageKey);
      }
    }

    expect(new Set(messageKeys).size).toBe(BACKEND_ERROR_CODES.length);

    expect(getApiErrorFeedback(makeBackendError("RATE_LIMITED"))).toEqual<ApiErrorFeedback>({
      code: "RATE_LIMITED",
      messageKey: "composer.errors.rateLimited",
      tone: "warning",
      canRetry: true,
      retryAfterSeconds: null,
    });
  });

  it("CA-1: maps all client error codes and returns null for ABORTED", () => {
    expect(
      getApiErrorFeedback(
        new FeltlistApiError({
          code: "NETWORK_ERROR",
          message: "Network request failed",
          status: null,
        }),
      ),
    ).toEqual<ApiErrorFeedback>({
      code: "NETWORK_ERROR",
      messageKey: "composer.errors.networkError",
      tone: "error",
      canRetry: true,
      retryAfterSeconds: null,
    });

    expect(
      getApiErrorFeedback(
        new FeltlistApiError({
          code: "INVALID_RESPONSE",
          message: "Unexpected JSON",
          status: 200,
        }),
      ),
    ).toEqual<ApiErrorFeedback>({
      code: "INVALID_RESPONSE",
      messageKey: "composer.errors.invalidResponse",
      tone: "error",
      canRetry: false,
      retryAfterSeconds: null,
    });

    expect(
      getApiErrorFeedback(
        new FeltlistApiError({
          code: "UNKNOWN_ERROR",
          message: "Unknown failure",
          status: 520,
        }),
      ),
    ).toEqual<ApiErrorFeedback>({
      code: "UNKNOWN_ERROR",
      messageKey: "composer.submitFallbackError",
      tone: "error",
      canRetry: true,
      retryAfterSeconds: null,
    });

    expect(
      getApiErrorFeedback(
        new FeltlistApiError({
          code: "ABORTED",
          message: "Request aborted",
          status: null,
        }),
      ),
    ).toBeNull();
  });

  it("CA-2: counts down second by second on RATE_LIMITED with positive retryAfterSeconds", () => {
    const error = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 3 });
    const { result } = renderHook(() => useRetryCountdown(error));

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 3,
      isActive: true,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS - 1);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 3,
      isActive: true,
      isReady: false,
    });

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 2,
      isActive: true,
      isReady: false,
    });

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 1,
      isActive: true,
      isReady: false,
    });

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: true,
    });
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 3);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: true,
    });
  });

  it("CA-2: respects a custom tickMs parameter", () => {
    const error = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 2 });
    const { result } = renderHook(() => useRetryCountdown(error, 250));

    expect(result.current.remainingSeconds).toBe(2);

    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(result.current.remainingSeconds).toBe(2);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.remainingSeconds).toBe(1);

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: true,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each<[string, FeltlistApiError | null]>([
    ["null error", null],
    [
      "ABORTED",
      new FeltlistApiError({ code: "ABORTED", message: "Request aborted", status: null }),
    ],
    ["LLM_QUOTA_EXCEEDED", makeBackendError("LLM_QUOTA_EXCEEDED", { retryAfterSeconds: 5 })],
    [
      "NETWORK_ERROR",
      new FeltlistApiError({ code: "NETWORK_ERROR", message: "Offline", status: null }),
    ],
    ["RATE_LIMITED without Retry-After", makeBackendError("RATE_LIMITED")],
    ["RATE_LIMITED with Retry-After: 0", makeBackendError("RATE_LIMITED", { retryAfterSeconds: 0 })],
  ])("CA-2: does not start a countdown timer for %s", (_label, error) => {
    const { result } = renderHook(() => useRetryCountdown(error));

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 5);
    });

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: false,
    });
  });

  it("CA-2: resets the countdown when a new RATE_LIMITED FeltlistApiError instance arrives", () => {
    const firstError = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 3 });
    const { result, rerender } = renderHook(({ error }) => useRetryCountdown(error), {
      initialProps: { error: firstError as FeltlistApiError | null },
    });

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 2);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 1,
      isActive: true,
      isReady: false,
    });

    const secondError = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 4 });
    rerender({ error: secondError });

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 4,
      isActive: true,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 4);
    });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: true,
    });
    expect(vi.getTimerCount()).toBe(0);

    const thirdError = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 2 });
    rerender({ error: thirdError });

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 2,
      isActive: true,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(1);
  });

  it("CA-2: clears the countdown when error becomes null or changes to a non-countdown error", () => {
    const rateLimited = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 3 });
    const { result, rerender } = renderHook(({ error }) => useRetryCountdown(error), {
      initialProps: { error: rateLimited as FeltlistApiError | null },
    });

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS);
    });
    expect(result.current.remainingSeconds).toBe(2);
    expect(vi.getTimerCount()).toBe(1);

    rerender({ error: null });

    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(0);

    rerender({ error: makeBackendError("RATE_LIMITED", { retryAfterSeconds: 3 }) });
    expect(result.current.remainingSeconds).toBe(3);

    rerender({ error: makeBackendError("LLM_UNAVAILABLE") });
    expect(result.current).toEqual<RetryCountdownState>({
      remainingSeconds: 0,
      isActive: false,
      isReady: false,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("CA-2: replaces the interval cleanly when tickMs changes during an active countdown", () => {
    const error = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 3 });
    const { result, rerender } = renderHook(({ tickMs }) => useRetryCountdown(error, tickMs), {
      initialProps: { tickMs: 1000 },
    });

    expect(vi.getTimerCount()).toBe(1);

    rerender({ tickMs: 200 });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.remainingSeconds).toBe(2);
  });

  it("CA-2: clears the interval on unmount", () => {
    const error = makeBackendError("RATE_LIMITED", { retryAfterSeconds: 5 });
    const { unmount } = renderHook(() => useRetryCountdown(error));

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(RETRY_COUNTDOWN_TICK_MS * 5);
    });
  });
});
