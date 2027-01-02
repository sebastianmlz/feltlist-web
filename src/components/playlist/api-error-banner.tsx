"use client";

import { CircleAlert, RotateCcw, TriangleAlert } from "lucide-react";

import type { FeltlistApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { getApiErrorFeedback } from "./api-error-feedback";

export interface ApiErrorBannerProps {
  error: FeltlistApiError | null;
  remainingSeconds?: number;
  countdownReady?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function ApiErrorBanner({
  error,
  remainingSeconds = 0,
  countdownReady = false,
  onRetry,
  className,
}: ApiErrorBannerProps): React.JSX.Element | null {
  const { t } = useI18n();
  const feedback = error && getApiErrorFeedback(error);
  if (!feedback) return null;

  const warning = feedback.tone === "warning";
  const Icon = warning ? TriangleAlert : CircleAlert;
  const rateLimited = feedback.code === "RATE_LIMITED";
  const countingDown = rateLimited && remainingSeconds > 0;

  return (
    <div
      role="alert"
      aria-atomic="false"
      data-error-code={feedback.code}
      className={cn(
        "bg-card text-card-foreground flex min-w-0 items-start gap-2.5 rounded-2xl border p-3 text-left text-sm/5 wrap-anywhere",
        warning ? "border-felt-amber/45!" : "border-felt-coral/40!",
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("size-5 shrink-0", warning ? "text-warning-icon" : "text-error-icon")}
      />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-[1_1_18rem]">
          <p>{t(feedback.messageKey)}</p>
          {countingDown && (
            <p
              aria-live="off"
              data-retry-countdown={String(remainingSeconds)}
              className="mt-1 font-mono text-xs/5 font-medium tabular-nums"
            >
              {t("composer.errors.retryCountdown", { seconds: remainingSeconds })}
            </p>
          )}
          {rateLimited && !countingDown && countdownReady && (
            <p className="mt-1 font-semibold">{t("composer.errors.retryReady")}</p>
          )}
        </div>
        {feedback.canRetry && onRetry && (
          <button
            type="button"
            disabled={countingDown}
            onClick={onRetry}
            onFocus={(event) => event.currentTarget.scrollIntoView?.({ block: "nearest" })}
            className="bg-foreground text-background enabled:hover:bg-foreground/90 focus-visible:outline-ring disabled:bg-foreground/10 disabled:text-foreground inline-flex min-h-11 min-w-0 scroll-my-2 items-center justify-center gap-2 rounded-full px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 enabled:cursor-pointer disabled:cursor-not-allowed motion-safe:transition-colors"
          >
            <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
            {t("composer.errors.retryAction")}
          </button>
        )}
      </div>
    </div>
  );
}
