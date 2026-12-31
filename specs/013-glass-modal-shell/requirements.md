# Requirements — 013-glass-modal-shell

## Objetivo

Construir el contenedor modal amplio en **Liquid Glass** donde aparecen las playlists generadas (al recibir `200 OK` o al reabrir la última playlist de la sesión), con animaciones suaves respetando `prefers-reduced-motion`, semántica accesible de diálogo (`role="dialog"`, `aria-modal="true"`, focus trap, cierre por botón / `Esc` / backdrop, bloqueo de scroll del documento y scroll interno fluido) y slots limpios listos para el encabezado (`#14`), tracklist (`#15`) y mini-reproductor fijo inferior (`#17`).

## Alcance

- **Incluye:**
  - Copias bilingües (`en` por defecto y `es`) en `src/lib/i18n/dictionaries.ts` bajo `modal.*` para el botón de cierre, etiquetas de regiones internas, conteo de canciones y estado vacío del tracklist, verificadas en `src/lib/i18n/locale.test.ts`.
  - Primitivo reutilizable `GlassModal` (`src/components/ui/glass-modal.tsx`, re-exportado en `src/components/ui/glass.ts`) construido sobre `@base-ui/react/dialog` + `GlassCard` / `GlassSurface` + `motion/react`:
    - Contenedor Liquid Glass amplio (`max-w-4xl` en desktop, casi pantalla completa en mobile) con degradación limpia a CSS `backdrop-filter` (`--glass-bg`, `--glass-border`, `--glass-shadow`) cuando WebGL2 no está disponible, falla o `prefers-reduced-motion: reduce` está activo.
    - Animación suave de entrada y salida que se vuelve instantánea (`duration: 0`) bajo `prefers-reduced-motion: reduce`.
    - Semántica accesible completa: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby` (cuando haya descripción), trampa de foco (`Tab` / `Shift+Tab`), cierre con botón de cierre, tecla `Escape` y clic en el backdrop, bloqueo de scroll del `body` mientras está abierto y scroll interno suave sin recortes.
    - Tres slots estructurales limpios: cabecera fija superior (`header`), cuerpo desplazable interno (`children`) y pie fijo inferior opcional (`footer`).
  - Contenedor de dominio `PlaylistModal` (`src/components/playlist/playlist-modal.tsx`) conectado a `usePlaylist()` (`playlist`, `isModalOpen`, `closeModal`) y `useI18n()`:
    - Se abre automáticamente al recibir `200 OK` (`isModalOpen === true`) o al pulsar *"Open last playlist"* (`openModal()`), y se cierra mediante botón de cierre, `Escape` o clic en el backdrop invocando `closeModal()` (conservando la playlist en sesión).
    - Expone props de slots (`renderHeader`, `renderTracklist`, `renderFooter`) y hook `onBeforeClose` para que `#14`, `#15`, `#16` y `#17` se acoplen sin romper el contrato.
    - Cuando no se pasan slots personalizados, muestra un shell limpio y desplazable con `playlist.title`, `playlist.moodSummary`, conteo de canciones y listado básico de `playlist.tracks` (o mensaje de estado vacío si `tracks` está vacío) para que el diálogo sea usable y verificable de inmediato.
    - Restaura el foco al disparador correspondiente al cerrar: tanto si se abrió al generar desde el compositor (`200 OK`) como si se abrió desde el botón *"Open last playlist"* (que se desmonta mientras el modal está abierto y se vuelve a montar al cerrar).
  - Montaje de `<PlaylistModal />` dentro de `<PlaylistProvider>` en `src/app/page.tsx`, alineación de las aserciones post-`200 OK` en `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` (ahora que el diálogo modal oculta el fondo con `aria-hidden` al abrirse), y nueva suite E2E offline `e2e/glass-modal.spec.ts`.
- **No incluye (para después):**
  - Collage `2×2` de portadas, chips de `constraintsApplied` y banner de `fulfillment.status === "partial"` (`#14` — `014-playlist-header-summary`).
  - Filas detalladas del tracklist con portadas, badge `E`, `reason`, estado sin preview (`previewUrl: null`), enlaces `externalUrl` y pie de atribución legal a Deezer / *"provided courtesy of iTunes"* (`#15` — `015-playlist-tracklist-attribution`).
  - Motor headless de reproducción de previews de 30 s (`#16` — `016-audio-preview-engine`) y mini-reproductor fijo inferior interactivo (`#17` — `017-pinned-mini-player`).
  - Cambios en `openapi/openapi.json`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Apertura, cierre y contrato de slots):** Dado que el usuario genera una playlist válida (`200 OK`) o reabre la última playlist de la sesión (*"Open last playlist"* con `0` peticiones de red adicionales):
  - El modal Liquid Glass (`role="dialog"`, `aria-modal="true"`) se abre con animación suave mostrando el título y resumen de la playlist y una superficie Glass válida (`data-glass-mode="webgl"` o `"fallback"`).
  - El modal se cierra limpiamente al pulsar el botón de cierre accesible, presionar la tecla `Escape` o hacer clic sobre el backdrop, ejecutando `closeModal()` (y `onBeforeClose` si se provee) sin perder la playlist guardada en sesión.
  - Los slots de cabecera fija, cuerpo desplazable y pie fijo inferior opcional renderizan correctamente tanto con el contenido base de `PlaylistModal` como con slots personalizados preparados para `#14`, `#15` y `#17`.
