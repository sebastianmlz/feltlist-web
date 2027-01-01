# Requirements — 018-e2e-offline-flows

## Objetivo

Consolidar y completar la cobertura E2E offline de **FeltList** (`v1.0.0` MVP) en Playwright para validar de extremo a extremo los recorridos principales, estados límite, manejo de errores, controles de audio simulados y toggles de idioma/tema con **cero llamadas reales de red** y ejecución determinista en CI.

## Alcance

- **Incluye:**
  - Inventario de la cobertura E2E existente bajo `e2e/` (13 suites, 78 pruebas) y cierre de brechas para garantizar ejecución 100% offline.
  - Guardia de red offline reutilizable (`e2e/support/offline.ts`) que intercepta y falla ante cualquier petición HTTP(S) fuera de `localhost`/`127.0.0.1` (bloqueando fugas hacia Deezer, iTunes o cualquier host externo).
  - Eliminación de URLs externas de portadas Deezer restantes en `e2e/wrapped-loading-motion.spec.ts` y `e2e/api-error-feedback.spec.ts`.
  - Suite E2E integrada del MVP (`e2e/mvp-offline-flows.spec.ts`) usando `page.route` para `POST /playlists/generate` y audio simulado (`e2e/support/audio.ts`) cubriendo:
    - Recorrido feliz completo: landing → chip/prompt → estado `loading` → apertura del modal Glass → collage `2×2`, restricciones y tracklist → controles de preview de 30 s sincronizados con el mini-reproductor fijo → atribución Deezer/iTunes → cierre (deteniendo audio) y reapertura sin re-fetch (antes y después de recargar).
    - Recorrido de bordes y recuperación de errores: `422 INSUFFICIENT_TRACKS`, `429 RATE_LIMITED` con cuenta regresiva `Retry-After`, `504 REQUEST_TIMEOUT`, respuesta `partial` con banner informativo, pistas con `previewUrl: null` (`previewSource: "none"`), cambio `en`/`es` en vivo y cambio Dark/Light.
    - Verificación en escritorio (`1280×800`), móvil (`375×812`, `320×568`) y `prefers-reduced-motion: reduce`.
- **No incluye (para después):**
  - Cambios funcionales o visuales en `src/` (salvo corrección puntual si un test descubre un bug real, en cuyo caso se reporta antes de editar).
  - Pruebas contra `feltlist-agent`, Deezer, iTunes o Gemini reales, ni credenciales/secretos en CI.
  - Refactorización masiva de las 13 suites existentes (solo se corrigen las 2 suites con URLs externas de portada).

## Cobertura existente (`e2e/`)

| Archivo | Pruebas | Cobertura actual | Brecha / Acción en `#18` |
| --- | :-: | --- | --- |
| `e2e/theme.spec.ts` | 4 | Dark por defecto, toggle Dark/Light, persistencia anti-flash, teclado | Cubierto |
| `e2e/i18n.spec.ts` | 6 | `en` por defecto, cambio `EN`/`ES` sin recarga, persistencia, cross-tab, `ThemeToggle` | Cubierto |
| `e2e/header.spec.ts` | 6 | TopNav desktop/mobile, teclado, fallback glass `reducedMotion`, landmarks únicos | Cubierto |
| `e2e/hero.spec.ts` | 5 | Split desktop above the fold, stack mobile, bilingüe, único `<h1>`, `reducedMotion` | Cubierto |
| `e2e/cover-deck.spec.ts` | 6 | Click/teclado/drag en pila 3D, halo Dark/Light, `EN`/`ES`, `reducedMotion`, 0 peticiones externas | Cubierto |
| `e2e/landing-story-footer.spec.ts` | 6 | 3 bloques editoriales, footer `sebastianmlz` con enlaces seguros, Dark/Light, `EN`/`ES`, `reducedMotion` | Cubierto |
| `e2e/prompt-composer.spec.ts` | 8 | Chips de ejemplo (0 red), validación cliente (`<3`, `>1000` code points), envío válido, `503`, `Shift+Enter`/`Enter`, responsive | Cubierto |
| `e2e/wrapped-loading-motion.spec.ts` | 6 | Aura Wrapped, morph botón, bloqueo duplicados, mensajes rotativos `EN`/`ES`, Cancel/`Escape`, `reducedMotion` | **Fuga externa:** usa URL `dzcdn.net` en `createPlaylistResponse`; migrar a SVG offline + guardia de red |
| `e2e/api-error-feedback.spec.ts` | 6 | Todos los códigos de error (`400`/`422`/`429`/`503`/`504`/`404`/`500`/`NETWORK_ERROR`), countdown `429`, recuperación, `EN`/`ES`, Dark/Light | **Fuga externa:** usa URL `dzcdn.net` en `COMPLETE_PLAYLIST_RESPONSE`; migrar a SVG offline + guardia de red |
| `e2e/session-playlist-reopen.spec.ts` | 6 | Persistencia `sessionStorage`, reapertura con 0 POST extra, deshabilitado en `loading`, reemplazo, preservación tras `503`, JSON corrupto | Cubierto |
| `e2e/glass-modal.spec.ts` | 6 | Apertura/cierre (botón/`Escape`/backdrop), focus trap y retorno, scroll interno y lock de documento, lista vacía, `reducedMotion` | Cubierto |
| `e2e/playlist-header-summary.spec.ts` | 6 | Collage `2×2` SVG local, métricas, chips de restricciones, banner `partial` (`insufficient_tracks`/`insufficient_duration`/`duration_exceeds_target`), fallbacks 0/2/404 | Cubierto |
| `e2e/playlist-tracklist-attribution.spec.ts` | 7 | Filas completas, `explicit`, `reason`, `tabular-nums`, `previewUrl: null`, atribución Deezer/iTunes, mini-reproductor fijo sincronizado | Cubierto |
| `e2e/support/api.ts` + `e2e/support/audio.ts` | — | `API_URL` local (`http://127.0.0.1:3001`) y mock `OfflineAudio` de `window.Audio` | Complementar con `e2e/support/offline.ts` |
| **Total existente** | **78** | Cobertura por feature aislada | Falta recorrido integrado del MVP de principio a fin + guardia estricto offline |

