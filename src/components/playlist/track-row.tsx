"use client";

import { ArrowUpRight, Music2, Pause, Play } from "lucide-react";
import { useState } from "react";

import type { PlaylistTrack } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import {
  formatTrackDuration,
  hasTrackPreview,
  normalizeTrackCoverUrl,
  normalizeTrackReason,
  sanitizeExternalUrl,
} from "./playlist-tracklist-utils";

export interface TrackRowProps {
  track: PlaylistTrack;
  index: number;
  isActive?: boolean;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  className?: string;
}

export function TrackCover({ coverUrl }: { coverUrl: string | null }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="grid aspect-square size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-foreground/10">
      {coverUrl && !failed ? (
        // Provider artwork can come from multiple CDNs or inline images.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Music2 aria-hidden="true" className="size-5" />
      )}
    </div>
  );
}

export function TrackRow({
  track,
  index,
  isActive = false,
  isPlaying = false,
  onToggleTrack,
  className,
}: TrackRowProps): React.JSX.Element {
  const { messages, t } = useI18n();
  const labels = messages.modal.tracklist;
  const { title, artist } = track;
  const coverUrl = normalizeTrackCoverUrl(track.coverUrl);
  const reason = normalizeTrackReason(track.reason);
  const externalUrl = sanitizeExternalUrl(track.externalUrl);
  const playable = hasTrackPreview(track);
  const playing = playable && isActive && isPlaying;
  const PreviewIcon = playing ? Pause : Play;

  return (
    <li
      data-playing={playing}
      className={cn(
        "flex items-center gap-3 border-b py-3 text-foreground motion-safe:transition-colors sm:gap-4 sm:px-2",
        playing ? "bg-felt-green/10" : "hover:bg-foreground/5",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="hidden font-mono text-xs text-foreground/80 tabular-nums sm:block"
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <div className="relative shrink-0">
        <TrackCover key={coverUrl} coverUrl={coverUrl} />
        {playable && (
          <button
            type="button"
            aria-pressed={playing}
            aria-label={t(
              playing ? "modal.tracklist.pausePreviewLabel" : "modal.tracklist.playPreviewLabel",
              { title, artist },
            )}
            onClick={() => onToggleTrack?.(track)}
            className="absolute -right-1 -bottom-1 grid size-9 cursor-pointer place-items-center rounded-full border-2 border-card! bg-foreground text-background shadow-sm hover:bg-felt-green hover:text-black focus-visible:ring-5 focus-visible:ring-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground aria-pressed:bg-felt-green aria-pressed:text-black motion-safe:transition-colors"
          >
            <PreviewIcon aria-hidden="true" className="size-4 fill-current" />
          </button>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[0.9375rem] font-semibold" title={title}>
            {title}
          </span>
          {track.explicit && (
            <span
              role="img"
              aria-label={labels.explicitLabel}
              className="rounded-sm bg-foreground/10 px-1 font-mono text-xs font-semibold"
            >
              E
            </span>
          )}
        </div>
        <div className="text-sm text-foreground/85 sm:flex sm:items-baseline sm:gap-1.5">
          <span className="block truncate font-medium" title={artist}>
            {artist}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="block truncate text-foreground/80" title={track.album}>
            {track.album}
          </span>
        </div>
        {reason && (
          <p
            className="mt-1 line-clamp-2 text-xs leading-relaxed wrap-anywhere text-foreground/80 sm:line-clamp-1"
            title={reason}
          >
            {reason}
          </p>
        )}
        {!playable && (
          <span className="mt-1.5 inline-block rounded-md border px-1.5 py-0.5 text-xs font-medium">
            <span aria-hidden="true">{labels.noPreviewBadge}</span>
            <span className="sr-only">{t("modal.tracklist.noPreviewAriaLabel", { title })}</span>
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1 sm:flex-row sm:gap-3">
        <span className="sr-only">{labels.durationLabel}</span>
        <span className="font-mono text-xs text-foreground/85 tabular-nums">
          {formatTrackDuration(track.durationSec)}
        </span>
        {externalUrl && (
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={labels.openExternalLabel}
            aria-label={t("modal.tracklist.openExternalAriaLabel", { title, artist })}
            className="grid size-10 place-items-center rounded-full hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground motion-safe:transition-colors"
          >
            <ArrowUpRight aria-hidden="true" className="size-5" />
          </a>
        )}
      </div>
    </li>
  );
}
