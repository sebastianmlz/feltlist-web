"use client";

import { Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { PlaylistTrack } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import {
  formatTrackDuration,
  hasTrackPreview,
  normalizeTrackCoverUrl,
} from "./playlist-tracklist-utils";
import { TrackCover } from "./track-row";
import type { useAudioPreview } from "./use-audio-preview";

interface MiniPlayerProps {
  player: ReturnType<typeof useAudioPreview>;
  tracks: readonly PlaylistTrack[];
}

const iconButton =
  "grid size-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-40";
const range =
  "h-8 min-w-0 cursor-pointer accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-50";

export function MiniPlayer({ player, tracks }: MiniPlayerProps) {
  const { messages, t } = useI18n();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const positionFocused = useRef(false);
  const labels = messages.modal.player;
  const { activeTrack: track, status, position, duration, volume, muted } = player;
  const positionDisabled = status === "ended" || status === "error" || status === "loading";
  useLayoutEffect(() => {
    if (!track || positionDisabled) {
      if (positionFocused.current) toggleRef.current?.focus();
      positionFocused.current = false;
    }
  }, [track, positionDisabled]);
  if (!track) return null;
  const cover = normalizeTrackCoverUrl(track.coverUrl);
  const running = status === "playing" || status === "loading";
  const Toggle = running ? Pause : Play;
  const Sound = muted || volume === 0 ? VolumeX : Volume2;
  const elapsed = formatTrackDuration(Math.floor(position));
  const total = formatTrackDuration(duration);
  const upcoming = tracks.slice(tracks.indexOf(track) + 1).filter(hasTrackPreview);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-foreground md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)_auto] md:gap-x-4">
      <div className="flex min-w-0 items-center gap-3">
        <TrackCover key={cover} coverUrl={cover} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" title={track.title}>
            {track.title}
          </p>
          <p className="truncate text-xs text-foreground/80" title={track.artist}>
            {track.artist}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          ref={toggleRef}
          type="button"
          className="grid size-11 cursor-pointer place-items-center rounded-full bg-felt-green text-black hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          aria-label={running ? labels.pause : labels.play}
          onClick={() => player.toggle(track)}
        >
          <Toggle aria-hidden="true" className="size-5 fill-current" />
        </button>
        <button
          type="button"
          className={iconButton}
          disabled={upcoming.length === 0}
          aria-label={labels.next}
          onClick={(event) => {
            // Move focus before the last skip disables this button.
            if (upcoming.length === 1 && event.currentTarget === document.activeElement) {
              toggleRef.current?.focus();
            }
            player.next();
          }}
        >
          <SkipForward aria-hidden="true" className="size-4 fill-current" />
        </button>
      </div>
      <div className="flex min-w-0 items-center gap-2 font-mono text-xs tabular-nums">
        <span>{elapsed}</span>
        <input
          type="range"
          className={`${range} flex-1`}
          aria-label={labels.position}
          aria-valuetext={t("modal.player.time", { elapsed, total })}
          max={duration}
          step={0.1}
          value={position}
          disabled={positionDisabled}
          onFocus={() => {
            positionFocused.current = true;
          }}
          onBlur={(event) => {
            // Disabling the slider can fire blur before the layout effect runs.
            if (!event.currentTarget.disabled) positionFocused.current = false;
          }}
          onChange={(event) => player.seek(event.currentTarget.valueAsNumber)}
        />
        <span>{total}</span>
      </div>
      <div className="flex items-center justify-end">
        <button
          type="button"
          className={iconButton}
          aria-label={muted ? labels.unmute : labels.mute}
          onClick={() => player.setMuted(!muted)}
        >
          <Sound aria-hidden="true" className="size-4" />
        </button>
        <input
          type="range"
          className={`${range} w-14 sm:w-20`}
          aria-label={labels.volume}
          aria-valuetext={`${Math.round(volume * 100)}%`}
          value={Math.round(volume * 100)}
          onChange={(event) => player.setVolume(event.currentTarget.valueAsNumber / 100)}
        />
      </div>
      {status === "loading" && (
        <span role="status" className="sr-only">
          {labels.loading}
        </span>
      )}
      {status === "error" && (
        <p role="alert" className="col-span-full text-sm">
          {labels.error}
        </p>
      )}
    </div>
  );
}
