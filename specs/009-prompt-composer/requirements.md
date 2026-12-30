# Requirements — 009-prompt-composer

## Objetivo

Construir el compositor de prompts focalizado en **Liquid Glass** dentro del Hero de **FeltList** para que el usuario describa un estado de ánimo, momento o límite de tiempo, pruebe rápidamente con chips de ejemplo en inglés o español, reciba guía clara de longitud Unicode (`3`–`1000` caracteres) sin llamadas innecesarias a la API y dispare `POST /playlists/generate` exponiendo la playlist resultante en el estado compartido de playlist.

## Alcance

- **Incluye:**
  - Helpers puros de validación Unicode (`3`–`1000` puntos de código Unicode tras `trim()`, alineados con `GeneratePlaylistRequestDto` en `openapi/openapi.json`) y catálogo tipado de **4 chips de ejemplo** en `en` y `es` (`src/components/playlist/prompt-validation.ts`).
  - Nuevas claves tipadas `composer.*` en inglés (`en`, por defecto) y español (`es`) dentro de `src/lib/i18n/dictionaries.ts`, con paridad verificada en `src/lib/i18n/locale.test.ts`.
  - Proveedor y hook de estado de playlist (`PlaylistProvider` y `usePlaylist()` en `src/components/playlist/playlist-provider.tsx`) conectado al cliente HTTP tipado (`@/lib/api`), con soporte de inyección de `FeltlistApiClient` para pruebas 100% offline, prevención de envíos duplicados en vuelo, `AbortController` interno (base para cancelación en `#10`) y almacenamiento del último `GeneratePlaylistResponse` y `FeltlistApiError`.
  - Componente cliente `PromptComposer` (`src/components/playlist/prompt-composer.tsx`) renderizado sobre superficie **Liquid Glass** (`GlassCard`, con degradación automática a CSS `backdrop-filter` cuando no hay WebGL2 o está activo `prefers-reduced-motion: reduce`), montado en el slot `composer` de `HeroSection`:
    - Formulario accesible (`<form>`, `<label>` asociado al `<textarea>`, contador `tabular-nums` en `font-mono`).
    - Validación cliente de longitud Unicode (`min 3` / `max 1000` tras `trim()`) con guía inline clara y accesible (`aria-invalid`, `aria-describedby`) que evita llamadas innecesarias a la API.
    - 4 chips clickeables de ejemplo localizados en `en` y `es` que rellenan el input, limpian errores de validación previos y enfocan el campo para editar o enviar inmediatamente (sin auto-enviar, cuidando la cuota gratuita de Gemini).
    - Botón principal de envío sobre `GlassActionButton` (`type="submit"`) con estado `loading` mientras dura la petición y envío por teclado (`Enter` sin `Shift` y `Ctrl`/`Cmd` + `Enter`, preservando `Shift+Enter` para salto de línea).
    - Anuncio accesible del resultado (`role="status"`) cuando la generación tiene éxito y respaldo mínimo no bloqueante si falla (sin invadir el alcance de `#11` ni `#13`).
  - Integración en `src/app/page.tsx` envolviendo el contenido de la página con `<PlaylistProvider>` y pasando `composer={<PromptComposer />}` a `<HeroSection />`.
  - Actualización acotada de `e2e/hero.spec.ts` para retirar la aserción de placeholder sin controles interactivos sobre `composerRegion` (ahora ocupado por `PromptComposer`), manteniendo todas las validaciones de layout above-the-fold (`1280×800`), mobile (`375×812` y `320×568`), Dark/Light, `en`/`es` y `reducedMotion: "reduce"`.
  - Pruebas unitarias en Vitest (`locale.test.ts`, `prompt-validation.test.ts`, `playlist-provider.test.tsx`, `prompt-composer.test.tsx`) y nueva suite E2E offline en Playwright (`e2e/prompt-composer.spec.ts`) usando `page.route`.
