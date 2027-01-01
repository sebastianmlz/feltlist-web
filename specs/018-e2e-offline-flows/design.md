# Design — 018-e2e-offline-flows

## Decisiones de diseño

- **Sin cambios en `src/`:** Toda la funcionalidad MVP (`#1`–`#17`) ya está implementada y cubierta por 661 pruebas Vitest y 78 pruebas E2E por feature. `#18` cierra la fase de verificación E2E añadiendo un guardia estricto offline, eliminando las 2 fugas de portadas externas restantes y agregando una suite integrada de recorridos completos del MVP.
- **Guardia de red offline explícito (`e2e/support/offline.ts`):** En lugar de confiar en que las URLs no salgan a internet, se instala un `page.route("**/*", ...)` que solo deja continuar orígenes locales (`http://localhost:*`, `http://127.0.0.1:*`) y esquemas no-red (`data:`, `blob:`, `about:`). Cualquier petición HTTP(S) hacia otro host (salvo un host mockeado explícitamente para pruebas de `404` controlado como `offline-covers.feltlist.test`) se aborta y se registra en `externalRequests`, fallando el test en `expectNoDiagnostics`.
- **Orden de registro de rutas en Playwright:** En Playwright, las rutas registradas después tienen prioridad (LIFO). Por ello, `installOfflineGuard(page)` debe instalarse **antes** de `page.route("**/playlists/generate", ...)` y de cualquier mock local de portadas, de modo que las rutas mockeadas atiendan el tráfico esperado y el guardia atrape todo lo demás.
- **Reutilización de `e2e/support/api.ts` y `e2e/support/audio.ts`:** `playwright.config.ts` ya construye e inicia la app con `NEXT_PUBLIC_API_URL: API_URL` (`http://127.0.0.1:3001`) en `http://localhost:3100` (`pnpm build && pnpm start --port 3100`), y `.github/workflows/ci.yml` ejecuta `pnpm test:e2e` en Chromium sin secretos ni variables externas. `mockPreviewAudio(page)` en `e2e/support/audio.ts` reemplaza `window.Audio` vía `page.addInitScript` para evitar cualquier descarga/streaming real de MP3/M4A.
- **Cero `waitForTimeout`:** Todas las esperas en la nueva suite deben basarse en web-first assertions de Playwright (`expect(locator).toBeVisible()`, `toHaveText()`, `toHaveCount(0)`, `toHaveAttribute()`, `expect.poll()`).
- **Aserciones por comportamiento y roles ARIA:** Priorizar `getByRole("region")`, `getByRole("textbox")`, `getByRole("button")`, `getByRole("dialog")`, `getByRole("status")`, `getByRole("alert")`, `getByRole("list")`/`listitem`, `getByRole("slider")`, `getByRole("link")` y `getByRole("contentinfo")` sobre selectores CSS o estructura DOM interna.

## Contratos e interfaces

