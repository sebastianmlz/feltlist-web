"use client";

import { ChevronLeft } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import {
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import {
  CURATED_COVERS,
  getNextCoverIndex,
  getOrderedDeck,
  getPreviousCoverIndex,
  type CoverAccent,
  type CoverDeckItem,
} from "./cover-deck-data";

export interface CoverDeckProps {
  className?: string;
  /** Catálogo opcional; por defecto usa CURATED_COVERS. */
  items?: readonly CoverDeckItem[];
  /** Callback opcional al cambiar la portada activa. */
  onActiveChange?: (item: CoverDeckItem, index: number) => void;
}

interface StackSlot {
  readonly x: number;
  readonly y: number;
  readonly rotate: number;
  readonly rotateY: number;
  readonly scale: number;
  readonly opacity: number;
}

interface AccentTheme {
  readonly dotClass: string;
  readonly haloStyle: CSSProperties;
}

interface ExitingCoverState {
  readonly seq: number;
  readonly item: CoverDeckItem;
  readonly position: number;
  readonly direction: 1 | -1;
  readonly startX: number;
  readonly startRotate: number;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const SWIPE_DISTANCE_THRESHOLD = 64;
const SWIPE_VELOCITY_THRESHOLD = 450;
const DRAG_CLICK_SUPPRESS_PX = 8;

const DECK_SPRING = {
  type: "spring",
  stiffness: 320,
  damping: 28,
  mass: 0.85,
} as const;

const INSTANT_TRANSITION = { duration: 0 } as const;

const STACK_SLOTS: readonly StackSlot[] = [
  { x: 0, y: 0, rotate: 0, rotateY: 0, scale: 1, opacity: 1 },
  { x: 16, y: 8, rotate: 4.5, rotateY: -4, scale: 0.945, opacity: 0.92 },
  { x: -14, y: 14, rotate: -5.5, rotateY: 5, scale: 0.89, opacity: 0.82 },
  { x: 10, y: 20, rotate: 7, rotateY: -6, scale: 0.835, opacity: 0.68 },
  { x: -8, y: 24, rotate: -8, rotateY: 7, scale: 0.78, opacity: 0.52 },
];

const ACCENT_LIST: readonly CoverAccent[] = ["blue", "coral", "green", "amber", "orange"];

const ACCENT_THEMES: Record<CoverAccent, AccentTheme> = {
  blue: {
    dotClass: "bg-felt-blue",
    haloStyle: {
      background:
        "radial-gradient(circle at 44% 40%, color-mix(in srgb, var(--felt-blue) 42%, transparent) 0%, color-mix(in srgb, var(--felt-blue) 16%, transparent) 38%, transparent 68%), radial-gradient(circle at 66% 62%, color-mix(in srgb, var(--felt-coral) 20%, transparent) 0%, transparent 58%)",
    },
  },
  coral: {
    dotClass: "bg-felt-coral",
    haloStyle: {
      background:
        "radial-gradient(circle at 46% 38%, color-mix(in srgb, var(--felt-coral) 42%, transparent) 0%, color-mix(in srgb, var(--felt-coral) 16%, transparent) 38%, transparent 68%), radial-gradient(circle at 62% 64%, color-mix(in srgb, var(--felt-orange) 20%, transparent) 0%, transparent 58%)",
    },
  },
  green: {
    dotClass: "bg-felt-green",
    haloStyle: {
      background:
        "radial-gradient(circle at 44% 42%, color-mix(in srgb, var(--felt-green) 40%, transparent) 0%, color-mix(in srgb, var(--felt-green) 15%, transparent) 38%, transparent 68%), radial-gradient(circle at 64% 60%, color-mix(in srgb, var(--felt-blue) 18%, transparent) 0%, transparent 58%)",
    },
  },
  amber: {
    dotClass: "bg-felt-amber",
    haloStyle: {
      background:
        "radial-gradient(circle at 46% 40%, color-mix(in srgb, var(--felt-amber) 38%, transparent) 0%, color-mix(in srgb, var(--felt-amber) 15%, transparent) 38%, transparent 68%), radial-gradient(circle at 64% 62%, color-mix(in srgb, var(--felt-orange) 20%, transparent) 0%, transparent 58%)",
    },
  },
  orange: {
    dotClass: "bg-felt-orange",
    haloStyle: {
      background:
        "radial-gradient(circle at 44% 40%, color-mix(in srgb, var(--felt-orange) 42%, transparent) 0%, color-mix(in srgb, var(--felt-orange) 16%, transparent) 38%, transparent 68%), radial-gradient(circle at 64% 62%, color-mix(in srgb, var(--felt-amber) 20%, transparent) 0%, transparent 58%)",
    },
  },
};

function subscribeToReducedMotion(notify: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }

  let query: MediaQueryList;
  try {
    query = window.matchMedia(REDUCED_MOTION_QUERY);
  } catch {
    return () => {};
  }

  if (typeof query.addEventListener === "function") {
    query.addEventListener("change", notify);
    return () => query.removeEventListener("change", notify);
  }

  if (typeof query.addListener === "function") {
    query.addListener(notify);
    return () => query.removeListener(notify);
  }

  return () => {};
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

function getStackSlot(stackIndex: number, reducedMotion: boolean): StackSlot {
  if (reducedMotion) {
    return {
      x: 0,
      y: Math.min(stackIndex, 4) * 5,
      rotate: 0,
      rotateY: 0,
      scale: Math.max(0.84, 1 - stackIndex * 0.04),
      opacity: Math.max(0.32, 1 - stackIndex * 0.17),
    };
  }

  const clampedIndex = Math.min(Math.max(stackIndex, 0), STACK_SLOTS.length - 1);
  return (
    STACK_SLOTS[clampedIndex] ?? {
      x: 0,
      y: 24,
      rotate: 0,
      rotateY: 0,
      scale: 0.78,
      opacity: 0.5,
    }
  );
}

function CoverArtworkSvg({ accent }: { accent: CoverAccent }) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const glowId = `${uid}-glow`;

  switch (accent) {
    case "blue":
      return (
        <svg aria-hidden="true" viewBox="0 0 400 400" className="size-full" fill="none">
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="400"
              y2="400"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#07122a" />
              <stop offset="55%" stopColor="#0c2052" />
              <stop offset="100%" stopColor="#060916" />
            </linearGradient>
            <radialGradient id={glowId} cx="70%" cy="28%" r="52%">
              <stop offset="0%" stopColor="var(--felt-blue)" stopOpacity="0.95" />
              <stop offset="55%" stopColor="var(--felt-blue)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--felt-blue)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${bgId})`} />
          <rect width="400" height="400" fill={`url(#${glowId})`} />
          <circle cx="278" cy="118" r="76" fill="var(--felt-blue)" opacity="0.92" />
          <circle cx="278" cy="118" r="46" fill="var(--felt-coral)" opacity="0.88" />
          <g stroke="white" strokeOpacity="0.34" strokeWidth="1.5">
            {Array.from({ length: 14 }, (_, i) => (
              <ellipse
                key={i}
                cx="196"
                cy="218"
                rx="236"
                ry={54 + i * 7}
                transform={`rotate(${i * 4.5 - 38} 196 218)`}
              />
            ))}
          </g>
          <g stroke="white" strokeOpacity="0.18" strokeWidth="1.25">
            <line x1="64" y1="36" x2="64" y2="152" />
            <line x1="88" y1="22" x2="88" y2="112" />
            <line x1="112" y1="54" x2="112" y2="176" />
          </g>
        </svg>
      );

    case "orange":
      return (
        <svg aria-hidden="true" viewBox="0 0 400 400" className="size-full" fill="none">
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="400"
              y2="400"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#260f07" />
              <stop offset="52%" stopColor="#4c1f0c" />
              <stop offset="100%" stopColor="#160906" />
            </linearGradient>
            <linearGradient
              id={glowId}
              x1="200"
              y1="48"
              x2="200"
              y2="300"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--felt-amber)" />
              <stop offset="55%" stopColor="var(--felt-orange)" />
              <stop offset="100%" stopColor="var(--felt-coral)" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${bgId})`} />
          <circle cx="200" cy="176" r="118" fill={`url(#${glowId})`} />
          <g fill="#1c0b06">
            <rect x="64" y="182" width="272" height="7" />
            <rect x="64" y="200" width="272" height="10" />
            <rect x="64" y="222" width="272" height="14" />
            <rect x="64" y="248" width="272" height="18" />
          </g>
          <circle cx="200" cy="176" r="146" stroke="white" strokeOpacity="0.28" strokeWidth="1.5" />
          <circle
            cx="200"
            cy="176"
            r="174"
            stroke="var(--felt-amber)"
            strokeOpacity="0.32"
            strokeWidth="1.25"
            strokeDasharray="6 10"
          />
        </svg>
      );

    case "green":
      return (
        <svg aria-hidden="true" viewBox="0 0 400 400" className="size-full" fill="none">
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="400"
              y2="400"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#051610" />
              <stop offset="55%" stopColor="#0b2f21" />
              <stop offset="100%" stopColor="#050e0b" />
            </linearGradient>
            <radialGradient id={glowId} cx="35%" cy="35%" r="60%">
              <stop offset="0%" stopColor="var(--felt-green)" stopOpacity="0.62" />
              <stop offset="100%" stopColor="var(--felt-green)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${bgId})`} />
          <rect width="400" height="400" fill={`url(#${glowId})`} />
          <circle cx="152" cy="156" r="94" fill="var(--felt-green)" opacity="0.28" />
          <circle cx="250" cy="194" r="82" fill="var(--felt-blue)" opacity="0.3" />
          <g stroke="var(--felt-green)" strokeOpacity="0.62" strokeWidth="1.75">
            {Array.from({ length: 7 }, (_, i) => (
              <circle key={i} cx="200" cy="176" r={32 + i * 24} />
            ))}
          </g>
          <path
            d="M28 214 C98 124, 152 268, 212 178 C264 98, 314 238, 372 152"
            stroke="white"
            strokeOpacity="0.72"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M28 238 C102 152, 158 286, 218 200 C272 124, 318 258, 372 178"
            stroke="white"
            strokeOpacity="0.28"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "coral":
      return (
        <svg aria-hidden="true" viewBox="0 0 400 400" className="size-full" fill="none">
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="400"
              y2="400"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#1e0611" />
              <stop offset="52%" stopColor="#3c0d22" />
              <stop offset="100%" stopColor="#12050c" />
            </linearGradient>
            <linearGradient
              id={glowId}
              x1="56"
              y1="40"
              x2="344"
              y2="332"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--felt-coral)" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--felt-orange)" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${bgId})`} />
          <polygon
            points="0,256 264,0 400,0 400,118 118,400 0,400"
            fill={`url(#${glowId})`}
            opacity="0.42"
          />
          <circle cx="242" cy="148" r="88" fill="var(--felt-coral)" opacity="0.86" />
          <circle cx="176" cy="196" r="64" fill="#180610" opacity="0.72" />
          <g stroke="white" strokeOpacity="0.58" strokeWidth="1.6">
            <path d="M56 296 A164 164 0 0 1 296 56" />
            <path d="M84 316 A164 164 0 0 1 324 76" strokeOpacity="0.34" />
            <path d="M112 336 A164 164 0 0 1 352 96" strokeOpacity="0.18" />
          </g>
        </svg>
      );

    case "amber":
      return (
        <svg aria-hidden="true" viewBox="0 0 400 400" className="size-full" fill="none">
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="400"
              y2="400"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#1c1305" />
              <stop offset="52%" stopColor="#3c2808" />
              <stop offset="100%" stopColor="#130d04" />
            </linearGradient>
            <radialGradient id={glowId} cx="52%" cy="38%" r="58%">
              <stop offset="0%" stopColor="var(--felt-amber)" stopOpacity="0.72" />
              <stop offset="65%" stopColor="var(--felt-orange)" stopOpacity="0.2" />
              <stop offset="100%" stopColor="var(--felt-orange)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="400" fill={`url(#${bgId})`} />
          <rect width="400" height="400" fill={`url(#${glowId})`} />
          <g fill="var(--felt-amber)">
            <rect x="66" y="156" width="22" height="92" rx="11" opacity="0.4" />
            <rect x="104" y="116" width="22" height="132" rx="11" opacity="0.62" />
            <rect x="142" y="84" width="22" height="164" rx="11" opacity="0.88" />
            <rect x="180" y="106" width="22" height="142" rx="11" opacity="0.74" />
            <rect x="218" y="68" width="22" height="180" rx="11" opacity="0.96" />
            <rect x="256" y="120" width="22" height="128" rx="11" opacity="0.68" />
            <rect x="294" y="146" width="22" height="102" rx="11" opacity="0.46" />
          </g>
          <circle cx="200" cy="168" r="134" stroke="white" strokeOpacity="0.34" strokeWidth="1.5" />
          <circle
            cx="200"
            cy="168"
            r="98"
            stroke="var(--felt-amber)"
            strokeOpacity="0.48"
            strokeWidth="1.5"
          />
        </svg>
      );
  }
}

