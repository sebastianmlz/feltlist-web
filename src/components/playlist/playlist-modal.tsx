"use client";

import type { ReactNode } from "react";

import { GlassModal } from "@/components/ui/glass";
import type { GeneratePlaylistResponse, PlaylistTrack } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

import { PlaylistHeader } from "./playlist-header";
import { usePlaylist } from "./playlist-provider";
import { PlaylistTracklist } from "./playlist-tracklist";

export interface PlaylistModalProps {
  renderHeader?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderTracklist?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderFooter?: (playlist: GeneratePlaylistResponse) => ReactNode;
  activeTrackId?: string | null;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  onBeforeClose?: () => void;
  forceFallback?: boolean;
  className?: string;
}

export function PlaylistModal({
  renderHeader,
  renderTracklist,
  renderFooter,
  activeTrackId,
  isPlaying,
  onToggleTrack,
  onBeforeClose,
  forceFallback,
  className,
}: PlaylistModalProps = {}): React.JSX.Element | null {
  const { playlist, isModalOpen, closeModal, getModalFocusTarget } = usePlaylist();
  const { messages } = useI18n();
  const { modal } = messages;

  if (!playlist) return null;

  return (
    <GlassModal
      open={isModalOpen}
      onOpenChange={(open) => {
        if (open) return;
        onBeforeClose?.();
        closeModal();
      }}
      title={playlist.title.trim() || modal.dialogFallbackTitle}
      description={playlist.moodSummary}
      closeLabel={modal.closeLabel}
      headerRegionLabel={modal.headerRegionLabel}
      bodyRegionLabel={modal.tracklistRegionLabel}
      footerRegionLabel={modal.playerRegionLabel}
      header={
        renderHeader
          ? renderHeader(playlist)
          : ({ Title, Description }) => (
              <PlaylistHeader
                playlist={playlist}
                TitleComponent={Title}
                DescriptionComponent={Description}
              />
            )
      }
      footer={renderFooter?.(playlist)}
      finalFocus={() => {
        // Base UI can suppress focus on outside press. Wait for React to commit the remounted button.
        queueMicrotask(() => {
          if (document.activeElement === document.body) {
            getModalFocusTarget()?.focus({ preventScroll: true });
          }
        });
        return getModalFocusTarget() ?? true;
      }}
      forceFallback={forceFallback}
      className={className}
    >
      {renderTracklist ? (
        renderTracklist(playlist)
      ) : (
        <PlaylistTracklist
          tracks={playlist.tracks}
          attribution={playlist.attribution}
          activeTrackId={activeTrackId}
          isPlaying={isPlaying}
          onToggleTrack={onToggleTrack}
        />
      )}
    </GlassModal>
  );
}
