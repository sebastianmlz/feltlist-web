"use client";

import type { PlaylistAttribution, PlaylistTrack } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

import { ProviderAttribution } from "./provider-attribution";
import { TrackRow } from "./track-row";

export interface PlaylistTracklistProps {
  tracks: readonly PlaylistTrack[];
  attribution: PlaylistAttribution;
  activeTrackId?: string | null;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  className?: string;
}

export function PlaylistTracklist({
  tracks,
  attribution,
  activeTrackId,
  isPlaying,
  onToggleTrack,
  className,
}: PlaylistTracklistProps): React.JSX.Element {
  const { messages } = useI18n();

  return (
    <div className={className}>
      {tracks.length ? (
        <ol>
          {tracks.map((track, index) => (
            <TrackRow
              key={track.deezerTrackId}
              track={track}
              index={index}
              isActive={activeTrackId === track.deezerTrackId}
              isPlaying={isPlaying}
              onToggleTrack={onToggleTrack}
            />
          ))}
        </ol>
      ) : (
        <p className="py-6 text-center text-sm">{messages.modal.emptyTracklist}</p>
      )}
      <ProviderAttribution attribution={attribution} />
    </div>
  );
}
