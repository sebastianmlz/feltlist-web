"use client";

import { useSyncExternalStore } from "react";

export type GlassRenderMode = "webgl" | "fallback";

export interface GlassCapabilities {
  supportsWebGL2: boolean;
  prefersReducedMotion: boolean;
  mode: GlassRenderMode;
}

export interface UseGlassCapabilitiesOptions {
  forceFallback?: boolean;
}

export interface ResolveGlassModeOptions extends UseGlassCapabilitiesOptions {
  supportsWebGL2: boolean;
  prefersReducedMotion: boolean;
  contextLost?: boolean;
}

let webglSupport: boolean | undefined;
let motionQuery: MediaQueryList | undefined;

export function resetGlassCapabilitiesCache(): void {
  webglSupport = undefined;
  motionQuery = undefined;
}

export function detectWebGL2Support(): boolean {
  if (typeof document === "undefined") return false;
  if (webglSupport !== undefined) return webglSupport;

  try {
    const gl = document.createElement("canvas").getContext("webgl2", {
      failIfMajorPerformanceCaveat: false,
    });
    webglSupport = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

export function resolveGlassMode({
  supportsWebGL2,
  prefersReducedMotion,
  forceFallback,
  contextLost,
}: ResolveGlassModeOptions): GlassRenderMode {
  return supportsWebGL2 && !prefersReducedMotion && !forceFallback && !contextLost
    ? "webgl"
    : "fallback";
}

function getMotionQuery() {
  if (typeof window === "undefined") return;
  try {
    return (motionQuery ??= window.matchMedia?.("(prefers-reduced-motion: reduce)"));
  } catch {
    return undefined;
  }
}

function subscribeToMotion(notify: () => void) {
  const query = getMotionQuery();
  if (query?.addEventListener) {
    query.addEventListener("change", notify);
    return () => query.removeEventListener?.("change", notify);
  }
  query?.addListener?.(notify);
  return () => query?.removeListener?.(notify);
}

const getReducedMotion = () => getMotionQuery()?.matches ?? false;
const getServerSnapshot = () => false;
const subscribeToStaticSupport = () => () => {};

export function useGlassCapabilities({
  forceFallback,
}: UseGlassCapabilitiesOptions = {}): GlassCapabilities {
  const supportsWebGL2 = useSyncExternalStore(
    subscribeToStaticSupport,
    detectWebGL2Support,
    getServerSnapshot,
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeToMotion,
    getReducedMotion,
    getServerSnapshot,
  );
  return {
    supportsWebGL2,
    prefersReducedMotion,
    mode: resolveGlassMode({ supportsWebGL2, prefersReducedMotion, forceFallback }),
  };
}
