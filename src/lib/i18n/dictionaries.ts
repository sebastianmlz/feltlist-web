import type { Locale } from "./locale";

type MessageTree = { [key: string]: string | MessageTree };

const en = {
  common: { brandName: "FeltList" },
  nav: {
    homeAriaLabel: "FeltList — Home",
    controlsLabel: "Display and language preferences",
  },
  theme: {
    ariaLabel: "Dark mode",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
  },
  language: { groupLabel: "Language", enLabel: "English", esLabel: "Español" },
  home: {
    title: "FeltList",
    tagline:
      "Turn a mood, moment, or time limit into a verified playlist of real tracks with 30-second previews.",
  },
  hero: {
    eyebrow: "Mood-to-playlist studio",
    headline: "Turn a mood into a real playlist",
    composerSlotLabel: "Prompt composer",
    stageSlotLabel: "Featured album covers",
  },
  deck: {
    nextCoverAction: "Next album cover: {title} ({position} of {total})",
    previousCoverAction: "Previous album cover",
    statusAnnouncement: "Showing {title} — {mood} ({position} of {total})",
    hint: "Click, drag, or use arrow keys to flip",
    covers: {
      midnightDriveTitle: "Midnight Drive",
      midnightDriveMood: "Neon rain & synth pulse",
      goldenHourTitle: "Golden Hour",
      goldenHourMood: "Warm grooves & late sun",
      velvetFocusTitle: "Velvet Focus",
      velvetFocusMood: "Deep emerald lo-fi flow",
      afterglowTitle: "Afterglow",
      afterglowMood: "Electric coral rooftop",
      sunburstTitle: "Sunburst Run",
      sunburstMood: "High-tempo amber energy",
    },
  },
} satisfies MessageTree;

export type Dictionary = typeof en;

type LeafPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${LeafPaths<T[K]>}`;
}[keyof T & string];

export type TranslationKey = LeafPaths<Dictionary>;
export type TranslationParams = Record<string, string | number>;

const es: Dictionary = {
  common: { brandName: "FeltList" },
  nav: {
    homeAriaLabel: "FeltList — Inicio",
    controlsLabel: "Preferencias de apariencia e idioma",
  },
  theme: {
    ariaLabel: "Modo oscuro",
    switchToLight: "Cambiar a modo claro",
    switchToDark: "Cambiar a modo oscuro",
  },
  language: { groupLabel: "Idioma", enLabel: "English", esLabel: "Español" },
  home: {
    title: "FeltList",
    tagline:
      "Convierte tu estado de ánimo, un momento o el tiempo que tienes en una playlist verificada con canciones reales y avances de 30 segundos.",
  },
  hero: {
    eyebrow: "Estudio de playlists por estado de ánimo",
    headline: "Convierte tu estado de ánimo en una playlist real",
    composerSlotLabel: "Compositor de prompt",
    stageSlotLabel: "Portadas destacadas",
  },
  deck: {
    nextCoverAction: "Siguiente portada: {title} ({position} de {total})",
    previousCoverAction: "Portada anterior",
    statusAnnouncement: "Mostrando {title} — {mood} ({position} de {total})",
    hint: "Haz clic, arrastra o usa las flechas para pasar",
    covers: {
      midnightDriveTitle: "Ruta de Medianoche",
      midnightDriveMood: "Lluvia neón y pulso synth",
      goldenHourTitle: "Hora Dorada",
      goldenHourMood: "Grooves cálidos al atardecer",
      velvetFocusTitle: "Enfoque Terciopelo",
      velvetFocusMood: "Flujo lo-fi esmeralda",
      afterglowTitle: "Resplandor",
      afterglowMood: "Azotea coral eléctrica",
      sunburstTitle: "Impulso Solar",
      sunburstMood: "Energía ámbar de alto ritmo",
    },
  },
};

export const dictionaries: Record<Locale, Dictionary> = { en, es };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function translate(locale: Locale, key: TranslationKey, params?: TranslationParams): string {
  let message: string | MessageTree = getDictionary(locale);
  for (const part of key.split(".")) {
    if (typeof message === "string") return key;
    message = message[part] ?? key;
  }

  if (typeof message !== "string") return key;
  if (!params) return message;

  return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  );
}
