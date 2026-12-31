# Design — 015-playlist-tracklist-attribution

## Contexto y decisiones de diseño

- **Composición limpia sobre `PlaylistModal` (`013`) y `PlaylistHeader` (`014`) preparando `#16` y `#17`:**
  - `PlaylistModal` ya reserva 3 slots en `GlassModal`: `header` (`PlaylistHeader`), `children` (cuerpo desplazable `tracklistRegionLabel`) y `footer` (`playerRegionLabel`, reservado en exclusiva para el mini-reproductor fijo de `#17`).
  - `PlaylistTracklist` reemplaza la lista temporal de `PlaylistModal` dentro del cuerpo desplazable (`children`) y renderiza:
    1. La lista ordenada (`<ol>`) de `TrackRow` (o `modal.emptyTracklist` si `tracks.length === 0`).
    2. `<ProviderAttribution />` al final del cuerpo desplazable (como `<footer>` con `aria-label={modal.tracklist.attributionRegionLabel}`). Ubicar la atribución al cierre del tracklist evita ocupar altura fija en mobile (`320×568`) y deja el slot `footer` del modal 100% libre para el mini-reproductor de `#17`.
  - Para que `#16` (`016-audio-preview-engine`) y `#17` (`017-pinned-mini-player`) se conecten sin refactorizar `TrackRow` ni `PlaylistTracklist`, tanto `PlaylistTracklist` como `PlaylistModal` exponen props opcionales de reproducción controlada:
    - `activeTrackId?: string | null` (identificado por `track.deezerTrackId`)
    - `isPlaying?: boolean`
    - `onToggleTrack?: (track: PlaylistTrack) => void`
    Cuando `onToggleTrack` todavía no está cableado (durante `#15`), el botón de avance sigue siendo un `<button type="button">` accesible y seguro (invoca `onToggleTrack?.(track)` sin lanzar errores).
- **Lógica pura desacoplada en `playlist-tracklist-utils.ts`:**
  - Reutiliza `formatPlaylistDuration` de `./playlist-header-utils` (re-exportado como `formatTrackDuration`) para garantizar coherencia total de formato (`mm:ss` / `h:mm:ss`) entre cabecera y filas.
  - `hasTrackPreview(track)`: devuelve `true` únicamente si `track.previewSource !== "none"` y `sanitizeExternalUrl(track.previewUrl) !== null`.
  - `sanitizeExternalUrl(url, fallback)`: valida con `new URL(trimmed)` que el protocolo sea `http:` o `https:` (bloquea `javascript:`, `data:` en enlaces externos y cadenas vacías), devolviendo `fallback ?? null` si no es válida.
  - `normalizeTrackCoverUrl(coverUrl)`: limpia espacios y devuelve `string | null` (acepta `http:`, `https:` y `data:image/` para portadas inline offline en tests E2E).
  - `resolveAttribution(attribution)`: garantiza siempre el bloque de Deezer (`name: "Deezer"`, `url` saneada con fallback `"https://www.deezer.com"`) y solo construye el bloque de iTunes cuando `attribution.providers.includes("itunes")` (con `notice: attribution.itunes?.notice?.trim() || "provided courtesy of iTunes"` y `url` saneada con fallback `"https://www.apple.com/itunes/"`).
- **Portada por canción resiliente (`TrackCover` interno en `track-row.tsx`):**
  - Usa `<img>` estándar (`loading="lazy"`, `decoding="async"`, `referrerPolicy="no-referrer"`, `alt=""`) con `onError` y reseteo limpio por `key={coverUrl}` (igual que `CoverCollage` en `#14`) para evitar `setState` síncrono dentro de `useEffect` (regla `react-hooks/set-state-in-effect` de ESLint 10 / React 19).
  - Cuando `coverUrl === null` o falla al cargar, renderiza un placeholder cuadrado con icono `Music2` (`aria-hidden="true"`) manteniendo las mismas dimensiones cuadradas (`aspect-square`, `shrink-0`) sin dejar `<img>` roto en el DOM.
