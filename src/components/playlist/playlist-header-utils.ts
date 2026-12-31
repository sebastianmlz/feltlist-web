import type { PlaylistConstraintsApplied, PlaylistFulfillment } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { getDictionary, translate } from "@/lib/i18n/dictionaries";

export type ConstraintChipKind =
  "targetDuration" | "targetTrackCount" | "clean" | "popularityBalance";

export interface ConstraintChip {
  kind: ConstraintChipKind;
  label: string;
}

export interface PartialFulfillmentNotice {
  title: string;
  body: string;
}

function roundedSeconds(seconds: number): number {
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
}

export function formatPlaylistDuration(totalSeconds: number): string {
  const seconds = roundedSeconds(totalSeconds);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const clock = hours ? `${hours}:${String(minutes).padStart(2, "0")}` : String(minutes);
  return `${clock}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatTargetDuration(totalSeconds: number, locale: Locale): string {
  const seconds = roundedSeconds(totalSeconds);
  if (seconds < 60) return `${seconds} s`;

  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes} min`;
  const hourLabel = `${hours.toLocaleString(locale)} h`;
  return minutes ? `${hourLabel} ${minutes} min` : hourLabel;
}

export function normalizeCollageUrls(urls: readonly string[]): string[] {
  return urls
    .map((url) => url.trim())
    .filter(Boolean)
    .slice(0, 4);
}

export function buildConstraintChips(
  constraints: PlaylistConstraintsApplied,
  locale: Locale,
): ConstraintChip[] {
  const {
    targetDurationSec = 0,
    targetTrackCount = 0,
    allowExplicit,
    popularityBalance,
  } = constraints;
  const header = getDictionary(locale).modal.header;
  const chips: ConstraintChip[] = [];
  if (targetDurationSec > 0 && Number.isFinite(targetDurationSec)) {
    chips.push({
      kind: "targetDuration",
      label: translate(locale, "modal.header.targetDurationChip", {
        duration: formatTargetDuration(targetDurationSec, locale),
      }),
    });
  }
  if (targetTrackCount > 0 && Number.isFinite(targetTrackCount)) {
    chips.push({
      kind: "targetTrackCount",
      label:
        targetTrackCount === 1
          ? header.targetTracksChipSingular
          : translate(locale, "modal.header.targetTracksChip", { count: targetTrackCount }),
    });
  }
  if (allowExplicit === false) chips.push({ kind: "clean", label: header.cleanOnlyChip });
  const balances = {
    hits: header.balanceHitsChip,
    balanced: header.balanceBalancedChip,
    discovery: header.balanceDiscoveryChip,
  };
  chips.push({ kind: "popularityBalance", label: balances[popularityBalance] });
  return chips;
}

function partialBody(fulfillment: PlaylistFulfillment, locale: Locale): string {
  const { reason, missingTracks, missingDurationSec, durationDeltaSec } = fulfillment;
  const header = getDictionary(locale).modal.header;
  const delta = durationDeltaSec ?? 0;
  switch (reason) {
    case "insufficient_tracks":
      if (missingTracks === 1) return header.partialInsufficientTracksSingular;
      return missingTracks > 1 && Number.isFinite(missingTracks)
        ? translate(locale, "modal.header.partialInsufficientTracks", { count: missingTracks })
        : header.partialInsufficientTracksGeneric;
    case "insufficient_duration": {
      const missing = roundedSeconds(missingDurationSec) || roundedSeconds(-delta);
      return missing
        ? translate(locale, "modal.header.partialInsufficientDuration", {
            duration: formatTargetDuration(missing, locale),
          })
        : header.partialInsufficientDurationGeneric;
    }
    case "duration_exceeds_target":
      return roundedSeconds(delta)
        ? translate(locale, "modal.header.partialDurationExceeds", {
            duration: formatTargetDuration(delta, locale),
          })
        : header.partialDurationExceedsGeneric;
    case "duration_outside_tolerance":
      return roundedSeconds(Math.abs(delta))
        ? translate(locale, "modal.header.partialDurationOutsideTolerance", {
            duration: formatTargetDuration(Math.abs(delta), locale),
          })
        : header.partialDurationOutsideToleranceGeneric;
    default:
      return header.partialGeneric;
  }
}

export function getPartialFulfillmentNotice(
  fulfillment: PlaylistFulfillment,
  locale: Locale,
): PartialFulfillmentNotice | null {
  if (fulfillment.status !== "partial") return null;
  return {
    title: getDictionary(locale).modal.header.partialBannerTitle,
    body: partialBody(fulfillment, locale),
  };
}
