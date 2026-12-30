# Design — 009-prompt-composer

## Contexto y decisiones de diseño

- **Arquitectura modular lista para toda la Phase 3 (`#9`–`#12`) y el Modal (`#13`):**
  - El código de la feature vive en `src/components/playlist/` (siguiendo `docs/architecture.md`), separado en tres piezas pequeñas y desacopladas:
    1. `src/components/playlist/prompt-validation.ts` — lógica pura de conteo de puntos de código Unicode, validación `3`–`1000` y catálogo tipado de 4 chips de ejemplo (`EXAMPLE_PROMPTS`).
    2. `src/components/playlist/playlist-provider.tsx` — `"use client"` `PlaylistProvider` y `usePlaylist()` que centralizan el ciclo de vida de `POST /playlists/generate` (`status`, `playlist`, `lastPrompt`, `error`, `generate`, `cancel`, `clearError`). Al dejar `cancel()` y `clearError()` ya definidos en el contrato del contexto, `#10` (Wrapped loading + cancelación), `#11` (feedback por `error.code` + `Retry-After`), `#12` (reapertura desde sesión) y `#13` (modal Glass) se conectan sin reescribir el compositor.
    3. `src/components/playlist/prompt-composer.tsx` — `"use client"` `PromptComposer` montado en el slot `composer` de `HeroSection`.
- **Superficie Liquid Glass focalizada (`DESIGN.md` §1 y §4.1):**
  - `PromptComposer` envuelve el formulario del input en `GlassCard` (`@/components/ui/glass`) y usa `GlassActionButton` (`type="submit"`) como disparador principal de generación.
  - Los 4 chips de ejemplo deben mantenerse ligeros (botones nativos `<button type="button">` con bordes hairline y tokens de `globals.css`, **sin** abrir 4 contextos WebGL2 adicionales) para cumplir la regla de Liquid Glass focalizado y cuidar el rendimiento gráfico.
  - `GlassCard` y `GlassActionButton` ya heredan de `004-liquid-glass-primitives` la detección SSR-safe de WebGL2 (`useSyncExternalStore`), el fallback automático a `backdrop-filter: blur()` + `--glass-bg` / `--glass-border` cuando WebGL2 no está disponible o falla el contexto, y el respeto a `prefers-reduced-motion: reduce`.
- **Validación Unicode fiel a `openapi/openapi.json`:**
  - `GeneratePlaylistRequestDto.prompt` exige `3–1000 Unicode code points after trimming whitespace`.
  - `countUnicodeCodePoints(value)` usa `Array.from(value).length`.
  - `validatePrompt(rawPrompt)` aplica `rawPrompt.trim()`, cuenta los puntos de código y devuelve un objeto discriminado (`status: "valid" | "too_short" | "too_long"`, `trimmed`, `length`, `remaining`, `overflow`).
  - El `<textarea>` **no** usa el atributo HTML `maxLength`, permitiendo pegar textos largos y recibir guía inline clara (`overflow` caracteres de más) antes de corregir y enviar.
  - La guía de `"too_long"` aparece en vivo en cuanto `length > 1000`; la guía de `"too_short"` aparece al intentar enviar el formulario (evitando ruido visual en estado inicial vacío) y desaparece en cuanto el usuario edita el texto a un rango válido o selecciona un chip.
- **Interacción de los chips de ejemplo y teclado:**
  - Al activar un chip (`click`, `Enter` o `Space`), el compositor:
    1. Establece el texto del `<textarea>` al prompt localizado del chip (`translate(locale, chip.promptKey)`).
    2. Limpia cualquier error de validación local (`showTooShortError = false`) y llama a `clearError()` si existía un error de API previo.
    3. Enfoca el `<textarea>` colocando el cursor al final para que el usuario pueda editar o enviar inmediatamente.
    4. **No** dispara `generate()` automáticamente.
  - En el `<textarea>`:
    - `Enter` (sin `Shift`, sin `Alt`, y con `!event.nativeEvent.isComposing`) o `Ctrl+Enter` / `Meta+Enter` dispara el envío del formulario (`event.currentTarget.form?.requestSubmit()`).
    - `Shift+Enter` conserva el comportamiento nativo de insertar salto de línea.
