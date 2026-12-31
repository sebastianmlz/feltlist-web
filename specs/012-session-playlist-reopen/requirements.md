# Requirements — 012-session-playlist-reopen

## Objetivo

Conservar en la sesión actual del navegador (estado en memoria respaldado por `sessionStorage`) la última playlist generada correctamente para que el usuario pueda cerrar y reabrir el modal de la playlist libremente —incluso tras recargar la pestaña— mediante un botón discreto (*"Open last playlist"* / *"Abrir última playlist"*) junto al compositor sin realizar ninguna llamada adicional a `POST /playlists/generate`, protegiendo la cuota gratuita de Gemini.

## Alcance

- **Incluye:**
  - Módulo puro y SSR-safe de persistencia de sesión (`src/components/playlist/playlist-session-storage.ts`) usando `sessionStorage` bajo la clave `"feltlist-last-playlist"` con sobre versionado (`version: 1`) y validación de esquema reutilizando `isPlaylistResponse` (`src/lib/api/client.ts`), con degradación silenciosa a memoria cuando `sessionStorage` no está disponible, lanza `SecurityError`/`QuotaExceededError` o contiene datos corruptos.
  - Extensión del contrato de `PlaylistProvider` y `usePlaylist()` (`src/components/playlist/playlist-provider.tsx`) con estado de sesión y modal listo para Phase 4 (`#13`):
    - Hidratación SSR-safe desde `sessionStorage` mediante `useSyncExternalStore` (cero warnings de hidratación y cero `setState` síncrono en `useEffect`), iniciando siempre con `isModalOpen: false` al recargar para no abrir el modal inesperadamente.
    - Nuevos campos y acciones en `usePlaylist()`: `isModalOpen`, `hasSavedPlaylist`, `openModal()` y `closeModal()`.
    - Al completarse `generate()` con `200 OK`, guarda/reemplaza limpiamente la playlist en sesión (memoria + `sessionStorage`) y establece `isModalOpen: true`.
    - Al ejecutarse `closeModal()`, establece `isModalOpen: false` manteniendo intactos `playlist`, `lastPrompt` y la entrada en `sessionStorage`.
    - Al ejecutarse `openModal()` con una playlist guardada, establece `isModalOpen: true` de inmediato sin realizar ninguna llamada HTTP.
    - Si una generación posterior falla o se cancela (`cancel()`), conserva intacta la última playlist válida guardada en sesión para que el usuario pueda seguir reabriéndola.
  - Copias bilingües (`en` por defecto y `es`) en `src/lib/i18n/dictionaries.ts` bajo `composer.reopenLabel` (*"Open last playlist"* / *"Abrir última playlist"*) y `composer.reopenSummary` (*"{title} ({count} tracks)"* / *"{title} ({count} canciones)"*), con paridad verificada en `src/lib/i18n/locale.test.ts`.
  - Botón discreto *"Open last playlist"* / *"Abrir última playlist"* en `PromptComposer` (`src/components/playlist/prompt-composer.tsx`):
    - Visible junto al compositor únicamente cuando existe una playlist guardada en sesión y el modal está cerrado (`hasSavedPlaylist && !isModalOpen`).
    - Al activarlo (clic o teclado), llama a `openModal()` sin disparar llamadas a `POST /playlists/generate`.
    - Deshabilitado mientras una nueva generación está en curso (`status === "loading"`).
    - No añade altura ni elementos al DOM cuando no hay playlist previa (preservando el invariante above-the-fold en `1280×800`).
    - Respeta Dark/Light mode (contraste WCAG AA `>= 4.5:1`), `en`/`es` en vivo, `prefers-reduced-motion: reduce`, navegación por teclado y cero overflow horizontal (`320px`–`1280px`).
  - Pruebas unitarias en Vitest (`playlist-session-storage.test.ts`, `locale.test.ts`, `playlist-provider.test.tsx`, `prompt-composer.test.tsx`) y suite E2E offline en Playwright (`e2e/session-playlist-reopen.spec.ts`).
- **No incluye (para después):**
  - Construcción visual del modal Liquid Glass, focus trap, backdrop y cierre por `Esc` (`#13` — `013-glass-modal-shell`, que consumirá directamente `isModalOpen`, `closeModal` y `playlist` de `usePlaylist()`).
  - Collage `2×2`, tracklist, banner de `fulfillment.status === "partial"`, mini-reproductor de 30 s y atribución Deezer/iTunes (`#14`–`#17`).
  - Historial multi-playlist, persistencia entre pestañas o en `localStorage`, o sincronización en servidor.
  - Cambios en `openapi/openapi.json`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Persistencia de sesión y cierre del modal sin perder la playlist):** Dado que el usuario genera una playlist válida (`200 OK`):
  - La playlist completa (`GeneratePlaylistResponse`, incluyendo `fulfillment`, `attribution` y `tracks`) junto con su prompt recortado se almacena en memoria y en `sessionStorage` (`feltlist-last-playlist`), y `isModalOpen` pasa a `true`.
  - Al cerrarse el modal (`closeModal()`), `isModalOpen` pasa a `false` mientras `playlist`, `lastPrompt` y `hasSavedPlaylist === true` permanecen intactos en la sesión actual.
  - Al recargar la página dentro de la misma pestaña, la playlist guardada se restaura desde `sessionStorage` sin llamadas de red, con `isModalOpen === false` y sin warnings de hidratación.
