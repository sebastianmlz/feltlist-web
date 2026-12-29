# Design — 003-api-client

## Contexto y decisiones de diseño

- **Fuente única de tipos (`src/lib/api/schema.d.ts`):** `AGENTS.md` prohíbe editar `schema.d.ts` manualmente. `src/lib/api/types.ts` deriva todos los tipos de dominio (`GeneratePlaylistRequest`, `GeneratePlaylistResponse`, `HealthResponse`, `BackendErrorCode`, `ErrorDetail`, `ErrorEnvelope`, etc.) indexando `components["schemas"]` de `./schema`, garantizando que cualquier cambio futuro vía `pnpm openapi:sync && pnpm openapi:types` sea detectado inmediatamente por `pnpm typecheck`.
- **Error tipado lanzable (`FeltlistApiError extends Error`):** el cliente devuelve directamente los payloads tipados en caso de éxito (`Promise<GeneratePlaylistResponse>`, `Promise<HealthResponse>`) y lanza `FeltlistApiError` en cualquier error HTTP, de red, de cancelación o de parseo. Esto cumple literalmente el criterio del issue ("Valid responses return strongly typed playlist payloads matching `schema.d.ts`") y ofrece un contrato ergonomico para hooks/componentes en `#9` y `#11` mediante `isFeltlistApiError(err)`.
- **Cobertura completa de `error.code`:** además de los 7 códigos mencionados explícitamente en el issue (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED`, `LLM_QUOTA_EXCEEDED`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`), `schema.d.ts` define `NOT_FOUND` y `INTERNAL_ERROR`. El mapeador soporta los 9 códigos de backend más 4 códigos sintéticos de cliente (`NETWORK_ERROR`, `ABORTED`, `INVALID_RESPONSE`, `UNKNOWN_ERROR`), dejando `ApiErrorCode` como unión discriminable exhaustiva.
- **Inyección de dependencias para tests 100% offline:** `createApiClient({ baseUrl?, fetch? })` permite inyectar un `fetch` mockeado y una `baseUrl` explícita sin depender de red ni mutar `globalThis.fetch` cuando no hace falta. Cuando `baseUrl` no se pasa en `config`, `resolveApiBaseUrl()` lee `process.env.NEXT_PUBLIC_API_URL` en tiempo de llamada (con fallback a `"http://localhost:3001"` y eliminando barras finales) para que los tests y entornos Next.js cliente/servidor se comporten de forma predecible.
- **Trazabilidad con `X-Request-Id`:** según `openapi/openapi.json`, `X-Request-Id` acepta 1–128 caracteres con patrón `[\w.:-]+` y el backend lo devuelve en el header `X-Request-Id` y en `error.requestId`. El cliente envía `options?.requestId` si se provee (no vacío) o genera un UUID con `crypto.randomUUID()` (con fallback seguro compatible con `[\w.:-]+`). En errores, prioriza `error.requestId` del JSON, luego el header `X-Request-Id` de la respuesta y por último el `requestId` enviado.
- **Parseo robusto de `Retry-After`:** en respuestas `429` (o código `RATE_LIMITED`), `parseRetryAfter(headerValue, nowMs)` soporta segundos enteros (`"60"`) y fechas HTTP RFC 9110, normalizando fechas pasadas a `0` y devolviendo `null` ante valores ausentes o inválidos. En `429 LLM_QUOTA_EXCEEDED` sin `Retry-After`, `retryAfterSeconds` queda en `null`.
- **Sin dependencias externas adicionales:** utiliza `fetch` nativo (Web Fetch API disponible en Node >= 22 y navegadores modernos) sin añadir `axios` ni otras librerías.
- **Sin microgestión visual ni UI:** esta feature no contiene componentes React ni estilos; los estados visuales (`idle`, `loading`, `empty`, `partial`, `error`, `playing`), i18n `en`/`es`, Dark/Light y atribución Deezer/iTunes se implementan en features posteriores consumiendo los tipos y errores aquí definidos.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/api/types.ts` — alias tipados derivados de `src/lib/api/schema.d.ts`, `ClientErrorCode`, `ApiErrorCode`, `ApiRequestOptions`, `ApiClientConfig`.
  - `src/lib/api/errors.ts` — `BACKEND_ERROR_CODES`, `isBackendErrorCode`, `isRetryableErrorCode`, `parseRetryAfter`, `FeltlistApiError`, `isFeltlistApiError`, `mapHttpErrorResponse`, `mapFetchError`.
  - `src/lib/api/client.ts` — `DEFAULT_API_BASE_URL`, `resolveApiBaseUrl`, `createRequestId`, `createApiClient`, instancia por defecto `apiClient`, y helpers `generatePlaylist`, `getHealth`.
  - `src/lib/api/index.ts` — barrel export de la API pública de `src/lib/api/`.

- **Firmas exportadas:**

```ts
// src/lib/api/types.ts
import type { components } from "./schema";

