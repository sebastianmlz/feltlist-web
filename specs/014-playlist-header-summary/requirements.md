# Requirements — 014-playlist-header-summary

## Objetivo

Mostrar la identidad completa de la playlist en la cabecera del modal Liquid Glass: collage cuadrado `2×2` de portadas con degradación limpia si faltan o fallan imágenes, título, resumen del estado de ánimo (`moodSummary`), métricas de cantidad de canciones y duración total (`tabular-nums`), chips de las restricciones aplicadas (`constraintsApplied`) y un banner informativo no bloqueante cuando `fulfillment.status === "partial"`.

## Alcance

- **Incluye:**
  - Copias bilingües (`en` por defecto y `es`) sin jerga técnica en `src/lib/i18n/dictionaries.ts` bajo `modal.header.*` para el collage, chips de restricciones (`targetDurationSec`, `targetTrackCount`, filtro limpio cuando `allowExplicit === false`, balance de popularidad `hits` / `balanced` / `discovery`) y banner de cumplimiento parcial (cubre las 4 razones del contrato OpenAPI más fallback genérico), verificadas en `src/lib/i18n/locale.test.ts`.
  - Utilidades puras (`src/components/playlist/playlist-header-utils.ts`) para formatear la duración total (`mm:ss` / `h:mm:ss`), formatear duraciones compactas (`30 min`, `1 h 15 min`, `< 60 s`), normalizar `coverCollageUrls` (máximo 4 URLs válidas), construir la lista de chips desde `constraintsApplied` y resolver el mensaje localizado de cumplimiento parcial desde `fulfillment`.
  - Componente `CoverCollage` (`src/components/playlist/cover-collage.tsx`):
    - Renderiza un collage cuadrado `2×2` a partir de `coverCollageUrls`.
    - Degrada limpiamente cuando hay `0`, `1`, `2` o `3` portadas válidas o cuando alguna URL falla al cargar (`onError`), mostrando tiles o placeholder visual coherente con `DESIGN.md` sin dejar imágenes rotas ni colapsar el contenedor.
  - Componente `PlaylistHeader` (`src/components/playlist/playlist-header.tsx`):
    - Presenta `CoverCollage`, `title` (con fallback a `modal.dialogFallbackTitle` si viene vacío), `moodSummary` (omitido si viene vacío), conteo de canciones (`trackCount` con singular/plural) y duración total formateada (`totalDurationSec` con `tabular-nums`).
    - Renderiza chips legibles que resumen `constraintsApplied` (duración objetivo si existe, cantidad objetivo si existe, filtro limpio si `allowExplicit === false`, y balance de popularidad `hits` / `balanced` / `discovery`).
    - Renderiza un banner informativo no bloqueante (`role="status"` / `role="note"`) **únicamente** cuando `fulfillment.status === "partial"`, explicando el resultado en `en`/`es` según `fulfillment.reason` y las métricas de diferencia (`missingTracks`, `missingDurationSec`, `durationDeltaSec`).
  - Integración por defecto de `<PlaylistHeader />` en `PlaylistModal` (`src/components/playlist/playlist-modal.tsx`) apoyándose en soporte de slots `Title` / `Description` en `GlassModal` (`src/components/ui/glass-modal.tsx`) para vincular `aria-labelledby` / `aria-describedby` directamente al título y resumen visibles sin duplicarlos en el DOM ni romper el slot override `renderHeader`.
  - Cobertura unitaria/componentes (`locale.test.ts`, `playlist-header-utils.test.ts`, `playlist-header.test.tsx`, `playlist-modal.test.tsx`) y suite E2E 100% offline (`e2e/playlist-header-summary.spec.ts`), más ajuste de mocks de portada en las suites E2E existentes (`e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`) para garantizar cero llamadas externas a Deezer/iTunes.
