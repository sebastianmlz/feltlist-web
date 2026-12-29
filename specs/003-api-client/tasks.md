# Tasks — 003-api-client

- Issue: #3
- Rama: feat/003-api-client

## Tareas

- [x] **T1 — Define typed API aliases and unified error mapper**
  - `cubre:` CA-2, CA-4
  - `archivos:` `src/lib/api/types.ts`, `src/lib/api/errors.ts`, `src/lib/api/errors.test.ts`
  - `complejidad:` media
  - Qué cambia y por qué: expone los alias tipados derivados de `src/lib/api/schema.d.ts` (sin editar `schema.d.ts`), implementa `FeltlistApiError`, `isFeltlistApiError`, `parseRetryAfter` (segundos y fecha HTTP), `isRetryableErrorCode`, `mapHttpErrorResponse` (todos los `error.code` documentados + fallbacks no-JSON) y `mapFetchError` (red y `AbortError`), junto con pruebas unitarias offline completas.

- [ ] **T2 — Implement typed `feltlist-agent` HTTP client with `X-Request-Id` and `AbortSignal`**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/lib/api/client.ts`, `src/lib/api/index.ts`, `src/lib/api/client.test.ts`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `resolveApiBaseUrl` (`NEXT_PUBLIC_API_URL` con normalización y fallback), `createRequestId`, `createApiClient` (con `baseUrl` y `fetch` inyectables), `generatePlaylist` (`POST /playlists/generate`), `getHealth` (`GET /health`), propagación de `X-Request-Id`, cancelación vía `AbortSignal`, manejo de `200` no-JSON (`INVALID_RESPONSE`), barrel `src/lib/api/index.ts` y pruebas unitarias 100% offline cubriendo todos los status codes, headers y cancelación.
