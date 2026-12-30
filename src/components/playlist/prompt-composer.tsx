"use client";

import { ArrowUpRight } from "lucide-react";
import { useId, useRef, useState } from "react";

import { GlassActionButton, GlassCard } from "@/components/ui/glass";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { usePlaylist } from "./playlist-provider";
import {
  EXAMPLE_PROMPTS,
  PROMPT_MAX_LENGTH,
  PROMPT_MIN_LENGTH,
  validatePrompt,
} from "./prompt-validation";

export interface PromptComposerProps {
  className?: string;
}

export function PromptComposer({ className }: PromptComposerProps = {}): React.JSX.Element {
  const { messages, t } = useI18n();
  const { composer } = messages;
  const { status, playlist, generate, clearError } = usePlaylist();
  const loading = status === "loading";
  const inputId = useId();
  const guidanceId = useId();
  const countId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState("");
  const [showTooShort, setShowTooShort] = useState(false);
  const validation = validatePrompt(prompt);
  const tooLong = validation.status === "too_long";
  const invalid = tooLong || showTooShort;

  function editPrompt(value: string) {
    setPrompt(value);
    if (showTooShort && validatePrompt(value).status !== "too_short") setShowTooShort(false);
    if (status === "error") clearError();
  }

  function selectExample(value: string) {
    editPrompt(value);
    input.current?.focus();
    input.current?.setSelectionRange(value.length, value.length);
  }

  return (
    <div className={cn("min-w-0", className)}>
      <GlassCard
        className={cn(
          "p-3.5 has-[textarea:focus]:ring-2 sm:px-4 sm:py-3",
          invalid ? "has-[textarea:focus]:ring-destructive" : "has-[textarea:focus]:ring-felt-blue",
        )}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (loading) return;
            if (validation.status !== "valid") {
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
              if (!loading && !event.repeat) event.currentTarget.form?.requestSubmit();
            }}
            className="block min-h-24 w-full resize-y bg-transparent text-base leading-6 caret-felt-blue outline-hidden placeholder:text-muted-foreground sm:min-h-12"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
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
                "order-last basis-full text-xs leading-4 sm:order-none sm:flex-1 text-muted-foreground",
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
            <GlassActionButton
              type="submit"
              size="md"
              loading={loading}
              loadingLabel={composer.submittingLabel}
              icon={<ArrowUpRight aria-hidden="true" className="size-4" />}
            >
              {composer.submitLabel}
            </GlassActionButton>
          </div>
        </form>
      </GlassCard>
      {status === "error" && (
        <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-300">
          {composer.submitFallbackError}
        </p>
      )}
      <p role="status" className="mt-2 text-sm font-medium wrap-anywhere empty:mt-0">
        {status === "success" &&
          playlist !== null &&
          t("composer.readySummary", { title: playlist.title, count: playlist.trackCount })}
      </p>
      <fieldset className="mt-3 min-w-0">
        <legend className="sr-only">{composer.examplesLabel}</legend>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map(({ id, labelKey, promptKey }) => (
            <button
              key={id}
              type="button"
              disabled={loading}
              onClick={() => selectExample(t(promptKey))}
              className="min-h-9 cursor-pointer touch-manipulation rounded-full border border-(--glass-border)! px-3 text-xs font-medium hover:border-felt-blue! hover:bg-felt-blue/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60 motion-safe:transition-colors"
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
