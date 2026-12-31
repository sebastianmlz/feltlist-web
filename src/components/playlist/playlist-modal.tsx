"use client";

import type { ReactNode } from "react";

import { GlassModal } from "@/components/ui/glass";
import type { GeneratePlaylistResponse } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

import { usePlaylist } from "./playlist-provider";

export interface PlaylistModalProps {
  renderHeader?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderTracklist?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderFooter?: (playlist: GeneratePlaylistResponse) => ReactNode;
  onBeforeClose?: () => void;
  forceFallback?: boolean;
  className?: string;
}

export function PlaylistModal({
  renderHeader,
  renderTracklist,
  renderFooter,
  onBeforeClose,
  forceFallback,
  className,
}: PlaylistModalProps = {}): React.JSX.Element | null {
  const { playlist, isModalOpen, closeModal, getModalFocusTarget } = usePlaylist();
  const { messages, t } = useI18n();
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
      header={renderHeader?.(playlist)}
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
        <>
          <p className="mb-2 font-mono text-xs font-medium text-foreground/80 tabular-nums">
            {playlist.tracks.length === 1
              ? modal.tracksCountSingular
              : t("modal.tracksCount", { count: playlist.tracks.length })}
          </p>
          {playlist.tracks.length === 0 ? (
            <p className="py-6 text-sm">{modal.emptyTracklist}</p>
          ) : (
            <ol>
              {playlist.tracks.map((track, index) => (
                <li
                  key={track.deezerTrackId}
                  className="flex items-center gap-3 border-b py-3 last:border-0 sm:gap-5"
                >
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono text-xs text-foreground/75 tabular-nums"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">{track.title}</p>
                    <p className="text-sm text-foreground/80">{track.artist}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </GlassModal>
  );
}
