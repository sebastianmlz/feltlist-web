"use client";

import { Music2 } from "lucide-react";
import { useState } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { normalizeCollageUrls } from "./playlist-header-utils";

export interface CoverCollageProps {
  urls: readonly string[];
  playlistTitle: string;
  className?: string;
}

function CoverTiles({ urls }: { urls: readonly string[] }) {
  const [failedUrls, setFailedUrls] = useState<readonly string[]>([]);
  const covers = urls
    .map((url, index) => ({ url, index }))
    .filter(({ url }) => !failedUrls.includes(url));
  const tileCount = covers.length > 1 ? 4 : 1;

  return (
    <div className={cn("grid size-full", tileCount === 4 && "grid-cols-2 grid-rows-2")}>
      {covers.map(({ url, index }) => (
        // Catalog hosts vary, so load covers directly without the Next.js image proxy.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={index}
          src={url}
          alt=""
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrls((failed) => [...failed, url])}
          className="size-full min-h-0 min-w-0 object-cover"
        />
      ))}
      {Array.from({ length: tileCount - covers.length }, (_, index) => (
        <div
          key={`fallback-${index}`}
          className="grid place-items-center bg-linear-to-br from-felt-blue/35 to-felt-coral/20 even:bg-linear-to-tr"
        >
          <Music2 aria-hidden="true" className="size-2/5" />
        </div>
      ))}
    </div>
  );
}

export function CoverCollage({ urls, playlistTitle, className }: CoverCollageProps) {
  const { t } = useI18n();
  const covers = normalizeCollageUrls(urls);

  return (
    <div
      role="img"
      aria-label={t("modal.header.collageAriaLabel", { title: playlistTitle })}
      className={cn(
        "aspect-square w-16 shrink-0 overflow-hidden rounded-xl bg-card shadow-md ring-1 ring-(--glass-border) sm:w-32 sm:rounded-2xl",
        className,
      )}
    >
      <CoverTiles key={JSON.stringify(covers)} urls={covers} />
    </div>
  );
}
