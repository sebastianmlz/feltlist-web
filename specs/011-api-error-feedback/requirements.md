# Requirements — 011-api-error-feedback

## Objetivo

Mostrar feedback inline claro, humano y bilingüe (`en` / `es`) junto al compositor cada vez que falla `POST /playlists/generate`, distinguiendo todos los códigos de error del contrato OpenAPI y errores de red, mostrando una cuenta regresiva en vivo segundo a segundo cuando el servidor responde `429 RATE_LIMITED` con cabecera `Retry-After` (deshabilitando temporalmente el envío hasta llegar a cero), y conservando siempre intacto el prompt del usuario para editar y reintentar sin fricción.

## Alcance

- **Incluye:**
  - Copias localizadas (`en` por defecto y `es`), claras y libres de jerga técnica en `src/lib/i18n/dictionaries.ts` bajo `composer.errors.*` para cada `BackendErrorCode` del contrato OpenAPI (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED`, `LLM_QUOTA_EXCEEDED`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, `NOT_FOUND`, `INTERNAL_ERROR`) y errores de cliente (`NETWORK_ERROR`, `INVALID_RESPONSE`), manteniendo `composer.submitFallbackError` como respaldo para `UNKNOWN_ERROR`, más etiquetas de acción de reintento (`retryAction`), cuenta regresiva (`retryCountdown`) y estado listo para reintentar (`retryReady`), con paridad verificada en `src/lib/i18n/locale.test.ts`.
  - Mapeo tipado de errores y hook de cuenta regresiva (`src/components/playlist/api-error-feedback.ts`):
    - `getApiErrorFeedback(error)` mapea cada `ApiErrorCode` a su clave de traducción, severidad visual (`"warning"` / `"error"`) y bandera `canRetry` (retornando `null` para `ABORTED`).
    - `useRetryCountdown(error, tickMs?)` controla la cuenta regresiva segundo a segundo en `RATE_LIMITED` usando `error.retryAfterSeconds`, limpia el intervalo al llegar a `0`, al cambiar de error o al desmontarse, y cumple las reglas de React 19 / ESLint 10 (`react-hooks/set-state-in-effect`).
  - Componente cliente `ApiErrorBanner` (`src/components/playlist/api-error-banner.tsx`) renderizado junto al compositor con semántica accesible (`role="alert"`, `aria-atomic="false"`), cuenta regresiva tabular (`font-mono tabular-nums`, `aria-live="off"` para no interrumpir lectores de pantalla cada segundo), botón inline de reintento en errores recuperables, contraste WCAG AA (`>= 4.5:1`) en Dark y Light mode y respeto a `prefers-reduced-motion: reduce`.
  - Integración en `PromptComposer` (`src/components/playlist/prompt-composer.tsx`):
    - Reemplaza el `<p role="alert">` genérico de `#9` por `ApiErrorBanner` conectado a `usePlaylist().error` y `useRetryCountdown(error)`.
    - Durante una cuenta regresiva `429` activa (`remainingSeconds > 0`), deshabilita el botón de envío (`GlassActionButton`), el botón de reintento y el atajo `Enter`/`Ctrl+Enter`/`Cmd+Enter`, mientras mantiene editable el `<textarea>` para que el usuario pueda ajustar su prompt mientras espera sin perder la cuenta regresiva.
    - Al llegar la cuenta regresiva a `0`, rehabilita el envío inmediatamente; editar o reintentar limpia el banner previo.
    - En cualquier otro error (o `RATE_LIMITED` sin `Retry-After` activo), editar el prompt, elegir un chip de ejemplo o reintentar limpia inmediatamente el banner previo preservando siempre el texto del usuario.
    - Cambiar de idioma (`EN` ↔ `ES`) mientras hay un banner o cuenta regresiva visible actualiza el texto en vivo sin reiniciar la cuenta regresiva ni perder el prompt.
  - Pruebas unitarias en Vitest (`locale.test.ts`, `api-error-feedback.test.ts`, `api-error-banner.test.tsx`, `prompt-composer.test.tsx`) y suite E2E offline en Playwright (`e2e/api-error-feedback.spec.ts` + actualización de la aserción de `LLM_UNAVAILABLE` en `e2e/prompt-composer.spec.ts`).
- **No incluye (para después):**
  - Persistencia en sesión y botón *"Open last playlist"* (`#12` — `012-session-playlist-reopen`).
  - Modal animado Liquid Glass de la playlist generada, banner de `fulfillment.status === "partial"`, tracklist, reproductor de previews de 30 s y atribución Deezer/iTunes (`#13` en adelante).
  - Cambios en `src/lib/api/*` (el cliente HTTP ya parsea `error.code`, `Retry-After` en segundos o fecha HTTP y errores de red desde `#3`), `src/components/playlist/playlist-provider.tsx`, `openapi/openapi.json`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Mensajes diferenciados por `error.code` y errores de red en `en` y `es` con semántica accesible):** Dado cualquier fallo al generar una playlist —incluyendo cada `BackendErrorCode` (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED`, `LLM_QUOTA_EXCEEDED`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, `NOT_FOUND`, `INTERNAL_ERROR`), `NETWORK_ERROR`, `INVALID_RESPONSE` y `UNKNOWN_ERROR`—:
  - Se renderiza inline junto al compositor un banner accesible (`role="alert"`) con un mensaje comprensible, libre de jerga técnica y distinto para cada código en `en` y `es`.
  - Cambiar de idioma (`EN` ↔ `ES`) con el banner visible traduce el mensaje y los controles en el acto sin perder el prompt escrito.
  - `ABORTED` (cancelación iniciada por el usuario) nunca renderiza un banner `role="alert"`.
- **CA-2 (Cuenta regresiva en vivo en `429 RATE_LIMITED` con `Retry-After` y bloqueo temporal de reenvío):** Dado que el backend responde `429` con `error.code === "RATE_LIMITED"` y una cabecera `Retry-After` positiva (p. ej. `Retry-After: 5`):
  - El banner muestra una cuenta regresiva visible (`tabular-nums`) que descuenta segundo a segundo con precisión (`5 → 4 → 3 → 2 → 1 → 0`), sin interrumpir lectores de pantalla en cada tick (`aria-live="off"` en el contador).
  - Mientras `remainingSeconds > 0`, el botón **Generate** (`GlassActionButton`), el botón inline **Try again** y el atajo `Enter` / `Ctrl+Enter` / `Cmd+Enter` permanecen bloqueados y no disparan peticiones HTTP adicionales.
  - Al llegar a `0`, el envío y el botón de reintento se rehabilitan automáticamente y el usuario puede volver a generar de inmediato.
  - Si `429` llega con `LLM_QUOTA_EXCEEDED` (sin `Retry-After`) o `RATE_LIMITED` sin `Retry-After` positivo (`null` o `0`), no se inicia cuenta regresiva ni se bloquea el botón de envío.
- **CA-3 (Preservación del prompt y limpieza limpia del banner al editar o reintentar):** Dado un error mostrado tras intentar generar:
  - El texto escrito por el usuario en el `<textarea>` se conserva íntegro sin borrado ni truncamiento.
  - Para errores sin cuenta regresiva activa, editar el texto, seleccionar un chip de ejemplo o pulsar **Generate** / **Try again** limpia el banner de error previo inmediatamente.
  - Durante una cuenta regresiva `429` activa (`remainingSeconds > 0`), el usuario puede editar su prompt en el `<textarea>` sin que desaparezca la cuenta regresiva ni se desbloquee prematuramente el envío; al llegar a `0`, editar o reintentar limpia el banner cleanly.
- **CA-4 (Accesibilidad, Dark/Light, `prefers-reduced-motion` y responsive):** En Dark y Light mode, bajo `prefers-reduced-motion: reduce`, y en viewports desktop (`1280×800`) y mobile (`375×812`, `320×568`):
  - El banner de error, la cuenta regresiva y el botón de reintento mantienen contraste WCAG AA (`>= 4.5:1`), foco visible por teclado y cero overflow horizontal (`scrollWidth <= clientWidth`).
  - En estado `idle` (sin error), el compositor no añade altura extra y el Hero sigue cabiendo above the fold en `1280×800`.
- **CA-5 (Integración y cero regresiones):** Al ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, pasan todas las pruebas nuevas y las suites existentes (`e2e/prompt-composer.spec.ts`, `e2e/wrapped-loading-motion.spec.ts`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts` y unitarios previos) sin errores de consola inesperados ni warnings de hidratación.

