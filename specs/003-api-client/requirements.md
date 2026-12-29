# Requirements — 003-api-client

## Objetivo

Proveer un cliente HTTP tipado para `feltlist-agent` (`POST /playlists/generate` y `GET /health`) apoyado en los tipos generados en `src/lib/api/schema.d.ts`, junto con un mapeador unificado de errores que traduzca cada `error.code` del backend, encabezados `Retry-After`, fallos de red y cancelaciones (`AbortSignal`) en un error tipado y predecible para la interfaz.

## Alcance

- **Incluye:**
  - Alias de tipos públicos en `src/lib/api/types.ts` derivados directamente de `src/lib/api/schema.d.ts` (sin editar `schema.d.ts` a mano) para requests, responses (`GeneratePlaylistResponse`, `HealthResponse`, `PlaylistTrack`, `PlaylistFulfillment`, `PlaylistAttribution`, etc.) y errores (`BackendErrorCode`, `ApiErrorCode`).
  - Mapeador unificado de errores y clase `FeltlistApiError` (con type guard `isFeltlistApiError`) en `src/lib/api/errors.ts` que cubre todos los códigos documentados en `openapi/openapi.json` (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED`, `LLM_QUOTA_EXCEEDED`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, `NOT_FOUND`, `INTERNAL_ERROR`) y los fallos de cliente (`NETWORK_ERROR`, `ABORTED`, `INVALID_RESPONSE`, `UNKNOWN_ERROR`).
  - Parseo de `Retry-After` en respuestas `429` (tanto segundos enteros como fecha HTTP RFC 9110) expuesto como `retryAfterSeconds: number | null`.
  - Cliente HTTP tipado en `src/lib/api/client.ts` (`createApiClient`, `generatePlaylist`, `getHealth`) configurado mediante `NEXT_PUBLIC_API_URL` (con normalización de trailing slash y fallback a `http://localhost:3001`), propagación de `X-Request-Id` y soporte de cancelación vía `AbortSignal`.
  - Barrel público `src/lib/api/index.ts` y pruebas unitarias 100% offline en Vitest cubriendo respuestas válidas, todos los códigos de estado, encabezados (`X-Request-Id`, `Retry-After`) y cancelación.
- **No incluye (para después):**
  - Interfaz visual del compositor de prompts (Issue `#9`, `009-prompt-composer`) ni banners/contadores regresivos de error localizados en `en`/`es` (Issue `#11`, `011-api-error-feedback`); esta feature solo entrega el contrato de datos y el objeto de error estructurado.
  - Estado de sesión de la última playlist generada, modal Liquid Glass o reproducción de previews de 30 s (Issues `#10`, `#12`–`#15`).
  - Reintentos automáticos en el cliente: los reintentos deben ser explícitos por el usuario (o tras vencer `Retry-After`) para cuidar la cuota gratuita de Gemini.
  - Modificaciones a `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `package.json` o `src/app/`.

## Criterios de aceptación

- **CA-1 (Respuestas válidas tipadas según `schema.d.ts`):** Dado que `feltlist-agent` responde `200 OK` en `POST /playlists/generate` o `GET /health`, cuando se invoca `generatePlaylist({ prompt })` o `getHealth()`, entonces el cliente envía la petición a la base URL resuelta desde `NEXT_PUBLIC_API_URL` (sin doble slash) y devuelve el payload fuertemente tipado coincidente con `GeneratePlaylistResponseDto` / `HealthResponseDto` (preservando `fulfillment`, `constraintsApplied`, `attribution`, `metrics` y `tracks`).
- **CA-2 (Mapeo unificado de errores y `Retry-After` en `429`):** Dado que `feltlist-agent` responde con error (`400`, `422`, `429`, `500`, `503`, `504`) o ocurre un fallo de red/cancelación/JSON inválido, cuando el cliente procesa la respuesta o excepción, entonces lanza un `FeltlistApiError` predecible con `code`, `status`, `message`, `requestId`, `details`, `retryAfterSeconds` y `retryable`; en particular, en `429` con `RATE_LIMITED` y encabezado `Retry-After` expone `retryAfterSeconds` como número no negativo, mientras que en `429` con `LLM_QUOTA_EXCEEDED` sin `Retry-After` expone `retryAfterSeconds: null`.
- **CA-3 (Propagación de `X-Request-Id` y cancelación con `AbortSignal`):** Dado una llamada al cliente con o sin `requestId` explícito y con un `AbortSignal` opcional, cuando se ejecuta la petición, entonces se envía el encabezado `X-Request-Id` (el provisto por el llamador o un UUID generado automáticamente), se conserva el `X-Request-Id` devuelto en respuestas de error, y al abortar el `AbortSignal` (antes o durante la petición) la promesa rechaza con `FeltlistApiError` de código `ABORTED` y `retryable: false`.
- **CA-4 (Pruebas unitarias 100% offline):** Dado el suite de Vitest en `src/lib/api/`, cuando se ejecuta `pnpm test`, entonces todas las rutas de éxito, los códigos de error documentados, respuestas no-JSON, `Retry-After` (segundos, fecha HTTP e inválido), propagación de `X-Request-Id` y cancelación por `AbortSignal` se verifican sin realizar ninguna llamada real a red.

## Casos límite y errores

- **`NEXT_PUBLIC_API_URL` con barra final o ausente:** `"https://api.feltlist.dev/"` o `"https://api.feltlist.dev///"` se normaliza a `"https://api.feltlist.dev"` para evitar URLs como `//playlists/generate`; si `NEXT_PUBLIC_API_URL` está vacío o indefinido, usa `"http://localhost:3001"` (alineado con `.env.example`).
- **`429` con `RATE_LIMITED` vs `LLM_QUOTA_EXCEEDED`:** ambos devuelven HTTP `429`, pero `RATE_LIMITED` incluye `Retry-After` (`retryable: true`) y `LLM_QUOTA_EXCEEDED` no incluye `Retry-After` (`retryAfterSeconds: null`, `retryable: false`).
- **Formatos de `Retry-After`:** soportar segundos enteros (`"60"`, `"0"`), fechas HTTP futuras (convertidas a segundos redondeando hacia arriba), fechas pasadas (clamped a `0`) y valores malformados o ausentes (`null`).
- **Respuestas de error no-JSON o envelope incompleto** (p. ej. página HTML `502`/`503`/`504` de un reverse proxy o cuerpo vacío): no lanzar `SyntaxError`; devolver un `FeltlistApiError` con `status` preservado, `code` derivado del status HTTP conocido (`400`, `404`, `422`, `429`, `500`, `504`) o `UNKNOWN_ERROR` para otros códigos, y `requestId` leído del header `X-Request-Id` o del ID enviado.
- **Respuesta `200 OK` con cuerpo corrupto o no-JSON:** lanzar `FeltlistApiError` con `code: "INVALID_RESPONSE"`, `status: 200`, `retryable: false`.
- **Fallo de red (`TypeError: Failed to fetch` / offline):** lanzar `FeltlistApiError` con `code: "NETWORK_ERROR"`, `status: null`, `retryable: true`.
- **Cancelación previa o en vuelo (`AbortController.abort()`):** tanto si `signal.aborted` ya es `true` como si `fetch` rechaza con `AbortError`, lanzar `FeltlistApiError` con `code: "ABORTED"`, `status: null`, `retryable: false`.
- **UI, i18n, temas y atribución:** esta feature es una librería headless en `src/lib/api/`; no renderiza UI ni textos de usuario finales. Preserva íntegros `attribution` (Deezer / iTunes), `fulfillment` y `error.code` para que las features `#9`, `#11`, `#12`–`#15` los presenten en `en`/`es` y Dark/Light mode.
