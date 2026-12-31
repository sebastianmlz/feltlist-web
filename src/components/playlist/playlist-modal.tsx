"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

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

const REOPEN_TRIGGER = '[data-playlist-reopen-trigger="true"]';

function useFinalFocus(open: boolean, hasPlaylist: boolean) {
  const trigger = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!hasPlaylist) return;
    if (open) {
      const active = document.activeElement;
      if (!trigger.current && active instanceof HTMLElement && active !== document.body) {
        trigger.current = active;
      }
      return;
    }

    // The composer removes the reopen button in the same commit that opens the dialog.
    const reopen = document.querySelector<HTMLElement>(REOPEN_TRIGGER);
    function captureReopen() {
      trigger.current = reopen;
    }

    reopen?.addEventListener("click", captureReopen);
    return () => reopen?.removeEventListener("click", captureReopen);
  }, [open, hasPlaylist]);

  return () => {
    const original = trigger.current;
    trigger.current = null;
    const target = original?.isConnected
      ? original
      : original?.matches(REOPEN_TRIGGER)
        ? document.querySelector<HTMLElement>(REOPEN_TRIGGER)
        : null;
    if (!target) return true;

    // Base UI suppresses focus after outside presses when preventScroll is unsupported.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    });
    return target;
  };
}

export function PlaylistModal({
  renderHeader,
  renderTracklist,
  renderFooter,
  onBeforeClose,
  forceFallback,
  className,
}: PlaylistModalProps = {}): React.JSX.Element | null {
  const { playlist, isModalOpen, closeModal } = usePlaylist();
  const { messages, t } = useI18n();
  const { modal } = messages;
  const finalFocus = useFinalFocus(isModalOpen, playlist !== null);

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
      finalFocus={finalFocus}
      forceFallback={forceFallback}
      className={className}
    >
      {renderTracklist ? (
        renderTracklist(playlist)
      ) : (
        <>
          <p className="mb-2 font-mono text-xs font-medium text-foreground/80 tabular-nums">
            {t("modal.tracksCount", { count: playlist.trackCount })}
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
                    className="font-mono text-xs text-foreground/75 tabular-nums"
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
