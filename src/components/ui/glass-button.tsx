"use client";

import { AnimatePresence, motion } from "motion/react";
import type React from "react";
import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { useGlassCapabilities, useGlassCanvas } from "@/lib/glass";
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

const MORPH_TRANSITION = {
  duration: 0.16,
  ease: [0.22, 1, 0.36, 1],
} as const;

const LABEL_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
} as const;

const INSTANT_TRANSITION = {
  duration: 0,
} as const;

const SPIN_TRANSITION = {
  duration: 0.95,
  ease: "linear",
  repeat: Infinity,
} as const;

const SHEEN_TRANSITION = {
  duration: 1.85,
  ease: "easeInOut",
  repeat: Infinity,
} as const;

function WrappedLoadingGlyph({
  prefersReducedMotion,
}: {
  prefersReducedMotion: boolean;
}): React.JSX.Element {
  const gradientId = useId();

  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="size-4 shrink-0"
      animate={prefersReducedMotion ? { rotate: 0 } : { rotate: 360 }}
      transition={prefersReducedMotion ? INSTANT_TRANSITION : SPIN_TRANSITION}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--felt-blue)" />
          <stop offset="30%" stopColor="var(--felt-green)" />
          <stop offset="60%" stopColor="var(--felt-amber)" />
          <stop offset="82%" stopColor="var(--felt-orange)" />
          <stop offset="100%" stopColor="var(--felt-coral)" />
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <circle
        cx="10"
        cy="10"
        r="7.25"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeDasharray="24 22"
        className="forced-colors:stroke-[CanvasText]"
      />
      {prefersReducedMotion && (
        <circle
          cx="10"
          cy="10"
          r="2"
          fill="var(--felt-blue)"
          fillOpacity="0.85"
          className="forced-colors:fill-[CanvasText]"
        />
      )}
    </motion.svg>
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
  const { prefersReducedMotion } = useGlassCapabilities({ forceFallback });
  const isBlocked = Boolean(loading || disabled);
  const labelContent = loading ? (loadingLabel ?? children) : children;
  const showLeadingSlot = loading || Boolean(icon);
  const morphTransition = prefersReducedMotion ? INSTANT_TRANSITION : MORPH_TRANSITION;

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
        loading
          ? "cursor-progress border-felt-blue/45! dark:border-felt-blue/55!"
          : "motion-safe:active:scale-[0.97]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 -z-20 overflow-hidden rounded-[inherit]",
          "bg-linear-to-r from-felt-blue/16 via-felt-green/12 via-50% to-felt-coral/16",
          "dark:from-felt-blue/25 dark:via-felt-green/20 dark:to-felt-coral/25",
          "opacity-75 motion-safe:transition-opacity motion-safe:duration-200",
          "group-hover/action:opacity-100 group-focus-visible/action:opacity-100",
          loading && "opacity-100",
        )}
      >
        {loading && !prefersReducedMotion && (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-r from-transparent via-felt-amber/22 to-transparent dark:via-white/14"
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={SHEEN_TRANSITION}
          />
        )}
      </span>
      {mode === "webgl" && <GlassButtonCanvas attachCanvas={attachCanvas} />}
      {showLeadingSlot && (
        <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {loading ? (
              <motion.span
                key="loading-morph"
                initial={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.5, rotate: 45 }
                }
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: -45 }
                }
                transition={morphTransition}
                className="inline-flex items-center justify-center"
              >
                <WrappedLoadingGlyph prefersReducedMotion={prefersReducedMotion} />
              </motion.span>
            ) : (
              icon && (
                <motion.span
                  key="idle-icon"
                  initial={
                    prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.5, rotate: -45 }
                  }
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: 45 }
                  }
                  transition={morphTransition}
                  className="inline-flex shrink-0 items-center justify-center"
                >
                  {icon}
                </motion.span>
              )
            )}
          </AnimatePresence>
        </span>
      )}
      {labelContent != null && labelContent !== false && (
        <motion.span
          key={loading && loadingLabel !== undefined ? "loading-label" : "idle-label"}
          initial={prefersReducedMotion ? false : { opacity: 0, y: loading ? 3 : -3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? INSTANT_TRANSITION : LABEL_TRANSITION}
        >
          {labelContent}
        </motion.span>
      )}
    </button>
  );
}
