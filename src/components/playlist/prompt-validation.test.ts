import { describe, expect, it } from "vitest";

import { SUPPORTED_LOCALES, translate } from "@/lib/i18n";

import {
  EXAMPLE_PROMPTS,
  PROMPT_MAX_LENGTH,
  PROMPT_MIN_LENGTH,
  countUnicodeCodePoints,
  validatePrompt,
} from "./prompt-validation";

describe("prompt-validation", () => {
  it("CA-2: exposes prompt length bounds aligned with the API contract", () => {
    expect(PROMPT_MIN_LENGTH).toBe(3);
    expect(PROMPT_MAX_LENGTH).toBe(1000);
  });

  it("CA-2: countUnicodeCodePoints counts ASCII, accented letters, and non-BMP emojis", () => {
    expect(countUnicodeCodePoints("")).toBe(0);
    expect(countUnicodeCodePoints("abc")).toBe(3);
    expect(countUnicodeCodePoints("café")).toBe(4);
    expect(countUnicodeCodePoints("música nocturna")).toBe(15);
    expect("🎧🎵🔥".length).toBe(6);
    expect(countUnicodeCodePoints("🎧🎵🔥")).toBe(3);
    expect(countUnicodeCodePoints("mix 🎧")).toBe(5);
  });

  it.each([
    ["", "", 0],
    ["   ", "", 0],
    ["ab", "ab", 2],
    ["  ab  ", "ab", 2],
  ])("CA-2: validatePrompt rejects %j as too_short", (raw, expectedTrimmed, expectedLength) => {
    expect(validatePrompt(raw)).toEqual({
      status: "too_short",
      trimmed: expectedTrimmed,
      length: expectedLength,
      remaining: PROMPT_MAX_LENGTH - expectedLength,
      overflow: 0,
    });
  });

  it.each([
    ["abc", "abc"],
    ["  abc  ", "abc"],
    ["🎧🎵🔥", "🎧🎵🔥"],
    ["  🎧🎵🔥  ", "🎧🎵🔥"],
  ])("CA-2: validatePrompt accepts exact minimum length input %j", (raw, expectedTrimmed) => {
    expect(validatePrompt(raw)).toEqual({
      status: "valid",
      trimmed: expectedTrimmed,
      length: PROMPT_MIN_LENGTH,
      remaining: PROMPT_MAX_LENGTH - PROMPT_MIN_LENGTH,
      overflow: 0,
    });
  });

  it("CA-2: validatePrompt accepts exact maximum length of 1000 Unicode code points", () => {
    const asciiAtMax = "a".repeat(PROMPT_MAX_LENGTH);
    expect(validatePrompt(asciiAtMax)).toEqual({
      status: "valid",
      trimmed: asciiAtMax,
      length: PROMPT_MAX_LENGTH,
      remaining: 0,
      overflow: 0,
    });

    const emojisAtMax = "🎧".repeat(PROMPT_MAX_LENGTH);
    expect(emojisAtMax.length).toBe(PROMPT_MAX_LENGTH * 2);
    expect(validatePrompt(`  ${emojisAtMax}  `)).toEqual({
      status: "valid",
      trimmed: emojisAtMax,
      length: PROMPT_MAX_LENGTH,
      remaining: 0,
      overflow: 0,
    });
  });

  it("CA-2: validatePrompt accepts emoji prompts under 1000 code points even when UTF-16 length exceeds 1000", () => {
    const emojis = "🎧".repeat(600);
    expect(emojis.length).toBe(1200);
    expect(validatePrompt(emojis)).toEqual({
      status: "valid",
      trimmed: emojis,
      length: 600,
      remaining: 400,
      overflow: 0,
    });
  });

  it("CA-2: validatePrompt rejects 1001 Unicode code points with and without surrounding whitespace", () => {
    const overLimit = "a".repeat(PROMPT_MAX_LENGTH + 1);

    expect(validatePrompt(overLimit)).toEqual({
      status: "too_long",
      trimmed: overLimit,
      length: PROMPT_MAX_LENGTH + 1,
      remaining: 0,
      overflow: 1,
    });

    expect(validatePrompt(`   ${overLimit}   `)).toEqual({
      status: "too_long",
      trimmed: overLimit,
      length: PROMPT_MAX_LENGTH + 1,
      remaining: 0,
      overflow: 1,
    });

    const emojiOverLimit = "🎧".repeat(PROMPT_MAX_LENGTH + 1);
    expect(validatePrompt(emojiOverLimit)).toEqual({
      status: "too_long",
      trimmed: emojiOverLimit,
      length: PROMPT_MAX_LENGTH + 1,
      remaining: 0,
      overflow: 1,
    });
  });

  it("CA-1: EXAMPLE_PROMPTS contains the 4 localized examples and all produce valid prompts in en and es", () => {
    expect(EXAMPLE_PROMPTS).toHaveLength(4);
    expect(EXAMPLE_PROMPTS.map((item) => item.id)).toEqual([
      "morning-run",
      "late-night-focus",
      "sunset-drive",
      "rainy-cafe",
    ]);

    expect(EXAMPLE_PROMPTS).toEqual([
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
    ]);

    for (const item of EXAMPLE_PROMPTS) {
      for (const locale of SUPPORTED_LOCALES) {
        const label = translate(locale, item.labelKey);
        const prompt = translate(locale, item.promptKey);

        expect(label).not.toBe(item.labelKey);
        expect(label.trim().length).toBeGreaterThan(0);

        expect(prompt).not.toBe(item.promptKey);
        const validation = validatePrompt(prompt);
        expect(validation.status).toBe("valid");
        expect(validation.trimmed).toBe(prompt);
      }

      expect(translate("en", item.labelKey)).not.toBe(translate("es", item.labelKey));
      expect(translate("en", item.promptKey)).not.toBe(translate("es", item.promptKey));
    }
  });
});
