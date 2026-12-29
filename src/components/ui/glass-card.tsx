"use client";

import type React from "react";

import { cn } from "@/lib/utils";

import { GlassSurface, type GlassSurfaceProps } from "./glass-surface";

export interface GlassCardProps extends GlassSurfaceProps {
  elevated?: boolean;
}

export function GlassCard({
  elevated = false,
  intensity,
  className,
  children,
  ...props
}: GlassCardProps): React.JSX.Element {
  return (
    <GlassSurface
      {...props}
      intensity={intensity ?? (elevated ? "strong" : "default")}
      data-glass-elevated={elevated ? "true" : undefined}
      className={cn(
        "border-(--glass-border)! p-5 sm:p-6",
        "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit]",
        "before:bg-linear-to-b before:from-white/50 before:via-white/10 before:to-transparent",
        "dark:before:from-white/[0.07] dark:before:via-white/[0.015] dark:before:to-transparent",
        elevated && "rounded-3xl p-6 sm:p-7 before:from-white/60 dark:before:from-white/[0.10]",
        className,
      )}
    >
      {children}
    </GlassSurface>
  );
}
