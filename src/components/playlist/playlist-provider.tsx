"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  apiClient,
  mapFetchError,
  type FeltlistApiClient,
  type FeltlistApiError,
  type GeneratePlaylistResponse,
} from "@/lib/api";

import {
  readStoredSessionPlaylist,
  writeStoredSessionPlaylist,
  type StoredSessionPlaylist,
} from "./playlist-session-storage";
import { validatePrompt } from "./prompt-validation";

export type PlaylistGenerationStatus = "idle" | "loading" | "success" | "error";

export interface PlaylistContextValue {
  status: PlaylistGenerationStatus;
  playlist: GeneratePlaylistResponse | null;
  lastPrompt: string | null;
  error: FeltlistApiError | null;
  isModalOpen: boolean;
  hasSavedPlaylist: boolean;
  generate: (rawPrompt: string) => Promise<GeneratePlaylistResponse | null>;
  cancel: () => void;
  clearError: () => void;
  openModal: (trigger?: HTMLElement) => void;
  registerReopenTrigger: (button: HTMLButtonElement | null) => void;
  getModalFocusTarget: () => HTMLElement | null;
  closeModal: () => void;
}

export interface PlaylistProviderProps {
  children: ReactNode;
  client?: FeltlistApiClient;
}

type PlaylistState = Pick<PlaylistContextValue, "status" | "error" | "isModalOpen">;
type SessionPlaylist = Pick<StoredSessionPlaylist, "prompt" | "playlist">;

const idleState: PlaylistState = { status: "idle", error: null, isModalOpen: false };

function createPlaylistSessionStore() {
  let current: SessionPlaylist | null = readStoredSessionPlaylist();
  const listeners = new Set<() => void>();

  return {
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    getSnapshot: () => current,
    getServerSnapshot: () => null,
    save(entry: SessionPlaylist) {
      current = entry;
      writeStoredSessionPlaylist(entry);
      listeners.forEach((notify) => notify());
    },
  };
}

const PlaylistContext = createContext<PlaylistContextValue | null>(null);

export function PlaylistProvider({
  children,
  client = apiClient,
}: PlaylistProviderProps): React.JSX.Element {
  const [store] = useState(createPlaylistSessionStore);
  const saved = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const [state, setState] = useState(idleState);
  const modalTrigger = useRef<HTMLElement | null>(null);
  const reopenTrigger = useRef<HTMLButtonElement | null>(null);
  const registerReopenTrigger = useCallback((button: HTMLButtonElement | null) => {
    reopenTrigger.current = button;
  }, []);
  const getModalFocusTarget = useCallback(() => {
    const trigger = modalTrigger.current;
    return trigger?.isConnected ? trigger : reopenTrigger.current;
  }, []);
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

      const active = document.activeElement;
      modalTrigger.current =
        active instanceof HTMLElement && active !== document.body ? active : null;
      const controller = new AbortController();
      activeRequest.current = controller;
      const { signal } = controller;
      setState({ status: "loading", error: null, isModalOpen: false });

      try {
        const playlist = await client.generatePlaylist({ prompt: trimmed }, { signal });
        if (signal.aborted) return null;

        store.save({ prompt: trimmed, playlist });
        setState({ status: "success", error: null, isModalOpen: true });
        return playlist;
      } catch (cause) {
        if (signal.aborted) return null;

        const error = mapFetchError(cause);
        if (error.code === "ABORTED") {
          setState(idleState);
        } else {
          setState({ status: "error", error, isModalOpen: false });
        }
        return null;
      } finally {
        if (activeRequest.current === controller) activeRequest.current = null;
      }
    },
    [client, store],
  );

  const cancel = useCallback(() => {
    if (!activeRequest.current) return;
    activeRequest.current.abort();
    activeRequest.current = null;
    setState(idleState);
  }, []);

  const clearError = useCallback(() => {
    setState((previous) =>
      previous.error ? { ...previous, status: "idle", error: null } : previous,
    );
  }, []);

  const openModal = useCallback(
    (trigger?: HTMLElement) => {
      if (!store.getSnapshot() || activeRequest.current) return;
      modalTrigger.current = trigger ?? null;
      setState((previous) => ({ ...previous, isModalOpen: true }));
    },
    [store],
  );

  const closeModal = useCallback(() => {
    setState((previous) => ({ ...previous, isModalOpen: false }));
  }, []);

  const value = useMemo<PlaylistContextValue>(
    () => ({
      ...state,
      playlist: saved?.playlist ?? null,
      lastPrompt: saved?.prompt ?? null,
      hasSavedPlaylist: saved !== null,
      generate,
      cancel,
      clearError,
      openModal,
      registerReopenTrigger,
      getModalFocusTarget,
      closeModal,
    }),
    [
      state,
      saved,
      generate,
      cancel,
      clearError,
      openModal,
      registerReopenTrigger,
      getModalFocusTarget,
      closeModal,
    ],
  );

  return <PlaylistContext value={value}>{children}</PlaylistContext>;
}

export function usePlaylist(): PlaylistContextValue {
  const context = useContext(PlaylistContext);
  if (!context) throw new Error("usePlaylist must be used within a PlaylistProvider");
  return context;
}
