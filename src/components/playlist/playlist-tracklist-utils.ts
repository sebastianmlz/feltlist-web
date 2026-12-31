import type { PlaylistAttribution, PlaylistTrack } from "@/lib/api";

export const DEFAULT_DEEZER_URL = "https://www.deezer.com";
export const DEFAULT_ITUNES_URL = "https://www.apple.com/itunes/";
export const DEFAULT_ITUNES_NOTICE = "provided courtesy of iTunes";

export interface ResolvedDeezerAttribution {
  name: "Deezer";
  url: string;
}

export interface ResolvedItunesAttribution {
  name: "iTunes";
  notice: string;
  url: string;
}

export interface ResolvedAttribution {
  deezer: ResolvedDeezerAttribution;
  itunes: ResolvedItunesAttribution | null;
}

export { formatPlaylistDuration as formatTrackDuration } from "./playlist-header-utils";

export function sanitizeExternalUrl(
  url: string | null | undefined,
  fallback?: string,
): string | null {
  const trimmed = url?.trim();
  const invalidUrl = fallback ?? null;
  if (!trimmed) return invalidUrl;

  try {
    const { protocol } = new URL(trimmed);
    return protocol === "https:" || protocol === "http:" ? trimmed : invalidUrl;
  } catch {
    return invalidUrl;
  }
}

export function normalizeTrackCoverUrl(coverUrl: string | null | undefined): string | null {
  const trimmed = coverUrl?.trim();
  return trimmed && /^data:image\//i.test(trimmed) ? trimmed : sanitizeExternalUrl(trimmed);
}

export function normalizeTrackReason(reason: string | undefined): string | null {
  return reason?.trim() || null;
}

export function hasTrackPreview(
  track: Pick<PlaylistTrack, "previewUrl" | "previewSource">,
): boolean {
  return track.previewSource !== "none" && sanitizeExternalUrl(track.previewUrl) !== null;
}

export function resolveAttribution(attribution: PlaylistAttribution): ResolvedAttribution {
  const { deezer, itunes, providers } = attribution;

  return {
    deezer: {
      name: "Deezer",
      url: sanitizeExternalUrl(deezer.url) ?? DEFAULT_DEEZER_URL,
    },
    itunes: providers.includes("itunes")
      ? {
          name: "iTunes",
          notice: itunes?.notice?.trim() || DEFAULT_ITUNES_NOTICE,
          url: sanitizeExternalUrl(itunes?.url) ?? DEFAULT_ITUNES_URL,
        }
      : null,
  };
}
