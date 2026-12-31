# Design — 013-glass-modal-shell

## Contexto y decisiones de diseño

- **Dos capas claras: primitivo `GlassModal` (`src/components/ui/`) + contenedor de dominio `PlaylistModal` (`src/components/playlist/`):**
  - `GlassModal` encapsula la mecánica de diálogo accesible (`@base-ui/react/dialog`), la superficie Liquid Glass con fallback CSS (`GlassSurface` / `GlassCard`) y las transiciones `motion/react` respetando `prefers-reduced-motion`, sin acoplarse a tipos de playlist ni a `PlaylistProvider`.
  - `PlaylistModal` conecta `GlassModal` con `usePlaylist()` (`playlist`, `isModalOpen`, `closeModal`) y `useI18n()`, exponiendo slots opcionales (`renderHeader`, `renderTracklist`, `renderFooter`) y `onBeforeClose` para que `#14` (`014-playlist-header-summary`), `#15` (`015-playlist-tracklist-attribution`) y `#17` (`017-pinned-mini-player`) se integren sin refactorizar la carcasa.
- **Base UI `@base-ui/react/dialog` (v1.10.0) como motor de accesibilidad:**
  - `@base-ui/react` ya forma parte del stack oficial (`package.json`). `Dialog.Root` con `modal={true}` provee de serie: focus trap, bloqueo de scroll del `body`, cierre por tecla `Escape`, cierre por clic fuera/backdrop, marcado inerte (`aria-hidden` / `data-base-ui-inert`) del contenido de fondo y vinculación automática de `aria-labelledby` (`Dialog.Title`) y `aria-describedby` (`Dialog.Description`).
  - **Gotcha verificado en `@base-ui/react@1.10.0`:** `Dialog.Popup` asigna `role="dialog"` pero **no** añade `aria-modal="true"` automáticamente; `GlassModal` debe pasar explícitamente `aria-modal="true"` en `<Dialog.Popup>`.
  - **Animación de entrada/salida con `motion/react` + `AnimatePresence`:** usar `<Dialog.Portal keepMounted>` envolviendo `<AnimatePresence>` condicionado a `open` (renderizando `<Dialog.Backdrop>` y `<Dialog.Viewport><Dialog.Popup>` cuando `open === true`) o `render` props de Base UI con `motion.div`. Cuando `open === false`, al terminar la salida (inmediata con `duration: 0` bajo `prefers-reduced-motion: reduce`), ningún elemento `role="dialog"` debe quedar visible ni expuesto en el árbol de accesibilidad.
- **Estructura de 3 slots y scroll interno sin recortes:**
  - El panel interior del modal (`GlassCard` / `GlassSurface` con `intensity="strong"` y `data-glass-mode`) usa un contenedor flex vertical (`flex min-h-0 flex-col overflow-hidden`) con altura acotada al viewport (`max-h-[calc(100dvh-1rem)]` / casi pantalla completa en mobile; `w-full max-w-4xl` y `sm:max-h-[min(88dvh,54rem)]` en desktop):
    1. **Header (`shrink-0`):** fijo arriba; aloja `Dialog.Title`, `Dialog.Description` (si existe), el slot opcional `header` y el botón accesible `<Dialog.Close>` con `aria-label={closeLabel}`. Cuando se provee un `header` personalizado (`#14`), `<Dialog.Title>` (y `<Dialog.Description>` si existe) se mantienen presentes (visibles o `sr-only`) para garantizar siempre un nombre accesible válido en `role="dialog"`.
    2. **Body (`min-h-0 flex-1 overflow-y-auto overscroll-contain`):** región desplazable interna (`role="region"` con `aria-label={bodyRegionLabel}` cuando se provee) con `tabIndex={0}` opcional o contenido desplazable accesible para listas largas sin recortar cabecera ni pie.
    3. **Footer (`shrink-0`):** pie fijo inferior renderizado únicamente cuando `footer` está definido (`#17` montará aquí el mini-reproductor de 30 s).