- **CA-2 (Botón discreto *"Open last playlist"* y reapertura con cero peticiones de red):** Dado que existe una playlist guardada en sesión y el modal está cerrado (`hasSavedPlaylist && !isModalOpen`):
  - Se muestra un botón discreto junto al compositor con la etiqueta localizada (*"Open last playlist"* en `en` / *"Abrir última playlist"* en `es`) y contexto resumido de la playlist guardada.
  - Al hacer clic o activarlo con teclado (`Enter`/`Space`), `isModalOpen` pasa a `true` de inmediato con **0** llamadas a `POST /playlists/generate` y el botón deja de mostrarse mientras el modal está abierto.
  - Cuando no existe una playlist guardada, o cuando el modal está abierto, el botón no se renderiza.
  - Si el usuario cambia de idioma (`EN` ↔ `ES`) mientras el botón es visible, su etiqueta y resumen se actualizan en vivo sin perder la playlist guardada.
- **CA-3 (Reemplazo limpio al generar una nueva playlist y preservación ante error o cancelación):** Dado que ya existe una playlist guardada en sesión:
  - Al generar una nueva playlist con éxito (`200 OK`), el nuevo resultado reemplaza limpiamente el anterior tanto en memoria como en `sessionStorage` y abre el modal (`isModalOpen === true`); al cerrarlo nuevamente, el botón *"Open last playlist"* refleja la nueva playlist.
  - Mientras la nueva generación está en curso (`status === "loading"`), el modal permanece cerrado (`isModalOpen === false`) y el botón de reapertura queda deshabilitado para evitar reabrir la playlist anterior a mitad de una solicitud.
  - Si la nueva generación falla (cualquier `FeltlistApiError`) o el usuario la cancela (`cancel()`), la última playlist válida guardada en sesión se conserva intacta y sigue disponible para reabrirse sin re-consultar la API.
- **CA-4 (Resiliencia de `sessionStorage`, accesibilidad, Dark/Light y responsive):**
  - Si `sessionStorage` lanza `SecurityError`/`QuotaExceededError`, está vacío o contiene JSON corrupto, versión desconocida o payload incompatible con `GeneratePlaylistResponse`, la app nunca lanza excepciones ni rompe la hidratación: ignora datos inválidos y opera con el respaldo en memoria.
  - En Dark y Light mode, bajo `prefers-reduced-motion: reduce`, y en desktop (`1280×800`) y mobile (`375×812`, `320×568`), el botón discreto mantiene contraste WCAG AA (`>= 4.5:1`), foco visible por teclado y cero overflow horizontal (`scrollWidth <= clientWidth`), y en estado inicial vacío no añade altura above the fold en `1280×800`.
- **CA-5 (Integración y cero regresiones):** Al ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, pasan todas las pruebas nuevas y todas las suites existentes (`e2e/prompt-composer.spec.ts`, `e2e/wrapped-loading-motion.spec.ts`, `e2e/api-error-feedback.spec.ts`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts` y unitarios previos) sin errores de consola inesperados ni warnings de hidratación.

## Casos límite y errores

- **Payload corrupto o desactualizado en `sessionStorage`:** JSON malformado, `version !== 1`, `prompt` no string o un objeto `playlist` que no pase `isPlaylistResponse` (p. ej. falta `tracks`, `attribution` o `fulfillment.status` inválido) se descarta devolviendo `null` sin lanzar errores.
- **Cuota excedida o almacenamiento bloqueado (`SecurityError` / `QuotaExceededError`):** en modo privado restrictivo o sin espacio, `writeStoredSessionPlaylist` captura la excepción en silencio y `PlaylistProvider` mantiene la playlist en memoria durante la vida de la página, permitiendo cerrar y reabrir el modal sin llamadas de red.
- **`openModal()` sin playlist guardada:** llamar a `openModal()` cuando `playlist === null` es un no-op seguro (`isModalOpen` permanece `false`).
- **Respuesta `fulfillment.status === "partial"` y tracks sin preview (`previewUrl: null`):** se persisten y restauran íntegros sin perder metadatos de `fulfillment`, `constraintsApplied` ni `attribution` (Deezer / iTunes) para que el modal de `#13`–`#17` los muestre fielmente tras reabrir o recargar.
- **Navegación/recarga en la misma pestaña vs nueva pestaña:** `sessionStorage` conserva la playlist al recargar la misma pestaña (sin gastar otra llamada a Gemini) y se limpia automáticamente al cerrar la pestaña.
- **Aislamiento en pruebas unitarias:** al persistirse en `window.sessionStorage`, las suites que montan `PlaylistProvider` deben limpiar `window.sessionStorage.clear()` en `afterEach` / `beforeEach` para evitar fugas entre casos.
