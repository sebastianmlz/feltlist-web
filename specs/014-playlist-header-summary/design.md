# Design — 014-playlist-header-summary

## Contexto y decisiones de diseño

- **Composición limpia sobre el shell `013-glass-modal-shell` sin duplicar texto en el DOM:**
  - En `013-glass-modal-shell`, `GlassModal` envuelve `<Dialog.Title>` y `<Dialog.Description>` en un `<div className="sr-only">` cuando se pasa un `header: ReactNode` estático.
  - Si `PlaylistHeader` renderizase el título y resumen visibles como `header: ReactNode` estático, el DOM contendría dos copias de `playlist.title` y `playlist.moodSummary` (rompiendo consultas únicas y provocando doble lectura en lectores de pantalla).
  - **Solución:** extender `GlassModalProps["header"]` para aceptar también una función de renderizado `(slots: GlassModalHeaderSlots) => ReactNode` que recibe `{ Title: Dialog.Title, Description: Dialog.Description }`:
    - Cuando `header` es `undefined` o un `ReactNode` estático, `GlassModal` mantiene **100% intacto** el comportamiento existente de `013` (todas las pruebas de `glass-modal.test.tsx` y overrides `renderHeader` siguen igual).
    - Cuando `header` es una función, `GlassModal` omite el bloque `sr-only` y delega en la función el renderizado de `Title` y `Description`.
  - `PlaylistHeader` recibe `TitleComponent?: ElementType` (por defecto `"h2"`) y `DescriptionComponent?: ElementType` (por defecto `"p"`), de modo que es 100% testeable de forma aislada fuera de `Dialog.Root` y, dentro de `PlaylistModal`, renderiza directamente `Dialog.Title` y `Dialog.Description`.
  - En `PlaylistModal`, al mover el conteo de canciones a `PlaylistHeader`, se elimina el `<p>` temporal de conteo en el cuerpo del tracklist por defecto para evitar mostrar el conteo duplicado (y mantener únicas las consultas de `modal.tracksCount` en tests).
- **Lógica pura desacoplada en `playlist-header-utils.ts`:**
  - Separar el formateo de duraciones, la normalización del collage, la construcción de chips de `constraintsApplied` y el mapeo de mensajes de `fulfillment` en funciones puras facilita pruebas exhaustivas de casos límite sin acoplarlas a DOM ni CSS.
  - **Duración total (`formatPlaylistDuration`):** usa formato tabular `mm:ss` para duraciones `< 3600` (ej. `210` → `"3:30"`, `0` → `"0:00"`) y `h:mm:ss` para `>= 3600` (ej. `4325` → `"1:12:05"`), redondeando al segundo entero más cercano y saneando valores negativos/no finitos a `"0:00"`. Se renderiza con `font-mono tabular-nums` según `DESIGN.md`.
  - **Duración compacta para chips y banner (`formatTargetDuration`):** formatea segundos a texto humano breve en `en`/`es` (ej. `1800` → `"30 min"`, `4500` → `"1 h 15 min"`, `3600` → `"1 h"`, `45` → `"45 s"`), ideal para chips como `Target: 30 min` y mensajes de diferencia de tiempo en el banner parcial.
- **Collage `2×2` resiliente (`CoverCollage`):**
  - Usa `<img>` estándar (`loading="eager"`, `decoding="async"`, `referrerPolicy="no-referrer"`, `alt=""` en cada portada individual) dentro de un contenedor cuadrado con `role="img"` y `aria-label` localizado (`modal.header.collageAriaLabel`), evitando restricciones de hostnames de `next/image` ante portadas arbitrarias del catálogo y permitiendo manejo directo de `onError`.
  - **Comportamiento según portadas válidas disponibles (tras filtrar vacías y excluir las que hayan fallado en `onError`):**
    - `4` portadas válidas → cuadrícula `2×2` con las 4 portadas cuadradas (`object-cover`).
    - `2` o `3` portadas válidas → cuadrícula `2×2` mostrando las portadas disponibles y rellenando las celdas restantes con tiles fallback estilizados (gradiente sutil con tokens Wrapped / icono musical `aria-hidden="true"`).
    - `1` portada válida → portada cuadrada completa (evita dejar 75% de celdas vacías) o cuadrícula `2×2` con fallback; se recomienda portada cuadrada completa para `1` portada y placeholder cuadrado completo para `0` portadas, manteniendo siempre la misma relación `aspect-square` y dimensiones estables.
    - `0` portadas válidas (o todas fallaron) → placeholder visual limpio con identidad FeltList (`aspect-square`, sin ningún `<img>` en el DOM).
  - **React 19 / ESLint 10 (`react-hooks/set-state-in-effect`):** llevar las URLs fallidas en `useState<ReadonlySet<string>>(() => new Set())` (o `string[]`) dentro de `CoverCollage` (o reiniciar con `key={urlsKey}` desde el padre / guardando `{ sourceKey, failedUrls }` en estado) para no llamar `setState` síncrono dentro de `useEffect` cuando cambia la playlist.
