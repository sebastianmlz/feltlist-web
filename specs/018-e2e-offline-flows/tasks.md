# Tasks — 018-e2e-offline-flows

- Issue: #18
- Rama: feat/018-e2e-offline-flows

## Tareas

- [x] **T1 — Add shared offline network guard and remove external cover URLs from existing E2E suites**
  - `cubre:` CA-1, CA-4
  - `archivos:` `e2e/support/offline.ts`, `e2e/wrapped-loading-motion.spec.ts`, `e2e/api-error-feedback.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: crea `e2e/support/offline.ts` con el guardia de red estricto (`installOfflineGuard`), helper de portadas SVG offline (`createOfflineCoverDataUri`), helpers CORS/JSON para `page.route` y validación de diagnósticos (`expectNoOfflineDiagnostics`); reemplaza las URLs externas `dzcdn.net` pendientes en `e2e/wrapped-loading-motion.spec.ts` y `e2e/api-error-feedback.spec.ts` para eliminar toda fuga de red externa y garantiza que las 78 pruebas E2E existentes pasen 100% offline.

- [x] **T2 — Add integrated offline MVP E2E suite covering happy path, error recovery, audio preview, and toggles**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `e2e/mvp-offline-flows.spec.ts`, `e2e/support/audio.ts`
  - `complejidad:` media
  - Qué cambia y por qué: agrega `e2e/mvp-offline-flows.spec.ts` usando `installOfflineGuard` y `mockPreviewAudio` para validar de extremo a extremo (1) el recorrido feliz completo (chip → `loading` → modal Glass → collage/restricciones/tracklist → preview de 30 s sincronizado con mini-reproductor saltando `previewUrl: null` → atribución Deezer + literal `"provided courtesy of iTunes"` → cierre deteniendo audio → reapertura antes y después de recargar con 0 llamadas extra), (2) el flujo encadenado de errores y bordes (`422`, `429` con countdown `Retry-After`, `504`, `partial`, `previewUrl: null`, toggles `EN`/`ES` y Dark/Light) y (3) responsive (`1280×800`, `375×812`, `320×568`) con `prefers-reduced-motion: reduce`, todo afirmado por comportamiento y roles ARIA con cero peticiones externas.
