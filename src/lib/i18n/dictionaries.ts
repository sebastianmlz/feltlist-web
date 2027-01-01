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
    reopenLabel: "Open last playlist",
    reopenSummary: "{title} ({count} tracks)",
    submitFallbackError: "Could not generate your playlist right now. Please try again.",
    errors: {
      validationError:
        "Your prompt needs a small tweak before we can match tracks. Check the length and wording, then try again.",
      insufficientTracks:
        "We could not find enough matching tracks for that prompt. Try broadening the mood, genre, or constraints.",
      rateLimited:
        "Too many playlist requests right now. Please wait a moment before trying again.",
      llmQuotaExceeded:
        "Our playlist generator has reached its temporary usage limit. Please check back a bit later.",
      llmUnavailable:
        "The playlist generator is temporarily unavailable. Your prompt is safe — please try again in a moment.",
      catalogUnavailable:
        "The music catalog is temporarily unavailable. Please try again in a moment.",
      requestTimeout:
        "That took longer than expected to build. Please try again — shortening or simplifying your prompt can help.",
      notFound: "We could not reach the playlist service right now. Please try again shortly.",
      internalError:
        "Something went wrong on our side while building your playlist. Please try again in a moment.",
      networkError:
        "Could not connect to the service. Check your internet connection and try again.",
      invalidResponse:
        "We received an unexpected reply while building your playlist. Please try again.",
      retryAction: "Try again",
      retryCountdown: "Try again in {seconds}s",
      retryReady: "You can try again now.",
    },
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
  modal: {
    header: {
      collageAriaLabel: "Album cover collage for {title}",
      metricsLabel: "Playlist metrics",
      totalDurationLabel: "Total duration",
      constraintsListLabel: "Applied constraints",
      targetDurationChip: "Target: {duration}",
      targetTracksChipSingular: "Target: 1 track",
      targetTracksChip: "Target: {count} tracks",
      cleanOnlyChip: "Clean only",
      balanceHitsChip: "Popular hits",
      balanceBalancedChip: "Balanced mix",
      balanceDiscoveryChip: "Hidden gems",
      partialBannerTitle: "Partial match",
      partialInsufficientTracksSingular:
        "We found 1 fewer track than requested while keeping only verified matches.",
      partialInsufficientTracks:
        "We found {count} fewer tracks than requested while keeping only verified matches.",
      partialInsufficientTracksGeneric:
        "We found fewer tracks than requested while keeping only verified matches.",
      partialInsufficientDuration:
        "This playlist is about {duration} shorter than requested based on available verified tracks.",
      partialInsufficientDurationGeneric:
        "This playlist is shorter than requested based on available verified tracks.",
      partialDurationExceeds:
        "This playlist is about {duration} longer than requested to fit complete tracks.",
      partialDurationExceedsGeneric:
        "This playlist is longer than requested to fit complete tracks.",
      partialDurationOutsideTolerance:
        "Total length differs from your target by about {duration} to keep complete verified tracks.",
      partialDurationOutsideToleranceGeneric:
        "Total length could not match your exact target while keeping verified tracks.",
      partialGeneric:
        "Some of your constraints could only be partially met with available verified tracks.",
    },
    closeLabel: "Close playlist",
    dialogFallbackTitle: "Generated playlist",
    headerRegionLabel: "Playlist summary",
    tracklistRegionLabel: "Playlist tracks",
    playerRegionLabel: "Preview player",
    player: {
      play: "Play preview",
      pause: "Pause preview",
      next: "Next preview",
      position: "Preview position",
      volume: "Volume",
      mute: "Mute",
      unmute: "Unmute",
      loading: "Loading preview…",
      error: "Couldn’t play this preview. Press play to try again.",
      time: "{elapsed} of {total}",
    },
    tracksCountSingular: "1 track",
    tracksCount: "{count} tracks",
    emptyTracklist: "No tracks available in this playlist.",
    tracklist: {
      playPreviewLabel: "Play 30-second preview of {title} by {artist}",
      pausePreviewLabel: "Pause preview of {title} by {artist}",
      playingStatus: "Playing",
      noPreviewBadge: "No preview",
      noPreviewAriaLabel: "No 30-second preview available for {title}",
      explicitLabel: "Explicit",
      openExternalLabel: "Open in Deezer",
      openExternalAriaLabel: "Open {title} by {artist} on Deezer (opens in a new tab)",
      durationLabel: "Duration",
      attributionRegionLabel: "Music catalog attribution",
      poweredByDeezer: "Catalog & metadata by",
      deezerLinkAriaLabel: "Visit Deezer (opens in a new tab)",
      itunesLinkAriaLabel: "Visit iTunes (opens in a new tab)",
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
    reopenLabel: "Abrir última playlist",
    reopenSummary: "{title} ({count} canciones)",
    submitFallbackError: "No pudimos generar tu playlist en este momento. Inténtalo de nuevo.",
    errors: {
      validationError:
        "Tu prompt necesita un pequeño ajuste antes de buscar canciones. Revisa la longitud o el texto e inténtalo de nuevo.",
      insufficientTracks:
        "No encontramos suficientes canciones para ese prompt. Prueba ampliar el estilo, el estado de ánimo o las restricciones.",
      rateLimited:
        "Hay demasiadas solicitudes en este momento. Espera un momento antes de intentarlo de nuevo.",
      llmQuotaExceeded:
        "El generador de playlists alcanzó su límite temporal de uso. Vuelve a intentarlo más tarde.",
      llmUnavailable:
        "El generador de playlists no está disponible temporalmente. Tu prompt sigue intacto; inténtalo en un momento.",
      catalogUnavailable:
        "El catálogo musical no está disponible temporalmente. Inténtalo de nuevo en un momento.",
      requestTimeout:
        "La generación tardó más de lo esperado. Inténtalo de nuevo o prueba con una descripción un poco más breve.",
      notFound:
        "No pudimos encontrar el servicio de playlists en este momento. Inténtalo nuevamente en breve.",
      internalError:
        "Ocurrió un problema inesperado al armar tu playlist. Inténtalo de nuevo en un momento.",
      networkError:
        "No pudimos conectarnos con el servicio. Revisa tu conexión a internet e inténtalo de nuevo.",
      invalidResponse:
        "Recibimos una respuesta inesperada al armar tu playlist. Inténtalo de nuevo.",
      retryAction: "Intentar de nuevo",
      retryCountdown: "Intenta de nuevo en {seconds}s",
      retryReady: "Ya puedes intentarlo de nuevo.",
    },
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
  modal: {
    header: {
      collageAriaLabel: "Collage de portadas de {title}",
      metricsLabel: "Métricas de la playlist",
      totalDurationLabel: "Duración total",
      constraintsListLabel: "Restricciones aplicadas",
      targetDurationChip: "Meta: {duration}",
      targetTracksChipSingular: "Meta: 1 canción",
      targetTracksChip: "Meta: {count} canciones",
      cleanOnlyChip: "Solo limpias",
      balanceHitsChip: "Éxitos",
      balanceBalancedChip: "Mix equilibrado",
      balanceDiscoveryChip: "Descubrimientos",
      partialBannerTitle: "Coincidencia parcial",
      partialInsufficientTracksSingular:
        "Encontramos 1 canción menos de lo pedido para mantener solo resultados verificados.",
      partialInsufficientTracks:
        "Encontramos {count} canciones menos de lo pedido para mantener solo resultados verificados.",
      partialInsufficientTracksGeneric:
        "Encontramos menos canciones de lo pedido para mantener solo resultados verificados.",
      partialInsufficientDuration:
        "Esta playlist dura aproximadamente {duration} menos de lo pedido según las canciones verificadas disponibles.",
      partialInsufficientDurationGeneric:
        "Esta playlist es más corta de lo pedido según las canciones verificadas disponibles.",
      partialDurationExceeds:
        "Esta playlist dura aproximadamente {duration} más de lo pedido para incluir canciones completas.",
      partialDurationExceedsGeneric:
        "Esta playlist supera la duración pedida para incluir canciones completas.",
      partialDurationOutsideTolerance:
        "La duración total varía aproximadamente {duration} respecto a tu meta para mantener canciones completas verificadas.",
      partialDurationOutsideToleranceGeneric:
        "La duración total no pudo ajustarse con exactitud a tu meta manteniendo canciones verificadas.",
      partialGeneric:
        "Algunas de tus restricciones solo pudieron cumplirse parcialmente con las canciones verificadas disponibles.",
    },
    closeLabel: "Cerrar playlist",
    dialogFallbackTitle: "Playlist generada",
    headerRegionLabel: "Resumen de la playlist",
    tracklistRegionLabel: "Canciones de la playlist",
    playerRegionLabel: "Reproductor de avances",
    player: {
      play: "Reproducir avance",
      pause: "Pausar avance",
      next: "Siguiente avance",
      position: "Posición del avance",
      volume: "Volumen",
      mute: "Silenciar",
      unmute: "Activar sonido",
      loading: "Cargando avance…",
      error: "No se pudo reproducir el avance. Pulsa reproducir para reintentar.",
      time: "{elapsed} de {total}",
    },
    tracksCountSingular: "1 canción",
    tracksCount: "{count} canciones",
    emptyTracklist: "No hay canciones disponibles en esta playlist.",
    tracklist: {
      playPreviewLabel: "Reproducir avance de 30 segundos de {title} por {artist}",
      pausePreviewLabel: "Pausar avance de {title} por {artist}",
      playingStatus: "Reproduciendo",
      noPreviewBadge: "Sin avance",
      noPreviewAriaLabel: "No hay avance de 30 segundos disponible para {title}",
      explicitLabel: "Explícita",
      openExternalLabel: "Abrir en Deezer",
      openExternalAriaLabel: "Abrir {title} de {artist} en Deezer (se abre en una nueva pestaña)",
      durationLabel: "Duración",
      attributionRegionLabel: "Atribución del catálogo musical",
      poweredByDeezer: "Catálogo y metadatos de",
      deezerLinkAriaLabel: "Visitar Deezer (se abre en una nueva pestaña)",
      itunesLinkAriaLabel: "Visitar iTunes (se abre en una nueva pestaña)",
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
