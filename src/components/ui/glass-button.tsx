"use client";

import { Loader2 } from "lucide-react";
import type React from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { useGlassCanvas } from "@/lib/glass";
import { cn } from "@/lib/utils";

export type GlassButtonSize = "sm" | "md" | "lg" | "icon";
export type GlassButtonVariant = "default" | "subtle";

export interface GlassButtonProps extends ComponentPropsWithoutRef<"button"> {
  size?: GlassButtonSize;
  variant?: GlassButtonVariant;
  forceFallback?: boolean;
}

export interface GlassActionButtonProps extends Omit<GlassButtonProps, "variant"> {
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
}

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-sm gap-1.5",
  md: "min-h-10 px-4 text-sm gap-2",
  lg: "min-h-12 px-6 text-base gap-2.5",
  icon: "size-11 p-0",
};

const VARIANT_CLASSES: Record<GlassButtonVariant, string> = {
  default: cn(
    "shadow-(--glass-shadow) backdrop-blur-xl",
    "hover:bg-white/85 dark:hover:bg-white/[0.12] hover:backdrop-saturate-125",
    "active:bg-white/75 dark:active:bg-white/[0.08]",
  ),
  subtle: cn(
    "backdrop-blur-md text-foreground/90",
    "hover:text-foreground hover:bg-white/75 dark:hover:bg-white/[0.09]",
    "active:bg-white/65 dark:active:bg-white/[0.06]",
  ),
};

const BASE_BUTTON_CLASSES = cn(
  "relative isolate inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full font-medium select-none",
  "border border-(--glass-border)! bg-(--glass-bg) text-foreground",
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit]",
  "before:bg-linear-to-b before:from-white/55 before:to-transparent dark:before:from-white/[0.08]",
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
  "motion-safe:transition-[background-color,color,box-shadow,transform,border-color] motion-safe:duration-150 motion-safe:ease-out",
  "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
);

function GlassButtonCanvas({
  attachCanvas,
}: {
  attachCanvas: (canvas: HTMLCanvasElement | null) => (() => void) | undefined;
}): React.JSX.Element {
  return (
    <canvas
      ref={attachCanvas}
      aria-hidden="true"
      data-glass-canvas="true"
      className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]"
    />
  );
}

export function GlassButton({
  type = "button",
  size = "md",
  variant = "default",
  forceFallback,
  className,
  children,
  ...props
}: GlassButtonProps): React.JSX.Element {
  const { mode, attachCanvas } = useGlassCanvas({ forceFallback, preset: "control" });

  return (
    <button
      {...props}
      type={type}
      data-glass-mode={mode}
      className={cn(
        BASE_BUTTON_CLASSES,
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        "motion-safe:active:scale-[0.97]",
        className,
      )}
    >
      {mode === "webgl" && <GlassButtonCanvas attachCanvas={attachCanvas} />}
      {children}
    </button>
  );
}

export function GlassActionButton({
  type = "button",
  size = "lg",
  forceFallback,
  loading = false,
  loadingLabel,
  icon,
  disabled,
  onClick,
  onKeyDown,
  className,
  children,
  ...props
}: GlassActionButtonProps): React.JSX.Element {
  const { mode, attachCanvas } = useGlassCanvas({ forceFallback, preset: "control" });
  const isBlocked = Boolean(loading || disabled);
  const labelContent = loading ? (loadingLabel ?? children) : children;

  const handleClick: ComponentPropsWithoutRef<"button">["onClick"] = (event) => {
    if (isBlocked) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  const handleKeyDown: ComponentPropsWithoutRef<"button">["onKeyDown"] = (event) => {
    if (loading && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      return;
    }
    onKeyDown?.(event);
  };

  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-busy={loading ? "true" : undefined}
      aria-disabled={loading && !disabled ? "true" : undefined}
      data-glass-mode={mode}
      data-loading={loading ? "true" : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        BASE_BUTTON_CLASSES,
        "group/action font-semibold tracking-[-0.01em] shadow-(--glass-shadow) backdrop-blur-xl",
        "hover:bg-white/85 dark:hover:bg-white/[0.12] hover:backdrop-saturate-150",
        "active:bg-white/75 dark:active:bg-white/[0.09]",
        SIZE_CLASSES[size],
        loading ? "cursor-progress" : "motion-safe:active:scale-[0.97]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 -z-20 rounded-[inherit]",
          "bg-linear-to-r from-felt-blue/16 via-felt-green/12 via-50% to-felt-coral/16",
          "dark:from-felt-blue/25 dark:via-felt-green/20 dark:to-felt-coral/25",
          "opacity-75 motion-safe:transition-opacity motion-safe:duration-200",
          "group-hover/action:opacity-100 group-focus-visible/action:opacity-100",
          loading && "opacity-100 motion-safe:animate-pulse",
        )}
      />
      {mode === "webgl" && <GlassButtonCanvas attachCanvas={attachCanvas} />}
      {loading ? (
        <Loader2
          aria-hidden="true"
          className="size-4 shrink-0 text-felt-blue motion-safe:animate-spin"
        />
      ) : (
        icon && <span className="inline-flex shrink-0 items-center justify-center">{icon}</span>
      )}
      {labelContent != null && labelContent !== false && <span>{labelContent}</span>}
    </button>
  );
}