export type HealthResponse = components["schemas"]["HealthResponseDto"];
export type GeneratePlaylistRequest = components["schemas"]["GeneratePlaylistRequestDto"];
export type GeneratePlaylistResponse = components["schemas"]["GeneratePlaylistResponseDto"];
export type PlaylistTrack = components["schemas"]["PlaylistTrackDto"];
export type PlaylistFulfillment = components["schemas"]["PlaylistFulfillmentDto"];
export type PlaylistConstraintsApplied = components["schemas"]["PlaylistConstraintsAppliedDto"];
export type PlaylistAttribution = components["schemas"]["PlaylistAttributionDto"];
export type DeezerAttribution = components["schemas"]["DeezerAttributionDto"];
export type ItunesAttribution = components["schemas"]["ItunesAttributionDto"];
export type PlaylistMetrics = components["schemas"]["PlaylistMetricsDto"];
export type ErrorDetail = components["schemas"]["ErrorDetailDto"];
export type ErrorEnvelope = components["schemas"]["ErrorEnvelopeDto"];
export type BackendErrorCode = ErrorDetail["code"];

export type ClientErrorCode =
  | "NETWORK_ERROR"
  | "ABORTED"
  | "INVALID_RESPONSE"
  | "UNKNOWN_ERROR";

export type ApiErrorCode = BackendErrorCode | ClientErrorCode;

export interface ApiRequestOptions {
  signal?: AbortSignal;
  requestId?: string;
}

export interface ApiClientConfig {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}
```

```ts
// src/lib/api/errors.ts
export const BACKEND_ERROR_CODES: readonly BackendErrorCode[];

export interface FeltlistApiErrorOptions {
  code: ApiErrorCode;
  message: string;
  status: number | null;
  requestId?: string | null;
  details?: ErrorDetail["details"];
  retryAfterSeconds?: number | null;
  retryable?: boolean;
  cause?: unknown;
}

export class FeltlistApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number | null;
  readonly requestId: string | null;
  readonly details?: ErrorDetail["details"];
  readonly retryAfterSeconds: number | null;
  readonly retryable: boolean;
  override readonly cause?: unknown;
  constructor(options: FeltlistApiErrorOptions);
}

export function isBackendErrorCode(value: unknown): value is BackendErrorCode;
export function isFeltlistApiError(error: unknown): error is FeltlistApiError;
export function isRetryableErrorCode(code: ApiErrorCode): boolean;
export function parseRetryAfter(headerValue: string | null, nowMs?: number): number | null;

export function mapHttpErrorResponse(input: {
  status: number;
  body: unknown;
  headers?: Headers;
  fallbackRequestId?: string | null;
  nowMs?: number;
}): FeltlistApiError;

export function mapFetchError(
  error: unknown,
  options?: { signal?: AbortSignal; requestId?: string | null },
): FeltlistApiError;
```

```ts
// src/lib/api/client.ts
export const DEFAULT_API_BASE_URL = "http://localhost:3001";

export interface FeltlistApiClient {
  generatePlaylist: (
    payload: GeneratePlaylistRequest,
    options?: ApiRequestOptions,
  ) => Promise<GeneratePlaylistResponse>;
  getHealth: (options?: ApiRequestOptions) => Promise<HealthResponse>;
}

export function resolveApiBaseUrl(override?: string): string;
export function createRequestId(): string;
export function createApiClient(config?: ApiClientConfig): FeltlistApiClient;

export const apiClient: FeltlistApiClient;
export const generatePlaylist: FeltlistApiClient["generatePlaylist"];
export const getHealth: FeltlistApiClient["getHealth"];
```

- **Tabla de códigos de error y política `retryable`:**

| `code` | HTTP típico | `retryAfterSeconds` | `retryable` | Uso previsto en UI (`#11`) |
| --- | :-: | :-: | :-: | --- |
| `VALIDATION_ERROR` | `400` | `null` | `false` | Corregir longitud/contenido del prompt |
| `NOT_FOUND` | `404` | `null` | `false` | Recurso/endpoint no encontrado |
| `INSUFFICIENT_TRACKS` | `422` | `null` | `false` | Ajustar prompt o relajar restricciones |
| `RATE_LIMITED` | `429` | `number \| null` (desde `Retry-After`) | `true` | Mostrar countdown en segundos y reintentar |
| `LLM_QUOTA_EXCEEDED` | `429` | `null` | `false` | Informar cuota agotada sin countdown |
| `INTERNAL_ERROR` | `500` | `null` | `true` | Error inesperado del servidor |
| `LLM_UNAVAILABLE` | `503` | `null` | `true` | Proveedor LLM temporalmente no disponible |
| `CATALOG_UNAVAILABLE` | `503` | `null` | `true` | Catálogo musical temporalmente no disponible |
| `REQUEST_TIMEOUT` | `504` | `null` | `true` | Tiempo de espera agotado; ofrecer reintento |
| `NETWORK_ERROR` | `null` | `null` | `true` | Sin conexión o fallo de red |
| `ABORTED` | `null` | `null` | `false` | Cancelación intencional del usuario/componente |
| `INVALID_RESPONSE` | `200` | `null` | `false` | Respuesta `200` malformada / no-JSON |
| `UNKNOWN_ERROR` | otro (p. ej. `502`) | `null` | `true` | Fallback seguro ante errores no catalogados |

