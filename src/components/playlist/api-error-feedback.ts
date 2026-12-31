"use client";

import { useEffect, useState } from "react";

import { isRetryableErrorCode } from "@/lib/api";
import type { ApiErrorCode, FeltlistApiError } from "@/lib/api";
import type { TranslationKey } from "@/lib/i18n";

export const RETRY_COUNTDOWN_TICK_MS = 1000;

export type ApiErrorTone = "warning" | "error";

export interface ApiErrorFeedback {
  readonly code: Exclude<ApiErrorCode, "ABORTED">;
  readonly messageKey: TranslationKey;
  readonly tone: ApiErrorTone;
  readonly canRetry: boolean;
  readonly retryAfterSeconds: number | null;
}

export interface RetryCountdownState {
  remainingSeconds: number;
  isActive: boolean;
  isReady: boolean;
}

const feedbackByCode = {
  VALIDATION_ERROR: { messageKey: "composer.errors.validationError", tone: "warning" },
  INSUFFICIENT_TRACKS: { messageKey: "composer.errors.insufficientTracks", tone: "warning" },
  RATE_LIMITED: { messageKey: "composer.errors.rateLimited", tone: "warning" },
  LLM_QUOTA_EXCEEDED: { messageKey: "composer.errors.llmQuotaExceeded", tone: "warning" },
  LLM_UNAVAILABLE: { messageKey: "composer.errors.llmUnavailable", tone: "error" },
  CATALOG_UNAVAILABLE: { messageKey: "composer.errors.catalogUnavailable", tone: "error" },
  REQUEST_TIMEOUT: { messageKey: "composer.errors.requestTimeout", tone: "error" },
  NOT_FOUND: { messageKey: "composer.errors.notFound", tone: "error" },
  INTERNAL_ERROR: { messageKey: "composer.errors.internalError", tone: "error" },
  NETWORK_ERROR: { messageKey: "composer.errors.networkError", tone: "error" },
  INVALID_RESPONSE: { messageKey: "composer.errors.invalidResponse", tone: "error" },
  UNKNOWN_ERROR: { messageKey: "composer.submitFallbackError", tone: "error" },
} satisfies Record<ApiErrorFeedback["code"], Pick<ApiErrorFeedback, "messageKey" | "tone">>;

export function getApiErrorFeedback(error: FeltlistApiError): ApiErrorFeedback | null {
  const { code } = error;
  if (code === "ABORTED") return null;

  return {
    code,
    ...feedbackByCode[code],
    canRetry: isRetryableErrorCode(code),
    retryAfterSeconds: code === "RATE_LIMITED" ? error.retryAfterSeconds : null,
  };
}

export function useRetryCountdown(
  error: FeltlistApiError | null,
  tickMs = RETRY_COUNTDOWN_TICK_MS,
): RetryCountdownState {
  const delay = error?.code === "RATE_LIMITED" ? error.retryAfterSeconds : null;
  const initialSeconds = delay !== null && delay > 0 ? delay : 0;
  const [trackedError, setTrackedError] = useState(error);
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);

  if (trackedError !== error) {
    setTrackedError(error);
    setRemainingSeconds(initialSeconds);
  }

  const isActive = remainingSeconds > 0;

  useEffect(() => {
    if (!isActive || !Number.isFinite(tickMs) || tickMs <= 0) return;

    const timerId = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
    }, tickMs);

    return () => window.clearInterval(timerId);
  }, [error, isActive, tickMs]);

  return {
    remainingSeconds,
    isActive,
    isReady: initialSeconds > 0 && remainingSeconds === 0,
  };
}
