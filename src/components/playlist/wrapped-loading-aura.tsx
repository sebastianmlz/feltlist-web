"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, type CSSProperties, type ReactNode } from "react";

import { useGlassCapabilities } from "@/lib/glass";
import { cn } from "@/lib/utils";

export interface WrappedLoadingAuraProps {
  active: boolean;
  children: ReactNode;
  className?: string;
}

const FADE_TRANSITION = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
} as const;

const INSTANT_TRANSITION = {
  duration: 0,
} as const;

const WRAPPED_CONIC_GRADIENT =
  "conic-gradient(from 0deg, var(--felt-blue) 0deg, var(--felt-green) 72deg, var(--felt-amber) 144deg, var(--felt-orange) 216deg, var(--felt-coral) 288deg, var(--felt-blue) 360deg)";

const WRAPPED_STATIC_GRADIENT =
  "linear-gradient(120deg, var(--felt-blue) 0%, var(--felt-green) 26%, var(--felt-amber) 50%, var(--felt-orange) 74%, var(--felt-coral) 100%)";

const WRAPPED_AURORA_WASH =
  "radial-gradient(62% 78% at 14% 18%, color-mix(in srgb, var(--felt-blue) 42%, transparent) 0%, transparent 72%), radial-gradient(54% 72% at 86% 20%, color-mix(in srgb, var(--felt-green) 36%, transparent) 0%, transparent 70%), radial-gradient(56% 74% at 52% 92%, color-mix(in srgb, var(--felt-amber) 34%, transparent) 0%, transparent 70%), radial-gradient(58% 72% at 88% 84%, color-mix(in srgb, var(--felt-coral) 40%, transparent) 0%, transparent 72%), radial-gradient(50% 66% at 18% 84%, color-mix(in srgb, var(--felt-orange) 34%, transparent) 0%, transparent 70%)";

// Pure box-shadow halo: paints outside the card without ever expanding document scrollWidth.
const WRAPPED_OUTER_HALO_SHADOW =
  "0 0 0 1px color-mix(in srgb, var(--felt-blue) 22%, transparent), -10px -6px 26px -10px color-mix(in srgb, var(--felt-blue) 48%, transparent), 10px -6px 26px -10px color-mix(in srgb, var(--felt-green) 42%, transparent), 12px 10px 28px -10px color-mix(in srgb, var(--felt-coral) 46%, transparent), -10px 10px 26px -10px color-mix(in srgb, var(--felt-orange) 40%, transparent), 0 0 32px -12px color-mix(in srgb, var(--felt-amber) 36%, transparent)";

const WRAPPED_REDUCED_HALO_SHADOW =
  "0 0 0 1px color-mix(in srgb, var(--felt-blue) 28%, transparent), 0 0 22px -10px color-mix(in srgb, var(--felt-blue) 34%, transparent), 0 0 24px -12px color-mix(in srgb, var(--felt-coral) 28%, transparent)";

const BORDER_RING_MASK_STYLE: CSSProperties = {
  padding: "1.5px",
  mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
  maskComposite: "exclude",
  WebkitMaskComposite: "xor",
};

// Periodic 320-unit ribbon paths repeated across 960 units so a -320 translation loops seamlessly.
const TOP_RIBBON_PATH =
  "M 0 10 C 80 2, 160 18, 240 10 C 280 6, 300 6, 320 10 C 400 2, 480 18, 560 10 C 600 6, 620 6, 640 10 C 720 2, 800 18, 880 10 C 920 6, 940 6, 960 10";

const BOTTOM_RIBBON_PATH =
  "M 0 150 C 80 158, 160 142, 240 150 C 280 154, 300 154, 320 150 C 400 158, 480 142, 560 150 C 600 154, 620 154, 640 150 C 720 158, 800 142, 880 150 C 920 154, 940 154, 960 150";

