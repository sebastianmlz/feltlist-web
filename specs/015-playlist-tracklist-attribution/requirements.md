# Requirements — 015-playlist-tracklist-attribution

## Objetivo

Renderizar la lista completa de canciones verificadas dentro del modal Liquid Glass de la playlist —con portada cuadrada, metadatos, duración en formato tabular, badge explícito, motivo de selección (`reason`), disparador de avance de 30 s o estado claro sin avance (`previewUrl: null`) y enlace externo— junto con la atribución legal visible a Deezer y *"provided courtesy of iTunes"* cuando corresponda, dejando el contrato listo para conectar el motor de audio (`#16`) y el mini-reproductor fijo (`#17`).

## Alcance

- **Incluye:**
  - Copias bilingües (`en` por defecto y `es`) sin jerga técnica en `src/lib/i18n/dictionaries.ts` bajo `modal.tracklist.*` (acciones play/pause, estado sin avance, etiqueta explícita, enlace externo, duración y textos de atribución), verificadas en `src/lib/i18n/locale.test.ts`.
  - Utilidades puras (`src/components/playlist/playlist-tracklist-utils.ts`) para determinar disponibilidad de avance (`hasTrackPreview`), sanear URLs externas (`http:`/`https:`), normalizar `coverUrl` y `reason`, y resolver la atribución visible desde `PlaylistAttribution` (`deezer` siempre presente; `itunes` cuando `attribution.providers` incluye `"itunes"`).
  - Componente `TrackRow` (`src/components/playlist/track-row.tsx`):
    - Muestra portada cuadrada con degradación limpia ante `coverUrl: null` o fallo de carga (`onError`, sin dejar imágenes rotas visibles), título, artista, álbum, duración formateada con `tabular-nums`, badge `E` con etiqueta accesible cuando `explicit === true`, línea breve con `reason` (omitida si viene vacía o `undefined`) y enlace externo `externalUrl` (`target="_blank"`, `rel="noopener noreferrer"`).
    - Para canciones con avance disponible (`previewUrl` válido y `previewSource !== "none"`), renderiza un botón accesible de play/pause preparado para sincronizarse con `#16`/`#17` (`activeTrackId`, `isPlaying`, `onToggleTrack`).
    - Para canciones con `previewUrl: null` o `previewSource: "none"`, mantiene la canción visible en el tracklist, la marca claramente sin avance disponible (sin botón de reproducción activo) y conserva su enlace externo `externalUrl`.
  - Componente `ProviderAttribution` (`src/components/playlist/provider-attribution.tsx`):
    - Muestra siempre el crédito visible a **Deezer** con enlace a `attribution.deezer.url` (fallback `https://www.deezer.com`).
    - Muestra *"provided courtesy of iTunes"* (respetando `attribution.itunes?.notice` o el texto legal literal `"provided courtesy of iTunes"`) y enlace a `attribution.itunes?.url` (fallback `https://www.apple.com/itunes/`) **únicamente** cuando `attribution.providers` incluye `"itunes"`.
  - Componente `PlaylistTracklist` (`src/components/playlist/playlist-tracklist.tsx`):
    - Renderiza la lista ordenada (`<ol>`) de `TrackRow` (o `modal.emptyTracklist` si `tracks` está vacío) y `<ProviderAttribution />` al pie del cuerpo desplazable, dejando libre el slot fijo `footer` del modal para el mini-reproductor (`#17`).
  - Integración por defecto de `<PlaylistTracklist />` en `PlaylistModal` (`src/components/playlist/playlist-modal.tsx`) con props opcionales de reproducción (`activeTrackId`, `isPlaying`, `onToggleTrack`) listas para `#16`/`#17`, conservando intacto el override `renderTracklist`.
  - Pruebas unitarias/componentes (`locale.test.ts`, `playlist-tracklist-utils.test.ts`, `playlist-tracklist.test.tsx`, `playlist-modal.test.tsx`) y suite E2E 100% offline (`e2e/playlist-tracklist-attribution.spec.ts`).