- **Accesibilidad, teclado y semántica en `TrackRow` y `ProviderAttribution`:**
  - **Botón play/pause (canción con avance):** `<button type="button" aria-pressed={isTrackPlaying} aria-label={...}>` con icono Play/Pause (`aria-hidden="true"`). Cuando `isTrackPlaying` es `true`, resalta visualmente la fila activa usando acento `--felt-green` / `--felt-blue` de `DESIGN.md` y expone `data-playing="true"` (opcional/limpio para inspección sin fragilidad).
  - **Estado sin avance (`!hasTrackPreview(track)`):** NO renderiza botón de play activo; muestra una insignia/etiqueta clara con el texto localizado `modal.tracklist.noPreviewBadge` (`"No preview"` / `"Sin avance"`) y `aria-label={t("modal.tracklist.noPreviewAriaLabel", { title: track.title })}` (o texto visible + contexto claro), manteniendo la fila y el enlace `externalUrl` completamente visibles y operables.
  - **Badge explícito (`track.explicit === true`):** muestra la insignia visual compacta `"E"` con texto accesible (`aria-label={modal.tracklist.explicitLabel}` o `<span aria-hidden="true">E</span><span className="sr-only">{modal.tracklist.explicitLabel}</span>`) para que tanto usuarios visuales como lectores de pantalla lo identifiquen en `en`/`es`.
  - **Duración:** siempre con `font-mono tabular-nums` y etiqueta accesible (`sr-only` `modal.tracklist.durationLabel` o `aria-label`).
  - **Enlace externo (`externalUrl`):** `<a href={safeExternalUrl} target="_blank" rel="noopener noreferrer" aria-label={t("modal.tracklist.openExternalAriaLabel", { title, artist })}>`. Si `safeExternalUrl` es `null` (caso defensivo), omite el `<a>` en lugar de renderizar un enlace roto o inseguro.
  - **Atribución legal (`ProviderAttribution`):**
    - Crédito a **Deezer** siempre visible con enlace `target="_blank" rel="noopener noreferrer"`.
    - Cuando `itunes` está presente, muestra literalmente la frase `notice` (`"provided courtesy of iTunes"`) junto al enlace a iTunes —conservando la frase legal exacta tanto en `en` como en `es`.
