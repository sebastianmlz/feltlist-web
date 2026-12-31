# Design — 011-api-error-feedback

## Contexto y decisiones de diseño

- **Reutilización directa del cliente HTTP y de `PlaylistProvider` existentes:**
  - `src/lib/api/errors.ts` (construido en `003-api-client`) ya clasifica los 9 `BackendErrorCode` del contrato `openapi/openapi.json` y los 4 `ClientErrorCode` (`NETWORK_ERROR`, `ABORTED`, `INVALID_RESPONSE`, `UNKNOWN_ERROR`), determina `retryable` y parsea la cabecera `Retry-After` (tanto en segundos enteros como en formato HTTP-date) a `error.retryAfterSeconds` cuando `code === "RATE_LIMITED"`.
  - `PlaylistProvider` (`src/components/playlist/playlist-provider.tsx`) ya expone `status`, `error: FeltlistApiError | null`, `generate()` y `clearError()`, y descarta `ABORTED` sin marcar `status: "error"`. Por ello **no necesita cambios** en esta feature.
- **Separación limpia en dos módulos nuevos dentro de `src/components/playlist/`:**
  1. `src/components/playlist/api-error-feedback.ts` — lógica pura y hook cliente:
     - `getApiErrorFeedback(error)`: traduce cualquier `FeltlistApiError` en una descriptor tipado `{ code, messageKey, tone, canRetry, retryAfterSeconds }` (o `null` para `ABORTED`).
     - `useRetryCountdown(error, tickMs?)`: gestiona la cuenta regresiva segundo a segundo en `RATE_LIMITED` cuando `retryAfterSeconds > 0`, devolviendo `{ remainingSeconds, isActive, isReady }`.
  2. `src/components/playlist/api-error-banner.tsx` — componente cliente `ApiErrorBanner` que presenta el mensaje localizado, la cuenta regresiva tabular y el botón opcional de reintento con semántica accesible.
  3. `src/components/playlist/prompt-composer.tsx` — integra `useRetryCountdown(error)` y `ApiErrorBanner`, bloqueando envíos mientras `retryCountdown.isActive === true` y preservando/limpiando el error según el caso.
- **Semántica ARIA de alerta + cuenta regresiva sin spam a lectores de pantalla:**
  - `ApiErrorBanner` expone un único contenedor `role="alert"` (`aria-atomic="false"`, `data-error-code={error.code}`) para mantener compatibilidad estricta con `getByRole("alert")` en pruebas y anunciar el error una sola vez al aparecer.
  - El texto de la cuenta regresiva que cambia cada segundo se renderiza con `font-mono tabular-nums`, `aria-live="off"` y `data-retry-countdown={String(remainingSeconds)}`, evitando que lectores de pantalla interrumpan al usuario en cada tick.
  - Cuando `remainingSeconds` llega a `0` (`countdownReady === true`), el banner muestra el texto `composer.errors.retryReady` y habilita la acción de reintento.
- **Comportamiento al editar durante una cuenta regresiva `429` activa:**
  - El rate limit del backend (`RATE_LIMITED`) es por IP, no por contenido del prompt.
  - Si el usuario edita el `<textarea>` o elige un chip mientras `retryCountdown.isActive` (`remainingSeconds > 0`), el `<textarea>` permanece editable para ajustar el prompt cómodamente, pero `editPrompt` **no** llama a `clearError()` hasta que `remainingSeconds === 0`, evitando borrar la cuenta regresiva o permitir un envío condenado a otro `429`.
  - Para todos los demás errores —y para `RATE_LIMITED` una vez que `remainingSeconds === 0` o cuando `retryAfterSeconds` es `null`/`0`— editar el prompt, elegir un chip o reintentar limpia el error de inmediato (`clearError()`).