- **No incluye (para después):**
  - Filas detalladas del tracklist con portada por canción, badge `E`, `reason`, estado sin preview (`previewUrl: null`), enlace `externalUrl` y pie de atribución legal a Deezer / *"provided courtesy of iTunes"* (`#15` — `015-playlist-tracklist-attribution`).
  - Motor headless de reproducción de previews de 30 s (`#16` — `016-audio-preview-engine`) y mini-reproductor fijo inferior (`#17` — `017-pinned-mini-player`).
  - Edición interactiva de restricciones o regeneración desde los chips de la cabecera.
  - Cambios en `openapi/openapi.json`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Identidad, métricas y chips fieles al contrato OpenAPI):** Dado un `GeneratePlaylistResponse` válido mostrado en `PlaylistHeader` / `PlaylistModal`:
  - La cabecera renderiza `title` (o `modal.dialogFallbackTitle` si está en blanco), `moodSummary` (si no está vacío), conteo de canciones (`trackCount` con singular/plural) y duración total formateada (`totalDurationSec` con `tabular-nums`).
  - Los chips de restricciones reflejan con precisión `constraintsApplied`: muestra duración objetivo solo si `targetDurationSec > 0`, cantidad objetivo solo si `targetTrackCount > 0`, chip de filtro limpio solo cuando `allowExplicit === false`, y el balance de popularidad (`hits`, `balanced` o `discovery`).
  - Al montarse dentro de `PlaylistModal`, `role="dialog"` mantiene `aria-labelledby` y `aria-describedby` enlazados al título y resumen sin duplicar textos en el DOM, conservando el override `renderHeader` intacto.
- **CA-2 (Banner de cumplimiento parcial no bloqueante):**
  - Cuando `fulfillment.status === "complete"`, **no** se renderiza ningún banner de cumplimiento parcial.
  - Cuando `fulfillment.status === "partial"`, se muestra un banner informativo no bloqueante dentro de la cabecera que explica el resultado claramente en `en`/`es` según `fulfillment.reason` (`insufficient_tracks`, `insufficient_duration`, `duration_exceeds_target`, `duration_outside_tolerance` o fallback genérico cuando `reason === null`) y permite seguir navegando, desplazando el tracklist y cerrando el modal normalmente.
- **CA-3 (Collage `2×2` con fallback limpio ante portadas faltantes o rotas):**
  - Con `4` URLs válidas en `coverCollageUrls`, se renderiza un collage cuadrado `2×2` con las 4 portadas.
  - Con `1`, `2` o `3` URLs válidas, o `0` URLs (`[]`), el collage degrada limpiamente sin huecos rotos ni colapso de tamaño.
  - Si una o más URLs de `coverCollageUrls` fallan al cargar (`error` de red/404), cada imagen fallida se reemplaza inmediatamente por una celda/placeholder visual limpio sin dejar iconos de imagen rota (`naturalWidth === 0` visible).
- **CA-4 (i18n `en`/`es`, Dark/Light, responsive y accesibilidad):**
  - Todos los textos de la cabecera (etiquetas ARIA, métricas, chips de restricciones y banner parcial) se muestran en inglés por defecto (`en`) y se actualizan en vivo al cambiar a español (`es`), sin jerga técnica.
  - La cabecera mantiene contraste WCAG AA (`>= 4.5:1`) en Dark y Light mode, respeta `prefers-reduced-motion: reduce`, y funciona sin overflow horizontal ni recorte del botón de cierre ni del tracklist desplazable en desktop (`1280×800`) y mobile (`375×812`, `320×568`).
- **CA-5 (Integración y cero regresiones offline):** Al ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, pasan todas las pruebas nuevas y existentes sin llamadas reales a `feltlist-agent`, Deezer o iTunes, sin errores de consola inesperados ni warnings de hidratación.

## Casos límite y errores

- **`coverCollageUrls` vacío, parcial, con entradas vacías o más de 4 elementos:** Strings vacíos o con solo espacios se descartan; si llegan más de 4 URLs, se toman como máximo las primeras 4. Si todas fallan en tiempo de carga, el componente degrada al placeholder completo del collage.
- **Cambio de playlist con URLs previamente fallidas:** Si se genera una nueva playlist en la misma sesión, el estado de error de imágenes de la playlist anterior no debe contaminar la nueva (resetear por identidad de URLs / clave).
- **Valores extremos en métricas y restricciones:** `totalDurationSec === 0` o `>= 3600` (más de una hora, ej. `1:12:05`), `trackCount === 0` o `1` (singular vs plural), `targetDurationSec` o `targetTrackCount` omitidos (`undefined`), `allowExplicit === true` (sin chip Clean), y títulos o `moodSummary` muy largos en mobile `320px`.
- **`fulfillment.status === "partial"` con datos incompletos:** Si `reason === null`, o si `reason === "insufficient_tracks"` con `missingTracks === 0`, o `durationDeltaSec === null`, el banner siempre muestra una explicación clara y natural sin mostrar `0`, `NaN`, `null` ni `undefined`.
- **Tests E2E offline:** Ningún test E2E debe solicitar portadas reales a `dzcdn.net` ni `mzstatic.com`; las portadas en E2E se sirven desde mocks locales (`page.route` o data URIs SVG) para evitar latencia, dependencia de red y errores de consola `404`.
