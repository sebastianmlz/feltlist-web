"use client";

import { GlassSurface } from "@/components/ui/glass-surface";
import { SUPPORTED_LOCALES, useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface LanguageToggleProps {
  className?: string;
  forceFallback?: boolean;
}

export function LanguageToggle({
  className,
  forceFallback,
}: LanguageToggleProps): React.JSX.Element {
  const { locale, messages, setLocale } = useI18n();

  return (
    <GlassSurface
      as="div"
      intensity="subtle"
      forceFallback={forceFallback}
      role="group"
      aria-label={messages.language.groupLabel}
      className={cn("inline-flex shrink-0 gap-1 rounded-full p-[3px]", className)}
    >
      {SUPPORTED_LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          title={messages.language[`${option}Label`]}
          aria-label={messages.language[`${option}Label`]}
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
          className={cn(
            "min-h-9 min-w-11 cursor-pointer touch-manipulation rounded-full px-3 font-mono text-sm font-semibold",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            "motion-safe:transition-[background-color,color,transform] motion-safe:active:scale-95",
            locale === option
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </GlassSurface>
  );
}
