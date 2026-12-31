# Tasks — 011-api-error-feedback

- Issue: #11
- Rama: feat/011-api-error-feedback

## Tareas

- [x] **T1 — Add localized error copy, error feedback mapping, and retry-after countdown hook**
  - `cubre:` CA-1, CA-2
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/api-error-feedback.ts`, `src/components/playlist/api-error-feedback.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: agrega las claves bilingües (`en`/`es`) libres de jerga bajo `composer.errors.*` para todos los `BackendErrorCode` del contrato OpenAPI, errores de red/respuesta y etiquetas de cuenta regresiva/reintento (actualizando `EXPECTED_KEYS` en `locale.test.ts`), e implementa el mapeo puro `getApiErrorFeedback` junto al hook React 19 / ESLint 10 safe `useRetryCountdown(error, tickMs?)` con pruebas unitarias deterministas usando timers falsos.

- [x] **T2 — Build ApiErrorBanner component with accessible alert semantics and live countdown**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/components/playlist/api-error-banner.tsx`, `src/components/playlist/api-error-banner.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: crea el componente cliente `ApiErrorBanner` con `role="alert"` (`aria-atomic="false"`), `data-error-code`, contador tabular (`font-mono tabular-nums`, `aria-live="off"`, `data-retry-countdown`), botón inline **Try again** / **Intentar de nuevo** para errores recuperables (deshabilitado mientras corre la cuenta regresiva), contraste WCAG AA en Dark y Light mode y soporte para `prefers-reduced-motion: reduce`, cubierto por pruebas de componente basadas en comportamiento y roles ARIA.

- [x] **T3 — Wire ApiErrorBanner and Retry-After lock into PromptComposer with offline E2E**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/prompt-composer.test.tsx`, `e2e/prompt-composer.spec.ts`, `e2e/api-error-feedback.spec.ts`
  - `complejidad:` media
  - Qué cambia y por qué: conecta `useRetryCountdown(error)` y `ApiErrorBanner` en `PromptComposer`, deshabilita envíos (`GlassActionButton`, **Try again** y `Enter`/`Ctrl+Enter`/`Cmd+Enter`) mientras `remainingSeconds > 0` permitiendo editar el prompt sin cancelar el cooldown, limpia el banner al editar/seleccionar chip/reintentar en errores sin cooldown activo, actualiza la aserción de `LLM_UNAVAILABLE` en `prompt-composer.test.tsx` y `e2e/prompt-composer.spec.ts`, y añade la suite E2E offline `e2e/api-error-feedback.spec.ts` cubriendo todos los códigos, cuenta regresiva `429`, `en`/`es`, Dark/Light, `reducedMotion` y responsive.
