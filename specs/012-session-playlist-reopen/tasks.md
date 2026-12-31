# Tasks — 012-session-playlist-reopen

- Issue: #12
- Rama: feat/012-session-playlist-reopen

## Tareas

- [x] **T1 — Add session playlist storage helper and export OpenAPI response guard**
  - `cubre:` CA-1, CA-4
  - `archivos:` `src/lib/api/client.ts`, `src/components/playlist/playlist-session-storage.ts`, `src/components/playlist/playlist-session-storage.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: exporta la guarda `isPlaylistResponse` ya existente en `src/lib/api/client.ts` (re-exportada por `@/lib/api`) e implementa el módulo SSR-safe `playlist-session-storage.ts` (`PLAYLIST_SESSION_STORAGE_KEY`, `PLAYLIST_SESSION_SCHEMA_VERSION`, `isStoredSessionPlaylist`, `readStoredSessionPlaylist`, `writeStoredSessionPlaylist`, `clearStoredSessionPlaylist`) con validación estricta de esquema, tolerancia a JSON corrupto y degradación silenciosa ante `SecurityError`/`QuotaExceededError`, cubierto por pruebas unitarias puras.

- [x] **T2 — Add session persistence and modal reopen state to PlaylistProvider with i18n copy**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/playlist-provider.tsx`, `src/components/playlist/playlist-provider.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: agrega las claves bilingües (`en`/`es`) `composer.reopenLabel` y `composer.reopenSummary` (actualizando `EXPECTED_KEYS` en `locale.test.ts`), e integra en `PlaylistProvider` un store de sesión SSR-safe basado en `useSyncExternalStore` junto al contrato `isModalOpen`, `hasSavedPlaylist`, `openModal()` y `closeModal()` (persistiendo y abriendo al recibir `200 OK`, hidratando cerrado tras recarga, reemplazando limpiamente en nuevas generaciones y preservando la última playlist válida ante error o cancelación), con cobertura unitaria completa.

- [ ] **T3 — Render discreet Open last playlist button in PromptComposer with offline E2E**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/prompt-composer.test.tsx`, `e2e/session-playlist-reopen.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: agrega el botón discreto *"Open last playlist"* / *"Abrir última playlist"* en `PromptComposer` cuando `hasSavedPlaylist && !isModalOpen` (deshabilitado durante `loading`, accesible por teclado, con contraste WCAG AA en Dark/Light, `en`/`es` en vivo, `prefers-reduced-motion: reduce` y cero altura añadida en estado inicial vacío), amplía las pruebas de componente y añade la suite E2E offline `e2e/session-playlist-reopen.spec.ts` verificando recarga, reapertura con cero llamadas de red, reemplazo de sesión, preservación tras error, `sessionStorage` corrupto y responsive.