- **Retorno de foco fiable ante el desmontaje del botón *"Open last playlist"*:**
  - `PromptComposer` desmonta el botón *"Open last playlist"* mientras `isModalOpen === true` (`{hasSavedPlaylist && !isModalOpen && playlist !== null && ...}`) y lo re-monta al cerrar el modal.
  - Si el usuario abre el modal desde ese botón, el nodo DOM previo queda desconectado (`isConnected === false`) y el retorno por defecto de Base UI caería en `document.body`.
  - Solución limpia y mínima:
    1. `PromptComposer` añade `data-playlist-reopen-trigger="true"` al botón *"Open last playlist"* (sin cambiar su texto, roles ni comportamiento existente).
    2. `PlaylistModal` detecta si el modal se abrió desde `[data-playlist-reopen-trigger="true"]` (capturando `document.activeElement` al pasar `isModalOpen` de `false` a `true` o pasando un `finalFocus` inteligente): al cerrar, si el disparador original sigue conectado en el DOM (p. ej. el botón `Generate` o el `textarea`), devuelve el foco a ese elemento; si fue desmontado (caso *"Open last playlist"*), enfoca el elemento `[data-playlist-reopen-trigger="true"]` recién re-montado en el DOM.
- **Compatibilidad con suites E2E existentes de Phase 3 (`e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts`):**
  - En Phase 3 (`#9` y `#12`), `<PlaylistModal />` todavía no existía, por lo que `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` verificaban `composer.status` inmediatamente después de `200 OK`.
  - Al montar `<PlaylistModal />` en `src/app/page.tsx`, `200 OK` abre el diálogo modal (`modal={true}`), lo que oculta correctamente el fondo (`<main>` y `composer.region`) con `aria-hidden="true"` mientras el modal está abierto.
  - En T4 se actualizarán esas aserciones post-`200 OK` en `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` para verificar el diálogo abierto (`getByRole("dialog")`) con el título de la playlist (y su cierre cuando corresponda), manteniendo intactos `PromptComposer` y sus pruebas unitarias (`prompt-composer.test.tsx`).
- **Contexto heredado de Engram y features `001`–`012` (importante para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Cualquier borde Glass o de foco/hover distinto de `--border` debe usar `!` (p. ej. `border-(--glass-border)!`).
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10 (`react-hooks/set-state-in-effect`):** evitar `setState` síncrono dentro de `useEffect`; usar refs, eventos o `useSyncExternalStore` (ya aplicado en `useGlassCapabilities()` y `PlaylistProvider`).
  - **Regla de `src/lib/i18n/locale.test.ts`:** todas las claves hoja de `dictionaries.ts` deben figurar en `EXPECTED_KEYS` y pasar `TECHNICAL_JARGON_PATTERN` (sin `api`, `json`, `http`, `llm`, `webgl`, etc.).
  - **Aislamiento de `sessionStorage` en tests:** limpiar `window.sessionStorage.clear()` en `beforeEach`/`afterEach` en pruebas que monten `PlaylistProvider`.
  - **Hero above-the-fold (`1280×800`):** montar `<PlaylistModal />` (cerrado en estado inicial `idle`) no debe añadir ningún nodo visible ni altura al layout de `HeroSection`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, semántica ARIA/Base UI, slots estructurales, fallback WebGL2 → CSS, retorno de foco, `en`/`es` y restricciones responsive (`max-w-4xl` desktop, casi full-height mobile).
  - Quedan a criterio del Implementador la estética Liquid Glass del panel y backdrop, radios/squircles, sombras y bordes especulares, acentos Wrapped sutiles, micro-interacción del botón de cierre, curva de resorte/easing de `motion/react`, estilado de la barra de scroll interna y el diseño limpio del contenido shell por defecto en Dark y Light mode (WCAG AA `>= 4.5:1`).

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade el namespace `modal` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las claves `modal.*` a `EXPECTED_KEYS` y valida paridad, interpolación y ausencia de jerga técnica.
  - `src/components/ui/glass-modal.tsx` — primitivo `"use client"` `GlassModal` sobre `@base-ui/react/dialog` + `GlassSurface`/`GlassCard` + `motion/react`.
  - `src/components/ui/glass.ts` — re-exporta `GlassModal` y `GlassModalProps`.
  - `src/components/ui/glass-modal.test.tsx` — pruebas unitarias de `GlassModal`.
  - `src/components/playlist/playlist-modal.tsx` — componente `"use client"` `PlaylistModal` conectado a `usePlaylist()` y `useI18n()`.
  - `src/components/playlist/prompt-composer.tsx` — añade `data-playlist-reopen-trigger="true"` al botón *"Open last playlist"* para garantizar el retorno de foco tras re-montaje.
  - `src/components/playlist/playlist-modal.test.tsx` — pruebas de componente de `PlaylistModal` + `PlaylistProvider` + `PromptComposer`.
  - `src/app/page.tsx` — monta `<PlaylistModal />` dentro de `<PlaylistProvider>`.
  - `e2e/glass-modal.spec.ts` — suite E2E offline en Playwright cubriendo apertura, cierre, foco, scroll interno, fallback, Dark/Light, `en`/`es` y `reduced-motion`.
  - `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts` — ajuste puntual de aserciones post-`200 OK` para el diálogo modal real.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido dentro de `en`:
modal: {
  closeLabel: "Close playlist",
  dialogFallbackTitle: "Generated playlist",
  headerRegionLabel: "Playlist summary",
  tracklistRegionLabel: "Playlist tracks",
  playerRegionLabel: "Preview player",
  tracksCount: "{count} tracks",
  emptyTracklist: "No tracks available in this playlist.",
},

// Añadido dentro de `es`:
modal: {
  closeLabel: "Cerrar playlist",
  dialogFallbackTitle: "Playlist generada",
  headerRegionLabel: "Resumen de la playlist",
  tracklistRegionLabel: "Canciones de la playlist",
  playerRegionLabel: "Reproductor de avances",
  tracksCount: "{count} canciones",
  emptyTracklist: "No hay canciones disponibles en esta playlist.",
},
```

- **Firmas exportadas:**

```tsx
// src/components/ui/glass-modal.tsx
import type { DialogPopupProps } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

export interface GlassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  headerRegionLabel?: string;
  bodyRegionLabel?: string;
  footerRegionLabel?: string;
  initialFocus?: DialogPopupProps["initialFocus"];
  finalFocus?: DialogPopupProps["finalFocus"];
  forceFallback?: boolean;
  className?: string;
}

