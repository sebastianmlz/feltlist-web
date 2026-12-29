"use client";

import { useEffect, useEffectEvent, type ComponentPropsWithoutRef } from "react";

import { useGlassCanvas, type GlassRenderMode } from "@/lib/glass";
import { cn } from "@/lib/utils";

export type GlassSurfaceElement = "div" | "section" | "article" | "header" | "nav";
export type GlassSurfaceIntensity = "subtle" | "default" | "strong";

export interface GlassSurfaceProps extends ComponentPropsWithoutRef<"div"> {
  as?: GlassSurfaceElement;
  intensity?: GlassSurfaceIntensity;
  interactive?: boolean;
  forceFallback?: boolean;
  onModeChange?: (mode: GlassRenderMode) => void;
}

const blur = {
  subtle: "backdrop-blur-md",
  default: "backdrop-blur-xl",
  strong: "backdrop-blur-2xl",
};

export function GlassSurface({
  as: Element = "div",
  intensity = "default",
  interactive,
  forceFallback,
  onModeChange,
  className,
  children,
  ...props
}: GlassSurfaceProps) {
  const { mode, attachCanvas } = useGlassCanvas({ forceFallback, preset: "surface" });
  const notify = useEffectEvent((next: GlassRenderMode) => onModeChange?.(next));
  useEffect(() => {
    notify(mode);
  }, [mode]);

  return (
    <Element
      {...props}
      data-glass-mode={mode}
      className={cn(
        "relative isolate rounded-2xl border border-(--glass-border)! bg-(--glass-bg) text-foreground shadow-(--glass-shadow)",
        blur[intensity],
        interactive &&
          "hover:backdrop-saturate-125 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground",
        className,
      )}
    >
      {mode === "webgl" && (
        <canvas
          ref={attachCanvas}
          aria-hidden="true"
          data-glass-canvas="true"
          className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]"
        />
      )}
      {children}
    </Element>
  );
}
