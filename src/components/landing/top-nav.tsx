"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface TopNavProps {
  className?: string;
  actions?: ReactNode;
}

export function TopNav({ className, actions }: TopNavProps = {}): React.JSX.Element {
  const { messages } = useI18n();

  return (
    <header className={cn("border-b border-border bg-background text-foreground", className)}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-4 lg:px-10">
        <div className="flex flex-auto items-center gap-2 sm:gap-3">
          <Link
            href="/"
            aria-label={messages.nav.homeAriaLabel}
            className={cn(
              "group mr-auto inline-flex min-h-11 items-center gap-2 rounded-md text-xl font-bold tracking-[-0.04em] sm:text-2xl",
              "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
            )}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 28 28"
              strokeWidth="4"
              strokeLinecap="round"
              className="size-6 sm:size-7"
            >
              <path d="M3 12v6" className="stroke-felt-blue" />
              <path d="M10 4v20" className="stroke-felt-coral" />
              <path
                d="M17 9v10"
                className="origin-center stroke-felt-orange motion-safe:transition-transform motion-safe:group-hover:scale-y-150"
              />
              <path d="M24 7v6" className="stroke-felt-green" />
            </svg>
            {messages.common.brandName}
          </Link>
          <div
            role="region"
            aria-label={messages.nav.controlsLabel}
            className="flex items-center gap-2 sm:gap-3"
          >
            <LanguageToggle className="shadow-none" />
            <ThemeToggle labels={messages.theme} />
          </div>
        </div>
        {actions != null && (
          <div className="flex max-w-full flex-wrap items-center justify-end gap-2 max-sm:basis-full">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
