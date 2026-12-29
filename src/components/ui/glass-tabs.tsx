"use client";

import type React from "react";
import { useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

import { GlassSurface } from "./glass-surface";

export interface GlassTabOption<T extends string = string> {
  value: T;
  label: string;
  ariaLabel?: string;
  title?: string;
  lang?: string;
  disabled?: boolean;
}

export interface GlassTabsProps<T extends string = string> {
  options: readonly GlassTabOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  forceFallback?: boolean;
}

function findEnabledIndex<T extends string>(
  options: readonly GlassTabOption<T>[],
  currentIndex: number,
  key: string,
): number {
  const count = options.length;
  if (count === 0) return -1;

  if (key === "Home") {
    return options.findIndex((option) => !option.disabled);
  }

  if (key === "End") {
    for (let index = count - 1; index >= 0; index -= 1) {
      const option = options[index];
      if (option && !option.disabled) return index;
    }
    return -1;
  }

  if (key === "ArrowRight" || key === "ArrowLeft") {
    const step = key === "ArrowRight" ? 1 : -1;
    for (let offset = 1; offset <= count; offset += 1) {
      const candidateIndex = (currentIndex + step * offset + count) % count;
      const candidate = options[candidateIndex];
      if (candidate && !candidate.disabled) return candidateIndex;
    }
  }

  return -1;
}

export function GlassTabs<T extends string = string>({
  options,
  value,
  onValueChange,
  ariaLabel,
  className,
  forceFallback,
}: GlassTabsProps<T>): React.JSX.Element {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedEnabledIndex = options.findIndex(
    (option) => option.value === value && !option.disabled,
  );
  const firstEnabledIndex = options.findIndex((option) => !option.disabled);
  const focusableIndex = selectedEnabledIndex !== -1 ? selectedEnabledIndex : firstEnabledIndex;

  const handleSelect = (option: GlassTabOption<T>) => {
    if (option.disabled) return;
    if (option.value !== value) {
      onValueChange(option.value);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const nextIndex = findEnabledIndex(options, currentIndex, event.key);
    if (nextIndex === -1) return;

    event.preventDefault();
    const nextOption = options[nextIndex];
    if (!nextOption) return;

    tabRefs.current[nextIndex]?.focus();
    if (nextOption.value !== value) {
      onValueChange(nextOption.value);
    }
  };

  return (
    <GlassSurface
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      intensity="subtle"
      forceFallback={forceFallback}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border-(--glass-border)! p-1",
        "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit]",
        "before:bg-linear-to-b before:from-white/50 before:via-white/10 before:to-transparent",
        "dark:before:from-white/[0.08] dark:before:via-white/[0.02] dark:before:to-transparent",
        className,
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        const isFocusable = !option.disabled && index === focusableIndex;

        return (
          <button
            key={option.value}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-label={option.ariaLabel}
            title={option.title}
            lang={option.lang}
            disabled={option.disabled}
            tabIndex={isFocusable ? 0 : -1}
            data-state={isSelected ? "active" : "inactive"}
            onClick={() => handleSelect(option)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex min-h-9 min-w-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full px-3.5 text-sm font-medium tracking-[-0.01em] select-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              "motion-safe:transition-[background-color,color,box-shadow,transform] motion-safe:duration-150 motion-safe:ease-out",
              "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40",
              isSelected
                ? "bg-primary font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(13,13,18,0.14)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
                : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground dark:hover:bg-white/[0.08] motion-safe:active:scale-[0.97]",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </GlassSurface>
  );
}