- **No incluye (para después):**
  - Motor de audio `HTMLAudioElement` para reproducir los 30 s reales (`#16` — `016-audio-preview-engine`).
  - Barra fija inferior del mini-reproductor con scrubber, volumen/mute y siguiente avance (`#17` — `017-pinned-mini-player`).
  - Descarga o caché local de audio (prohibido por ToS de Deezer/iTunes).
  - Cambios en `openapi/openapi.json`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Renderizado completo de canciones verificadas):** Dada una playlist con canciones conformes a `PlaylistTrackDto`, cada fila muestra:
  - Portada cuadrada (o placeholder limpio si `coverUrl` es `null` o falla al cargar, sin iconos de imagen rota), título, artista, álbum, duración formateada (`mm:ss` / `h:mm:ss`) con `tabular-nums`, badge `E` accesible únicamente cuando `explicit === true`, línea breve con `reason` cuando existe y enlace externo `externalUrl` seguro (`target="_blank"`, `rel="noopener noreferrer"`).
  - Las filas se ven limpias, legibles y sin overflow horizontal en desktop (`1280×800`) y mobile (`375×812`, `320×568`).
- **CA-2 (Disparador de avance y estado sin preview):**
  - Las canciones con `previewUrl` válido y `previewSource !== "none"` exponen un botón accesible de play/pause (`aria-pressed`, `aria-label` con título y artista) que refleja el estado activo/en reproducción (`activeTrackId` + `isPlaying`) e invoca `onToggleTrack(track)` al activarlo.
  - Las canciones con `previewUrl: null` o `previewSource: "none"` permanecen visibles en el tracklist, muestran una indicación clara de que no hay avance disponible (sin botón de reproducción activo) y conservan su enlace `externalUrl` interactivo.
- **CA-3 (Atribución legal a proveedores):**
  - El crédito a **Deezer** con su enlace aparece siempre en el pie de atribución del modal (tanto cuando `attribution.providers` es `["deezer"]` como cuando incluye `"itunes"`).
  - La frase literal *"provided courtesy of iTunes"* (con enlace a iTunes) aparece siempre que `attribution.providers` incluye `"itunes"` —tanto en inglés (`en`) como en español (`es`)— y **no** aparece cuando `"itunes"` no está en `attribution.providers`.
- **CA-4 (i18n `en`/`es`, Dark/Light, teclado y accesibilidad):**
  - Todos los textos y etiquetas ARIA del tracklist y de atribución se muestran en inglés por defecto (`en`) y se actualizan en vivo al cambiar a español (`es`), sin jerga técnica.
  - Botones de avance y enlaces externos son operables por teclado (`Tab`, `Enter`/`Space`), mantienen contraste WCAG AA (`>= 4.5:1`) en Dark y Light mode y respetan `prefers-reduced-motion: reduce`.
- **CA-5 (Integración con `PlaylistModal`, preparación para `#16`/`#17` y cero regresiones offline):**
  - `PlaylistModal` renderiza `<PlaylistTracklist />` por defecto (manteniendo `renderTracklist` y el slot `footer` libre para `#17`), reenvía las props opcionales de reproducción (`activeTrackId`, `isPlaying`, `onToggleTrack`) y pasa `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e` sin llamadas reales a `feltlist-agent`, Deezer o iTunes ni errores de consola/hidratación.

## Casos límite y errores

- **`previewUrl` y `previewSource` inconsistentes o vacíos:** Si `previewUrl` es `null`, cadena vacía/espacios o `previewSource === "none"`, la canción se trata como sin avance (`hasTrackPreview === false`).
- **Portadas faltantes o rotas (`coverUrl: null` o HTTP 404):** Cada fila degrada individualmente a un placeholder cuadrado limpio sin afectar al resto de la lista ni dejar `<img>` roto (`naturalWidth === 0`). Al cambiar de playlist, el estado de error de portada no contamina la nueva playlist.
- **Metadatos largos o ausentes:** Títulos, artistas, álbumes o `reason` muy largos en mobile `320px` deben truncar o envolver limpiamente sin provocar overflow horizontal; si `reason` es `undefined` o solo espacios, no se renderiza línea vacía; duraciones `0`, `< 60 s` o `>= 3600 s` se formatean correctamente (`0:00`, `0:45`, `1:05:12`).
- **URLs malformadas o no seguras:** Si `externalUrl`, `attribution.deezer.url` o `attribution.itunes.url` no usan esquema `http:` o `https:` (p. ej. `javascript:` o vacío), se descartan o usan el fallback seguro del proveedor (`https://www.deezer.com` / `https://www.apple.com/itunes/`).
- **Atribución iTunes parcial:** Si `attribution.providers` incluye `"itunes"` pero `attribution.itunes` viene omitido o con `notice` vacío, igualmente se muestra *"provided courtesy of iTunes"* con el enlace fallback `https://www.apple.com/itunes/`.
- **Lista vacía (`tracks: []`):** Se mantiene el mensaje `modal.emptyTracklist` y se conserva la atribución de proveedor sin romper el scroll ni los roles ARIA.
