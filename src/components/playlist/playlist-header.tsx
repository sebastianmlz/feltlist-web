"use client";

import type { ElementType } from "react";

import type { GeneratePlaylistResponse } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { CoverCollage } from "./cover-collage";
import {
  buildConstraintChips,
  formatPlaylistDuration,
  getPartialFulfillmentNotice,
} from "./playlist-header-utils";

export interface PlaylistHeaderProps {
  playlist: GeneratePlaylistResponse;
  TitleComponent?: ElementType;
  DescriptionComponent?: ElementType;
  className?: string;
}

export function PlaylistHeader({
  playlist,
  TitleComponent = "h2",
  DescriptionComponent = "p",
  className,
}: PlaylistHeaderProps) {
  const { locale, messages, t } = useI18n();
  const { modal } = messages;
  const title = playlist.title.trim() || modal.dialogFallbackTitle;
  const summary = playlist.moodSummary.trim();
  const chips = buildConstraintChips(playlist.constraintsApplied, locale);
  const notice = getPartialFulfillmentNotice(playlist.fulfillment, locale);

  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 wrap-anywhere text-foreground sm:gap-x-5 sm:gap-y-3",
        className,
      )}
    >
      <CoverCollage
        urls={playlist.coverCollageUrls}
        playlistTitle={title}
        className={cn("sm:self-start", summary ? "sm:row-span-3" : "sm:row-span-2")}
      />
      <div className="min-w-0">
        <TitleComponent className="line-clamp-2 text-xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
          {title}
        </TitleComponent>
        <div
          role="group"
          aria-label={modal.header.metricsLabel}
          className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-medium tabular-nums sm:text-sm"
        >
          <span>
            {playlist.trackCount === 1
              ? modal.tracksCountSingular
              : t("modal.tracksCount", { count: playlist.trackCount })}
          </span>
          <span aria-hidden="true" className="size-1 rounded-full bg-felt-blue" />
          <span className="sr-only">{modal.header.totalDurationLabel}</span>
          <span className="font-mono tabular-nums">
            {formatPlaylistDuration(playlist.totalDurationSec)}
          </span>
        </div>
      </div>
      {summary && (
        <DescriptionComponent className="col-span-full line-clamp-3 text-sm leading-snug text-pretty text-foreground/85 sm:col-start-2 sm:text-base">
          {summary}
        </DescriptionComponent>
      )}
      <ul
        aria-label={modal.header.constraintsListLabel}
        className="col-span-full flex flex-wrap gap-1.5 sm:col-start-2"
      >
        {chips.map(({ kind, label }) => (
          <li
            key={kind}
            className="rounded-full border border-(--glass-border)! bg-foreground/5 px-2 py-0.5 text-xs font-medium sm:px-3 sm:py-1"
          >
            {label}
          </li>
        ))}
      </ul>
      {notice && (
        <div
          role="status"
          className="col-span-full rounded-xl border border-felt-amber/40! bg-felt-amber/10 px-3 py-2 text-xs leading-snug sm:text-sm"
        >
          <strong className="font-semibold">{notice.title}</strong> <span>{notice.body}</span>
        </div>
      )}
    </div>
  );
}