- **Módulos / archivos tocados (exclusivamente bajo `e2e/`):**
  - `e2e/support/offline.ts` (nuevo):
    - `GENERATE_ENDPOINT_PATTERN = "**/playlists/generate"`
    - `CORS_HEADERS` (incluyendo `Access-Control-Expose-Headers: X-Request-Id, Retry-After`)
    - `createOfflineCoverDataUri(label: string, fill: string): string`
    - `fulfillCorsPreflight(route: Route): Promise<boolean>`
    - `fulfillJson(route: Route, status: number, body: unknown, extraHeaders?: Record<string, string>): Promise<void>`
    - `installOfflineGuard(page: Page, options?: { allowedExternalOrigins?: string[] }): Promise<OfflineDiagnostics>` — instala el interceptor de red offline + listeners de `pageerror` y `console`, retornando `{ consoleErrors, hydrationWarnings, pageErrors, externalRequests }`.
    - `expectNoOfflineDiagnostics(diagnostics: OfflineDiagnostics, options?: { allowNetworkConsoleErrors?: boolean; allowedConsoleErrorPattern?: RegExp }): void`
  - `e2e/support/audio.ts` (existente, retrocompatible):
    - Mantiene `mockPreviewAudio(page: Page)` intacto para `e2e/playlist-tracklist-attribution.spec.ts`; opcionalmente puede registrar en `window` o emitir eventos `timeupdate`/`ended`/`pause` si la suite integrada necesita verificar limpieza de `src` al cerrar el modal, sin romper ninguna firma ni comportamiento existente.
  - `e2e/wrapped-loading-motion.spec.ts` (corrección puntual):
    - Reemplaza `"https://e-cdns-images.dzcdn.net/images/cover/101/250x250.jpg"` por `createOfflineCoverDataUri(...)` e instala `installOfflineGuard(page)` para garantizar 0 peticiones externas.
  - `e2e/api-error-feedback.spec.ts` (corrección puntual):
    - Reemplaza `"https://e-cdns-images.dzcdn.net/images/cover/202/250x250.jpg"` por `createOfflineCoverDataUri(...)` e instala `installOfflineGuard(page)` para garantizar 0 peticiones externas.
  - `e2e/mvp-offline-flows.spec.ts` (nueva suite integrada):
    - Escenario 1 (**CA-1, CA-2**): Recorrido feliz completo (landing → chip de ejemplo → submit → `loading` con aura Wrapped y botón `aria-busy` → `200 OK` → modal Glass con collage `2×2`, restricciones, tracklist mixto con pista reproducible Deezer, pista sin preview `previewUrl: null`, pista reproducible iTunes → reproducir fila 1, pausar/reanudar desde MiniPlayer, pulsar Siguiente saltando fila 2 sin preview hasta fila 3 → verificar atribución Deezer + literal `"provided courtesy of iTunes"` → cerrar modal verificando detención de audio → reabrir desde *"Open last playlist"* con 0 POST extra y MiniPlayer en reposo → recargar página y reabrir de nuevo con 0 POST extra).
    - Escenario 2 (**CA-1, CA-3**): Flujo encadenado de errores y bordes + toggles globales (`422 INSUFFICIENT_TRACKS` → editar prompt → `429 RATE_LIMITED` con `Retry-After: 2`, bloqueo de envío/`Enter`, edición permitida, cambio `EN → ES` en vivo sin reiniciar cuenta regresiva → al terminar cuenta, reintento inline recibe `504 REQUEST_TIMEOUT` → cambio Dark → Light mode → reintento inline devuelve `200 OK` con `fulfillment.status === "partial"` (`insufficient_tracks`) y pista `previewUrl: null` (`previewSource: "none"`) → verificar banner `role="status"` en español, fila sin preview con enlace `externalUrl` seguro, persistencia de Light mode y `html[lang="es"]`).
    - Escenario 3 (**CA-1, CA-4**): Determinismo offline en `prefers-reduced-motion: reduce`, escritorio (`1280×800`) y móvil (`375×812`, `320×568`) completando generación, apertura de modal, reproducción simulada, scroll hasta atribución y cierre sin desbordamiento horizontal ni peticiones externas.

- **Contrato OpenAPI consumido (`openapi/openapi.json`):**
  - `POST /playlists/generate` con `{ prompt: string }`.
  - `200 OK`: `GeneratePlaylistResponseDto` con `title`, `moodSummary`, `coverCollageUrls`, `totalDurationSec`, `trackCount`, `fulfillment` (`complete` / `partial`), `constraintsApplied`, `attribution` (`providers`, `deezer`, `itunes` opcional con `notice: "provided courtesy of iTunes"`), `metrics` y `tracks[]`.
  - Errores `ErrorEnvelopeDto`:
    - `422` → `error.code = "INSUFFICIENT_TRACKS"`
    - `429` → `error.code = "RATE_LIMITED"` + header `Retry-After`
    - `504` → `error.code = "REQUEST_TIMEOUT"`

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}`):** Sin cambios requeridos; ejecutar `pnpm test` para confirmar cero regresiones (661 pruebas existentes).
- **E2E (`e2e/**/*.spec.ts`):**
  - `e2e/mvp-offline-flows.spec.ts` (nueva suite integrada: CA-1, CA-2, CA-3, CA-4).
  - `e2e/wrapped-loading-motion.spec.ts` y `e2e/api-error-feedback.spec.ts` (actualizadas para 100% offline: CA-1).
  - Todas las suites previas (`theme`, `i18n`, `header`, `hero`, `cover-deck`, `landing-story-footer`, `prompt-composer`, `session-playlist-reopen`, `glass-modal`, `playlist-header-summary`, `playlist-tracklist-attribution`) deben seguir pasando sin cambios ni regresiones.
- **Mocks / Fakes:**
  - `POST /playlists/generate` interceptado con `page.route`.
  - Portadas generadas localmente como `data:image/svg+xml;charset=utf-8,...`.
  - `window.Audio` reemplazado por `OfflineAudio` (`e2e/support/audio.ts`).
  - Guardia `installOfflineGuard(page)` abortando y fallando ante cualquier solicitud HTTP(S) fuera de `localhost`/`127.0.0.1`.
  - **Cero llamadas reales** a `feltlist-agent`, Deezer, iTunes o Gemini.
