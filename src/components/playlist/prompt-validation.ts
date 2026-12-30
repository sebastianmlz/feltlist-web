import type { TranslationKey } from "@/lib/i18n";

export const PROMPT_MIN_LENGTH = 3;
export const PROMPT_MAX_LENGTH = 1000;

export type PromptValidationStatus = "valid" | "too_short" | "too_long";

export interface PromptValidationResult {
  status: PromptValidationStatus;
  trimmed: string;
  length: number;
  remaining: number;
  overflow: number;
}

export interface ExamplePromptItem {
  readonly id: "morning-run" | "late-night-focus" | "sunset-drive" | "rainy-cafe";
  readonly labelKey: TranslationKey;
  readonly promptKey: TranslationKey;
}

export const EXAMPLE_PROMPTS: readonly ExamplePromptItem[] = [
  {
    id: "morning-run",
    labelKey: "composer.examples.morningRunLabel",
    promptKey: "composer.examples.morningRunPrompt",
  },
  {
    id: "late-night-focus",
    labelKey: "composer.examples.lateNightFocusLabel",
    promptKey: "composer.examples.lateNightFocusPrompt",
  },
  {
    id: "sunset-drive",
    labelKey: "composer.examples.sunsetDriveLabel",
    promptKey: "composer.examples.sunsetDrivePrompt",
  },
  {
    id: "rainy-cafe",
    labelKey: "composer.examples.rainyCafeLabel",
    promptKey: "composer.examples.rainyCafePrompt",
  },
];

export function countUnicodeCodePoints(value: string): number {
  return Array.from(value).length;
}

export function validatePrompt(rawPrompt: string): PromptValidationResult {
  const trimmed = rawPrompt.trim();
  const length = countUnicodeCodePoints(trimmed);
  let status: PromptValidationStatus = "valid";
  if (length < PROMPT_MIN_LENGTH) status = "too_short";
  else if (length > PROMPT_MAX_LENGTH) status = "too_long";

  return {
    status,
    trimmed,
    length,
    remaining: Math.max(0, PROMPT_MAX_LENGTH - length),
    overflow: Math.max(0, length - PROMPT_MAX_LENGTH),
  };
}
