# Requirements — 010-wrapped-loading-motion

## Objetivo

Hacer que la espera durante `POST /playlists/generate` se sienta viva, humana y controlada: activar líneas y resplandor fluidos con la paleta **Spotify Wrapped** alrededor del compositor, fundir `GlassActionButton` en estado de carga bloqueando envíos duplicados, rotar micro-mensajes humanos de progreso en inglés y español, permitir cancelar la petición en vuelo mediante `AbortSignal` y respetar `prefers-reduced-motion: reduce`.

## Alcance

- **Incluye:**
  - Nuevas claves i18n en `en` (por defecto) y `es` dentro de `src/lib/i18n/dictionaries.ts` para los micro-mensajes de progreso (`readingMood`, `matchingTracks`, `fittingDuration`, `checkingPreviews`), la acción de cancelar (`cancelLabel`) y el anuncio de cancelación (`cancelledStatus`), con paridad verificada en `src/lib/i18n/locale.test.ts`.
  - Catálogo tipado y hook de rotación de mensajes de progreso (`src/components/playlist/loading-progress.ts`) que avanza automáticamente a intervalo regular mientras `status === "loading"`, se reinicia al comenzar cada nueva generación, detiene su temporizador al salir de carga o desmontarse y refleja cambios de idioma `en` ↔ `es` en vivo sin interrumpir la petición.
  - Componente envoltorio `WrappedLoadingAura` (`src/components/playlist/wrapped-loading-aura.tsx`) alrededor de la superficie Liquid Glass del compositor que:
    - En estado `loading` normal (`prefers-reduced-motion: no-preference`), activa líneas/ondas fluidas y halo cromático con los 5 tokens Wrapped (`--felt-blue`, `--felt-green`, `--felt-amber`, `--felt-orange`, `--felt-coral`) calibrados para Dark y Light mode.
    - Bajo `prefers-reduced-motion: reduce`, reemplaza toda animación continua por un indicador estático/calmado discreto sin loops continuos ni cambios bruscos.
    - En estado `idle`, `success` o `error`, permanece visualmente en reposo sin añadir altura innecesaria ni overflow horizontal.
  - Refinamiento de `GlassActionButton` (`src/components/ui/glass-button.tsx`) para fundir suavemente su ícono de acción en el indicador de carga respetando `prefers-reduced-motion: reduce`, manteniendo intacto su contrato público (`loading`, `loadingLabel`, `aria-busy="true"`, `aria-disabled="true"`).
  - Integración en `PromptComposer` (`src/components/playlist/prompt-composer.tsx`):
    - Anuncio accesible del progreso rotativo (`role="status"`, `aria-live="polite"`) durante `loading`, manteniendo una única región `role="status"` en el compositor (progreso en `loading`, confirmación al cancelar y `readySummary` en `success`).
    - Botón visible y accesible de **Cancelar** (`Cancel` / `Cancelar`) mientras la petición está en vuelo —y atajo `Escape` cuando el foco está dentro del compositor— conectado a `cancel()` de `usePlaylist()` (`AbortController` / `AbortSignal`).
    - Al cancelar: aborta la petición activa, detiene la animación Wrapped y la rotación de mensajes al instante, regresa el compositor limpiamente a `idle`, conserva intacto el texto del `<textarea>`, devuelve el foco al `<textarea>` para que no se pierda al desmontar el botón y descarta cualquier respuesta o error tardío.
  - Pruebas unitarias en Vitest (`locale.test.ts`, `loading-progress.test.ts`, `wrapped-loading-aura.test.tsx`, `glass-controls.test.tsx`, `prompt-composer.test.tsx`) y nueva suite E2E offline en Playwright (`e2e/wrapped-loading-motion.spec.ts`) usando `page.route`.
- **No incluye (para después):**
  - Mensajes diferenciados por cada `error.code` y contador regresivo `Retry-After` en HTTP `429` (`#11` — `011-api-error-feedback`).
  - Persistencia en sesión y botón *"Open last playlist"* (`#12` — `012-session-playlist-reopen`).
  - Modal animado Liquid Glass de la playlist generada, tracklist, reproductor de previews de 30 s y bloque de atribución Deezer/iTunes (`#13` en adelante).
  - Cambios en `src/components/playlist/playlist-provider.tsx` (ya implementa `AbortController`, bloqueo de envíos concurrentes y descarte de respuestas tardías desde `#9`), `openapi/openapi.json`, `src/lib/api/*`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Estado `loading` con energía Wrapped, morph de `GlassActionButton` y bloqueo de duplicados):** Dado un usuario que envía un prompt válido en `/`, mientras `POST /playlists/generate` está en vuelo:
  - `WrappedLoadingAura` pasa a estado activo (`data-wrapped-loading="active"`) mostrando líneas/halo con los colores Wrapped alrededor del compositor, sin bloquear clics ni causar overflow horizontal.
  - `GlassActionButton` se funde en su estado de carga (`aria-busy="true"`, `data-loading="true"`), el `<textarea>` queda en solo lectura, los chips de ejemplo quedan deshabilitados y cualquier clic adicional o pulsación de `Enter` **no** dispara peticiones duplicadas.
