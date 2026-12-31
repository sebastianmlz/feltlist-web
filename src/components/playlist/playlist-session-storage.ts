import { isPlaylistResponse, type GeneratePlaylistResponse } from "@/lib/api";

export const PLAYLIST_SESSION_STORAGE_KEY = "feltlist-last-playlist";
export const PLAYLIST_SESSION_SCHEMA_VERSION = 1 as const;

export interface StoredSessionPlaylist {
  readonly version: typeof PLAYLIST_SESSION_SCHEMA_VERSION;
  readonly prompt: string;
  readonly playlist: GeneratePlaylistResponse;
}

export function isStoredSessionPlaylist(value: unknown): value is StoredSessionPlaylist {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "version" in value &&
    value.version === PLAYLIST_SESSION_SCHEMA_VERSION &&
    "prompt" in value &&
    typeof value.prompt === "string" &&
    "playlist" in value &&
    isPlaylistResponse(value.playlist)
  );
}

export function readStoredSessionPlaylist(): StoredSessionPlaylist | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(PLAYLIST_SESSION_STORAGE_KEY);
    if (raw === null) return null;

    const value: unknown = JSON.parse(raw);
    return isStoredSessionPlaylist(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredSessionPlaylist({
  prompt,
  playlist,
}: {
  prompt: string;
  playlist: GeneratePlaylistResponse;
}): void {
  if (typeof window === "undefined") return;

  try {
    const entry: StoredSessionPlaylist = {
      version: PLAYLIST_SESSION_SCHEMA_VERSION,
      prompt,
      playlist,
    };
    window.sessionStorage.setItem(PLAYLIST_SESSION_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // The provider keeps the playlist in memory when storage is blocked or full.
  }
}

export function clearStoredSessionPlaylist(): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(PLAYLIST_SESSION_STORAGE_KEY);
  } catch {
    // Storage may be blocked by browser settings.
  }
}