interface CoverCardFaceProps {
  item: CoverDeckItem;
  title: string;
  mood: string;
  position: number;
  total: number;
  isActive?: boolean;
}

function CoverCardFace({
  item,
  title,
  mood,
  position,
  total,
  isActive = false,
}: CoverCardFaceProps) {
  const accentTheme = ACCENT_THEMES[item.accent];
  const paddedPosition = String(position).padStart(2, "0");
  const paddedTotal = String(total).padStart(2, "0");

  return (
    <span
      className={cn(
        "relative block size-full overflow-hidden rounded-2xl border-0 bg-card ring-1 ring-white/15 ring-inset",
        isActive
          ? "shadow-[0_22px_50px_-14px_rgba(0,0,0,0.42)] dark:shadow-[0_28px_60px_-12px_rgba(0,0,0,0.75)]"
          : "shadow-[0_14px_30px_-12px_rgba(0,0,0,0.3)] dark:shadow-[0_18px_38px_-12px_rgba(0,0,0,0.6)]",
      )}
    >
      <CoverArtworkSvg accent={item.accent} />

      <span className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3.5 sm:p-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[11px] leading-none font-medium text-white/90 tabular-nums backdrop-blur-xs">
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", accentTheme.dotClass)} />
          {paddedPosition} / {paddedTotal}
        </span>
        <span className="rounded-full bg-black/45 px-2.5 py-1 font-mono text-[11px] leading-none text-white/85 tabular-nums backdrop-blur-xs">
          {item.durationLabel}
        </span>
      </span>

      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-black/85 via-black/52 to-transparent px-4 pt-12 pb-4 sm:px-5 sm:pb-5">
        <span className="truncate text-base leading-tight font-semibold tracking-[-0.02em] text-white sm:text-lg">
          {title}
        </span>
        <span className="truncate text-xs leading-snug text-white/80 sm:text-sm">{mood}</span>
      </span>
    </span>
  );
}