- **Contexto heredado de Engram y features `001`–`010` (para el Implementador):**
  - **React 19 + ESLint 10 (`react-hooks/set-state-in-effect`):** NO llamar `setState` síncrono dentro del cuerpo de `useEffect` (falla `pnpm lint`). En `useRetryCountdown(error, tickMs)`, seguir exactamente el patrón ya probado en `src/components/playlist/loading-progress.ts`: rastrear la referencia previa de `error` en estado (`const [trackedError, setTrackedError] = useState(error);`) y reiniciar `remainingSeconds` durante el render cuando `trackedError !== error`, reservando `useEffect` únicamente para `window.setInterval` (donde `setRemainingSeconds` se invoca dentro del callback del intervalo).
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Si el banner de error o el botón de reintento usan un color de borde distinto a `--border` (p. ej. coral o ámbar), aplicar el modificador `!` (p. ej. `border-felt-coral/40!` o `border-felt-amber/40!`).
  - **Regla de `locale.test.ts`:** `src/lib/i18n/locale.test.ts` valida todas las claves hoja contra `EXPECTED_KEYS` y también comprueba ausencia de jerga técnica (`/\b(llm|llms|api|apis|openapi|json|http|https|webgl|endpoint|endpoints|pipeline|pipelines)\b/i`). Ningún texto visible en `composer.errors.*` debe contener esas palabras.
  - **CORS en mocks Playwright (`Retry-After`):** en `e2e/api-error-feedback.spec.ts`, las respuestas `429` mockeadas vía `page.route` deben incluir `"Access-Control-Expose-Headers": "X-Request-Id, Retry-After"` junto a `"Retry-After": "<segundos>"` para que `response.headers.get("Retry-After")` sea legible desde el cliente `fetch`.
  - **Actualización esperada en tests existentes de `#9`:** `src/components/playlist/prompt-composer.test.tsx` y `e2e/prompt-composer.spec.ts` tenían una prueba para `503 LLM_UNAVAILABLE` que antes comprobaba `composer.submitFallbackError` (respaldo temporal hasta `#11`). Al activar los mensajes diferenciados por `error.code`, esa aserción pasa a esperar `composer.errors.llmUnavailable`.
  - **Invariante above-the-fold (`1280×800`) y cero overflow horizontal (`320px`):** en `idle` (`error === null`), `ApiErrorBanner` retorna `null` y no añade margen ni altura. Con error visible, el banner debe envolver texto limpiamente (`wrap-anywhere` / `min-w-0`) sin expandir `scrollWidth` en `320×568`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, códigos de error, semántica ARIA, atributos de datos estables (`data-error-code`, `data-retry-countdown`), copia bilingüe y reglas de estado.
  - Quedan a criterio del Implementador la estética visual de `ApiErrorBanner` (ícono por severidad, superficie sutil con borde hairline calibrada para Dark y Light mode, transición discreta de entrada con `motion/react` respetando `prefers-reduced-motion`, diseño de la píldora/contador y del botón **Try again**) dentro de `DESIGN.md` y contraste WCAG AA (`>= 4.5:1`).

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade `composer.errors.*` en `en` y `es` (conservando `composer.submitFallbackError`).
  - `src/lib/i18n/locale.test.ts` — añade las nuevas claves `composer.errors.*` a `EXPECTED_KEYS` y verifica paridad, interpolación y ausencia de jerga técnica.
  - `src/components/playlist/api-error-feedback.ts` — `getApiErrorFeedback`, `RETRY_COUNTDOWN_TICK_MS` y `useRetryCountdown`.
  - `src/components/playlist/api-error-feedback.test.ts` — pruebas unitarias del mapeo exhaustivo de códigos y del hook de cuenta regresiva con timers falsos.
  - `src/components/playlist/api-error-banner.tsx` — componente `ApiErrorBanner`.
  - `src/components/playlist/api-error-banner.test.tsx` — pruebas de componente para todos los códigos, cuenta regresiva, accesibilidad y reintento.
  - `src/components/playlist/prompt-composer.tsx` — integra `useRetryCountdown` y `ApiErrorBanner`, bloquea envío en cooldown `429` y limpia errores al editar/reintentar.
  - `src/components/playlist/prompt-composer.test.tsx` — actualiza la aserción de `LLM_UNAVAILABLE` y añade cobertura de códigos, `429` countdown, bloqueo de envío, edición durante cooldown y cambio de idioma en vivo.
  - `e2e/prompt-composer.spec.ts` — actualiza la aserción de `503 LLM_UNAVAILABLE` al mensaje diferenciado.
  - `e2e/api-error-feedback.spec.ts` — nueva suite E2E offline en Playwright con `page.route`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido dentro de `en.composer`:
