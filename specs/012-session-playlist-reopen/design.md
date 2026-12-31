# Design — 012-session-playlist-reopen

## Contexto y decisiones de diseño

- **Persistencia en sesión híbrida (`sessionStorage` + respaldo en memoria) sin warnings de hidratación:**
  - `src/components/playlist/playlist-session-storage.ts` encapsula la lectura, validación, escritura y limpieza del último resultado generado bajo la clave `PLAYLIST_SESSION_STORAGE_KEY = "feltlist-last-playlist"` con un sobre versionado `{ version: 1, prompt, playlist }`.
  - Para validar la integridad del payload leído de `sessionStorage` sin duplicar lógica de contrato OpenAPI, se exporta la función `isPlaylistResponse` ya existente en `src/lib/api/client.ts` (re-exportada automáticamente por `src/lib/api/index.ts`).
  - Todas las operaciones con `window.sessionStorage` verifican `typeof window !== "undefined"` y envuelven el acceso en `try/catch` para degradar silenciosamente a memoria ante `SecurityError`, `QuotaExceededError` o JSON corrupto.
- **Store externo con `useSyncExternalStore` dentro de `PlaylistProvider` (React 19 + Next.js 16 + ESLint 10):**
  - Siguiendo exactamente el patrón ya probado en `src/lib/i18n/language-provider.tsx`:
    - `PlaylistProvider` crea un store de sesión ligero por instancia con `useState(() => createPlaylistSessionStore())` y lo suscribe mediante `useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)`.
    - `getServerSnapshot()` siempre retorna `null` (SSR limpio, cero mismatches de hidratación).
    - `getSnapshot()` retorna la referencia cacheada en memoria (inicializada una sola vez desde `readStoredSessionPlaylist()` en el cliente para garantizar estabilidad referencial `Object.is`).
    - Al guardar una nueva playlist (`store.save({ prompt, playlist })`), actualiza primero el snapshot en memoria, intenta persistir con `writeStoredSessionPlaylist(...)` y notifica a los suscriptores. Así, aunque `sessionStorage` esté bloqueado, la reapertura en memoria sigue funcionando al 100%.
    - Esto evita completamente `setState` síncrono dentro de `useEffect` (`react-hooks/set-state-in-effect`) y lecturas no seguras de `window` en el render de servidor.
- **Contrato de estado de modal en `PlaylistProvider` preparado para Phase 4 (`#13`):**
  - `#12` **no** construye el diálogo visual (eso corresponde a `#13` — `013-glass-modal-shell`), pero fija el contrato exacto de estado que el modal consumirá sin cambios de arquitectura:
    - `isModalOpen: boolean` (inicialmente `false`, incluso cuando se hidrata una playlist previa desde `sessionStorage` al recargar la página).
    - `hasSavedPlaylist: boolean` (derivado: `playlist !== null`).
    - `openModal(): void` — si `playlist !== null`, establece `isModalOpen = true` sin disparar peticiones de red; si `playlist === null`, es un no-op.
    - `closeModal(): void` — establece `isModalOpen = false` manteniendo intactos `playlist`, `lastPrompt` y `sessionStorage`.
  - Transiciones de `generate()` y `cancel()`:
    - Al iniciar `generate()` válido: `status: "loading"`, `error: null`, `isModalOpen: false`, manteniendo la playlist previa guardada intacta hasta recibir respuesta.
    - Al resolver `200 OK`: guarda el nuevo resultado en el store de sesión (reemplazando el anterior en memoria y `sessionStorage`), establece `status: "success"`, `error: null`, `isModalOpen: true`.
    - Al fallar (`FeltlistApiError` distinto de `ABORTED`): `status: "error"`, `error`, `isModalOpen: false`, preservando la última playlist válida en sesión si existía.
    - Al cancelar (`cancel()`): aborta la petición, `status: "idle"`, `error: null`, `isModalOpen: false`, preservando la última playlist válida en sesión si existía.