export function CoverDeck({
  className,
  items,
  onActiveChange,
}: CoverDeckProps = {}): React.JSX.Element {
  const { messages, t } = useI18n();
  const prefersReducedMotion = usePrefersReducedMotion();
  const hintId = useId();

  const deckItems = items && items.length > 0 ? items : CURATED_COVERS;
  const total = deckItems.length;
  const canCycle = total > 1;

  const [activeIndex, setActiveIndex] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [lastDirection, setLastDirection] = useState<1 | -1>(1);
  const [exitingCard, setExitingCard] = useState<ExitingCoverState | null>(null);

  const exitSeqRef = useRef(0);
  const didDragRef = useRef(false);
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-200, 0, 200], [-12, 0, 12]);
  const dragRotateY = useTransform(dragX, [-200, 0, 200], [10, 0, -10]);

  const safeActiveIndex = activeIndex >= 0 && activeIndex < total ? activeIndex : 0;
  const resolvedActiveCover = deckItems[safeActiveIndex] ?? deckItems[0];
  if (!resolvedActiveCover) {
    throw new Error("CoverDeck requires at least one cover item");
  }
  const activeCover: CoverDeckItem = resolvedActiveCover;
  const orderedCovers = getOrderedDeck(deckItems, safeActiveIndex);

  const activeTitle = t(activeCover.titleKey);
  const activeMood = t(activeCover.moodKey);
  const position = safeActiveIndex + 1;

  const nextActionLabel = t("deck.nextCoverAction", {
    title: activeTitle,
    position,
    total,
  });

  const statusAnnouncement = t("deck.statusAnnouncement", {
    title: activeTitle,
    mood: activeMood,
    position,
    total,
  });

  function commitIndexChange(
    nextIndex: number,
    direction: 1 | -1,
    startX = 0,
    startRotate = 0,
  ): void {
    if (!canCycle || nextIndex === safeActiveIndex) {
      return;
    }

    const nextCover = deckItems[nextIndex];
    if (!nextCover) {
      return;
    }

    if (!prefersReducedMotion) {
      exitSeqRef.current += 1;
      setExitingCard({
        seq: exitSeqRef.current,
        item: activeCover,
        position,
        direction,
        startX,
        startRotate,
      });
    } else {
      setExitingCard(null);
    }

    setHasInteracted(true);
    setLastDirection(direction);
    setActiveIndex(nextIndex);
    dragX.set(0);
    onActiveChange?.(nextCover, nextIndex);
  }

  function advanceCover(direction: 1 | -1 = 1, startX = 0, startRotate = 0): void {
    const nextIndex = getNextCoverIndex(safeActiveIndex, total);
    commitIndexChange(nextIndex, direction, startX, startRotate);
  }

  function retreatCover(): void {
    const previousIndex = getPreviousCoverIndex(safeActiveIndex, total);
    commitIndexChange(previousIndex, -1);
  }

  function handlePointerDown(): void {
    didDragRef.current = false;
  }

  function handleDrag(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): void {
    if (
      Math.abs(info.offset.x) > DRAG_CLICK_SUPPRESS_PX ||
      Math.abs(info.offset.y) > DRAG_CLICK_SUPPRESS_PX
    ) {
      didDragRef.current = true;
    }
  }

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): void {
    if (
      Math.abs(info.offset.x) > DRAG_CLICK_SUPPRESS_PX ||
      Math.abs(info.offset.y) > DRAG_CLICK_SUPPRESS_PX
    ) {
      didDragRef.current = true;
    }

    if (!canCycle) {
      return;
    }

    const absOffsetX = Math.abs(info.offset.x);
    const passedThreshold =
      absOffsetX >= SWIPE_DISTANCE_THRESHOLD ||
      (absOffsetX > DRAG_CLICK_SUPPRESS_PX &&
        Math.abs(info.velocity.x) >= SWIPE_VELOCITY_THRESHOLD);

    if (passedThreshold) {
      const swipeDirection: 1 | -1 = info.offset.x < 0 ? -1 : 1;
      advanceCover(swipeDirection, dragX.get(), dragRotate.get());
    }
  }

  function handleFrontClick(): void {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    advanceCover(1);
  }

  function handleFrontKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    didDragRef.current = false;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      advanceCover(1);
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      retreatCover();
    }
  }

  const backCovers = orderedCovers
    .slice(1)
    .map((item, offset) => {
      const stackIndex = offset + 1;
      const itemIndex = (safeActiveIndex + stackIndex) % total;
      return {
        item,
        stackIndex,
        position: itemIndex + 1,
      };
    })
    .reverse();

  return (
    <div
      data-active-cover={activeCover.id}
      data-active-accent={activeCover.accent}
      data-reduced-motion={prefersReducedMotion ? "true" : "false"}
      className={cn(
        "relative isolate flex size-full flex-col items-center justify-center overflow-x-clip px-2 py-2 select-none sm:px-4 sm:py-4",
        className,
      )}
    >
      <div
        aria-hidden="true"
        data-deck-halo="true"
        data-accent={activeCover.accent}
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl opacity-70 dark:opacity-100"
      >
        {ACCENT_LIST.map((accent) => {
          const isCurrent = accent === activeCover.accent;
          return (
            <motion.div
              key={accent}
              initial={false}
              animate={{ opacity: isCurrent ? 1 : 0 }}
              transition={
                prefersReducedMotion
                  ? INSTANT_TRANSITION
                  : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
              }
              style={ACCENT_THEMES[accent].haloStyle}
              className="absolute inset-0"
            />
          );
        })}
      </div>

      <div className="relative aspect-square w-[70%] max-w-[23rem] min-w-0 perspective-[1100px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {backCovers.map(({ item, stackIndex, position: cardPosition }) => {
            const slot = getStackSlot(stackIndex, prefersReducedMotion);
            return (
              <motion.div
                key={item.id}
                initial={false}
                animate={{
                  x: slot.x,
                  y: slot.y,
                  rotate: slot.rotate,
                  rotateY: slot.rotateY,
                  scale: slot.scale,
                  opacity: slot.opacity,
                }}
                transition={prefersReducedMotion ? INSTANT_TRANSITION : DECK_SPRING}
                style={{ zIndex: total - stackIndex }}
                className="absolute inset-0 will-change-transform"
              >
                <CoverCardFace
                  item={item}
                  title={t(item.titleKey)}
                  mood={t(item.moodKey)}
                  position={cardPosition}
                  total={total}
                />
              </motion.div>
            );
          })}
        </div>

        <div
          data-cover-exit-layer=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
        >
          <AnimatePresence initial={false}>
            {!prefersReducedMotion && exitingCard ? (
              <motion.div
                key={exitingCard.seq}
                initial={{
                  x: exitingCard.startX,
                  y: 0,
                  rotate: exitingCard.startRotate,
                  scale: 1,
                  opacity: 1,
                }}
                animate={{
                  x: exitingCard.direction * 112,
                  y: -14,
                  rotate: exitingCard.direction * 12,
                  scale: 0.9,
                  opacity: 0,
                }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                onAnimationComplete={() => {
                  setExitingCard((current) => (current?.seq === exitingCard.seq ? null : current));
                }}
                className="absolute inset-0 will-change-transform"
              >
                <CoverCardFace
                  item={exitingCard.item}
                  title={t(exitingCard.item.titleKey)}
                  mood={t(exitingCard.item.moodKey)}
                  position={exitingCard.position}
                  total={total}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <motion.div
          tabIndex={-1}
          drag={canCycle && !prefersReducedMotion ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.85}
          dragMomentum={false}
          style={
            prefersReducedMotion
              ? undefined
              : { x: dragX, rotate: dragRotate, rotateY: dragRotateY }
          }
          whileHover={canCycle && !prefersReducedMotion ? { y: -4, scale: 1.012 } : undefined}
          whileTap={canCycle && !prefersReducedMotion ? { scale: 0.985 } : undefined}
          transition={prefersReducedMotion ? INSTANT_TRANSITION : DECK_SPRING}
          onPointerDown={handlePointerDown}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          className={cn(
            "relative z-20 size-full touch-pan-y",
            canCycle && !prefersReducedMotion
              ? "cursor-grab active:cursor-grabbing"
              : "cursor-pointer",
          )}
        >
          <button
            type="button"
            aria-label={nextActionLabel}
            aria-describedby={hintId}
            onClick={handleFrontClick}
            onKeyDown={handleFrontKeyDown}
            className={cn(
              "group relative block size-full scroll-my-3 rounded-2xl text-left",
              "focus-visible:ring-5 focus-visible:ring-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          >
            <motion.span
              key={prefersReducedMotion ? "static-front" : activeCover.id}
              initial={
                !hasInteracted || prefersReducedMotion
                  ? false
                  : {
                      scale: 0.955,
                      y: 10,
                      rotate: lastDirection > 0 ? 3.5 : -3.5,
                    }
              }
              animate={{ scale: 1, y: 0, rotate: 0 }}
              transition={prefersReducedMotion ? INSTANT_TRANSITION : DECK_SPRING}
              className="block size-full"
            >
              <CoverCardFace
                item={activeCover}
                title={activeTitle}
                mood={activeMood}
                position={position}
                total={total}
                isActive
              />
            </motion.span>
          </button>
        </motion.div>
      </div>

      <div className="mt-4 flex w-full max-w-[23rem] flex-col items-center gap-1.5 sm:mt-7">
        <div className="flex items-center gap-3">
          {canCycle ? (
            <button
              type="button"
              aria-label={messages.deck.previousCoverAction}
              onClick={retreatCover}
              className={cn(
                "inline-flex size-11 items-center justify-center rounded-full border border-border bg-card/85 text-foreground/85 transition-colors hover:bg-accent hover:text-foreground sm:size-9",
                "focus-visible:ring-5 focus-visible:ring-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              )}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          ) : null}

          <div aria-hidden="true" className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium text-foreground/85 tabular-nums">
              {position} / {total}
            </span>
            <span className="flex items-center gap-1">
              {deckItems.map((item, idx) => {
                const isCurrent = idx === safeActiveIndex;
                return (
                  <span
                    key={item.id}
                    className={cn(
                      "h-1.5 rounded-full transition-[width,background-color]",
                      prefersReducedMotion ? "duration-0" : "duration-300",
                      isCurrent
                        ? cn("w-4", ACCENT_THEMES[item.accent].dotClass)
                        : "w-1.5 bg-foreground/20",
                    )}
                  />
                );
              })}
            </span>
          </div>
        </div>

        <p id={hintId} className="text-center text-xs leading-snug text-muted-foreground">
          {messages.deck.hint}
        </p>

        <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {statusAnnouncement}
        </p>
      </div>
    </div>
  );
}