errors: {
  validationError:
    "Your prompt needs a small tweak before we can match tracks. Check the length and wording, then try again.",
  insufficientTracks:
    "We could not find enough matching tracks for that prompt. Try broadening the mood, genre, or constraints.",
  rateLimited:
    "Too many playlist requests right now. Please wait a moment before trying again.",
  llmQuotaExceeded:
    "Our playlist generator has reached its temporary usage limit. Please check back a bit later.",
  llmUnavailable:
    "The playlist generator is temporarily unavailable. Your prompt is safe — please try again in a moment.",
  catalogUnavailable:
    "The music catalog is temporarily unavailable. Please try again in a moment.",
  requestTimeout:
    "That took longer than expected to build. Please try again — shortening or simplifying your prompt can help.",
  notFound:
    "We could not reach the playlist service right now. Please try again shortly.",
  internalError:
    "Something went wrong on our side while building your playlist. Please try again in a moment.",
  networkError:
    "Could not connect to the service. Check your internet connection and try again.",
  invalidResponse:
    "We received an unexpected reply while building your playlist. Please try again.",
  retryAction: "Try again",
  retryCountdown: "Try again in {seconds}s",
  retryReady: "You can try again now.",
},

// Añadido dentro de `es.composer`:
errors: {
  validationError:
    "Tu prompt necesita un pequeño ajuste antes de buscar canciones. Revisa la longitud o el texto e inténtalo de nuevo.",
  insufficientTracks:
    "No encontramos suficientes canciones para ese prompt. Prueba ampliar el estilo, el estado de ánimo o las restricciones.",
  rateLimited:
    "Hay demasiadas solicitudes en este momento. Espera un momento antes de intentarlo de nuevo.",
  llmQuotaExceeded:
    "El generador de playlists alcanzó su límite temporal de uso. Vuelve a intentarlo más tarde.",
  llmUnavailable:
    "El generador de playlists no está disponible temporalmente. Tu prompt sigue intacto; inténtalo en un momento.",
  catalogUnavailable:
    "El catálogo musical no está disponible temporalmente. Inténtalo de nuevo en un momento.",
  requestTimeout:
    "La generación tardó más de lo esperado. Inténtalo de nuevo o prueba con una descripción un poco más breve.",
  notFound:
    "No pudimos encontrar el servicio de playlists en este momento. Inténtalo nuevamente en breve.",
  internalError:
    "Ocurrió un problema inesperado al armar tu playlist. Inténtalo de nuevo en un momento.",
  networkError:
    "No pudimos conectarnos con el servicio. Revisa tu conexión a internet e inténtalo de nuevo.",
  invalidResponse:
    "Recibimos una respuesta inesperada al armar tu playlist. Inténtalo de nuevo.",
  retryAction: "Intentar de nuevo",
  retryCountdown: "Intenta de nuevo en {seconds}s",
  retryReady: "Ya puedes intentarlo de nuevo.",
},
```

- **Firmas exportadas:**

```ts
// src/components/playlist/api-error-feedback.ts
import type { ApiErrorCode, FeltlistApiError } from "@/lib/api";
import type { TranslationKey } from "@/lib/i18n";

export const RETRY_COUNTDOWN_TICK_MS = 1000;

export type ApiErrorTone = "warning" | "error";

export interface ApiErrorFeedback {
  readonly code: Exclude<ApiErrorCode, "ABORTED">;
  readonly messageKey: TranslationKey;
  readonly tone: ApiErrorTone;
  readonly canRetry: boolean;
  readonly retryAfterSeconds: number | null;
}

export interface RetryCountdownState {
  remainingSeconds: number;
  isActive: boolean;
  isReady: boolean;
}

export function getApiErrorFeedback(error: FeltlistApiError): ApiErrorFeedback | null;

export function useRetryCountdown(
  error: FeltlistApiError | null,
  tickMs?: number,
): RetryCountdownState;
```

```tsx
// src/components/playlist/api-error-banner.tsx
import type { FeltlistApiError } from "@/lib/api";

