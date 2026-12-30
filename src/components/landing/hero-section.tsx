"use client";

import { useId, type ReactNode } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface HeroSectionProps {
  className?: string;
  composer?: ReactNode;
  stage?: ReactNode;
}

function Waveform() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 80"
      preserveAspectRatio="none"
      className="h-16 w-full stroke-muted-foreground/60"
      fill="none"
    >
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d="M0 0 Q60 0 90 -9 T160 0 C210 -100 230 100 280 0 S350 -32 390 0 Q425 12 480 0"
          transform={`translate(0 40) scale(1 ${1 - i / 5})`}
          vectorEffect="non-scaling-stroke"
          className={i === 0 ? "stroke-felt-blue" : i === 10 ? "stroke-felt-coral" : undefined}
        />
      ))}
    </svg>
  );
}

function CoverArtwork() {
  return (
    <div aria-hidden="true" className="relative isolate grid size-full place-items-center">
      <div className="absolute -z-10 size-3/4 rounded-full bg-linear-to-tr from-felt-blue/30 to-felt-coral/20 blur-3xl" />
      <div className="absolute size-[72%] -rotate-9 rounded-2xl border bg-card" />
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="size-[72%] rotate-3 rounded-2xl bg-felt-blue shadow-2xl"
      >
        <circle cx="260" cy="135" r="93" className="fill-felt-coral" />
        <g fill="none" strokeWidth="2" className="stroke-white/85">
          {Array.from({ length: 32 }, (_, i) => (
            <ellipse
              key={i}
              cx="200"
              cy="220"
              rx="245"
              ry="86"
              transform={`rotate(${i * 3 - 72} 200 220)`}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

export function HeroSection({
  className,
  composer,
  stage,
}: HeroSectionProps = {}): React.JSX.Element {
  const { messages } = useI18n();
  const headlineId = useId();

  return (
    <section
      aria-labelledby={headlineId}
      className={cn(
        "mx-auto grid w-full max-w-7xl items-center gap-6 px-4 py-10 text-foreground sm:px-6 sm:py-14",
        "lg:min-h-[calc(100svh-5rem)] lg:grid-cols-2 lg:gap-12 lg:px-10",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="font-mono text-xs leading-relaxed tracking-wide text-muted-foreground">
          {messages.hero.eyebrow}
        </p>
        <h1
          id={headlineId}
          className="mt-4 text-[clamp(2.5rem,11vw,4.75rem)] leading-[1.04] font-semibold tracking-[-0.04em] text-balance wrap-anywhere lg:text-[clamp(3.5rem,5.6vw,4.75rem)]"
        >
          {messages.hero.headline}
        </h1>
        <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          {messages.home.tagline}
        </p>
        <div
          role="region"
          aria-label={messages.hero.composerSlotLabel}
          data-hero-slot="composer"
          className="mt-6 grid min-h-24 items-center sm:min-h-32"
        >
          {composer ?? <Waveform />}
        </div>
      </div>
      <div
        role="region"
        aria-label={messages.hero.stageSlotLabel}
        data-hero-slot="stage"
        className="relative aspect-square w-full max-w-xl min-w-0 justify-self-center"
      >
        {stage ?? <CoverArtwork />}
      </div>
    </section>
  );
}