- **Botón discreto *"Open last playlist"* en `PromptComposer`:**
  - Se renderiza únicamente cuando `hasSavedPlaylist && !isModalOpen` (cuando `playlist === null`, no renderiza nada, manteniendo `0px` de altura añadida en estado inicial `idle` para respetar el invariante above-the-fold `1280×800` de `e2e/hero.spec.ts`).
  - Es un `<button type="button">` nativo, discreto y ligero (sin abrir un nuevo contexto WebGL2, siguiendo la regla de Liquid Glass focalizado de `DESIGN.md` §1), con nombre accesible claro que incluye la etiqueta localizada (`composer.reopenLabel`: *"Open last playlist"* / *"Abrir última playlist"*) y contexto compacto de la playlist guardada (`composer.reopenSummary`: `"{title} ({count} tracks)"` / `"{title} ({count} canciones)"`).
  - Permanece `disabled={loading}` mientras una nueva generación está en curso.
  - Al hacer clic o activarlo con teclado, invoca `openModal()` directamente (cero llamadas HTTP).
  - Mantiene intacto el anuncio `role="status"` de `readySummary` cuando `status === "success" && playlist !== null` para garantizar cero regresiones con `e2e/prompt-composer.spec.ts`.
- **Contexto heredado de Engram y features `001`–`011` (para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Si el botón discreto usa un borde distinto a `--border` (p. ej. `--glass-border` o un acento Wrapped en hover), aplicar el modificador `!` (p. ej. `border-(--glass-border)!` o `hover:border-felt-blue!`).
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** prohibido llamar `setState` síncrono dentro de `useEffect` (`react-hooks/set-state-in-effect`) y prohibido leer `window.sessionStorage` durante el render inicial de servidor. Usar `useSyncExternalStore` con `getServerSnapshot: () => null`.
  - **Regla de `locale.test.ts`:** `src/lib/i18n/locale.test.ts` valida todas las claves hoja contra `EXPECTED_KEYS` y comprueba ausencia de jerga técnica (`TECHNICAL_JARGON_PATTERN`). Añadir `"composer.reopenLabel"` y `"composer.reopenSummary"` a `EXPECTED_KEYS`.
  - **Aislamiento de `sessionStorage` en tests:** limpiar `window.sessionStorage.clear()` en `afterEach` / `beforeEach` dentro de `playlist-provider.test.tsx`, `prompt-composer.test.tsx` y `playlist-session-storage.test.ts` para que una playlist guardada en un caso nunca contamine el siguiente.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, clave/esquema de `sessionStorage`, transiciones de estado en `PlaylistProvider`, accesibilidad ARIA/teclado, copia bilingüe y restricción above-the-fold (`1280×800`).
  - Quedan a criterio del Implementador la apariencia visual del botón discreto *"Open last playlist"* (ícono discreto de `lucide-react`, tratamiento de superficie hairline/glass-tint sin WebGL2 extra, truncado elegante de títulos largos con `truncate` / `min-w-0`, micro-transición respetando `prefers-reduced-motion` y acabado en Dark/Light mode dentro de `DESIGN.md` y WCAG AA `>= 4.5:1`).

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/api/client.ts` — exporta la función existente `isPlaylistResponse(body: unknown): body is GeneratePlaylistResponse`.
  - `src/components/playlist/playlist-session-storage.ts` — constantes, type guard y helpers SSR-safe para `sessionStorage`.
  - `src/components/playlist/playlist-session-storage.test.ts` — pruebas unitarias puras de serialización, validación, corrupción y errores de almacenamiento.
  - `src/lib/i18n/dictionaries.ts` — añade `composer.reopenLabel` y `composer.reopenSummary` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las nuevas claves a `EXPECTED_KEYS` y verifica paridad, interpolación y ausencia de jerga técnica.
  - `src/components/playlist/playlist-provider.tsx` — integra el store `useSyncExternalStore` de sesión y expone `isModalOpen`, `hasSavedPlaylist`, `openModal`, `closeModal`.
  - `src/components/playlist/playlist-provider.test.tsx` — pruebas unitarias del ciclo de vida de sesión, recarga/hidratación, reemplazo, cierre/reapertura y preservación ante error/cancelación.
  - `src/components/playlist/prompt-composer.tsx` — renderiza el botón discreto *"Open last playlist"* / *"Abrir última playlist"* cuando `hasSavedPlaylist && !isModalOpen`.
  - `src/components/playlist/prompt-composer.test.tsx` — pruebas de componente del flujo generar → cerrar modal → reabrir con 0 llamadas → reemplazar con nueva playlist → error/cancelación → cambio `en`/`es` → teclado.
  - `e2e/session-playlist-reopen.spec.ts` — suite E2E offline en Playwright con `page.route`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido dentro de `en.composer`:
reopenLabel: "Open last playlist",
reopenSummary: "{title} ({count} tracks)",

// Añadido dentro de `es.composer`:
reopenLabel: "Abrir última playlist",
reopenSummary: "{title} ({count} canciones)",
```

- **Firmas exportadas:**

```ts
// src/lib/api/client.ts (re-exportado desde src/lib/api/index.ts)
export function isPlaylistResponse(body: unknown): body is GeneratePlaylistResponse;
```

```ts
// src/components/playlist/playlist-session-storage.ts
import type { GeneratePlaylistResponse } from "@/lib/api";

export const PLAYLIST_SESSION_STORAGE_KEY = "feltlist-last-playlist";
export const PLAYLIST_SESSION_SCHEMA_VERSION = 1 as const;

export interface StoredSessionPlaylist {
  readonly version: typeof PLAYLIST_SESSION_SCHEMA_VERSION;
  readonly prompt: string;
  readonly playlist: GeneratePlaylistResponse;
}

export function isStoredSessionPlaylist(value: unknown): value is StoredSessionPlaylist;
export function readStoredSessionPlaylist(): StoredSessionPlaylist | null;
export function writeStoredSessionPlaylist(entry: {
  prompt: string;
  playlist: GeneratePlaylistResponse;
}): void;
export function clearStoredSessionPlaylist(): void;
```

```tsx
// src/components/playlist/playlist-provider.tsx
export interface PlaylistContextValue {
  status: PlaylistGenerationStatus;
  playlist: GeneratePlaylistResponse | null;
  lastPrompt: string | null;
  error: FeltlistApiError | null;
  isModalOpen: boolean;
  hasSavedPlaylist: boolean;
  generate: (rawPrompt: string) => Promise<GeneratePlaylistResponse | null>;
  cancel: () => void;
  clearError: () => void;
  openModal: () => void;
  closeModal: () => void;
}
```

- **Estados obligatorios:**
  - `idle` (sin playlist en sesión): `playlist === null`, `hasSavedPlaylist === false`, `isModalOpen === false`; no se renderiza el botón *"Open last playlist"*.
  - `idle` (hidratado desde `sessionStorage` tras recarga): `playlist !== null`, `hasSavedPlaylist === true`, `isModalOpen === false`; el botón *"Open last playlist"* se muestra habilitado junto al compositor.
  - `loading`: `isModalOpen === false`; si existía una playlist previa, sigue guardada en sesión y el botón de reapertura se muestra deshabilitado (`disabled`) para no abrir la anterior durante la generación.
  - `success` (`complete` / `partial`): `playlist` guardado/reemplazado en memoria y `sessionStorage`, `hasSavedPlaylist === true`, `isModalOpen === true` (botón de reapertura oculto mientras el modal está abierto); al llamar `closeModal()`, `isModalOpen` pasa a `false` y el botón aparece de inmediato.
  - `error`: `isModalOpen === false`; si existía una playlist previa válida, se conserva intacta y el botón *"Open last playlist"* permanece disponible junto al banner de error.
  - No aplica estado `playing` ni `empty` de tracklist en esta feature (Phase 4).

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/components/playlist/playlist-session-storage.test.ts`:
    - **CA-1 / CA-4:** verifica escritura y lectura round-trip de `StoredSessionPlaylist` (tanto `fulfillment.status: "complete"` como `"partial"` y tracks con `previewUrl: null`), `clearStoredSessionPlaylist()`, rechazo silencioso (`null`) ante JSON corrupto, `version` incorrecta, `prompt` faltante o `playlist` inválido según `isPlaylistResponse`, y manejo seguro sin lanzar excepciones ante `SecurityError` / `QuotaExceededError`.
  - `src/lib/i18n/locale.test.ts`:
    - **CA-2:** agrega `"composer.reopenLabel"` y `"composer.reopenSummary"` a `EXPECTED_KEYS`, verifica paridad no vacía `en`/`es`, interpolación `{ title, count }` y cumplimiento de `TECHNICAL_JARGON_PATTERN`.
  - `src/components/playlist/playlist-provider.test.tsx`:
    - **CA-1 / CA-2 / CA-3 / CA-4:** limpia `sessionStorage` entre pruebas; verifica que `generate()` exitoso persiste en `sessionStorage` y abre `isModalOpen: true`; `closeModal()` cambia `isModalOpen` a `false` preservando `playlist`, `lastPrompt` y `hasSavedPlaylist: true`; `openModal()` vuelve `isModalOpen` a `true` con `0` llamadas adicionales al cliente; `openModal()` sin playlist guardada es no-op; montar un nuevo `PlaylistProvider` con datos válidos en `sessionStorage` hidrata `playlist` y `lastPrompt` con `isModalOpen: false` y `status: "idle"`; generar una segunda playlist reemplaza el caché en memoria y `sessionStorage` limpiamente; un `generate()` fallido o cancelado preserva la playlist previa guardada; un `sessionStorage` con `SecurityError` o JSON corrupto degrada a memoria sin lanzar errores.
  - `src/components/playlist/prompt-composer.test.tsx`:
    - **CA-1 / CA-2 / CA-3 / CA-4:** usando un consumidor auxiliar de `usePlaylist()` en el test para simular cierre/apertura del modal (`closeModal()` / lectura de `isModalOpen`):
      - En estado inicial sin playlist guardada, no existe ningún botón *"Open last playlist"*.
      - Tras generar una playlist (`200 OK`), `isModalOpen` es `true` y el botón no se muestra; al invocar `closeModal()`, aparece el botón *"Open last playlist"* con el título y cantidad de canciones; activarlo por clic o teclado reabre el modal (`isModalOpen === true`) con **0** llamadas extra a `generatePlaylist`.
      - Al generar una segunda playlist, reemplaza el caché y al cerrar el modal el botón refleja el nuevo título/conteo.
      - Mientras una segunda generación está en `loading`, el botón queda `disabled`; si la segunda generación falla o se cancela, el botón sigue disponible para reabrir la primera playlist.
      - Cambiar idioma `en` ↔ `es` actualiza *"Open last playlist"* ↔ *"Abrir última playlist"* y el resumen en vivo.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/session-playlist-reopen.spec.ts`:
    - **CA-1 / CA-2:** genera una playlist vía `POST /playlists/generate` mockeado (`page.route`, `postCount === 1`), recarga la página (`page.reload()`) y verifica que con **0** llamadas nuevas a `/playlists/generate` aparece el botón discreto *"Open last playlist"* con el título y conteo de la playlist guardada, y que al hacer clic o activarlo por teclado reabre la playlist sin disparar ninguna solicitud HTTP (`postCount` sigue en `1`).
    - **CA-3:** genera una segunda playlist con otro título/conteo (`postCount === 2`), recarga y verifica que el caché de sesión fue reemplazado limpiamente mostrando la segunda playlist; simula además un fallo `503` en un tercer intento verificando que la segunda playlist guardada sigue disponible en el botón *"Open last playlist"*.
    - **CA-4:** inyecta datos corruptos en `sessionStorage` antes de cargar `/` y verifica arranque limpio sin errores ni botón fantasma; comprueba cambio `EN` ↔ `ES` (*"Open last playlist"* ↔ *"Abrir última playlist"*), Dark/Light mode, `reducedMotion: "reduce"`, y viewports desktop (`1280×800`) y mobile (`375×812`, `320×568`) sin overflow horizontal ni warnings de hidratación/consola.
  - **Regresión (`CA-5`):** todas las suites E2E y unitarias existentes en verde.
- **Mocks / Fakes:**
  - Vitest: cliente mock inyectado en `<PlaylistProvider client={mockClient}>` y `vi.spyOn(Storage.prototype, ...)` para simular `SecurityError` / `QuotaExceededError`.
  - Playwright: `page.route("**/playlists/generate", ...)` devolviendo respuestas JSON mockeadas conformes a `GeneratePlaylistResponseDto` / `ErrorEnvelopeDto` y `page.addInitScript` para probar `sessionStorage` corrupto. Nunca llamadas reales a `feltlist-agent`, Deezer o iTunes.