- **Banner de cumplimiento parcial (`fulfillment.status === "partial"`):**
  - Se muestra **únicamente** cuando `playlist.fulfillment.status === "partial"`.
  - Usa `role="status"` (no `role="alert"` ni modal anidado) para informar de forma no bloqueante sin interrumpir ni secuestrar el foco del diálogo.
  - Cubre las 4 razones del contrato `PlaylistFulfillmentDto["reason"]` más `null`:
    - `insufficient_tracks`: si `missingTracks === 1`, usa singular; si `missingTracks > 1`, usa plural con `{count}`; si `missingTracks <= 0`, usa explicación general sin mostrar `0`.
    - `insufficient_duration`: si `missingDurationSec > 0` (o `durationDeltaSec < 0`), incluye la duración aproximada faltante formateada (`formatTargetDuration`); si no, explicación general.
    - `duration_exceeds_target`: si `durationDeltaSec != null && durationDeltaSec > 0`, incluye la duración excedente formateada; si no, explicación general.
    - `duration_outside_tolerance`: si `durationDeltaSec != null && durationDeltaSec !== 0`, indica si quedó más corta o más larga con el delta absoluto formateado; si no, explicación general.
    - `null`: explicación general clara de cumplimiento parcial.
- **Contexto heredado de Engram y features `001`–`013` (importante para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Cualquier borde distinto de `--border` (p. ej. chips, marco del collage o acento ámbar del banner parcial) debe usar `!` (p. ej. `border-(--glass-border)!` o `border-(--felt-amber)/40!`).
  - **Contraste WCAG AA en Dark y Light mode:** en Light mode, `--felt-amber` es `#c97a00`; el texto del banner parcial debe mantener contraste `>= 4.5:1` sobre su superficie translúcida tanto en Dark como en Light mode (preferir texto `--foreground` o tono calibrado sobre fondo ámbar muy sutil).
  - **Regla de `src/lib/i18n/locale.test.ts`:** todas las claves hoja nuevas de `dictionaries.ts` deben añadirse a `EXPECTED_KEYS` y cumplir `TECHNICAL_JARGON_PATTERN` (sin `api`, `json`, `http`, `llm`, `webgl`, etc.).
  - **Compactación en mobile (`320×568` / `375×812`):** la cabecera es `shrink-0` dentro del modal; debe mantenerse compacta en mobile (collage proporcionado, chips que envuelven limpiamente con `flex-wrap`, banner conciso) para dejar espacio real al scroll interno del tracklist (verificado por `e2e/glass-modal.spec.ts` CA-3).
  - **E2E 100% offline:** al montar `<PlaylistHeader />` por defecto en `PlaylistModal`, los tests E2E existentes (`e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`) pasarán a renderizar `coverCollageUrls` como `<img>`. Sus fixtures actuales apuntan a `https://e-cdns-images.dzcdn.net/...`, lo que dispararía peticiones reales o `404` en consola (`expectNoDiagnostics`). En T4 se actualizarán para usar data URIs SVG inline o `page.route` local para imágenes.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, semántica ARIA, reglas de mapeo del contrato OpenAPI, degradación de portadas, `tabular-nums`, `en`/`es`, Dark/Light y ausencia de overflow.
  - Quedan a criterio del Implementador la disposición visual de la cabecera (collage + bloque editorial + métricas + chips + banner), proporciones del collage en mobile/desktop, halo cromático sutil Wrapped, estilo de los chips, estética de los tiles fallback y refinamiento tipográfico dentro de `DESIGN.md`.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade `modal.header.*` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las claves `modal.header.*` a `EXPECTED_KEYS` y prueba paridad, interpolación y ausencia de jerga.
  - `src/components/playlist/playlist-header-utils.ts` — utilidades puras de duración, collage, chips y cumplimiento parcial.
  - `src/components/playlist/playlist-header-utils.test.ts` — pruebas unitarias de todas las utilidades y casos límite.
  - `src/components/playlist/cover-collage.tsx` — componente `"use client"` `CoverCollage` (`2×2` + fallbacks).
  - `src/components/playlist/playlist-header.tsx` — componente `"use client"` `PlaylistHeader`.
  - `src/components/playlist/playlist-header.test.tsx` — pruebas de componente de `CoverCollage` y `PlaylistHeader`.
  - `src/components/ui/glass-modal.tsx` — soporta `header` como render function `{ Title, Description }`.
  - `src/components/playlist/playlist-modal.tsx` — usa `<PlaylistHeader />` por defecto en el slot `header`.
  - `src/components/playlist/playlist-modal.test.tsx` — verifica integración de `PlaylistHeader` en `PlaylistModal`.
  - `e2e/playlist-header-summary.spec.ts` — nueva suite E2E offline para `#14`.
  - `e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts` — fixtures/rutas de portadas 100% offline.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts` dentro de `modal`):**

```ts
// Añadido dentro de `en.modal`:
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

// Añadido dentro de `es.modal`:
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
```

- **Firmas exportadas:**

```ts
// src/components/playlist/playlist-header-utils.ts
import type { PlaylistConstraintsApplied, PlaylistFulfillment } from "@/lib/api";
import type { Locale } from "@/lib/i18n";

export type ConstraintChipKind = "targetDuration" | "targetTrackCount" | "clean" | "popularityBalance";

export interface ConstraintChip {
  kind: ConstraintChipKind;
  label: string;
}

export interface PartialFulfillmentNotice {
  title: string;
  body: string;
}

export function formatPlaylistDuration(totalSeconds: number): string;
export function formatTargetDuration(totalSeconds: number, locale: Locale): string;
export function normalizeCollageUrls(urls: readonly string[]): string[];
export function buildConstraintChips(
  constraints: PlaylistConstraintsApplied,
  locale: Locale,
): ConstraintChip[];
export function getPartialFulfillmentNotice(
  fulfillment: PlaylistFulfillment,
  locale: Locale,
): PartialFulfillmentNotice | null;
```

```tsx
// src/components/playlist/cover-collage.tsx
export interface CoverCollageProps {
  urls: readonly string[];
  playlistTitle: string;
  className?: string;
}

export function CoverCollage(props: CoverCollageProps): React.JSX.Element;
```

```tsx
// src/components/playlist/playlist-header.tsx
import type { ElementType } from "react";
import type { GeneratePlaylistResponse } from "@/lib/api";

export interface PlaylistHeaderProps {
  playlist: GeneratePlaylistResponse;
  TitleComponent?: ElementType;
  DescriptionComponent?: ElementType;
  className?: string;
}

export function PlaylistHeader(props: PlaylistHeaderProps): React.JSX.Element;
```

```tsx
// src/components/ui/glass-modal.tsx (extensión compatible hacia atrás)
export interface GlassModalHeaderSlots {
  Title: typeof Dialog.Title;
  Description: typeof Dialog.Description;
}

export interface GlassModalProps {
  // ...props existentes sin cambios...
  header?: ReactNode | ((slots: GlassModalHeaderSlots) => ReactNode);
}
```

- **Estados obligatorios:**
  - `complete` (`fulfillment.status === "complete"`): cabecera muestra collage, título, `moodSummary`, métricas y chips de `constraintsApplied`; sin banner de cumplimiento parcial.
  - `partial` (`fulfillment.status === "partial"`): además de la identidad, métricas y chips, muestra el banner informativo no bloqueante (`role="status"`) localizado en `en`/`es`.
  - `empty` (`coverCollageUrls: []` o `tracks: []` / `trackCount: 0` / `totalDurationSec: 0`): collage muestra placeholder limpio, métricas muestran `0 tracks` / `0 canciones` y `0:00`, sin romper el layout.
  - `idle` / `loading` / `error` / `playing`: gestionados por `PlaylistProvider`, `PromptComposer` y el futuro motor de audio (`#16`/`#17`); `PlaylistHeader` solo se monta cuando `playlist !== null` y el modal está abierto.
- **Códigos de error:**
  - Sin nuevos códigos HTTP; consume exclusivamente `GeneratePlaylistResponse` validado por `src/lib/api/client.ts`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-2 / CA-4:** registra todas las claves `modal.header.*` en `EXPECTED_KEYS`, valida paridad no vacía `en`/`es`, interpolación (`collageAriaLabel`, `targetDurationChip`, `targetTracksChip`, `partialInsufficientTracks`, `partialInsufficientDuration`, `partialDurationExceeds`, `partialDurationOutsideTolerance`) y ausencia de jerga técnica.
  - `src/components/playlist/playlist-header-utils.test.ts`:
    - **CA-1:** prueba `formatPlaylistDuration` (`0`, `< 60`, `210`, `3599`, `3600`, `4325`, negativos/NaN), `formatTargetDuration` (`45`, `60`, `1800`, `3600`, `4500`, `en` y `es`), y `buildConstraintChips` (con y sin `targetDurationSec`, `targetTrackCount` singular/plural, `allowExplicit: true/false`, los 3 valores de `popularityBalance`).
    - **CA-2:** prueba `getPartialFulfillmentNotice` devolviendo `null` en `complete` y mensajes claros `en`/`es` para las 4 razones + `reason: null` + casos con `missingTracks: 0` o `durationDeltaSec: null`.
    - **CA-3:** prueba `normalizeCollageUrls` con `[]`, entradas vacías/whitespace, `1`–`4` URLs y `> 4` URLs.
  - `src/components/playlist/playlist-header.test.tsx`:
    - **CA-1:** verifica renderizado de título (y fallback si vacío), `moodSummary` (y omisión si vacío), `trackCount` (0, 1, N), `totalDurationSec` formateada con `tabular-nums`, y chips exactos según `constraintsApplied`.
    - **CA-2:** verifica que el banner parcial NO aparece en `fulfillment.status === "complete"` y SÍ aparece (`role="status"`) en `fulfillment.status === "partial"` con el texto esperado para cada razón.
    - **CA-3:** verifica `CoverCollage` con `4`, `3`, `2`, `1` y `0` URLs; dispara `fireEvent.error(img)` sobre una o todas las portadas y comprueba que la imagen rota desaparece y se muestra el fallback limpio (y que al cambiar a una nueva playlist con URLs distintas se resetean los fallos).
    - **CA-4:** verifica actualización en vivo al alternar `en` ↔ `es` (métricas, chips, `aria-label` del collage y banner parcial).
  - `src/components/playlist/playlist-modal.test.tsx`:
    - **CA-1 / CA-2 / CA-5:** verifica que `PlaylistModal` renderiza `PlaylistHeader` por defecto (collage, métricas, chips y banner cuando es parcial) sin duplicar `playlist.title`, `playlist.moodSummary` ni el conteo de canciones, manteniendo `aria-labelledby`, `aria-describedby`, slots override (`renderHeader`/`renderTracklist`/`renderFooter`) y retorno de foco.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/playlist-header-summary.spec.ts`:
    - **CA-1:** genera una playlist completa (`POST /playlists/generate` mockeado con `page.route` y 4 portadas SVG locales), verifica collage `2×2` con 4 imágenes cargadas (`naturalWidth > 0`), título, `moodSummary`, conteo de canciones, duración total, chips de `constraintsApplied` y ausencia del banner parcial.
    - **CA-2:** genera una playlist con `fulfillment.status === "partial"` (`reason: "insufficient_tracks"` y otro caso de duración), verifica visibilidad del banner no bloqueante en `en` y al cambiar a `es`, y que el usuario sigue pudiendo scrollear el tracklist y cerrar el modal normalmente.
    - **CA-3:** prueba playlists con `2` portadas, `0` portadas y con una portada cuya ruta devuelve `404` / aborta, verificando que ninguna imagen rota quede visible (`naturalWidth === 0`) y que el collage conserve sus dimensiones cuadradas limpias.
    - **CA-4:** verifica Dark y Light mode, cambio `EN` ↔ `ES`, `reducedMotion: "reduce"` y viewports desktop (`1280×800`) y mobile (`375×812`, `320×568`) sin overflow horizontal ni recorte del botón de cierre ni del tracklist desplazable, con cero errores de consola inesperados ni warnings de hidratación.
  - `e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`:
    - **CA-5:** usan portadas offline (data URIs SVG o `page.route` local) para evitar llamadas reales a `dzcdn.net` o errores `404` en consola ahora que `PlaylistModal` renderiza `<PlaylistHeader />`.
- **Mocks / Fakes:**
  - Vitest: fixtures tipados de `GeneratePlaylistResponse` y `fireEvent.error` para simular fallos de carga de imágenes.
  - Playwright: `page.route("**/playlists/generate", ...)` y respuestas SVG locales / data URIs para portadas. Nunca realizar llamadas reales a `feltlist-agent`, Deezer o iTunes.
