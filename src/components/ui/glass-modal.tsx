"use client";

import { Dialog, type DialogPopupProps } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

import { useGlassCapabilities } from "@/lib/glass";
import { cn } from "@/lib/utils";

import { GlassCard } from "./glass-card";

export interface GlassModalHeaderSlots {
  Title: typeof Dialog.Title;
  Description: typeof Dialog.Description;
}

export interface GlassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  header?: ReactNode | ((slots: GlassModalHeaderSlots) => ReactNode);
  footer?: ReactNode;
  children: ReactNode;
  headerRegionLabel?: string;
  bodyRegionLabel?: string;
  footerRegionLabel?: string;
  initialFocus?: DialogPopupProps["initialFocus"];
  finalFocus?: DialogPopupProps["finalFocus"];
  forceFallback?: boolean;
  className?: string;
}

export function GlassModal({ open, onOpenChange, ...content }: GlassModalProps) {
  return (
    <Dialog.Root modal={true} open={open} onOpenChange={(next) => onOpenChange(next)}>
      <AnimatePresence>{open && <GlassModalContent {...content} />}</AnimatePresence>
    </Dialog.Root>
  );
}

// Attach when the portal mounts. A dynamic footer can shrink the body without a focus event.
function keepFocusVisible(body: HTMLDivElement | null) {
  if (!body || typeof ResizeObserver === "undefined") return;

  const observer = new ResizeObserver(() => {
    const focused = document.activeElement;
    if (focused && focused !== body && body.contains(focused)) {
      focused.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
  observer.observe(body);
  return () => observer.disconnect();
}

function GlassModalContent({
  title,
  description,
  closeLabel,
  header,
  footer,
  children,
  headerRegionLabel,
  bodyRegionLabel,
  footerRegionLabel,
  initialFocus,
  finalFocus,
  forceFallback,
  className,
}: Omit<GlassModalProps, "open" | "onOpenChange">) {
  const { prefersReducedMotion } = useGlassCapabilities();
  const transition = {
    duration: prefersReducedMotion ? 0 : 0.22,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  return (
    <Dialog.Portal keepMounted>
      <Dialog.Backdrop
        hidden={false}
        className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm dark:bg-black/60"
        render={
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
          />
        }
      />
      <Dialog.Viewport
        hidden={false}
        className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6"
      >
        <Dialog.Popup
          hidden={false}
          aria-modal="true"
          initialFocus={initialFocus}
          finalFocus={finalFocus}
          className="pointer-events-auto w-full min-w-0 max-w-4xl outline-none"
          render={
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.99 }}
              transition={transition}
            />
          }
        >
          <GlassCard
            elevated
            forceFallback={forceFallback}
            className={cn(
              "flex h-[calc(100dvh-1rem)] min-h-0 flex-col overflow-hidden p-0 sm:h-auto sm:max-h-[min(88dvh,54rem)] sm:p-0",
              className,
            )}
          >
            <div
              role={headerRegionLabel ? "region" : undefined}
              aria-label={headerRegionLabel}
              className="flex shrink-0 items-start gap-3 border-b border-(--glass-border)! p-4 sm:p-6"
            >
              <div className="min-w-0 flex-1 wrap-anywhere">
                {typeof header === "function" ? (
                  header({ Title: Dialog.Title, Description: Dialog.Description })
                ) : (
                  <>
                    <div className={header != null ? "sr-only" : undefined}>
                      <Dialog.Title className="line-clamp-2 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
                        {title}
                      </Dialog.Title>
                      {description != null && (
                        <Dialog.Description className="mt-2 line-clamp-3 text-sm leading-relaxed text-foreground/80 sm:text-base">
                          {description}
                        </Dialog.Description>
                      )}
                    </div>
                    {header}
                  </>
                )}
              </div>
              <Dialog.Close
                aria-label={closeLabel}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-(--glass-border)! bg-foreground/5 transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-foreground/15 motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
            </div>
            <div
              ref={keepFocusVisible}
              role={bodyRegionLabel ? "region" : undefined}
              aria-label={bodyRegionLabel}
              tabIndex={0}
              className="min-h-0 flex-1 scroll-py-1 overflow-y-auto overscroll-contain p-4 wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground sm:p-6"
            >
              {children}
            </div>
            {footer != null && (
              <div
                role={footerRegionLabel ? "region" : undefined}
                aria-label={footerRegionLabel}
                className="shrink-0 border-t border-(--glass-border)! p-4 sm:px-6"
              >
                {footer}
              </div>
            )}
          </GlassCard>
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  );
}