export function WrappedLoadingAura({
  active,
  children,
  className,
}: WrappedLoadingAuraProps): React.JSX.Element {
  const { prefersReducedMotion } = useGlassCapabilities();
  const motionMode = prefersReducedMotion ? "reduced" : "animated";
  const topGradientId = useId();
  const bottomGradientId = useId();
  const enterExitTransition = prefersReducedMotion ? INSTANT_TRANSITION : FADE_TRANSITION;

  return (
    <div
      data-wrapped-loading={active ? "active" : "idle"}
      data-motion-mode={motionMode}
      className={cn("relative isolate rounded-2xl", className)}
    >
      <AnimatePresence initial={false}>
        {active && (
          <motion.div
            key="wrapped-aura-backdrop"
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={enterExitTransition}
            className="pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
          >
            {/* Outer chromatic halo using box-shadow so layout width never grows on narrow viewports */}
            <div className="absolute inset-0 rounded-[inherit] opacity-65 dark:opacity-100">
              {prefersReducedMotion ? (
                <div
                  className="absolute inset-0 rounded-[inherit] opacity-75"
                  style={{ boxShadow: WRAPPED_REDUCED_HALO_SHADOW }}
                />
              ) : (
                <motion.div
                  className="absolute inset-0 rounded-[inherit]"
                  style={{ boxShadow: WRAPPED_OUTER_HALO_SHADOW }}
                  animate={{ opacity: [0.68, 1, 0.68] }}
                  transition={{ duration: 3.4, ease: "easeInOut", repeat: Infinity }}
                />
              )}
            </div>

            {/* Soft internal aurora refracting gently behind the translucent Liquid Glass surface */}
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
              {prefersReducedMotion ? (
                <div
                  className="absolute inset-0 opacity-[0.09] dark:opacity-[0.16]"
                  style={{ background: WRAPPED_AURORA_WASH }}
                />
              ) : (
                <motion.div
                  className="absolute -inset-1/2 opacity-[0.13] dark:opacity-[0.22]"
                  style={{ background: WRAPPED_AURORA_WASH }}
                  animate={{ rotate: [0, 360] }}
                  transition={{ duration: 14, ease: "linear", repeat: Infinity }}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Children stay mounted in a stable tree position so focus and input state never reset */}
      <div className="relative z-10">{children}</div>

      <AnimatePresence initial={false}>
        {active && (
          <motion.div
            key="wrapped-aura-rim"
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={enterExitTransition}
            className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
          >
            {/* Perimeter 1.5px spectral ring in the 5 Wrapped tokens */}
            <div
              className="absolute inset-0 overflow-hidden rounded-[inherit] opacity-85 dark:opacity-100"
              style={BORDER_RING_MASK_STYLE}
            >
              {prefersReducedMotion ? (
                <div
                  className="absolute inset-0 opacity-80 dark:opacity-90"
                  style={{ background: WRAPPED_STATIC_GRADIENT }}
                />
              ) : (
                <motion.div
                  className="absolute -inset-[100%]"
                  style={{ background: WRAPPED_CONIC_GRADIENT }}
                  animate={{ rotate: [0, 360] }}
                  transition={{ duration: 4.2, ease: "linear", repeat: Infinity }}
                />
              )}
            </div>

            {!prefersReducedMotion && (
              /* Flowing Wrapped kinetic edge ribbons */
              <svg
                aria-hidden="true"
                viewBox="0 0 640 160"
                preserveAspectRatio="none"
                className="absolute inset-0 size-full opacity-55 dark:opacity-80"
              >
                <defs>
                  <linearGradient id={topGradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="var(--felt-blue)" />
                    <stop offset="25%" stopColor="var(--felt-green)" />
                    <stop offset="50%" stopColor="var(--felt-amber)" />
                    <stop offset="75%" stopColor="var(--felt-orange)" />
                    <stop offset="100%" stopColor="var(--felt-coral)" />
                  </linearGradient>
                  <linearGradient id={bottomGradientId} x1="100%" y1="0%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="var(--felt-coral)" />
                    <stop offset="25%" stopColor="var(--felt-orange)" />
                    <stop offset="50%" stopColor="var(--felt-amber)" />
                    <stop offset="75%" stopColor="var(--felt-green)" />
                    <stop offset="100%" stopColor="var(--felt-blue)" />
                  </linearGradient>
                </defs>
                <motion.g
                  animate={{ x: [0, -320] }}
                  transition={{ duration: 5.2, ease: "linear", repeat: Infinity }}
                >
                  <path
                    d={TOP_RIBBON_PATH}
                    fill="none"
                    stroke={`url(#${topGradientId})`}
                    strokeWidth="2"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </motion.g>
                <motion.g
                  animate={{ x: [-320, 0] }}
                  transition={{ duration: 6.4, ease: "linear", repeat: Infinity }}
                >
                  <path
                    d={BOTTOM_RIBBON_PATH}
                    fill="none"
                    stroke={`url(#${bottomGradientId})`}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </motion.g>
              </svg>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
