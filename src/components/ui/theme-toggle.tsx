"use client";

import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface ThemeToggleLabels {
  ariaLabel?: string;
  switchToLight?: string;
  switchToDark?: string;
}

export interface ThemeToggleProps {
  className?: string;
  labels?: ThemeToggleLabels;
}

export function ThemeToggle({ className, labels }: ThemeToggleProps): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const {
    ariaLabel = "Dark mode",
    switchToLight = "Switch to light mode",
    switchToDark = "Switch to dark mode",
  } = labels ?? {};

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={isDark}
      title={isDark ? switchToLight : switchToDark}
      onClick={toggleTheme}
      className={cn(
        "inline-flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full",
        "border border-(--glass-border)! bg-(--glass-bg) text-foreground backdrop-blur-md",
        "hover:bg-accent active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        "motion-safe:transition-[background-color,scale] motion-safe:active:scale-95",
        className,
      )}
    >
      <Sun aria-hidden="true" className="size-5 dark:hidden" />
      <Moon aria-hidden="true" className="hidden size-5 dark:block" />
    </button>
  );
}
