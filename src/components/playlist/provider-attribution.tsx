"use client";

import type { PlaylistAttribution } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { resolveAttribution } from "./playlist-tracklist-utils";

export interface ProviderAttributionProps {
  attribution: PlaylistAttribution;
  className?: string;
}

const linkClassName =
  "rounded-sm font-medium text-foreground underline decoration-foreground/50 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4";

export function ProviderAttribution({
  attribution,
  className,
}: ProviderAttributionProps): React.JSX.Element {
  const { messages } = useI18n();
  const labels = messages.modal.tracklist;
  const { deezer, itunes } = resolveAttribution(attribution);

  return (
    <footer
      role="contentinfo"
      aria-label={labels.attributionRegionLabel}
      className={cn(
        "flex flex-wrap items-baseline justify-center gap-x-5 gap-y-2 py-5 text-center text-xs leading-6 wrap-anywhere text-foreground/80",
        className,
      )}
    >
      <p>
        {labels.poweredByDeezer}{" "}
        <a
          href={deezer.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={labels.deezerLinkAriaLabel}
          className={linkClassName}
        >
          {deezer.name}
        </a>
      </p>
      {itunes && (
        <a
          href={itunes.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={labels.itunesLinkAriaLabel}
          className={linkClassName}
        >
          <span lang="en">{itunes.notice}</span>
        </a>
      )}
    </footer>
  );
}