- **CA-2 (Rotación de micro-mensajes humanos en `en` y `es` con anuncio accesible):** Dado una generación en curso:
  - Se muestra y anuncia de forma accesible (`role="status"`, `aria-live="polite"`) el primer micro-mensaje humano inmediatamente y los mensajes rotan en ciclo mientras dure la petición (leyendo ánimo, buscando canciones reales, ajustando duración y balance, verificando avances de 30 s).
  - Cambiar el idioma (`EN` ↔ `ES`) mientras la generación está activa traduce inmediatamente el mensaje de progreso visible y la etiqueta del botón de cancelar sin reiniciar ni cancelar la petición.
  - Al finalizar con éxito, la región `role="status"` anuncia `composer.readySummary` y el temporizador de rotación queda detenido limpiamente.
- **CA-3 (Flujo de cancelación con `AbortSignal` sin respuestas obsoletas):** Dado una petición en vuelo:
  - Se muestra un botón accesible **Cancel** (`Cancelar` en `es`) operable con puntero y teclado; además, presionar `Escape` con foco dentro del compositor dispara la misma cancelación.
  - Al cancelar, se aborta el `AbortSignal` activo, el compositor vuelve inmediatamente a `idle`, cesan el aura Wrapped y la rotación de mensajes, el texto del usuario permanece intacto en el `<textarea>`, el foco regresa al `<textarea>` y se anuncia la cancelación (`composer.cancelledStatus`).
  - Si la promesa abortada resuelve o rechaza tarde, **no** sobrescribe el estado ni muestra errores espurios; el usuario puede editar o volver a enviar una nueva petición de inmediato.
- **CA-4 (`prefers-reduced-motion: reduce`, Dark/Light, responsive y accesibilidad):** Dado un usuario con `prefers-reduced-motion: reduce` activo o en Dark/Light mode y viewports desktop (`1280×800`) y mobile (`375×812`, `320×568`):
  - Bajo `prefers-reduced-motion: reduce`, el aura continua se reemplaza por un indicador calmado sin ondas continuas (`data-motion-mode="reduced"`) y el morph de `GlassActionButton` elimina animaciones continuas/bruscas, manteniendo intacta la rotación textual de mensajes y la cancelación.
  - Todos los controles y textos mantienen contraste WCAG AA (`>= 4.5:1`) en Dark y Light mode, sin overflow horizontal (`scrollWidth <= clientWidth`), y en reposo el Hero sigue cabiendo above the fold en `1280×800`.
- **CA-5 (Integración y cero regresiones):** Al ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, pasan todas las pruebas nuevas y todas las suites existentes (`e2e/prompt-composer.spec.ts`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts` y unitarios previos) sin errores de consola ni warnings de hidratación.

## Casos límite y errores

- **Respuesta rápida (`< 1` intervalo):** si `POST /playlists/generate` resuelve antes del primer tick de rotación, se muestra el primer mensaje brevemente y al resolver se limpia el intervalo sin timers huérfanos ni warnings de actualización tras desmontaje.
- **Múltiples generaciones consecutivas:** tras cancelar o completar una generación, la siguiente generación debe arrancar siempre desde el primer mensaje de progreso (`stepIndex = 0`), nunca desde el índice donde quedó la anterior.
- **Cancelación y reenvío inmediato:** cancelar una petición lenta y enviar de inmediato una segunda petición válida debe permitir que la segunda complete normalmente mientras cualquier resolución tardía de la primera queda descartada.
- **Preservación de playlist previa al cancelar:** si ya existía una playlist cargada en `usePlaylist().playlist` y el usuario cancela una segunda generación, la cancelación vuelve `status` a `"idle"` sin mostrar error y sin destruir el `playlist` previo en memoria (preparando `#12`).
- **Error de API durante carga:** si la petición falla con `FeltlistApiError` (p. ej. `503`), cesan el aura Wrapped y la rotación de mensajes, desaparece el botón de cancelar y se muestra el aviso `role="alert"` existente conservando el prompt del usuario.
- **Contención de glow/blur sin overflow:** las capas decorativas de resplandor Wrapped alrededor del compositor deben quedar contenidas visualmente para no expandir `document.documentElement.scrollWidth` en viewports estrechos (`320px`).
- **Atribución legal:** en esta feature no se muestran tracks ni audio; los datos de `attribution` y `fulfillment` se siguen preservando íntegros en `usePlaylist().playlist`.
