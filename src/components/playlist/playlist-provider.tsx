"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  apiClient,
  mapFetchError,
  type FeltlistApiClient,
  type FeltlistApiError,
  type GeneratePlaylistResponse,
} from "@/lib/api";

import { validatePrompt } from "./prompt-validation";

export type PlaylistGenerationStatus = "idle" | "loading" | "success" | "error";

export interface PlaylistContextValue {
  status: PlaylistGenerationStatus;
  playlist: GeneratePlaylistResponse | null;
  lastPrompt: string | null;
  error: FeltlistApiError | null;
  generate: (rawPrompt: string) => Promise<GeneratePlaylistResponse | null>;
  cancel: () => void;
  clearError: () => void;
}

export interface PlaylistProviderProps {
  children: ReactNode;
  client?: FeltlistApiClient;
}

type PlaylistState = Pick<PlaylistContextValue, "status" | "playlist" | "lastPrompt" | "error">;

const PlaylistContext = createContext<PlaylistContextValue | null>(null);

export function PlaylistProvider({
  children,
  client = apiClient,
}: PlaylistProviderProps): React.JSX.Element {
  const [state, setState] = useState<PlaylistState>({
    status: "idle",
    playlist: null,
    lastPrompt: null,
    error: null,
  });
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, []);

  const generate = useCallback(
    async (rawPrompt: string) => {
      if (activeRequest.current) return null;
      const { status, trimmed } = validatePrompt(rawPrompt);
      if (status !== "valid") return null;

      const controller = new AbortController();
      activeRequest.current = controller;
      const { signal } = controller;
      setState((previous) => ({ ...previous, status: "loading", error: null }));

      try {
        const playlist = await client.generatePlaylist({ prompt: trimmed }, { signal });
        if (signal.aborted) return null;

        setState({ status: "success", playlist, lastPrompt: trimmed, error: null });
        return playlist;
      } catch (cause) {
        if (signal.aborted) return null;

        const error = mapFetchError(cause);
        if (error.code === "ABORTED") {
          setState((previous) => ({ ...previous, status: "idle", error: null }));
        } else {
          setState((previous) => ({ ...previous, status: "error", error }));
        }
        return null;
      } finally {
        if (activeRequest.current === controller) activeRequest.current = null;
      }
    },
    [client],
  );

  const cancel = useCallback(() => {
    if (!activeRequest.current) return;
    activeRequest.current.abort();
    activeRequest.current = null;
    setState((previous) => ({ ...previous, status: "idle", error: null }));
  }, []);

  const clearError = useCallback(() => {
    setState((previous) =>
      previous.error ? { ...previous, status: "idle", error: null } : previous,
    );
  }, []);

  const value = useMemo(
    () => ({ ...state, generate, cancel, clearError }),
    [state, generate, cancel, clearError],
  );

  return <PlaylistContext value={value}>{children}</PlaylistContext>;
}

export function usePlaylist(): PlaylistContextValue {
  const context = useContext(PlaylistContext);
  if (!context) throw new Error("usePlaylist must be used within a PlaylistProvider");
  return context;
}