## Criterios de aceptación

- **CA-1 (100% offline y determinista):** Dado un entorno sin internet ni claves de API (local y CI), cuando se ejecuta `pnpm test:e2e`, entonces `POST /playlists/generate` se resuelve únicamente vía `page.route` contra `API_URL`, el audio usa `OfflineAudio`, las portadas usan `data:image/svg+xml` o rutas locales interceptadas, las 2 fugas de `dzcdn.net` quedan eliminadas y un guardia de red falla el test ante cualquier petición HTTP(S) saliente no local, sin errores de página, consola no esperados ni advertencias de hidratación.
- **CA-2 (Recorrido feliz integrado del MVP):** Dado un usuario en `/` (Dark, `en`), cuando elige un chip de ejemplo y envía el prompt, entonces observa el estado `loading` (`aria-busy`, aura Wrapped y estado rotativo), al responder `200 OK` se abre el modal Glass (`role="dialog"`, `aria-modal="true"`) con collage `2×2`, título, `moodSummary`, chips de `constraintsApplied` y tracklist, reproduce/pausa un preview de 30 s sincronizado entre la fila y el mini-reproductor fijo (avanzando con Siguiente y saltando pistas sin preview), visualiza atribución a Deezer y el aviso literal *"provided courtesy of iTunes"* cuando aplica, cierra el modal deteniendo el audio y reabre la última playlist (antes y después de recargar) con **0 llamadas adicionales** a `POST /playlists/generate` y el reproductor en reposo.
- **CA-3 (Bordes, errores y toggles globales en flujo continuo):** Dado un usuario en `/` que enfrenta fallos encadenados y una respuesta parcial, cuando recibe `422 INSUFFICIENT_TRACKS` (prompt preservado, sin botón de reintento), edita el prompt y recibe `429 RATE_LIMITED` con `Retry-After` (cuenta regresiva viva que bloquea envío/`Enter` mientras permite editar y cambiar `EN → ES` sin reiniciarse), al concluir la cuenta reintenta y recibe `504 REQUEST_TIMEOUT` (recuperable), cambia de Dark a Light mode y reintenta obteniendo `200 OK` con `fulfillment.status === "partial"` y pistas con `previewUrl: null` (`previewSource: "none"`) junto a pistas reproducibles, entonces cada error se anuncia vía `role="alert"` localizado, el banner `partial` (`role="status"`) no bloquea la lectura ni el cierre, la pista sin preview muestra su estado sin botón de play y conserva su `externalUrl` seguro (`target="_blank"`, `rel="noopener noreferrer"`), y tanto `html[lang="es"]` como Light mode se mantienen consistentes sin recarga.
- **CA-4 (Aserciones por comportamiento/ARIA, responsive, movimiento reducido y cero regresiones):** Dado el conjunto completo de suites E2E (existentes + nueva suite integrada), cuando se ejecutan en escritorio (`1280×800`), móvil (`375×812`, `320×568`) y con `prefers-reduced-motion: reduce`, entonces todos los flujos críticos, errores y toggles se verifican por comportamiento y roles ARIA (sin acoplarse a clases CSS ni estructura DOM frágil), no existe desbordamiento horizontal (`scrollWidth <= clientWidth`), y pasan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.

## Casos límite y errores

- Peticiones HTTP(S) accidentales hacia hosts externos (`dzcdn.net`, `itunes.apple.com`, `googleapis.com`, etc.): interceptadas y abortadas por el guardia offline, causando fallo inmediato del test con la URL infractora.
- Preflight CORS `OPTIONS` hacia `http://127.0.0.1:3001/playlists/generate`: respondido con `204` y cabeceras `Access-Control-Expose-Headers: X-Request-Id, Retry-After` para que el cliente lea `Retry-After` en `429`.
- Cuenta regresiva `429 RATE_LIMITED`: usar un `Retry-After` corto (p. ej. `2`–`3` s) para determinismo y velocidad en CI sin sleeps arbitrarios (`waitForTimeout` prohibido; usar `expect(...).toHaveCount(0, { timeout })` / `expect.poll`).
- Pistas con `previewUrl: null` o `previewSource: "none"` intercaladas en el tracklist: el botón **Next preview** / **Siguiente avance** del mini-reproductor debe saltarlas y deshabilitarse cuando no quede ninguna pista reproducible posterior.
- Cierre del modal por botón, `Escape` o backdrop durante reproducción activa: el audio se detiene limpiamente y al reabrir no hay barra del mini-reproductor activa.
- Respuestas HTTP de error (`422`, `429`, `504`) generan logs esperados de recurso fallido en consola del navegador: el tracker de diagnósticos permite únicamente mensajes de error de red esperados en esos casos, pero sigue fallando ante `pageerror` o advertencias de hidratación.
