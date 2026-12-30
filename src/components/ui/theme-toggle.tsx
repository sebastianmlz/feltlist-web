"use client";

import { Moon, Sun } from "lucide-react";

import { GlassButton } from "@/components/ui/glass-button";
import { useTheme } from "@/lib/theme";

export interface ThemeToggleLabels {
  ariaLabel?: string;
  switchToLight?: string;
  switchToDark?: string;
}

export interface ThemeToggleProps {
  className?: string;
  labels?: ThemeToggleLabels;
  forceFallback?: boolean;
}

export function ThemeToggle({
  className,
  labels,
  forceFallback,
}: ThemeToggleProps): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const {
    ariaLabel = "Dark mode",
    switchToLight = "Switch to light mode",
    switchToDark = "Switch to dark mode",
  } = labels ?? {};

  return (
    <GlassButton
      type="button"
      size="icon"
      variant="subtle"
      forceFallback={forceFallback}
      aria-label={ariaLabel}
      aria-pressed={isDark}
      title={isDark ? switchToLight : switchToDark}
      onClick={toggleTheme}
      className={className}
    >
      <Sun aria-hidden="true" className="size-5 dark:hidden" />
      <Moon aria-hidden="true" className="hidden size-5 dark:block" />
    </GlassButton>
  );
}
