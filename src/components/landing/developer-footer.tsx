"use client";

import { ArrowUpRight } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DEVELOPER_HANDLE, DEVELOPER_LINKS } from "./product-story-data";

export interface DeveloperFooterProps {
  className?: string;
}

export function DeveloperFooter({ className }: DeveloperFooterProps = {}) {
  const { messages, t } = useI18n();

  return (
    <footer
      aria-label={messages.footer.ariaLabel}
      className={cn("mx-auto w-full max-w-7xl px-4 text-sm sm:px-6 lg:px-10", className)}
    >
      <div className="flex flex-col gap-2 border-t py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">
          {t("footer.craftedBy", { author: DEVELOPER_HANDLE })}
        </p>
        <div className="flex flex-wrap gap-x-6">
          {DEVELOPER_LINKS.map(({ id, href, labelKey, ariaLabelKey }) => (
            <a
              key={id}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(ariaLabelKey)}
              className="inline-flex min-h-11 items-center gap-1 rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring"
            >
              {t(labelKey)}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