- **No incluye (para después):**
  - Animación de ondas/líneas fluidas de colores Wrapped alrededor del compositor, rotación de micro-mensajes humanos de progreso y botón visible de cancelar petición en vuelo (`#10` — `010-wrapped-loading-motion`).
  - Mapeo detallado por cada `error.code` (`VALIDATION_ERROR`, `INSUFFICIENT_TRACKS`, `RATE_LIMITED`, `LLM_QUOTA_EXCEEDED`, `LLM_UNAVAILABLE`, `CATALOG_UNAVAILABLE`, `REQUEST_TIMEOUT`, red) y contador regresivo en vivo con `Retry-After` en HTTP `429` (`#11` — `011-api-error-feedback`).
  - Persistencia en `sessionStorage` y botón discreto *"Open last playlist"* para reabrir el modal sin gastar cuota (`#12` — `012-session-playlist-reopen`).
  - Modal animado Liquid Glass de la playlist generada, tracklist, reproductor de previews de 30 s y bloque de atribución Deezer/iTunes (`#13` en adelante).
  - Cambios en `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `src/lib/api/*`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Chips de ejemplo en `en` y `es` que rellenan el input):** Dado un usuario en `/` (en `en` por defecto o tras cambiar a `es`), cuando hace clic o activa por teclado uno de los 4 chips de ejemplo, entonces:
  - El `<textarea>` del compositor se rellena limpiamente con el prompt completo correspondiente al chip en el idioma activo.
  - No se dispara automáticamente ninguna llamada a `POST /playlists/generate`.
  - El foco queda en el campo de texto y se limpia cualquier aviso previo de validación, permitiendo editar el texto o enviarlo de inmediato.
  - Cambiar el idioma (`EN` ↔ `ES`) actualiza inmediatamente los labels de los chips y del compositor sin borrar un prompt ya escrito por el usuario.
- **CA-2 (Guía de longitud Unicode `3`–`1000` y prevención de llamadas inválidas):** Dado un usuario interactuando con el compositor:
  - Cuando intenta enviar un prompt vacío, solo con espacios o con menos de 3 puntos de código Unicode tras `trim()`, entonces se muestra guía inline clara en el idioma activo, el campo queda marcado con `aria-invalid="true"` y vinculado vía `aria-describedby`, y **no** se invoca `POST /playlists/generate`.
  - Cuando escribe o pega un prompt que supera 1000 puntos de código Unicode tras `trim()` (sin truncamiento silencioso del navegador), entonces el contador y la guía inline indican el exceso en tiempo real, el campo se marca con `aria-invalid="true"` y enviar el formulario **no** invoca `POST /playlists/generate`.
  - Caracteres fuera del BMP (p. ej. emojis como `"🎧🎵🔥"` = 3 puntos de código Unicode) se cuentan por puntos de código Unicode, coincidiendo con el backend.
  - En cuanto el usuario corrige el texto a una longitud válida (`3`–`1000`), la guía de error desaparece inmediatamente.
- **CA-3 (Envío válido conectado al cliente tipado y estado compartido de playlist):** Dado un prompt válido (`3`–`1000` puntos de código Unicode tras `trim()`), cuando el usuario pulsa el `GlassActionButton` de envío o presiona `Enter` (sin `Shift`) / `Ctrl+Enter` / `Cmd+Enter`:
  - Se invoca `generatePlaylist({ prompt: trimmedPrompt }, { signal })` a través del cliente tipado de `src/lib/api/`.
  - Mientras la petición está en vuelo, `status` pasa a `"loading"`, el botón `GlassActionButton` entra en estado `loading` (`aria-busy="true"`) y bloquea envíos duplicados.
  - Al recibir `200 OK` (`complete` o `partial`), la respuesta tipada `GeneratePlaylistResponse` queda expuesta en el estado de `usePlaylist()` (`playlist`, `lastPrompt`, `status: "success"`) y se anuncia de forma accesible en la UI (`role="status"`).
  - Si la petición falla con error de API/red, `error` queda expuesto en `usePlaylist()` (`status: "error"`), se conserva el texto escrito por el usuario en el input para reintentar y se muestra una notificación accesible mínima sin romper el compositor.
- **CA-4 (Liquid Glass focalizado, Dark/Light, `en`/`es`, accesibilidad y responsive above-the-fold):** Dado un usuario visitando `/` en desktop (`1280×800`) y mobile (`375×812` y `320×568`), tanto en Dark mode como en Light mode, en `en` y `es`, y con o sin `prefers-reduced-motion: reduce`:
  - El compositor se renderiza sobre superficie Liquid Glass (`GlassCard` + `GlassActionButton`) con degradación limpia a CSS `backdrop-filter` cuando no hay WebGL2 o con movimiento reducido.
  - Todos los controles son operables por teclado con foco visible y contraste WCAG AA (`>= 4.5:1`), sin overflow horizontal (`scrollWidth <= clientWidth`), y en desktop (`1280×800`) el Hero completo con el compositor sigue cabiendo above the fold.
- **CA-5 (Integración limpia y cero regresiones):** Dado `PlaylistProvider` y `PromptComposer` integrados en `src/app/page.tsx`, cuando se ejecutan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, entonces pasan todas las pruebas nuevas y todas las suites existentes (`e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts` y unitarios previos) sin errores de consola ni warnings de hidratación.

## Casos límite y errores

- **Conteo Unicode vs UTF-16:** JavaScript `string.length` cuenta unidades UTF-16 (un emoji vale `2`), mientras que `feltlist-agent` valida `3–1000 Unicode code points after trimming whitespace`. Usar `Array.from(trimmed).length` para coincidir exactamente con el backend.
- **Pegar prompts mayores a 1000 caracteres:** el `<textarea>` **no** debe fijar el atributo HTML `maxLength={1000}` (que truncaría silenciosamente por unidades UTF-16 e impediría mostrar la guía inline). La validación se hace en cliente mostrando el exceso y bloqueando el envío.
- **Estado inicial limpio (`idle`):** al cargar `/` con el campo vacío, no debe mostrarse ningún error rojo ni `aria-invalid="true"` hasta que el usuario intente enviar un prompt demasiado corto o supere el límite máximo de 1000 caracteres.
- **Composición IME y saltos de línea:** pulsar `Enter` durante una composición IME (`event.nativeEvent.isComposing`) o con `Shift+Enter` **no** debe disparar el envío del formulario.
- **Respuestas obsoletas / desmontaje:** si `PlaylistProvider` se desmonta o se cancela una petición en vuelo (`AbortController`), una resolución o rechazo tardío (`ABORTED`) no debe sobrescribir el estado ni provocar errores en consola.
- **Doble envío:** hacer doble clic rápido en `GlassActionButton` o pulsar `Enter` repetidamente mientras `status === "loading"` debe disparar una única petición `POST /playlists/generate`.
- **Atribución legal:** en esta feature todavía no se renderiza el tracklist ni se reproduce audio (eso llega en `#13`+); los datos `attribution` y `fulfillment` de la respuesta se preservan íntegros en el objeto `playlist` del estado `usePlaylist()`.
