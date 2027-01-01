"use client";

import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { PlaylistTrack } from "@/lib/api";
import { hasTrackPreview } from "./playlist-tracklist-utils";

interface PreviewState {
  activeTrack: PlaylistTrack | null;
  status: "idle" | "loading" | "playing" | "paused" | "ended" | "error";
}
const initial: PreviewState = { activeTrack: null, status: "idle" };

function createController(tracks: readonly PlaylistTrack[], open: boolean) {
  let state = initial;
  let audio: HTMLAudioElement | null = null;
  let attempt = 0;
  let mounted = false;
  const listeners = new Set<() => void>();
  function update(change: Partial<PreviewState>) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  }

  function release() {
    attempt++;
    if (!audio) return;
    audio.removeEventListener("error", fail);
    audio.removeEventListener("ended", finish);
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    audio = null;
  }
  function stop() {
    release();
    update(initial);
  }
  function fail() {
    release();
    update({ status: "error" });
  }
  function finish() {
    release();
    update({ status: "ended" });
  }
  function pause() {
    if (!audio) return;
    attempt++;
    audio.pause();
    update({ status: "paused" });
  }

  function play(selection: PlaylistTrack) {
    if (!mounted || !open) return;
    const track = tracks.find((item) => item.deezerTrackId === selection.deezerTrackId);
    if (!track || !track.previewUrl || !hasTrackPreview(track)) return;
    if (state.activeTrack !== track) release();
    if (!audio) {
      audio = new Audio();
      audio.addEventListener("error", fail);
      audio.addEventListener("ended", finish);
      audio.src = track.previewUrl.trim();
    }
    if (state.activeTrack === track && isRunning()) return;
    const id = ++attempt;
    update({ activeTrack: track, status: "loading" });
    // A pause or source change can settle an earlier play() after a new request.
    try {
      void audio.play().then(
        () => {
          if (attempt === id) update({ status: "playing" });
        },
        () => {
          if (attempt === id) fail();
        },
      );
    } catch {
      fail();
    }
  }
  function isRunning() {
    return state.status === "playing" || state.status === "loading";
  }
  function toggle(track: PlaylistTrack) {
    if (state.activeTrack?.deezerTrackId === track.deezerTrackId && isRunning()) pause();
    else play(track);
  }

  return {
    mount() {
      mounted = true;
      return () => {
        mounted = false;
        release();
      };
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
    actions: { play, pause, toggle, stop },
  };
}

/** Keep the playlist array stable for the lifetime of an open modal. */
export function useAudioPreview(tracks: readonly PlaylistTrack[], open: boolean) {
  const controller = useMemo(() => createController(tracks, open), [tracks, open]);
  useLayoutEffect(() => controller.mount(), [controller]);
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
    controller.snapshot,
  );
  return { ...state, ...controller.actions };
}
