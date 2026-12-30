"use client";

import { useEffect, useState } from "react";

import type { TranslationKey } from "@/lib/i18n";

export const LOADING_STEP_INTERVAL_MS = 2400;

export const LOADING_PROGRESS_STEPS: readonly TranslationKey[] = [
  "composer.loadingSteps.readingMood",
  "composer.loadingSteps.matchingTracks",
  "composer.loadingSteps.fittingDuration",
  "composer.loadingSteps.checkingPreviews",
];

const INITIAL_STEP_KEY: TranslationKey = "composer.loadingSteps.readingMood";

export interface LoadingProgressState {
  stepIndex: number;
  stepKey: TranslationKey;
  totalSteps: number;
}

export function useLoadingProgress(
  active: boolean,
  intervalMs = LOADING_STEP_INTERVAL_MS,
): LoadingProgressState {
  const [stepIndex, setStepIndex] = useState(0);
  const [prevActive, setPrevActive] = useState(active);

  if (prevActive !== active) {
    setPrevActive(active);
    if (stepIndex !== 0) {
      setStepIndex(0);
    }
  }

  useEffect(() => {
    if (!active || !Number.isFinite(intervalMs) || intervalMs <= 0) return;

    const timerId = window.setInterval(() => {
      setStepIndex((current) => (current + 1) % LOADING_PROGRESS_STEPS.length);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [active, intervalMs]);

  const effectiveIndex = active ? stepIndex : 0;
  const stepKey = LOADING_PROGRESS_STEPS[effectiveIndex] ?? INITIAL_STEP_KEY;

  return {
    stepIndex: effectiveIndex,
    stepKey,
    totalSteps: LOADING_PROGRESS_STEPS.length,
  };
}