- **Integración en `HomePage` y compatibilidad con `e2e/hero.spec.ts`:**
  - `src/app/page.tsx` envuelve el contenido de `<main>` con `<PlaylistProvider>` y pasa `composer={<PromptComposer />}` a `<HeroSection composer={<PromptComposer />} stage={<CoverDeck />} />`.
  - **Restricción crítica de `e2e/hero.spec.ts`:** la suite existente verifica en desktop `1280×800` (tanto en `en` como en `es`, Dark y Light) que toda la columna izquierda (`eyebrow`, `h1`, `tagline`, `composerRegion`) quepa **above the fold** (`box.y + box.height <= 800`). El Implementador debe mantener `PromptComposer` compacto y proporcionado verticalmente para no romper este invariante.
  - En `e2e/hero.spec.ts` se retira la llamada `expectNoFakeInteractiveControls(hero.composerRegion, ...)` (que validaba el antiguo placeholder `Waveform` sin controles antes de `#9`, igual que en `#7` se retiró para `stageRegion`).
- **Contexto heredado de Engram y features `001`–`008` (para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Si un control o chip necesita un borde distinto a `--border` (p. ej. estado error o `--glass-border`), usar el modificador `!` (p. ej. `border-(--glass-border)!` o `border-felt-coral!`).
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** `eslint-config-next` aplica `react-hooks/set-state-in-effect`. No llamar `setState` síncrono dentro de `useEffect` ni leer `window` en el render inicial; derivar estado directamente durante el render o actualizarlo en manejadores de eventos / callbacks asíncronos.
  - **Regla de `locale.test.ts`:** `src/lib/i18n/locale.test.ts` mantiene un arreglo explícito `EXPECTED_KEYS` que compara todas las claves hoja de `en` y `es`. Toda nueva clave bajo `composer.*` en `src/lib/i18n/dictionaries.ts` debe agregarse también a `EXPECTED_KEYS`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, validación Unicode, accesibilidad ARIA/teclado, copia bilingüe y restricción above-the-fold (`1280×800`).
  - Quedan a criterio del Implementador la composición visual del formulario dentro de `GlassCard`, el foco luminoso con acentos Wrapped al enfocar el textarea, la estilización de los 4 chips de ejemplo, la ubicación y peso visual del contador `tabular-nums`, el ícono de `GlassActionButton` y el acabado en Dark y Light mode respetando `DESIGN.md` y contraste WCAG AA (`>= 4.5:1`).

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade el namespace `composer` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las nuevas claves `composer.*` a `EXPECTED_KEYS` y pruebas de interpolación.
  - `src/components/playlist/prompt-validation.ts` — constantes de longitud, conteo Unicode, validación y catálogo `EXAMPLE_PROMPTS`.
  - `src/components/playlist/prompt-validation.test.ts` — pruebas unitarias puras de validación y catálogo.
  - `src/components/playlist/playlist-provider.tsx` — `PlaylistProvider`, `usePlaylist` y tipos de estado.
  - `src/components/playlist/playlist-provider.test.tsx` — pruebas unitarias del ciclo de vida del estado y cliente mockeado.
  - `src/components/playlist/prompt-composer.tsx` — componente `PromptComposer`.
  - `src/components/playlist/prompt-composer.test.tsx` — pruebas de componente basadas en comportamiento y roles ARIA.
  - `src/app/page.tsx` — monta `<PlaylistProvider>` y `<HeroSection composer={<PromptComposer />} stage={<CoverDeck />} />`.
  - `e2e/hero.spec.ts` — retira `expectNoFakeInteractiveControls` del slot `composer`.
  - `e2e/prompt-composer.spec.ts` — nueva suite E2E offline en Playwright con `page.route`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido en `en`:
composer: {
  inputLabel: "Describe your mood, moment, or time limit",
  placeholder: "e.g. 30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
  submitLabel: "Generate",
  submittingLabel: "Generating…",
  charCount: "{count} / {max}",
  hint: "Write at least {min} characters — include mood, activity, or duration.",
  tooShortError: "Please enter at least {min} characters so we can match real tracks.",
  tooLongError: "Prompt is {overflow} characters over the {max}-character limit.",
  examplesLabel: "Try an example prompt",
  readySummary: "Playlist ready: {title} ({count} tracks)",
  submitFallbackError: "Could not generate your playlist right now. Please try again.",
  examples: {
    morningRunLabel: "30 min morning run",
    morningRunPrompt: "30 minutes of upbeat indie rock for a morning run, no explicit lyrics",
    lateNightFocusLabel: "Late-night focus",
    lateNightFocusPrompt:
      "Warm instrumental lo-fi and ambient tracks for 45 minutes of deep late-night focus",
    sunsetDriveLabel: "Sunset drive",
    sunsetDrivePrompt:
      "Dreamy synthwave and indie pop for a coastal sunset drive, mix of hits and hidden gems",
    rainyCafeLabel: "Rainy café jazz",
    rainyCafePrompt:
      "Cozy acoustic soul and soft jazz for a rainy afternoon in a café, clean tracks only",
  },
}

// Añadido en `es`:
composer: {
  inputLabel: "Describe tu estado de ánimo, momento o tiempo disponible",
  placeholder:
    "ej. 30 minutos de indie rock energético para correr por la mañana, sin letras explícitas",
  submitLabel: "Generar",
  submittingLabel: "Generando…",
  charCount: "{count} / {max}",
  hint: "Escribe al menos {min} caracteres: incluye ánimo, actividad o duración.",
  tooShortError: "Escribe al menos {min} caracteres para encontrar canciones reales.",
  tooLongError: "El prompt supera el límite de {max} caracteres por {overflow}.",
  examplesLabel: "Prueba un prompt de ejemplo",
  readySummary: "Playlist lista: {title} ({count} canciones)",
  submitFallbackError: "No pudimos generar tu playlist en este momento. Inténtalo de nuevo.",
  examples: {
    morningRunLabel: "30 min corriendo",
    morningRunPrompt:
      "30 minutos de indie rock energético para salir a correr por la mañana, sin letras explícitas",
    lateNightFocusLabel: "Enfoque nocturno",
    lateNightFocusPrompt:
      "Lo-fi instrumental cálido y ambient para 45 minutos de concentración nocturna",
    sunsetDriveLabel: "Atardecer en ruta",
    sunsetDrivePrompt:
      "Synthwave soñador e indie pop para manejar al atardecer, mezclando clásicos y descubrimientos",
    rainyCafeLabel: "Café con lluvia",
    rainyCafePrompt:
      "Soul acústico y jazz suave para una tarde lluviosa en un café, solo canciones limpias",
  },
}
```

- **Firmas exportadas:**

```ts
// src/components/playlist/prompt-validation.ts
import type { TranslationKey } from "@/lib/i18n";

export const PROMPT_MIN_LENGTH = 3;
export const PROMPT_MAX_LENGTH = 1000;

export type PromptValidationStatus = "valid" | "too_short" | "too_long";

export interface PromptValidationResult {
  status: PromptValidationStatus;
  trimmed: string;
  length: number;
  remaining: number;
  overflow: number;
}

export interface ExamplePromptItem {
  readonly id: "morning-run" | "late-night-focus" | "sunset-drive" | "rainy-cafe";
  readonly labelKey: TranslationKey;
  readonly promptKey: TranslationKey;
}

export const EXAMPLE_PROMPTS: readonly ExamplePromptItem[];

export function countUnicodeCodePoints(value: string): number;
export function validatePrompt(rawPrompt: string): PromptValidationResult;
```

```tsx
// src/components/playlist/playlist-provider.tsx
import type { ReactNode } from "react";

import type { FeltlistApiClient, FeltlistApiError, GeneratePlaylistResponse } from "@/lib/api";

export type PlaylistGenerationStatus = "idle" | "loading" | "success" | "error";

export interface PlaylistContextValue {
  status: PlaylistGenerationStatus;
  playlist: GeneratePlaylistResponse | null;
  lastPrompt: string | null;
  error: FeltlistApiError | null;
  generate: (rawPrompt: string) => Promise<GeneratePlaylistResponse | null>;
  cancel: () => void;
  clearError: () => void;
}

export interface PlaylistProviderProps {
  children: ReactNode;
  /** Inyección opcional del cliente API para pruebas unitarias offline. */
  client?: FeltlistApiClient;
}

export function PlaylistProvider(props: PlaylistProviderProps): React.JSX.Element;
export function usePlaylist(): PlaylistContextValue;
```

```tsx
// src/components/playlist/prompt-composer.tsx
export interface PromptComposerProps {
  className?: string;
}

export function PromptComposer(props?: PromptComposerProps): React.JSX.Element;
```

- **Contrato API (`openapi/openapi.json` → `POST /playlists/generate`):**
  - Request: `{ prompt: string }` (enviando el texto `trimmed`, garantizado en `[3, 1000]` puntos de código Unicode).
  - Response `200 OK`: `GeneratePlaylistResponse` (`title`, `moodSummary`, `coverCollageUrls`, `totalDurationSec`, `trackCount`, `fulfillment`, `constraintsApplied`, `attribution`, `metrics`, `tracks[]`), almacenado intacto en `usePlaylist().playlist`.
  - Errores (`400`, `422`, `429`, `500`, `503`, `504`, red): capturados como `FeltlistApiError` (o normalizados si llegara un error desconocido) y expuestos en `usePlaylist().error`. En caso de `ABORTED`, la petición se descarta silenciosamente devolviendo `status` a `"idle"` (o manteniendo `playlist` previo si existía sin marcar error).

- **Estados obligatorios:**
  - `idle`: campo listo para escribir o elegir un chip; sin mensajes de error iniciales; `GlassActionButton` habilitado.
  - `invalid` (validación cliente): `too_short` tras intento de envío o `too_long` en vivo; `aria-invalid="true"`, guía inline enlazada vía `aria-describedby` y envío bloqueado sin llamada HTTP.
  - `loading`: petición en vuelo; `GlassActionButton` en `loading={true}` (`aria-busy="true"`), chips y envíos duplicados bloqueados.
  - `success` (cubre respuestas `fulfillment.status === "complete"` y `"partial"`): `playlist` expuesto en `usePlaylist()` y anuncio accesible `role="status"` con título y cantidad de canciones.
  - `error`: `error` expuesto en `usePlaylist()`, prompt preservado intacto en el `<textarea>`, aviso mínimo accesible `role="alert"` (`composer.submitFallbackError`) que se limpia al editar o reintentar.
  - No aplica estado `playing` en esta feature (el reproductor de previews de 30 s entra en Phase 4).

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-2 / CA-4:** añade todas las claves `composer.*` a `EXPECTED_KEYS`, verifica paridad no vacía `en`/`es` y prueba interpolación en `composer.charCount`, `composer.hint`, `composer.tooShortError`, `composer.tooLongError` y `composer.readySummary`.
  - `src/components/playlist/prompt-validation.test.ts`:
    - **CA-1 / CA-2:** verifica `countUnicodeCodePoints` con ASCII, acentos y emojis fuera del BMP (`"🎧🎵🔥"` → `3`), `validatePrompt` en bordes exactos (`""`, `"   "`, `"ab"`, `"  ab  "`, `"abc"`, `"🎧🎵🔥"`, longitud `1000`, longitud `1001` con y sin espacios laterales) y que los 4 ítems de `EXAMPLE_PROMPTS` produzcan prompts válidos en `en` y `es`.
  - `src/components/playlist/playlist-provider.test.tsx`:
    - **CA-3 / CA-5:** verifica que `usePlaylist()` fuera de `PlaylistProvider` lanza error descriptivo; `generate()` con prompt válido recorta espacios, pasa `AbortSignal`, transiciona `idle → loading → success` y expone `playlist` y `lastPrompt`; bloquea llamadas concurrentes mientras `loading`; ignora prompts inválidos sin llamar al cliente; ante rechazo con `FeltlistApiError` transiciona a `error` y `clearError()` limpia el error; `cancel()` aborta el `AbortSignal` y no deja respuestas tardías sobrescribiendo el estado.
  - `src/components/playlist/prompt-composer.test.tsx`:
    - **CA-1:** renderiza los 4 chips de ejemplo en `en`, al hacer clic en uno rellena el `<textarea>`, mueve el foco al campo y no llama a `generatePlaylist`; al cambiar idioma `en` ↔ `es` actualiza etiquetas y chips sin borrar el texto ya escrito por el usuario.
    - **CA-2:** enviar vacío, solo espacios o `< 3` caracteres muestra la guía inline (`aria-invalid="true"`, accesible vía `aria-describedby`) sin llamar a la API; escribir/pegar `> 1000` puntos de código Unicode muestra el error en vivo y bloquea el envío sin truncar silenciosamente; corregir el texto limpia el error inmediatamente; `"🎧🎵🔥"` (3 emojis) se acepta como válido.
    - **CA-3 / CA-4:** enviar un prompt válido por botón `GlassActionButton` o por `Enter` / `Ctrl+Enter` llama a `generatePlaylist({ prompt: trimmed })`, muestra estado `loading` (`aria-busy="true"`) bloqueando doble envío, expone el resultado en `usePlaylist()` y anuncia `readySummary` (`role="status"`); `Shift+Enter` no envía el formulario; en fallo de API conserva el texto del usuario y muestra aviso accesible; renderiza sobre superficie Glass (`data-glass-mode`).
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/prompt-composer.spec.ts`:
    - **CA-1:** hacer clic en un chip de ejemplo rellena el input sin disparar llamadas de red, permite editar el texto y cambiar `EN` ↔ `ES` actualizando la UI del compositor.
    - **CA-2:** intentar enviar vacío o demasiado corto (`"hi"`) y pegar un texto de `1005` caracteres muestra guía inline accesible y **0** requests a `/playlists/generate`.
    - **CA-3:** enviar un prompt válido interceptado vía `page.route("**/playlists/generate", ...)` devuelve un payload mock `200 OK` (contrato OpenAPI), verifica el payload JSON enviado (`prompt` recortado) y confirma el anuncio visible de la playlist lista; prueba también respuesta de error mockeada preservando el texto del usuario.
    - **CA-4:** verifica accesibilidad básica por teclado, Dark/Light mode, `reducedMotion: "reduce"`, desktop (`1280×800`) y mobile (`375×812`, `320×568`) sin overflow horizontal ni errores de consola/hidratación.
  - **Regresión (`CA-5`):** `e2e/hero.spec.ts` (actualizado sin `expectNoFakeInteractiveControls` sobre `composerRegion`), `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts` y `e2e/theme.spec.ts` en verde.
- **Mocks / Fakes:**
  - En Vitest: inyectar `client` mock (`{ generatePlaylist: vi.fn(), getHealth: vi.fn() }`) en `<PlaylistProvider client={mockClient}>`.
  - En Playwright: interceptar `**/playlists/generate` con `page.route` devolviendo respuestas JSON mockeadas conformes a `GeneratePlaylistResponseDto` / `ErrorEnvelopeDto`.
  - Nunca realizar llamadas reales a `feltlist-agent`, Deezer o iTunes.
