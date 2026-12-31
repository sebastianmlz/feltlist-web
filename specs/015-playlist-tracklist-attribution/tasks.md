# Tasks — 015-playlist-tracklist-attribution

- Issue: #15
- Rama: feat/015-playlist-tracklist-attribution

## Tareas

- [x] **T1 — Add bilingual tracklist/attribution copy and pure tracklist helpers**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/playlist-tracklist-utils.ts`, `src/components/playlist/playlist-tracklist-utils.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: añade el sub-namespace `modal.tracklist.*` en inglés y español sin jerga técnica (controles play/pause, estado sin avance, etiqueta explícita, enlace externo, duración y atribución), actualiza `EXPECTED_KEYS` y pruebas en `locale.test.ts`, e implementa con pruebas unitarias `playlist-tracklist-utils.ts` (`formatTrackDuration`, `sanitizeExternalUrl`, `normalizeTrackCoverUrl`, `normalizeTrackReason`, `hasTrackPreview`, `resolveAttribution`).

- [ ] **T2 — Build `TrackRow`, `ProviderAttribution`, and `PlaylistTracklist` components**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/playlist/track-row.tsx`, `src/components/playlist/provider-attribution.tsx`, `src/components/playlist/playlist-tracklist.tsx`, `src/components/playlist/playlist-tracklist.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `TrackRow` (portada cuadrada con fallback ante `null`/`onError`, título, artista, álbum, duración `tabular-nums`, badge `E` accesible para `explicit`, `reason` breve, enlace externo `externalUrl` seguro, botón play/pause accesible para canciones con avance y estado claro sin avance cuando `previewUrl: null` o `previewSource: "none"`), `ProviderAttribution` (crédito a Deezer siempre visible y *"provided courtesy of iTunes"* cuando `providers` incluye `"itunes"`) y `PlaylistTracklist` (lista ordenada + estado vacío + atribución + props de reproducción listas para `#16`/`#17`), con cobertura completa en `playlist-tracklist.test.tsx`.

- [ ] **T3 — Wire `PlaylistTracklist` into `PlaylistModal` with playback passthrough props**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/playlist/playlist-modal.tsx`, `src/components/playlist/playlist-modal.test.tsx`
  - `complejidad:` baja
  - Qué cambia y por qué: reemplaza la lista temporal de `PlaylistModal` por `<PlaylistTracklist />` como cuerpo por defecto (conservando `renderTracklist` y manteniendo el slot `footer` libre para `#17`), añade las props opcionales `activeTrackId`, `isPlaying` y `onToggleTrack` a `PlaylistModalProps` para la futura conexión con `#16`/`#17`, y amplía `playlist-modal.test.tsx` verificando tracklist, estados sin avance, atribución Deezer/iTunes y ausencia de regresiones.

- [ ] **T4 — Add offline E2E suite for tracklist, no-preview states and provider attribution**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `e2e/playlist-tracklist-attribution.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: añade `e2e/playlist-tracklist-attribution.spec.ts` (100% offline con mocks locales de API y portadas SVG / `404` controlado) verificando filas completas, fallback de portada rota/nula, badge `E`, `reason`, duraciones `tabular-nums`, enlaces externos, diferencia entre canciones con avance y sin avance (`previewUrl: null`), atribución Deezer-only vs Deezer+iTunes en `en` y `es`, Dark/Light, `reducedMotion` y responsive (`1280×800`, `375×812`, `320×568`).
