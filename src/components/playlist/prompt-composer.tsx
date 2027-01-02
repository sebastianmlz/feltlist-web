"use client";

import { ArrowUpRight, ListMusic, X } from "lucide-react";
import { motion } from "motion/react";
import { useId, useRef, useState } from "react";

import { GlassActionButton, GlassCard } from "@/components/ui/glass";
import { useGlassCapabilities } from "@/lib/glass";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { ApiErrorBanner } from "./api-error-banner";
import { useRetryCountdown } from "./api-error-feedback";
import { useLoadingProgress } from "./loading-progress";
import { usePlaylist } from "./playlist-provider";
import {
  EXAMPLE_PROMPTS,
  PROMPT_MAX_LENGTH,
  PROMPT_MIN_LENGTH,
  validatePrompt,
} from "./prompt-validation";
import { WrappedLoadingAura } from "./wrapped-loading-aura";

export interface PromptComposerProps {
  className?: string;
}

const STATUS_STEP_TRANSITION = {
  duration: 0.22,
  ease: [0.22, 1, 0.36, 1],
} as const;

const INSTANT_TRANSITION = {
  duration: 0,
} as const;

export function PromptComposer({ className }: PromptComposerProps = {}): React.JSX.Element {
  const { messages, t } = useI18n();
  const { composer } = messages;
  const {
    status,
    playlist,
    hasSavedPlaylist,
    isModalOpen,
    openModal,
    registerReopenTrigger,
    error,
    generate,
    cancel,
    clearError,
  } = usePlaylist();
  const retryCountdown = useRetryCountdown(error);
  const { prefersReducedMotion } = useGlassCapabilities();
  const loading = status === "loading";
  const submitBlocked = loading || retryCountdown.isActive;
  const { stepKey } = useLoadingProgress(loading);
  const inputId = useId();
  const guidanceId = useId();
  const countId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState("");
  const [showTooShort, setShowTooShort] = useState(false);
  const [cancelledNotice, setCancelledNotice] = useState(false);
  const validation = validatePrompt(prompt);
  const tooLong = validation.status === "too_long";
  const invalid = tooLong || showTooShort;

  const showCancelledStatus = status === "idle" && cancelledNotice;
  const showReadySummary = status === "success" && playlist !== null && isModalOpen;
  const statusMessage = loading
    ? t(stepKey)
    : showCancelledStatus
      ? composer.cancelledStatus
      : showReadySummary
        ? t("composer.readySummary", { title: playlist.title, count: playlist.trackCount })
        : null;

  function editPrompt(value: string) {
    setPrompt(value);
    if (showTooShort && validatePrompt(value).status !== "too_short") setShowTooShort(false);
    if (cancelledNotice) setCancelledNotice(false);
    if (error && !retryCountdown.isActive) clearError();
  }

  function selectExample(value: string) {
    editPrompt(value);
    input.current?.focus();
    input.current?.setSelectionRange(value.length, value.length);
  }

  function handleCancel() {
    if (!loading) return;
    cancel();
    setCancelledNotice(true);
    input.current?.focus();
  }

  return (
    <div
      className={cn("min-w-0", className)}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          !loading ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing
        )
          return;
        event.preventDefault();
        handleCancel();
      }}
    >
      <WrappedLoadingAura active={loading}>
        <GlassCard
          className={cn(
            "p-3.5 has-[textarea:focus]:ring-2 sm:px-4 sm:py-3",
            invalid ? "has-[textarea:focus]:ring-destructive" : "has-[textarea:focus]:ring-ring",
          )}
        >
          <form
            className="scroll-my-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (submitBlocked) return;
              if (cancelledNotice) setCancelledNotice(false);
              if (validation.status !== "valid") {
                if (error) clearError();
                setShowTooShort(validation.status === "too_short");
                input.current?.focus();
                return;
              }
              void generate(validation.trimmed);
            }}
          >
            <label htmlFor={inputId} className="sr-only">
              {composer.inputLabel}
            </label>
            <textarea
              id={inputId}
              name="prompt"
              autoComplete="off"
              ref={input}
              rows={2}
              readOnly={loading}
              value={prompt}
              placeholder={composer.placeholder}
              aria-invalid={invalid}
              aria-describedby={`${guidanceId} ${countId}`}
              onFocus={(event) => {
                // The focus ring surrounds the whole Glass card, beyond the text caret.
                event.currentTarget.form?.scrollIntoView?.({ block: "nearest" });
              }}
              onChange={(event) => editPrompt(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (
                  event.key !== "Enter" ||
                  event.shiftKey ||
                  event.altKey ||
                  event.nativeEvent.isComposing
                )
                  return;
                event.preventDefault();
                if (!submitBlocked && !event.repeat) event.currentTarget.form?.requestSubmit();
              }}
              className="block min-h-24 w-full resize-y bg-transparent text-base leading-6 caret-felt-blue outline-hidden placeholder:text-muted-foreground read-only:cursor-progress read-only:opacity-85 sm:min-h-12"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span
                id={countId}
                className={cn(
                  "font-mono text-xs tabular-nums text-muted-foreground",
                  tooLong && "text-red-800 dark:text-red-300",
                )}
              >
                {t("composer.charCount", { count: validation.length, max: PROMPT_MAX_LENGTH })}
              </span>
              <p
                id={guidanceId}
                aria-live="polite"
                className={cn(
                  "order-last basis-full text-xs leading-4 text-muted-foreground sm:order-none sm:flex-1",
                  invalid && "text-red-800 dark:text-red-300",
                )}
              >
                {tooLong
                  ? t("composer.tooLongError", {
                      overflow: validation.overflow,
                      max: PROMPT_MAX_LENGTH,
                    })
                  : t(showTooShort ? "composer.tooShortError" : "composer.hint", {
                      min: PROMPT_MIN_LENGTH,
                    })}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {loading && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex min-h-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full border border-(--glass-border)! bg-background/70 px-3.5 text-sm font-medium text-foreground backdrop-blur-md hover:border-felt-coral/55! hover:bg-felt-coral/10 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-white/[0.06] dark:hover:text-red-200 motion-safe:transition-[background-color,border-color,color,transform] motion-safe:duration-150 motion-safe:active:scale-[0.97]"
                  >
                    <X aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>{composer.cancelLabel}</span>
                  </button>
                )}
                <GlassActionButton
                  type="submit"
                  size="md"
                  disabled={retryCountdown.isActive}
                  loading={loading}
                  loadingLabel={composer.submittingLabel}
                  icon={<ArrowUpRight aria-hidden="true" className="size-4" />}
                >
                  {composer.submitLabel}
                </GlassActionButton>
              </div>
            </div>
          </form>
        </GlassCard>
      </WrappedLoadingAura>
      <ApiErrorBanner
        className="mt-2"
        error={error}
        remainingSeconds={retryCountdown.remainingSeconds}
        countdownReady={retryCountdown.isReady}
        onRetry={() => {
          input.current?.focus();
          input.current?.form?.requestSubmit();
        }}
      />
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={cn(
          "mt-2 flex items-center gap-2 text-sm font-medium wrap-anywhere empty:mt-0",
          showCancelledStatus && "text-muted-foreground",
        )}
      >
        {statusMessage && (
          <>
            {loading && (
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 shrink-0 rounded-full bg-linear-to-tr from-felt-blue via-felt-green to-felt-coral",
                  !prefersReducedMotion && "animate-pulse",
                )}
              />
            )}
            {showReadySummary && (
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-felt-green" />
            )}
            <motion.span
              key={loading ? stepKey : showCancelledStatus ? "cancelled" : "ready"}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? INSTANT_TRANSITION : STATUS_STEP_TRANSITION}
            >
              {statusMessage}
            </motion.span>
          </>
        )}
      </p>
      {hasSavedPlaylist && !isModalOpen && playlist !== null && (
        <button
          type="button"
          disabled={loading}
          ref={registerReopenTrigger}
          onClick={(event) => openModal(event.currentTarget)}
          className="mt-3 flex min-h-11 max-w-full cursor-pointer touch-manipulation items-center gap-2.5 rounded-2xl border border-(--glass-border)! bg-card px-3 py-2 text-left text-card-foreground enabled:hover:border-felt-blue! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:text-muted-foreground motion-safe:transition-colors motion-safe:duration-150"
        >
          <ListMusic aria-hidden="true" className="size-4 shrink-0 text-felt-blue" />
          <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
            <span className="shrink-0 text-sm font-medium">{composer.reopenLabel}</span>
            <span className="truncate text-xs text-muted-foreground">
              {t("composer.reopenSummary", { title: playlist.title, count: playlist.trackCount })}
            </span>
          </span>
        </button>
      )}
      <fieldset className="mt-3 min-w-0">
        <legend className="sr-only">{composer.examplesLabel}</legend>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map(({ id, labelKey, promptKey }) => (
            <button
              key={id}
              type="button"
              disabled={loading}
              onClick={() => selectExample(t(promptKey))}
              className="min-h-9 scroll-my-2 cursor-pointer touch-manipulation rounded-full border border-(--glass-border)! px-3 text-xs font-medium hover:border-felt-blue! hover:bg-felt-blue/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60 motion-safe:transition-colors"
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