- **Fallback por status HTTP cuando el cuerpo no es `ErrorEnvelopeDto` válido:**
  - `400` → `VALIDATION_ERROR`
  - `404` → `NOT_FOUND`
  - `422` → `INSUFFICIENT_TRACKS`
  - `429` → `RATE_LIMITED` (parseando `Retry-After` si existe)
  - `500` → `INTERNAL_ERROR`
  - `504` → `REQUEST_TIMEOUT`
  - Otros (p. ej. `502`, `503` HTML de proxy) → `UNKNOWN_ERROR`

## Pruebas

- **Unitarios (`src/lib/api/*.test.ts` — Vitest 100% offline):**
  - `src/lib/api/errors.test.ts`:
    - **CA-2 / CA-4:** `parseRetryAfter` con segundos enteros (`"60"`, `"0"`, con espacios), fechas HTTP futuras y pasadas (usando `nowMs` determinista), cadenas inválidas y `null`.
    - **CA-2 / CA-4:** `mapHttpErrorResponse` para todos los `error.code` documentados (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED` con `Retry-After`, `LLM_QUOTA_EXCEEDED` sin `Retry-After`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, `NOT_FOUND`, `INTERNAL_ERROR`), verificando `code`, `status`, `message`, `requestId`, `details`, `retryAfterSeconds`, `retryable` e `isFeltlistApiError`.
    - **CA-2 / CA-4:** `mapHttpErrorResponse` ante cuerpos no-JSON / envelope inválido (fallback por status HTTP y prioridad de `requestId`: JSON → header `X-Request-Id` → `fallbackRequestId`).
    - **CA-2 / CA-3 / CA-4:** `mapFetchError` para `AbortError` (`DOMException` y `signal.aborted === true`), `TypeError` de red (`NETWORK_ERROR`) y pass-through si ya es `FeltlistApiError`.
  - `src/lib/api/client.test.ts`:
    - **CA-1 / CA-4:** `resolveApiBaseUrl` con `NEXT_PUBLIC_API_URL` (con y sin trailing slashes), override explícito y fallback a `http://localhost:3001`.
    - **CA-1 / CA-3 / CA-4:** `generatePlaylist` (`POST /playlists/generate`) con respuesta `200 OK` (completa y parcial con `previewUrl: null` / `attribution.itunes`), verificando URL, método, headers (`Content-Type`, `Accept`, `X-Request-Id` provisto y autogenerado), body serializado y payload devuelto.
    - **CA-1 / CA-3 / CA-4:** `getHealth` (`GET /health`) con respuesta `200 OK` (`status`, `version`, `uptimeSec`) y header `X-Request-Id`.
    - **CA-2 / CA-4:** `generatePlaylist` ante cada código HTTP (`400`, `422`, `429 RATE_LIMITED` con `Retry-After`, `429 LLM_QUOTA_EXCEEDED` sin `Retry-After`, `500`, `503 LLM_UNAVAILABLE`, `503 CATALOG_UNAVAILABLE`, `504 REQUEST_TIMEOUT`, `502` HTML no-JSON) y `200` con JSON malformado (`INVALID_RESPONSE`).
    - **CA-3 / CA-4:** cancelación vía `AbortController` (tanto señal ya abortada como abortada en vuelo) verificando que se propaga `signal` a `fetch` y se rechaza con `FeltlistApiError` (`code: "ABORTED"`, `retryable: false`), además de error de red (`NETWORK_ERROR`, `retryable: true`).
- **E2E (`e2e/**/*.spec.ts`):**
  - No aplica un spec E2E nuevo en esta feature al ser un cliente puro sin UI; la suite E2E existente (`pnpm test:e2e`) debe seguir pasando sin regresiones.
- **Mocks / Fakes:**
  - Inyectar un mock `vi.fn<typeof fetch>()` en `createApiClient({ baseUrl, fetch })` devolviendo objetos `new Response(...)` reales del estándar Fetch.
  - Para probar `NEXT_PUBLIC_API_URL`, usar `vi.stubEnv("NEXT_PUBLIC_API_URL", ...)` y restaurar con `vi.unstubAllEnvs()` en `afterEach`.
  - Nunca realizar llamadas reales a `feltlist-agent`, Deezer o iTunes.
