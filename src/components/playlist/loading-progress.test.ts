import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LOADING_PROGRESS_STEPS,
  LOADING_STEP_INTERVAL_MS,
  useLoadingProgress,
  type LoadingProgressState,
} from "./loading-progress";

describe("loading-progress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("CA-2: exposes the default interval and ordered progress step keys", () => {
    expect(LOADING_STEP_INTERVAL_MS).toBe(2400);
    expect(LOADING_PROGRESS_STEPS).toEqual([
      "composer.loadingSteps.readingMood",
      "composer.loadingSteps.matchingTracks",
      "composer.loadingSteps.fittingDuration",
      "composer.loadingSteps.checkingPreviews",
    ]);
  });

  it("CA-2: stays at step 0 with no active timer while inactive", () => {
    const { result } = renderHook(() => useLoadingProgress(false));

    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 0,
      stepKey: "composer.loadingSteps.readingMood",
      totalSteps: 4,
    });
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 5);
    });

    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 0,
      stepKey: "composer.loadingSteps.readingMood",
      totalSteps: 4,
    });
  });

  it("CA-2: cycles through all 4 steps at LOADING_STEP_INTERVAL_MS while active", () => {
    const { result } = renderHook(() => useLoadingProgress(true));

    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 0,
      stepKey: "composer.loadingSteps.readingMood",
      totalSteps: 4,
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS - 1);
    });
    expect(result.current.stepIndex).toBe(0);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 1,
      stepKey: "composer.loadingSteps.matchingTracks",
      totalSteps: 4,
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 2,
      stepKey: "composer.loadingSteps.fittingDuration",
      totalSteps: 4,
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 3,
      stepKey: "composer.loadingSteps.checkingPreviews",
      totalSteps: 4,
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 0,
      stepKey: "composer.loadingSteps.readingMood",
      totalSteps: 4,
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(result.current.stepIndex).toBe(1);
  });

  it("CA-2: respects a custom intervalMs parameter", () => {
    const { result } = renderHook(() => useLoadingProgress(true, 1000));

    expect(result.current.stepIndex).toBe(0);

    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(result.current.stepIndex).toBe(0);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.stepIndex).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.stepIndex).toBe(2);
  });

  it("CA-2: stops rotating and resets to step 0 when deactivated, then starts fresh at step 0", () => {
    const { result, rerender } = renderHook(({ active }) => useLoadingProgress(active), {
      initialProps: { active: true },
    });

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 2);
    });
    expect(result.current.stepIndex).toBe(2);

    rerender({ active: false });

    expect(result.current).toEqual<LoadingProgressState>({
      stepIndex: 0,
      stepKey: "composer.loadingSteps.readingMood",
      totalSteps: 4,
    });
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 5);
    });
    expect(result.current.stepIndex).toBe(0);

    rerender({ active: true });

    expect(result.current.stepIndex).toBe(0);
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS);
    });
    expect(result.current.stepIndex).toBe(1);
  });

  it("CA-2: handles fast completion before the first interval and clears timers on unmount", () => {
    const { result, unmount } = renderHook(() => useLoadingProgress(true));

    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS / 2);
    });
    expect(result.current.stepIndex).toBe(0);

    unmount();

    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(LOADING_STEP_INTERVAL_MS * 3);
    });
  });

  it("CA-2: replaces the interval cleanly when intervalMs changes while active", () => {
    const { result, rerender } = renderHook(
      ({ intervalMs }) => useLoadingProgress(true, intervalMs),
      { initialProps: { intervalMs: 2000 } },
    );

    expect(vi.getTimerCount()).toBe(1);

    rerender({ intervalMs: 500 });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.stepIndex).toBe(1);
  });
});