- **CA-2 (Accesibilidad de diálogo, trampa de foco y retorno al disparador):** Dado que el modal está abierto:
  - El diálogo expone `role="dialog"`, `aria-modal="true"`, nombre accesible (`aria-labelledby`) y descripción accesible cuando aplica (`aria-describedby`).
  - Al abrirse, el foco de teclado entra al modal; mientras permanece abierto, `Tab` y `Shift+Tab` ciclan únicamente entre elementos enfocables dentro del modal (focus trap) y el contenido de fondo queda inaccesible para tecnologías de asistencia.
  - Al cerrarse (vía botón de cierre, `Escape` o backdrop), el foco regresa al disparador original sin caer en `document.body`: regresa al botón *"Open last playlist"* re-montado si se abrió por reapertura de sesión, o al control activo del compositor si se abrió tras `200 OK`.
- **CA-3 (Scroll interno fluido, bloqueo del documento y responsive sin recortes):** Dado una playlist con muchas canciones en desktop (`1280×800`) y mobile (`375×812`, `320×568`):
  - En desktop el modal respeta un ancho amplio (`max-w-4xl`) centrado sin desbordar el viewport; en mobile ocupa casi toda la altura disponible sin recortar la cabecera, el botón de cierre ni el pie fijo opcional.
  - Mientras el modal está abierto, el scroll del documento de fondo permanece bloqueado y se restaura al cerrar; la zona de tracklist hace scroll interno suave (`scrollHeight > clientHeight`) con cero overflow horizontal (`scrollWidth <= clientWidth`).
- **CA-4 (Fallback Glass, `prefers-reduced-motion`, Dark/Light e i18n `en`/`es`):**
  - Cuando WebGL2 no está disponible, se pasa `forceFallback` o `prefers-reduced-motion: reduce` está activo, el modal degrada limpiamente a CSS `backdrop-filter` (`data-glass-mode="fallback"`) manteniendo layout, contraste WCAG AA (`>= 4.5:1`) e interacción.
  - Bajo `prefers-reduced-motion: reduce`, las transiciones de entrada y salida se ejecutan sin movimiento prolongado (`duration: 0`).
  - Todos los textos de control del modal (`closeLabel`, regiones, conteo y estado vacío) se muestran en inglés por defecto (`en`) y cambian en vivo a español (`es`), funcionando con contraste correcto en Dark y Light mode.
- **CA-5 (Integración y cero regresiones):** Al ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, pasan todas las pruebas nuevas (`glass-modal.test.tsx`, `playlist-modal.test.tsx`, `locale.test.ts`, `e2e/glass-modal.spec.ts`) y todas las suites existentes (incluidas `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` actualizadas al diálogo real) sin errores de consola inesperados ni warnings de hidratación.

## Casos límite y errores

- **Playlist nula o `tracks` vacío (`empty`):** Si `playlist === null`, `PlaylistModal` no abre ningún diálogo aunque `isModalOpen` fuese `true`. Si `playlist.tracks` está vacío, el cuerpo desplazable muestra el estado vacío localizado (`modal.emptyTracklist`) sin romper el layout.
- **Reapertura con disparador desmontado:** `PromptComposer` desmonta el botón *"Open last playlist"* mientras `isModalOpen === true` y lo re-monta cuando `isModalOpen === false`; al cerrar el modal, el retorno de foco debe localizar el botón re-montado en lugar de perder el foco en `document.body`.
- **Cierres rápidos repetidos o `Escape` durante carga:** Pulsar `Escape` mientras `status === "loading"` sigue cancelando la petición en `PromptComposer` (el modal está cerrado en `loading`); cerrar el modal con `Escape` cuando está abierto solo cierra el modal sin disparar cancelaciones ni errores.
- **Títulos o resúmenes muy largos:** Títulos extensos en `playlist.title` o `playlist.moodSummary` deben envolver o truncar sin empujar fuera del viewport el botón de cierre ni provocar overflow horizontal en `320px`.
- **Sin WebGL2 o fallo de contexto (`webglcontextlost`):** La superficie del modal permanece legible y operativa con `backdrop-filter` y tokens `--glass-bg` / `--glass-border` / `--glass-shadow` sin desmontar el diálogo ni perder el foco del usuario.
- **Desmontaje inesperado:** Si `GlassModal` se desmonta estando abierto, el bloqueo de scroll del documento se limpia sin dejar la página bloqueada.
