"use client";

import { motion } from "motion/react";
import { useId, useSyncExternalStore } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { PRODUCT_STORY_ITEMS, type StoryAccent } from "./product-story-data";

export interface ProductStoryProps {
  className?: string;
}

const accents: Record<StoryAccent, string> = {
  blue: "bg-felt-blue",
  green: "bg-felt-green",
  coral: "bg-felt-coral",
};

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(notify: () => void) {
  const media = window.matchMedia?.(motionQuery);
  if (media?.addEventListener) {
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  }
  media?.addListener?.(notify);
  return () => media?.removeListener?.(notify);
}

function getMotionPreference() {
  return window.matchMedia?.(motionQuery).matches ?? false;
}

const serverSnapshot = () => false;
const subscribeToStaticSupport = () => () => {};
const supportsObservation = () => typeof IntersectionObserver === "function";

export function ProductStory({ className }: ProductStoryProps = {}) {
  const { messages, t } = useI18n();
  const headingId = useId();
  const reduced = useSyncExternalStore(subscribeToMotion, getMotionPreference, serverSnapshot);
  const canObserve = useSyncExternalStore(
    subscribeToStaticSupport,
    supportsObservation,
    serverSnapshot,
  );
  const reveal = canObserve && !reduced;

  return (
    <section
      aria-labelledby={headingId}
      data-reduced-motion={reduced}
      className={cn(
        "mx-auto w-full max-w-7xl px-4 py-16 text-foreground sm:px-6 sm:py-24 lg:px-10",
        className,
      )}
    >
      <div className="grid gap-10 border-t pt-10 sm:pt-16 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div>
          <p className="font-mono text-xs tracking-wide text-muted-foreground">
            {messages.story.eyebrow}
          </p>
          <h2
            id={headingId}
            className="mt-4 max-w-[18ch] text-[clamp(2rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-[-0.04em] text-balance"
          >
            {messages.story.heading}
          </h2>
        </div>
        <div className="divide-y">
          {PRODUCT_STORY_ITEMS.map(({ id, step, accent, titleKey, bodyKey }) => (
            <motion.article
              // Motion reads initial only on mount. Observation becomes available after hydration.
              key={`${id}-${reveal}`}
              initial={reveal ? { opacity: 0.7, y: 12 } : false}
              whileInView={reveal ? { opacity: 1, y: 0 } : undefined}
              viewport={{ once: true, amount: "some" }}
              transition={reveal ? { duration: 0.45, ease: [0.16, 1, 0.3, 1] } : { duration: 0 }}
              className="grid gap-3 py-8 first:pt-0 last:pb-0 sm:grid-cols-[4rem_1fr] sm:gap-6"
            >
              <span
                aria-hidden="true"
                className="flex items-center gap-2 self-start font-mono text-sm text-muted-foreground tabular-nums sm:mt-1"
              >
                <span className={cn("h-0.5 w-6", accents[accent])} />
                {step}
              </span>
              <div>
                <h3 className="text-xl leading-tight font-semibold tracking-tight text-balance sm:text-2xl">
                  {t(titleKey)}
                </h3>
                <p className="mt-3 max-w-[60ch] leading-relaxed text-pretty text-muted-foreground">
                  {t(bodyKey)}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
