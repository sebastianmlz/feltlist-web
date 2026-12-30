# Tasks — 010-wrapped-loading-motion

- Issue: #10
- Rama: feat/010-wrapped-loading-motion

## Tareas

- [x] **T1 — Add loading progress i18n keys and rotation hook**
  - `cubre:` CA-2, CA-3
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/loading-progress.ts`, `src/components/playlist/loading-progress.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: agrega las claves bilingües (`en`/`es`) para los 4 micro-mensajes humanos de progreso, el botón de cancelar y el estado de cancelación (actualizando `EXPECTED_KEYS` en `locale.test.ts`), y crea el catálogo tipado `LOADING_PROGRESS_STEPS` junto al hook SSR/ESLint-10-safe `useLoadingProgress(active, intervalMs?)` que cicla los pasos durante la carga y se reinicia limpiamente en cada generación.

- [x] **T2 — Build WrappedLoadingAura and refine GlassActionButton loading morph**
  - `cubre:` CA-1, CA-4
  - `archivos:` `src/components/playlist/wrapped-loading-aura.tsx`, `src/components/playlist/wrapped-loading-aura.test.tsx`, `src/components/ui/glass-button.tsx`, `src/components/ui/glass-controls.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `WrappedLoadingAura` con líneas y halo de los 5 colores Wrapped (`--felt-blue`, `--felt-green`, `--felt-amber`, `--felt-orange`, `--felt-coral`) calibrados para Dark y Light mode, degradando a un indicador calmado sin ondas continuas bajo `prefers-reduced-motion: reduce` (`data-wrapped-loading` y `data-motion-mode`); y refina la transición morph de `GlassActionButton` hacia el estado de carga respetando movimiento reducido y su contrato ARIA existente.

- [ ] **T3 — Wire Wrapped loading, rotating status and cancel flow in PromptComposer with offline E2E**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/prompt-composer.test.tsx`, `e2e/wrapped-loading-motion.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: integra `WrappedLoadingAura` y `useLoadingProgress` en `PromptComposer`, expone el botón accesible **Cancel** (`Escape` dentro del compositor) conectado a `usePlaylist().cancel()` devolviendo el foco al `<textarea>` y anunciando progreso/cancelación/éxito en la única región `role="status"`, y añade pruebas de componente y E2E offline en Playwright validando rotación bilingüe, cancelación sin respuestas obsoletas, `reducedMotion: "reduce"`, Dark/Light y cero regresiones.