- **Contexto heredado de Engram y features `001`–`014` (importante para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Cualquier borde distinto de `--border` (p. ej. borde de fila activa, chip `No preview`, badge `E` o separador glass) debe llevar `!` (p. ej. `border-(--glass-border)!` o `border-felt-green/45!`).
  - **Contraste WCAG AA en Dark y Light mode:** garantizar contraste `>= 4.5:1` en metadatos secundarios (`artist`, `album`, `reason`, `No preview`, atribución) sobre la superficie glass en ambos temas.
  - **Regla de `src/lib/i18n/locale.test.ts`:** todas las claves hoja nuevas bajo `modal.tracklist.*` deben añadirse a `EXPECTED_KEYS`, tener traducción no vacía distinta en `en` y `es`, y no contener palabras prohibidas por `TECHNICAL_JARGON_PATTERN` (`api`, `json`, `http`, `llm`, `webgl`, `endpoint`, `pipeline`, etc.).
  - **Tests E2E 100% offline:** las 4 suites E2E existentes (`e2e/glass-modal.spec.ts`, `e2e/prompt-composer.spec.ts`, `e2e/session-playlist-reopen.spec.ts`, `e2e/playlist-header-summary.spec.ts`) ya usan data URIs SVG en `coverUrl` de sus fixtures; la nueva suite `e2e/playlist-tracklist-attribution.spec.ts` debe seguir exactamente el mismo patrón (`data:image/svg+xml` y `http://offline-covers.feltlist.test/**` interceptado con `page.route` para probar portadas 404).
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, semántica ARIA/teclado, reglas del contrato OpenAPI, degradación de portadas, estado sin preview, atribución legal exacta, `tabular-nums`, `en`/`es`, Dark/Light y ausencia de overflow.
  - Quedan a criterio del Implementador la disposición interna de cada fila en mobile y desktop (overlay o columna del botón play, jerarquía de álbum/`reason`, densidad, hover/active states, estilo del badge `E` y de la píldora `No preview`, y el diseño editorial limpio del pie de atribución) dentro de `DESIGN.md`.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade `modal.tracklist.*` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade `modal.tracklist.*` a `EXPECTED_KEYS` y valida paridad, interpolación y ausencia de jerga técnica.
  - `src/components/playlist/playlist-tracklist-utils.ts` — utilidades puras para previews, URLs seguras, portadas, `reason`, duración y atribución.
  - `src/components/playlist/playlist-tracklist-utils.test.ts` — pruebas unitarias de todas las utilidades y casos límite.
  - `src/components/playlist/track-row.tsx` — componente `"use client"` `TrackRow` (con portada resiliente).
  - `src/components/playlist/provider-attribution.tsx` — componente `"use client"` `ProviderAttribution`.
  - `src/components/playlist/playlist-tracklist.tsx` — componente `"use client"` `PlaylistTracklist`.
  - `src/components/playlist/playlist-tracklist.test.tsx` — pruebas de componente de `TrackRow`, `ProviderAttribution` y `PlaylistTracklist`.
  - `src/components/playlist/playlist-modal.tsx` — conecta `<PlaylistTracklist />` por defecto y expone props opcionales de reproducción.
  - `src/components/playlist/playlist-modal.test.tsx` — verifica integración de `PlaylistTracklist` y `ProviderAttribution` en `PlaylistModal`.
  - `e2e/playlist-tracklist-attribution.spec.ts` — nueva suite E2E 100% offline para `#15`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts` dentro de `modal`):**

```ts
// Añadido dentro de `en.modal`:
tracklist: {
  playPreviewLabel: "Play 30-second preview of {title} by {artist}",
  pausePreviewLabel: "Pause preview of {title} by {artist}",
  playingStatus: "Playing",
  noPreviewBadge: "No preview",
  noPreviewAriaLabel: "No 30-second preview available for {title}",
  explicitLabel: "Explicit",
  openExternalLabel: "Open in Deezer",
  openExternalAriaLabel: "Open {title} by {artist} on Deezer (opens in a new tab)",
  durationLabel: "Duration",
  attributionRegionLabel: "Music catalog attribution",
  poweredByDeezer: "Catalog & metadata by",
  deezerLinkAriaLabel: "Visit Deezer (opens in a new tab)",
  itunesLinkAriaLabel: "Visit iTunes (opens in a new tab)",
},

// Añadido dentro de `es.modal`:
tracklist: {
  playPreviewLabel: "Reproducir avance de 30 segundos de {title} por {artist}",
  pausePreviewLabel: "Pausar avance de {title} por {artist}",
  playingStatus: "Reproduciendo",
  noPreviewBadge: "Sin avance",
  noPreviewAriaLabel: "No hay avance de 30 segundos disponible para {title}",
  explicitLabel: "Explícita",
  openExternalLabel: "Abrir en Deezer",
  openExternalAriaLabel: "Abrir {title} de {artist} en Deezer (se abre en una nueva pestaña)",
  durationLabel: "Duración",
  attributionRegionLabel: "Atribución del catálogo musical",
  poweredByDeezer: "Catálogo y metadatos de",
  deezerLinkAriaLabel: "Visitar Deezer (se abre en una nueva pestaña)",
  itunesLinkAriaLabel: "Visitar iTunes (se abre en una nueva pestaña)",
},
```

- **Firmas exportadas:**

```ts
// src/components/playlist/playlist-tracklist-utils.ts
import type { PlaylistAttribution, PlaylistTrack } from "@/lib/api";

export const DEFAULT_DEEZER_URL = "https://www.deezer.com";
export const DEFAULT_ITUNES_URL = "https://www.apple.com/itunes/";
export const DEFAULT_ITUNES_NOTICE = "provided courtesy of iTunes";

export interface ResolvedDeezerAttribution {
  name: "Deezer";
  url: string;
}

export interface ResolvedItunesAttribution {
  name: "iTunes";
  notice: string;
  url: string;
}

export interface ResolvedAttribution {
  deezer: ResolvedDeezerAttribution;
  itunes: ResolvedItunesAttribution | null;
}

export { formatPlaylistDuration as formatTrackDuration } from "./playlist-header-utils";
export function sanitizeExternalUrl(
  url: string | null | undefined,
  fallback?: string,
): string | null;
export function normalizeTrackCoverUrl(coverUrl: string | null | undefined): string | null;
export function normalizeTrackReason(reason: string | undefined): string | null;
export function hasTrackPreview(track: Pick<PlaylistTrack, "previewUrl" | "previewSource">): boolean;
export function resolveAttribution(attribution: PlaylistAttribution): ResolvedAttribution;
```

```tsx
// src/components/playlist/track-row.tsx
import type { PlaylistTrack } from "@/lib/api";

export interface TrackRowProps {
  track: PlaylistTrack;
  index: number;
  isActive?: boolean;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  className?: string;
}

export function TrackRow(props: TrackRowProps): React.JSX.Element;
```

```tsx
// src/components/playlist/provider-attribution.tsx
import type { PlaylistAttribution } from "@/lib/api";

export interface ProviderAttributionProps {
  attribution: PlaylistAttribution;
  className?: string;
}

export function ProviderAttribution(props: ProviderAttributionProps): React.JSX.Element;
```

```tsx
// src/components/playlist/playlist-tracklist.tsx
import type { PlaylistAttribution, PlaylistTrack } from "@/lib/api";

export interface PlaylistTracklistProps {
  tracks: readonly PlaylistTrack[];
  attribution: PlaylistAttribution;
  activeTrackId?: string | null;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  className?: string;
}

export function PlaylistTracklist(props: PlaylistTracklistProps): React.JSX.Element;
```

```tsx
// src/components/playlist/playlist-modal.tsx (extensión compatible hacia atrás)
export interface PlaylistModalProps {
  renderHeader?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderTracklist?: (playlist: GeneratePlaylistResponse) => ReactNode;
  renderFooter?: (playlist: GeneratePlaylistResponse) => ReactNode;
  activeTrackId?: string | null;
  isPlaying?: boolean;
  onToggleTrack?: (track: PlaylistTrack) => void;
  onBeforeClose?: () => void;
  forceFallback?: boolean;
  className?: string;
}
```

- **Estados obligatorios:**
  - `idle` / `loading` / `error`: gestionados por `PlaylistProvider` y `PromptComposer`; `PlaylistTracklist` solo se monta cuando `playlist !== null` y el modal está abierto.
  - `complete` / `partial`: `PlaylistTracklist` renderiza todas las canciones recibidas y el bloque de atribución independientemente del estado `fulfillment`.
  - `empty` (`tracks.length === 0`): muestra `modal.emptyTracklist` y mantiene visible `<ProviderAttribution />`.
  - `playing`: cuando `activeTrackId === track.deezerTrackId` y `isPlaying === true`, el botón de esa canción refleja `aria-pressed="true"`, etiqueta `pausePreviewLabel` y estilo visual de pista activa.
  - `no-preview`: cuando `!hasTrackPreview(track)`, la canción permanece visible con etiqueta clara `noPreviewBadge`, sin botón play activo y con enlace `externalUrl` operativo.
- **Códigos de error:**
  - Sin nuevos códigos HTTP; consume únicamente `PlaylistTrack` y `PlaylistAttribution` de `GeneratePlaylistResponse` (`openapi/openapi.json`).

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-2 / CA-3 / CA-4:** registra las 13 claves `modal.tracklist.*` en `EXPECTED_KEYS`, comprueba paridad no vacía `en`/`es`, interpolación (`playPreviewLabel`, `pausePreviewLabel`, `noPreviewAriaLabel`, `openExternalAriaLabel`) y ausencia de jerga técnica.
  - `src/components/playlist/playlist-tracklist-utils.test.ts`:
    - **CA-1 / CA-2:** prueba `hasTrackPreview` (`deezer`, `itunes`, `none`, `previewUrl: null`, whitespace, URL no `http(s)`), `sanitizeExternalUrl` (`https:`, `http:`, `javascript:`, vacío, fallback), `normalizeTrackCoverUrl` (`https:`, `data:image/svg+xml`, `null`, vacío, `javascript:`), `normalizeTrackReason` (texto normal, whitespace, `undefined`) y `formatTrackDuration`.
    - **CA-3:** prueba `resolveAttribution` con `["deezer"]` (`itunes: null`), `["deezer", "itunes"]` completo, `["deezer", "itunes"]` con `itunes` omitido o `notice` vacío (fallback `"provided courtesy of iTunes"` y URL segura), y URLs inválidas saneadas al fallback.
  - `src/components/playlist/playlist-tracklist.test.tsx`:
    - **CA-1:** verifica portada cuadrada (y fallback limpio con `coverUrl: null` y tras `fireEvent.error(img)` sin contaminar nueva canción), título, artista, álbum, duración con `tabular-nums`, badge `E` únicamente en `explicit: true`, `reason` presente u omitido si vacío, y enlace `externalUrl` con `target="_blank"` y `rel="noopener noreferrer"`.
    - **CA-2:** verifica botón play/pause accesible para canciones con avance (`aria-pressed="false"` → `"true"` según `activeTrackId`/`isPlaying`, llama `onToggleTrack(track)` al clic); verifica que canciones con `previewUrl: null` / `previewSource: "none"` siguen visibles, muestran `No preview` / `Sin avance`, no tienen botón play activo y conservan su enlace `externalUrl`.
    - **CA-3:** verifica `ProviderAttribution` mostrando Deezer siempre y *"provided courtesy of iTunes"* solo cuando `providers` incluye `"itunes"` (conservando la frase literal en `en` y `es`).
    - **CA-4:** verifica cambio en vivo `en` ↔ `es` y renderizado de lista vacía (`modal.emptyTracklist`) conservando la atribución.
  - `src/components/playlist/playlist-modal.test.tsx`:
    - **CA-1 / CA-2 / CA-3 / CA-5:** verifica que `PlaylistModal` renderiza `PlaylistTracklist` y `ProviderAttribution` por defecto, reenvía `activeTrackId`, `isPlaying` y `onToggleTrack`, mantiene `renderTracklist` override y no regresa foco ni cierre.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/playlist-tracklist-attribution.spec.ts`:
    - **CA-1:** genera una playlist con mezcla de canciones (explícita y limpia, con y sin `reason`, con portada válida, `coverUrl: null` y portada `404` vía `page.route` en `http://offline-covers.feltlist.test/**`), verificando portadas cargadas (`naturalWidth > 0`), ausencia de imágenes rotas visibles, título, artista, álbum, duración `tabular-nums`, badge `E` solo en explícitas, `reason` y enlace externo con `target="_blank"` y `rel`.
    - **CA-2:** verifica que canciones con avance exponen botón play accesible y canciones con `previewUrl: null` (`previewSource: "none"`) permanecen visibles con etiqueta `No preview` / `Sin avance` y su enlace externo.
    - **CA-3:** prueba una playlist con `providers: ["deezer"]` (Deezer visible, sin texto de iTunes) y otra con `providers: ["deezer", "itunes"]` (Deezer visible y *"provided courtesy of iTunes"* visible en `en` y en `es`).
    - **CA-4 / CA-5:** verifica Dark y Light mode, cambio `EN` ↔ `ES`, `emulateMedia({ reducedMotion: "reduce" })`, viewports desktop (`1280×800`) y mobile (`375×812`, `320×568`) sin overflow horizontal ni recorte del scroll, y cero errores de consola inesperados o warnings de hidratación.
- **Mocks / Fakes:**
  - Vitest: fixtures tipados de `PlaylistTrack`, `PlaylistAttribution` y `GeneratePlaylistResponse`; `fireEvent.error` para fallos de carga de portada; `vi.fn()` para `onToggleTrack`.
  - Playwright: `page.route("**/playlists/generate", ...)`, portadas `data:image/svg+xml` y `page.route("http://offline-covers.feltlist.test/**", ...)` para simular `404`. Nunca realizar llamadas reales a `feltlist-agent`, Deezer o iTunes.