export function GlassModal(props: GlassModalProps): React.JSX.Element;
```

```tsx
// src/components/playlist/playlist-modal.tsx
import type { ReactNode } from "react";

import type { GeneratePlaylistResponse } from "@/lib/api";

export interface PlaylistModalProps {
  renderHeader?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderTracklist?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderFooter?: (playlist: GeneratePlaylistResponse) => ReactNode;
  onBeforeClose?: () => void;
  forceFallback?: boolean;
  className?: string;
}

export function PlaylistModal(props?: PlaylistModalProps): React.JSX.Element | null;
```

- **Estados obligatorios:**
  - `idle` (cerrado): `isModalOpen === false` o `playlist === null` → ningún diálogo montado ni visible, `0px` de impacto en el layout de `/` y `body` desplazable normalmente.
  - `loading`: `PlaylistProvider` mantiene `isModalOpen === false` mientras `status === "loading"`; el modal permanece cerrado y `Escape` sigue perteneciendo a la cancelación en `PromptComposer`.
  - `open` (`200 OK` o reapertura de sesión): `role="dialog"` y `aria-modal="true"` activos, superficie con `data-glass-mode="webgl"` o `"fallback"`, cabecera fija, cuerpo desplazable y pie fijo opcional; foco dentro del diálogo y `body` bloqueado.
  - `empty`: cuando `playlist.tracks.length === 0`, el cuerpo desplazable muestra `modal.emptyTracklist` sin romper la estructura de slots.
  - `partial` / `error` / `playing`: el modal preserva íntegro `playlist` (incluidos `fulfillment` y `attribution`) y expone los slots + `onBeforeClose` para que `#14` (banner `partial`), `#15` (tracklist + atribución Deezer/iTunes) y `#16`/`#17` (estado `playing` y detención limpia de audio al cerrar) se integren directamente; los errores de generación (`400`/`422`/`429`/`503`/`504`) se siguen manejando inline en `PromptComposer` (`#11`) con el modal cerrado.
