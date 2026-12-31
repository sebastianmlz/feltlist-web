# Tasks — 014-playlist-header-summary

- Issue: #14
- Rama: feat/014-playlist-header-summary

## Tareas

- [x] **T1 — Add bilingual playlist header copy and pure formatting/summary helpers**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/playlist-header-utils.ts`, `src/components/playlist/playlist-header-utils.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: añade el sub-namespace `modal.header.*` en inglés y español sin jerga técnica (collage, métricas, chips de `constraintsApplied` y banner de cumplimiento parcial para las 4 razones del contrato + fallback), actualiza `EXPECTED_KEYS` y pruebas en `locale.test.ts`, e implementa con pruebas unitarias `playlist-header-utils.ts` (`formatPlaylistDuration`, `formatTargetDuration`, `normalizeCollageUrls`, `buildConstraintChips`, `getPartialFulfillmentNotice`).

- [x] **T2 — Build `CoverCollage` and `PlaylistHeader` components with fallbacks and partial banner**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/playlist/cover-collage.tsx`, `src/components/playlist/playlist-header.tsx`, `src/components/playlist/playlist-header.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `CoverCollage` (`2×2` desde `coverCollageUrls` con degradación limpia para `0`–`3` portadas y manejo `onError` sin imágenes rotas ni `setState` en `useEffect`) y `PlaylistHeader` (collage, título con fallback, `moodSummary`, conteo de canciones + duración total con `tabular-nums`, chips de `constraintsApplied`, banner `role="status"` solo en `fulfillment.status === "partial"`, `TitleComponent`/`DescriptionComponent` configurables, Dark/Light y `en`/`es`), con pruebas completas en `playlist-header.test.tsx`.

- [x] **T3 — Wire `PlaylistHeader` into `PlaylistModal` via non-duplicating `GlassModal` header slots**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/ui/glass-modal.tsx`, `src/components/playlist/playlist-modal.tsx`, `src/components/playlist/playlist-modal.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: extiende `GlassModal` para aceptar `header` como función `({ Title, Description }) => ReactNode` sin alterar el comportamiento previo para `ReactNode` estático, conecta `<PlaylistHeader />` como cabecera por defecto en `PlaylistModal` (eliminando el `<p>` temporal de conteo en el cuerpo del tracklist y conservando el override `renderHeader`), y amplía `playlist-modal.test.tsx` validando la integración completa sin duplicación en el DOM ni regresiones de foco/slots.

- [x] **T4 — Add offline E2E suite for playlist header summary and keep existing E2E cover fixtures offline**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `e2e/playlist-header-summary.spec.ts`, `e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: añade `e2e/playlist-header-summary.spec.ts` (100% offline con mocks locales de API y portadas) verificando collage `2×2`, fallback ante `< 4` portadas y URL rota, métricas, chips de restricciones, banner `partial` vs `complete`, `en`/`es`, Dark/Light, `reducedMotion` y responsive (`1280×800`, `375×812`, `320×568`), y actualiza las URLs de portada en `e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` para evitar llamadas externas a Deezer o errores `404` en consola.