## Casos límite y errores

- **`429 RATE_LIMITED` sin `Retry-After` o con `Retry-After: 0`:** se muestra el mensaje de límite de solicitudes sin cuenta regresiva y con el envío habilitado para reintentar manualmente.
- **`429 LLM_QUOTA_EXCEEDED` vs `429 RATE_LIMITED`:** ambos usan HTTP `429`, pero `LLM_QUOTA_EXCEEDED` no incluye `Retry-After`, no es reintentable de forma inmediata (`canRetry: false`) y muestra un mensaje distinto explicando que se alcanzó la cuota temporal del servicio.
- **`Retry-After` en formato HTTP-date:** `src/lib/api/errors.ts` (`parseRetryAfter`) ya convierte fechas HTTP válidas a segundos positivos; `useRetryCountdown` consume `error.retryAfterSeconds` de manera uniforme.
- **Error seguido de otro error `429` (dos instancias distintas de `FeltlistApiError`):** si el usuario recibe un segundo `RATE_LIMITED` tras reintentar, el contador debe reiniciarse al nuevo `retryAfterSeconds` porque cambia la referencia del objeto `error`.
- **Desmontaje durante cuenta regresiva:** si el componente se desmonta mientras el contador está corriendo, el `window.setInterval` se limpia en el retorno de `useEffect` sin fugas ni advertencias.
- **Fallo de red (`NETWORK_ERROR`, `status: null`):** cuando `fetch` falla por desconexión o CORS/aborto de red, se muestra el mensaje amigable de conexión con acción de reintento y preservando el prompt.
- **Detalles crudos del backend en `VALIDATION_ERROR`:** no se vuelcan textos crudos en inglés de `error.details` directamente al usuario para preservar la consistencia bilingüe (`en`/`es`) y evitar tecnicismos.
- **Atribución legal:** en esta feature no se renderizan tracks ni audio; los datos de `attribution` y `fulfillment` de cualquier playlist previa en `usePlaylist().playlist` no se alteran cuando una nueva generación falla.