export interface ApiErrorBannerProps {
  error: FeltlistApiError | null;
  remainingSeconds?: number;
  countdownReady?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function ApiErrorBanner(props: ApiErrorBannerProps): React.JSX.Element | null;
```

- **Tabla de mapeo de códigos de error (`getApiErrorFeedback`):**

| `ApiErrorCode` | `messageKey` | `tone` | `canRetry` | Cuenta regresiva |
| --- | --- | --- | :-: | --- |
| `VALIDATION_ERROR` | `composer.errors.validationError` | `"warning"` | `false` | No |
| `INSUFFICIENT_TRACKS` | `composer.errors.insufficientTracks` | `"warning"` | `false` | No |
| `RATE_LIMITED` | `composer.errors.rateLimited` | `"warning"` | `true` | Sí si `retryAfterSeconds > 0` |
| `LLM_QUOTA_EXCEEDED` | `composer.errors.llmQuotaExceeded` | `"warning"` | `false` | No |
| `LLM_UNAVAILABLE` | `composer.errors.llmUnavailable` | `"error"` | `true` | No |
| `CATALOG_UNAVAILABLE` | `composer.errors.catalogUnavailable` | `"error"` | `true` | No |
| `REQUEST_TIMEOUT` | `composer.errors.requestTimeout` | `"error"` | `true` | No |
| `NOT_FOUND` | `composer.errors.notFound` | `"error"` | `false` | No |
| `INTERNAL_ERROR` | `composer.errors.internalError` | `"error"` | `true` | No |
| `NETWORK_ERROR` | `composer.errors.networkError` | `"error"` | `true` | No |
| `INVALID_RESPONSE` | `composer.errors.invalidResponse` | `"error"` | `false` | No |
| `UNKNOWN_ERROR` | `composer.submitFallbackError` | `"error"` | `true` | No |
| `ABORTED` | retorna `null` | — | — | No |

- **Estados obligatorios:**
  - `idle`: `error === null`, `ApiErrorBanner` retorna `null`, sin temporizadores activos, botón **Generate** habilitado.
  - `loading`: `status === "loading"`, `error === null`, banner desmontado, comportamiento intacto de `010-wrapped-loading-motion`.
  - `error` (sin cooldown activo): `ApiErrorBanner` visible con `role="alert"`, `data-error-code`, mensaje localizado distinto y botón **Try again** si `canRetry === true`; prompt preservado; editar, elegir chip o reintentar limpia el error.
  - `error` (`RATE_LIMITED` con `Retry-After > 0`): `ApiErrorBanner` visible con `data-error-code="RATE_LIMITED"` y contador vivo `data-retry-countdown="<n>"` (`aria-live="off"`, `tabular-nums`); **Generate**, **Try again** y `Enter` bloqueados mientras `remainingSeconds > 0`; `<textarea>` editable sin borrar el cooldown; al llegar a `0`, se muestra `retryReady` y se rehabilitan envío y reintento.
  - `success` (`complete` / `partial`): banner desmontado, `role="status"` anuncia `readySummary`.
  - No aplica estado `playing` ni `empty` de tracklist en esta feature (Phase 4).

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-2:** agrega todas las claves `composer.errors.*` a `EXPECTED_KEYS`, verifica paridad no vacía `en`/`es`, que cada código de backend tenga un mensaje único distinto de los demás, interpolación de `composer.errors.retryCountdown` (`{ seconds: 12 }`) y cumplimiento de `TECHNICAL_JARGON_PATTERN`.
  - `src/components/playlist/api-error-feedback.test.ts`:
    - **CA-1:** verifica `getApiErrorFeedback` exhaustivamente para los 9 `BACKEND_ERROR_CODES` y los 4 `ClientErrorCode` (incluyendo `ABORTED` → `null`), comprobando unicidad de `messageKey` por código de backend, `tone` y `canRetry`.
    - **CA-2:** con `vi.useFakeTimers()`, verifica `useRetryCountdown` en `RATE_LIMITED` con `retryAfterSeconds: 3` (`3 → 2 → 1 → 0`, `isActive` pasa de `true` a `false` y `isReady` pasa a `true`), que no crea timers cuando `error === null`, `LLM_QUOTA_EXCEEDED`, `retryAfterSeconds: null` o `0`, que se reinicia ante una nueva instancia de `FeltlistApiError`, y que limpia el intervalo al desmontarse.
  - `src/components/playlist/api-error-banner.test.tsx`:
    - **CA-1 / CA-2 / CA-4:** verifica que `error === null` y `ABORTED` no renderizan nada; renderizado con `role="alert"` y `data-error-code` para cada código en `en` y `es`; visibilidad y atributos `aria-live="off"` + `data-retry-countdown` durante cuenta regresiva; botón **Try again** presente solo en errores `canRetry`, deshabilitado mientras `remainingSeconds > 0` y operativo al llegar a `0` mostrando `retryReady`; respeto a `prefers-reduced-motion: reduce`.
  - `src/components/playlist/prompt-composer.test.tsx`:
    - **CA-1 / CA-2 / CA-3 / CA-4:** actualiza la prueba existente de `503 LLM_UNAVAILABLE` al mensaje diferenciado; añade pruebas cubriendo:
      - Mensajes distintos por código (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `LLM_QUOTA_EXCEEDED`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, `NETWORK_ERROR`) en `en` y `es`, preservando el prompt y limpiando el banner al editar, elegir un chip o reintentar.
      - Flujo `429 RATE_LIMITED` con `retryAfterSeconds: 3` usando `vi.useFakeTimers()`: cuenta regresiva `3 → 2 → 1 → 0`, `GlassActionButton`, **Try again** y `Enter` bloqueados mientras `remainingSeconds > 0`, posibilidad de editar el `<textarea>` durante la espera sin cancelar el cooldown, cambio de idioma `en` ↔ `es` en vivo sin reiniciar el contador, y reenvío exitoso en cuanto llega a `0`.
      - `429 LLM_QUOTA_EXCEEDED` y `429 RATE_LIMITED` sin `Retry-After` sin bloqueo de envío ni cuenta regresiva.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/api-error-feedback.spec.ts`:
    - **CA-1:** intercepta `POST /playlists/generate` vía `page.route` devolviendo respuestas mockeadas para `400 VALIDATION_ERROR`, `422 INSUFFICIENT_TRACKS`, `429 LLM_QUOTA_EXCEEDED`, `503 LLM_UNAVAILABLE`, `503 CATALOG_UNAVAILABLE`, `504 REQUEST_TIMEOUT` y fallo de red (`route.abort("failed")`), verificando mensajes distintos en `role="alert"` en `en` y `es`, y que cambiar de idioma traduce el banner al instante.
    - **CA-2:** intercepta `429 RATE_LIMITED` con `Retry-After: 3` y `Access-Control-Expose-Headers: X-Request-Id, Retry-After`; verifica que la cuenta regresiva desciende segundo a segundo, que pulsar **Generate** o `Enter` durante la espera no dispara llamadas adicionales, y que al llegar a `0` se rehabilita el envío y un reintento devuelve `200 OK` limpiando el banner.
    - **CA-3:** verifica preservación íntegra del prompt tras cada fallo, limpieza inmediata del banner al editar o reintentar en errores normales, y edición del prompt durante cooldown `429` sin perder la cuenta regresiva.
    - **CA-4:** verifica Dark/Light mode, `reducedMotion: "reduce"`, desktop (`1280×800`) y mobile (`375×812`, `320×568`) sin overflow horizontal ni warnings de hidratación.
  - **Regresión (`CA-5`):** `e2e/prompt-composer.spec.ts` (actualizado para `LLM_UNAVAILABLE`), `e2e/wrapped-loading-motion.spec.ts`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts` y `e2e/theme.spec.ts` en verde.
- **Mocks / Fakes:**
  - Vitest: `FeltlistApiError` construidos directamente, cliente mock inyectado en `<PlaylistProvider client={mockClient}>` y `vi.useFakeTimers()`.
  - Playwright: `page.route("**/playlists/generate", ...)` devolviendo `ErrorEnvelopeDto` conformes a `openapi/openapi.json` (con `CORS_HEADERS` incluyendo `Access-Control-Expose-Headers: X-Request-Id, Retry-After`) o `route.abort("failed")`. Nunca llamadas reales a `feltlist-agent`, Deezer o iTunes.
