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
  composer: {
    inputLabel: "Describe your mood, moment, or time limit",
    placeholder: "e.g. 30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
    submitLabel: "Generate",
    submittingLabel: "Generating…",
    charCount: "{count} / {max}",
    hint: "Write at least {min} characters — include mood, activity, or duration.",
    tooShortError: "Please enter at least {min} characters so we can match real tracks.",
    tooLongError: "Prompt is {overflow} characters over the {max}-character limit.",
    examplesLabel: "Try an example prompt",
    readySummary: "Playlist ready: {title} ({count} tracks)",
    submitFallbackError: "Could not generate your playlist right now. Please try again.",
    cancelLabel: "Cancel",
    cancelledStatus: "Generation cancelled. You can edit your prompt or try again.",
    loadingSteps: {
      readingMood: "Reading your mood…",
      matchingTracks: "Matching real tracks…",
      fittingDuration: "Fitting duration & balance…",
      checkingPreviews: "Checking 30-second previews…",
    },
    examples: {
      morningRunLabel: "30 min morning run",
      morningRunPrompt: "30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
      lateNightFocusLabel: "Late-night focus",
      lateNightFocusPrompt:
        "Warm instrumental lo-fi and ambient tracks for 45 minutes of deep late-night focus",
      sunsetDriveLabel: "Sunset drive",
      sunsetDrivePrompt:
        "Dreamy synthwave and indie pop for a coastal sunset drive, mix of hits and hidden gems",
      rainyCafeLabel: "Rainy café jazz",
      rainyCafePrompt:
        "Cozy acoustic soul and soft jazz for a rainy afternoon in a café, clean tracks only",
    },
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
  story: {
    eyebrow: "How it works",
    heading: "Made for the way you actually listen",
    items: {
      moodTimeTitle: "Describe the moment, not a formula",
      moodTimeBody:
        "Write how you feel, what you are doing, or how much time you have — from a 25-minute evening walk to a late-night focus session.",
      verifiedPreviewsTitle: "Real songs you can hear right away",
      verifiedPreviewsBody:
        "Every track is matched to a real catalog so you never hit dead links, with instant 30-second previews to check the vibe before saving.",
      cleanDiscoveryTitle: "Clean when you need it, fresh when you want it",
      cleanDiscoveryBody:
        "Ask for a clean playlist for work or family, and get a natural balance between familiar favorites and new songs worth keeping.",
    },
  },
  footer: {
    ariaLabel: "Developer information",
    craftedBy: "Crafted by {author}",
    portfolioLabel: "Portfolio",
    portfolioAriaLabel: "Visit sebastianmlz portfolio (opens in a new tab)",
    githubLabel: "GitHub",
    githubAriaLabel: "Visit sebastianmlz on GitHub (opens in a new tab)",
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
  composer: {
    inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
    placeholder:
      "ej. 30 minutos de indie rock energético para correr por la mañana, sin letras explícitas",
    submitLabel: "Generar",
    submittingLabel: "Generando…",
    charCount: "{count} / {max}",
    hint: "Escribe al menos {min} caracteres: incluye ánimo, actividad o duración.",
    tooShortError: "Escribe al menos {min} caracteres para encontrar canciones reales.",
    tooLongError: "El prompt supera el límite de {max} caracteres por {overflow}.",
    examplesLabel: "Prueba un prompt de ejemplo",
    readySummary: "Playlist lista: {title} ({count} canciones)",
    submitFallbackError: "No pudimos generar tu playlist en este momento. Inténtalo de nuevo.",
    cancelLabel: "Cancelar",
    cancelledStatus: "Generación cancelada. Puedes editar tu prompt o intentarlo de nuevo.",
    loadingSteps: {
      readingMood: "Leyendo tu estado de ánimo…",
      matchingTracks: "Buscando canciones reales…",
      fittingDuration: "Ajustando duración y balance…",
      checkingPreviews: "Verificando avances de 30 segundos…",
    },
    examples: {
      morningRunLabel: "30 min corriendo",
      morningRunPrompt:
        "30 minutos de indie rock energético para salir a correr por la mañana, sin letras explícitas",
      lateNightFocusLabel: "Enfoque nocturno",
      lateNightFocusPrompt:
        "Lo-fi instrumental cálido y ambient para 45 minutos de concentración nocturna",
      sunsetDriveLabel: "Atardecer en ruta",
      sunsetDrivePrompt:
        "Synthwave soñador e indie pop para manejar al atardecer, mezclando clásicos y descubrimientos",
      rainyCafeLabel: "Café con lluvia",
      rainyCafePrompt:
        "Soul acústico y jazz suave para una tarde lluviosa en un café, solo canciones limpias",
    },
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
  story: {
    eyebrow: "Cómo funciona",
    heading: "Pensado para cómo escuchas música de verdad",
    items: {
      moodTimeTitle: "Describe el momento, sin fórmulas",
      moodTimeBody:
        "Escribe cómo te sientes, qué estás haciendo o cuánto tiempo tienes: desde una caminata de 25 minutos hasta una noche de concentración.",
      verifiedPreviewsTitle: "Canciones reales que puedes escuchar al instante",
      verifiedPreviewsBody:
        "Cada canción corresponde a un catálogo real para evitar enlaces rotos, con avances de 30 segundos para comprobar el ambiente al momento.",
      cleanDiscoveryTitle: "Limpia cuando lo necesitas, fresca cuando buscas algo nuevo",
      cleanDiscoveryBody:
        "Pide una playlist sin letras explícitas para el trabajo o en familia, con un balance natural entre canciones familiares y hallazgos nuevos.",
    },
  },
  footer: {
    ariaLabel: "Información del desarrollador",
    craftedBy: "Creado por {author}",
    portfolioLabel: "Portafolio",
    portfolioAriaLabel: "Visitar el portafolio de sebastianmlz (se abre en una nueva pestaña)",
    githubLabel: "GitHub",
    githubAriaLabel: "Visitar a sebastianmlz en GitHub (se abre en una nueva pestaña)",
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