- **Códigos de error:**
  - Sin nuevos códigos HTTP; consume únicamente `GeneratePlaylistResponse` ya validado por `src/lib/api/client.ts` (`openapi/openapi.json`).

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-4:** agrega las 7 claves `modal.*` a `EXPECTED_KEYS`, comprueba paridad no vacía `en`/`es`, interpolación `modal.tracksCount` (incluyendo `0`) y ausencia de jerga técnica (`TECHNICAL_JARGON_PATTERN`).
  - `src/components/ui/glass-modal.test.tsx`:
    - **CA-1 / CA-2:** cuando `open={false}`, no existe ningún `role="dialog"`; cuando `open={true}`, renderiza `role="dialog"` con `aria-modal="true"`, nombre accesible ligado a `title` (`aria-labelledby`) y descripción ligada a `description` (`aria-describedby`).
    - **CA-1:** cerrar mediante clic en el botón de cierre (`closeLabel`), tecla `Escape` y clic en el backdrop invoca `onOpenChange(false)`.
    - **CA-1 / CA-3:** renderiza los 3 slots (cabecera fija + `header` personalizado, cuerpo desplazable `children` con región accesible, pie fijo `footer` solo cuando se provee).
    - **CA-2:** al abrirse mueve el foco dentro del diálogo; al cerrarse devuelve el foco al disparador (o al objetivo de `finalFocus`).
    - **CA-4:** degrada a `data-glass-mode="fallback"` cuando WebGL2 no está disponible, cuando `forceFallback={true}` o cuando `prefers-reduced-motion: reduce` está activo; activa `data-glass-mode="webgl"` cuando WebGL2 está mockeado disponible y sin movimiento reducido.
  - `src/components/playlist/playlist-modal.test.tsx`:
    - **CA-1:** dentro de `PlaylistProvider`, no renderiza diálogo inicialmente ni durante `loading`; al resolver `generate()` (`200 OK`) abre automáticamente el diálogo mostrando `playlist.title`, `playlist.moodSummary` y las canciones; al cerrar (botón / `Esc`), llama a `closeModal()` y preserva la playlist en sesión para reabrir desde *"Open last playlist"* con `0` llamadas extra al cliente.
    - **CA-1:** soporta `renderHeader`, `renderTracklist`, `renderFooter` y ejecuta `onBeforeClose` al cerrar; renderiza `modal.emptyTracklist` cuando `playlist.tracks` está vacío.
    - **CA-2:** al abrir desde el botón *"Open last playlist"* en `PromptComposer` y cerrar el modal, el foco regresa al botón *"Open last playlist"* re-montado (y no a `document.body`).
    - **CA-4:** al alternar idioma `en` ↔ `es` con el modal abierto, `closeLabel` y las etiquetas localizadas del modal se actualizan en vivo.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/glass-modal.spec.ts`:
    - **CA-1:** genera una playlist (`POST /playlists/generate` mockeado con `page.route`), verifica que el diálogo `role="dialog"` (`aria-modal="true"`) se abre automáticamente, cierra con botón de cierre, reabre con *"Open last playlist"* (`0` llamadas HTTP extra), cierra con `Escape`, vuelve a reabrir y cierra haciendo clic en el backdrop.
    - **CA-2:** verifica movimiento de foco al interior del modal al abrir, focus trap con `Tab` y `Shift+Tab` (el foco nunca escapa fuera del diálogo), y retorno de foco al disparador al cerrar (tanto tras `200 OK` como tras *"Open last playlist"*).
    - **CA-3:** con una playlist mockeada de 20 canciones en desktop (`1280×800`) y mobile (`375×812`, `320×568`), verifica que el modal respeta `max-w-4xl` en desktop y casi pantalla completa en mobile, que el contenedor interno de tracklist es desplazable (`scrollHeight > clientHeight` y `scrollTop` avanza al hacer scroll), que la cabecera y el botón de cierre no se recortan, que el `body` queda bloqueado mientras el modal está abierto y se desbloquea al cerrar, y que no hay overflow horizontal.
    - **CA-4:** verifica Dark y Light mode, cambio `EN` ↔ `ES`, `emulateMedia({ reducedMotion: "reduce" })` (`data-glass-mode="fallback"`), y ausencia de errores de consola o warnings de hidratación.
  - `e2e/prompt-composer.spec.ts` y `e2e/session-playlist-reopen.spec.ts`:
    - **CA-5:** actualizados únicamente en las aserciones inmediatamente posteriores a `200 OK` donde antes se leía `composer.status` (ahora oculto por el diálogo modal abierto), verificando el diálogo real y manteniendo todas las demás coberturas intactas.
- **Mocks / Fakes:**
  - Vitest: `PlaylistProvider` con `client` mockeado, `HTMLCanvasElement.prototype.getContext` y `window.matchMedia` mockeados para WebGL2 / `prefers-reduced-motion`, y `window.sessionStorage.clear()` en `beforeEach`/`afterEach`.
  - Playwright: `page.route("**/playlists/generate", ...)` con fixtures JSON conformes a `GeneratePlaylistResponseDto`. Nunca realizar llamadas reales a `feltlist-agent`, Deezer o iTunes.
