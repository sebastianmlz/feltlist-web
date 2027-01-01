"use client";

import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { PlaylistTrack } from "@/lib/api";
import { hasTrackPreview } from "./playlist-tracklist-utils";

interface PreviewState {
  position: number;
  duration: number;
  volume: number;
  muted: boolean;
  activeTrack: PlaylistTrack | null;
  status: "idle" | "loading" | "playing" | "paused" | "ended" | "error";
}
const limit = 30;
const initial: PreviewState = {
  activeTrack: null,
  status: "idle",
  position: 0,
  duration: limit,
  volume: 1,
  muted: false,
};

function createController(tracks: readonly PlaylistTrack[], open: boolean) {
  let state = initial;
  let audio: HTMLAudioElement | null = null;
  let attempt = 0;
  let mounted = false;
  let cutoff: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  function update(change: Partial<PreviewState>) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  }

  // Recheck media time after buffering instead of counting stalled time as playback.
  function syncTime() {
    if (!audio) return;
    clearTimeout(cutoff);
    const duration = audio.duration > 0 ? Math.min(limit, audio.duration) : limit;
    const position = audio.currentTime;
    if (position >= duration) {
      finish();
      return;
    }
    update({ duration, position });
    if (state.status === "playing") {
      cutoff = setTimeout(syncTime, Math.max(10, (duration - position) * 1000));
    }
  }

  function seek(seconds: number) {
    if (!audio || !Number.isFinite(seconds)) return;
    if (seconds >= state.duration) {
      finish();
      return;
    }
    audio.currentTime = Math.max(0, seconds);
    syncTime();
  }

  function setVolume(value: number) {
    if (!Number.isFinite(value)) return;
    const volume = Math.min(1, Math.max(0, value));
    if (audio) audio.volume = volume;
    update({ volume });
  }

  function setMuted(muted: boolean) {
    if (audio) audio.muted = muted;
    update({ muted });
  }

  function next() {
    const index = state.activeTrack ? tracks.indexOf(state.activeTrack) : -1;
    const track = tracks.find((item, i) => i > index && hasTrackPreview(item));
    if (track) play(track);
  }

  function release() {
    attempt++;
    clearTimeout(cutoff);
    if (!audio) return;
    audio.removeEventListener("timeupdate", syncTime);
    audio.removeEventListener("durationchange", syncTime);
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
    update({ status: "error", position: 0 });
  }
  function finish() {
    release();
    update({ status: "ended", position: 0 });
  }
  function pause() {
    if (!audio) return;
    attempt++;
    audio.pause();
    update({ status: "paused" });
    syncTime();
  }

  function play(selection: PlaylistTrack) {
    if (!mounted || !open) return;
    const track = tracks.find((item) => item.deezerTrackId === selection.deezerTrackId);
    if (!track || !track.previewUrl || !hasTrackPreview(track)) return;
    if (state.activeTrack !== track) release();
    const fresh = !audio;
    if (!audio) {
      audio = new Audio();
      audio.volume = state.volume;
      audio.muted = state.muted;
      audio.addEventListener("timeupdate", syncTime);
      audio.addEventListener("durationchange", syncTime);
      audio.addEventListener("error", fail);
      audio.addEventListener("ended", finish);
      audio.src = track.previewUrl.trim();
    }
    if (state.activeTrack === track && isRunning()) return;
    const id = ++attempt;
    update({
      activeTrack: track,
      status: "loading",
      ...(fresh ? { position: 0, duration: limit } : {}),
    });
    // A pause or source change can settle an earlier play() after a new request.
    try {
      void audio.play().then(
        () => {
          if (attempt !== id) return;
          update({ status: "playing" });
          syncTime();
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
    actions: { play, pause, toggle, stop, seek, setVolume, setMuted, next },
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
