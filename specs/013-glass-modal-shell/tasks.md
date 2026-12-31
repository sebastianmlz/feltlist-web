# Tasks — 013-glass-modal-shell

- Issue: #13
- Rama: feat/013-glass-modal-shell

## Tareas

- [ ] **T1 — Add bilingual modal copy and i18n dictionary tests**
  - `cubre:` CA-1, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: agrega el namespace `modal` (`closeLabel`, `dialogFallbackTitle`, `headerRegionLabel`, `tracklistRegionLabel`, `playerRegionLabel`, `tracksCount`, `emptyTracklist`) en inglés y español sin jerga técnica, y registra las nuevas claves en `EXPECTED_KEYS` y pruebas de interpolación/paridad dentro de `locale.test.ts`.

- [ ] **T2 — Build reusable animated `GlassModal` primitive over Base UI Dialog**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/ui/glass-modal.tsx`, `src/components/ui/glass.ts`, `src/components/ui/glass-modal.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `GlassModal` usando `@base-ui/react/dialog` (`modal={true}`, `role="dialog"`, `aria-modal="true"` explícito, `aria-labelledby`/`aria-describedby`, focus trap, scroll lock, cierre por botón / `Esc` / backdrop), superficie Liquid Glass con fallback CSS `backdrop-filter`, animación `motion/react` respetando `prefers-reduced-motion: reduce`, y los tres slots (cabecera fija, cuerpo desplazable interno y pie fijo opcional), re-exportándolo desde `src/components/ui/glass.ts` con cobertura unitaria completa.

- [ ] **T3 — Connect `PlaylistModal` to `PlaylistProvider` with slot API and reopen focus restoration**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/playlist/playlist-modal.tsx`, `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/playlist-modal.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `PlaylistModal` consumiendo `usePlaylist()` y `useI18n()`, con props de slots (`renderHeader`, `renderTracklist`, `renderFooter`) y `onBeforeClose` listos para `#14`–`#17`, contenido shell limpio por defecto (incluyendo estado vacío cuando `tracks` está vacío), atributo `data-playlist-reopen-trigger="true"` en `PromptComposer` para restaurar el foco al botón *"Open last playlist"* re-montado al cerrar, y pruebas de componente cubriendo el ciclo generar/cerrar/reabrir, slots y cambio `en`/`es`.

- [ ] **T4 — Mount `PlaylistModal` on `HomePage` and add offline E2E modal suite**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/page.tsx`, `e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: monta `<PlaylistModal />` dentro de `<PlaylistProvider>` en `src/app/page.tsx`, alinea las aserciones post-`200 OK` en `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` ahora que el diálogo modal abierto marca el fondo como inerte, y añade `e2e/glass-modal.spec.ts` cubriendo apertura (`200 OK` y reapertura), cierres (botón, `Esc`, backdrop), focus trap y retorno de foco, scroll interno en desktop/mobile sin recortes, bloqueo de scroll del `body`, Dark/Light, `en`/`es` y `reduced-motion`.
