# Design — 010-wrapped-loading-motion

## Contexto y decisiones de diseño

- **Composición modular sobre la base de `009-prompt-composer`:**
  - `PlaylistProvider` (`src/components/playlist/playlist-provider.tsx`) ya implementa el `AbortController` por petición, bloqueo de llamadas concurrentes, `cancel()` y descarte de respuestas/errores tardíos. Por ello no requiere cambios de contrato en esta feature.
  - La lógica y UI nueva se divide en dos módulos cohesivos dentro de `src/components/playlist/` más un refinamiento acotado en `GlassActionButton`:
    1. `src/components/playlist/loading-progress.ts` — catálogo tipado `LOADING_PROGRESS_STEPS` (4 pasos humanos), constante `LOADING_STEP_INTERVAL_MS` (`2400`) y hook `useLoadingProgress(active, intervalMs?)`.
    2. `src/components/playlist/wrapped-loading-aura.tsx` — `"use client"` `WrappedLoadingAura`, envoltorio visual alrededor de `GlassCard` que enciende las líneas/ondas con los 5 tokens Wrapped (`--felt-blue`, `--felt-green`, `--felt-amber`, `--felt-orange`, `--felt-coral`) cuando `active={true}` y degrada a un indicador estático calmado bajo `prefers-reduced-motion: reduce`.
    3. `src/components/ui/glass-button.tsx` — refinamiento del morph entre `icon` y el estado de carga en `GlassActionButton` usando `motion/react` (respetando `prefers-reduced-motion: reduce`) sin alterar su API ni sus atributos ARIA.
    4. `src/components/playlist/prompt-composer.tsx` — integra `WrappedLoadingAura`, `useLoadingProgress`, el botón accesible **Cancel** (`Escape` dentro del compositor), retorno de foco al `<textarea>` tras cancelar y los estados de la región `role="status"`.
- **Única región `role="status"` en `PromptComposer` (compatibilidad estricta con Playwright):**
  - `e2e/prompt-composer.spec.ts` y `prompt-composer.test.tsx` consultan `getByRole("status")` esperando un único nodo.
  - Para evitar colisiones de modo estricto y anuncios duplicados en lectores de pantalla, `PromptComposer` mantiene **un único** elemento `role="status"` (`aria-live="polite"`, `aria-atomic="true"`) cuyo contenido se deriva del estado actual:
    - Si `status === "loading"`: muestra el micro-mensaje humano actual (`t(stepKey)`).
    - Si el usuario acaba de cancelar (`cancelledNotice === true` y `status === "idle"`): muestra `composer.cancelledStatus` (se limpia en cuanto el usuario edita el prompt, elige un chip o vuelve a enviar).
    - Si `status === "success"` y `playlist !== null`: muestra `t("composer.readySummary", { title: playlist.title, count: playlist.trackCount })`.
    - En cualquier otro caso: vacío (`empty:mt-0`), sin agregar altura en estado `idle`.
- **Respeto SSR-safe a `prefers-reduced-motion: reduce`:**
  - `useGlassCapabilities()` de `@/lib/glass` ya expone `prefersReducedMotion` mediante `useSyncExternalStore` con snapshot SSR `false` y suscripción reactiva a cambios de `matchMedia("(prefers-reduced-motion: reduce)")`.
  - Tanto `WrappedLoadingAura` como `GlassActionButton` deben reutilizar `useGlassCapabilities().prefersReducedMotion` (evitando duplicar listeners de `matchMedia` o leer `window` en SSR).
  - `WrappedLoadingAura` expone atributos de datos estables para pruebas comportamentales sin acoplar tests a clases CSS:
    - `data-wrapped-loading={active ? "active" : "idle"}`
    - `data-motion-mode={prefersReducedMotion ? "reduced" : "animated"}`
- **Flujo de cancelación y manejo del foco:**
  - Mientras `status === "loading"`, el compositor muestra el botón nativo `<button type="button">` con etiqueta localizada `composer.cancelLabel` (`"Cancel"` / `"Cancelar"`).
  - Al pulsar el botón de cancelar (o presionar `Escape` cuando el foco está dentro del contenedor del compositor y `loading === true`):
    1. Se invoca `cancel()` de `usePlaylist()`, que aborta el `AbortSignal` de la petición activa.
    2. Se marca `cancelledNotice = true` para anunciar `composer.cancelledStatus` en `role="status"`.
    3. Se devuelve el foco a `input.current?.focus()` para que los usuarios de teclado no pierdan el foco al desmontarse el botón de cancelar.
    4. El valor actual del `<textarea>` se conserva íntegro para poder editar o reenviar de inmediato.
- **Contexto heredado de Engram y features `001`–`009` (para el Implementador):**
  - **React 19 + ESLint 10 (`react-hooks/set-state-in-effect`):** NO llamar `setState` de forma síncrona dentro del cuerpo de `useEffect` (por ejemplo `useEffect(() => { if (!active) setIndex(0); }, [active])` falla `pnpm lint`). En `useLoadingProgress(active, intervalMs)`, ajustar el reinicio cuando cambia `active` usando el patrón oficial de React 19 de estado previo durante el render (`if (prevActive !== active) { setPrevActive(active); setStepIndex(0); }`), y reservar `useEffect` exclusivamente para crear/limpiar `window.setInterval` (donde `setStepIndex` solo se llama dentro del callback del intervalo).
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`. Si algún borde del aura o del botón Cancel requiere un color distinto a `--border`, usar el modificador `!` (p. ej. `border-(--glass-border)!` o `border-felt-coral!`).
  - **Regla de `locale.test.ts`:** `src/lib/i18n/locale.test.ts` compara todas las claves hoja de `en` y `es` contra `EXPECTED_KEYS`. Toda clave nueva bajo `composer.*` debe añadirse también a `EXPECTED_KEYS`.
  - **Invariante above-the-fold (`1280×800`) y cero overflow horizontal (`320px`):** `e2e/hero.spec.ts` y `e2e/prompt-composer.spec.ts` verifican que en reposo el Hero quepa completo en `1280×800` (en `en` y `es`, Dark y Light) y que `scrollWidth <= clientWidth` en `320×568`, `375×812` y `1280×800`. En `idle`, `WrappedLoadingAura` no debe añadir padding/altura vertical extra; en `loading`, las capas de líneas/glow decorativas deben mantenerse contenidas (`pointer-events-none`, sin desbordar el viewport).
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, atributos `data-wrapped-loading` / `data-motion-mode`, semántica ARIA/teclado, copia bilingüe y garantías de no regresión.
  - Quedan a criterio del Implementador la estética exacta de las líneas/ondas fluidas Wrapped en `WrappedLoadingAura` (p. ej. trazos SVG animados con `motion/react`, borde cónico/gradiente en movimiento, halos contenidos), la apariencia del indicador estático bajo `prefers-reduced-motion: reduce`, la transición morph de `GlassActionButton` y el estilo visual del botón Cancel y de la línea de progreso en Dark y Light mode respetando `DESIGN.md` y contraste WCAG AA (`>= 4.5:1`).

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade claves de progreso y cancelación bajo `composer`.
  - `src/lib/i18n/locale.test.ts` — actualiza `EXPECTED_KEYS` y verifica las nuevas claves en `en` y `es`.
  - `src/components/playlist/loading-progress.ts` — constantes de pasos e intervalo + hook `useLoadingProgress`.
  - `src/components/playlist/loading-progress.test.ts` — pruebas unitarias del catálogo y del ciclo de rotación con timers falsos.
  - `src/components/playlist/wrapped-loading-aura.tsx` — componente cliente `WrappedLoadingAura`.
  - `src/components/playlist/wrapped-loading-aura.test.tsx` — pruebas de componente para estados `idle`/`active`, `animated`/`reduced` y preservación de `children`.
  - `src/components/ui/glass-button.tsx` — refinamiento del morph de carga en `GlassActionButton`.
  - `src/components/ui/glass-controls.test.tsx` — pruebas adicionales para la transición de `GlassActionButton` en modo normal y `prefers-reduced-motion: reduce`.
  - `src/components/playlist/prompt-composer.tsx` — integración de `WrappedLoadingAura`, `useLoadingProgress`, botón Cancel y `Escape`.
  - `src/components/playlist/prompt-composer.test.tsx` — pruebas de rotación de mensajes, cambio de idioma en vivo, cancelación (botón y `Escape`), foco y descarte de respuestas tardías.
  - `e2e/wrapped-loading-motion.spec.ts` — nueva suite E2E offline en Playwright con `page.route`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido dentro de `en.composer`:
cancelLabel: "Cancel",
cancelledStatus: "Generation cancelled. You can edit your prompt or try again.",
loadingSteps: {
  readingMood: "Reading your mood…",
  matchingTracks: "Matching real tracks…",
  fittingDuration: "Fitting duration & balance…",
  checkingPreviews: "Checking 30-second previews…",
},

// Añadido dentro de `es.composer`:
cancelLabel: "Cancelar",
cancelledStatus: "Generación cancelada. Puedes editar tu prompt o intentarlo de nuevo.",
loadingSteps: {
  readingMood: "Leyendo tu estado de ánimo…",
  matchingTracks: "Buscando canciones reales…",
  fittingDuration: "Ajustando duración y balance…",
  checkingPreviews: "Verificando avances de 30 segundos…",
},
```

- **Firmas exportadas:**

```ts
// src/components/playlist/loading-progress.ts
import type { TranslationKey } from "@/lib/i18n";

export const LOADING_STEP_INTERVAL_MS = 2400;

export const LOADING_PROGRESS_STEPS: readonly TranslationKey[];
// Orden exacto:
// [
//   "composer.loadingSteps.readingMood",
//   "composer.loadingSteps.matchingTracks",
//   "composer.loadingSteps.fittingDuration",
//   "composer.loadingSteps.checkingPreviews",
// ]

export interface LoadingProgressState {
  stepIndex: number;
  stepKey: TranslationKey;
  totalSteps: number;
}

export function useLoadingProgress(
  active: boolean,
  intervalMs?: number,
): LoadingProgressState;
```

```tsx
// src/components/playlist/wrapped-loading-aura.tsx
import type { ReactNode } from "react";

export interface WrappedLoadingAuraProps {
  active: boolean;
  children: ReactNode;
  className?: string;
}

export function WrappedLoadingAura(props: WrappedLoadingAuraProps): React.JSX.Element;
```

```tsx
// src/components/ui/glass-button.tsx (firma sin cambios rompedores)
export interface GlassActionButtonProps extends Omit<GlassButtonProps, "variant"> {
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
}
```

- **Estados obligatorios:**
  - `idle`: `WrappedLoadingAura` en `data-wrapped-loading="idle"`, botón Cancel oculto, `GlassActionButton` en estado normal, sin timers activos.
  - `loading` (movimiento normal): `WrappedLoadingAura` en `data-wrapped-loading="active"` y `data-motion-mode="animated"`, `GlassActionButton` en `loading={true}` (`aria-busy="true"`, `data-loading="true"`), botón Cancel visible y habilitado, `role="status"` anunciando el paso actual rotando cada `2400 ms`, envíos duplicados y chips bloqueados.
  - `loading` (`prefers-reduced-motion: reduce`): `WrappedLoadingAura` en `data-wrapped-loading="active"` y `data-motion-mode="reduced"` con indicador calmado estático (sin ondas continuas), rotación textual de mensajes y botón Cancel completamente funcionales.
  - `cancelled` (transición a `idle`): tras pulsar Cancel o `Escape`, `AbortSignal` abortado, `status` vuelve a `"idle"`, `WrappedLoadingAura` vuelve a `"idle"`, foco en `<textarea>`, prompt preservado y `role="status"` anuncia `composer.cancelledStatus` hasta editar o reenviar.
  - `success` / `error`: igual que en `#9`; el aura y el botón Cancel se desactivan al instante y `role="status"` / `role="alert"` reflejan el resultado sin timers pendientes.
  - No aplican `empty`, `partial` visual ni `playing` en esta feature (se cubren en Phase 4).

- **Códigos de error:**
  - `ABORTED` (generado por `cancel()` / `AbortController`): descartado silenciosamente por `PlaylistProvider`, sin activar `role="alert"`.
  - Resto de errores (`400`, `422`, `429`, `503`, `504`, red): manejados por el respaldo actual de `PromptComposer` hasta `#11`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-2 / CA-3:** incluye `composer.cancelLabel`, `composer.cancelledStatus` y las 4 claves `composer.loadingSteps.*` en `EXPECTED_KEYS`, verifica paridad no vacía `en`/`es` y ausencia de jerga técnica.
  - `src/components/playlist/loading-progress.test.ts`:
    - **CA-2:** verifica que `LOADING_PROGRESS_STEPS` tiene los 4 pasos esperados; con `vi.useFakeTimers()`, `useLoadingProgress(true)` arranca en `stepIndex: 0`, avanza en ciclo `0 → 1 → 2 → 3 → 0` cada `LOADING_STEP_INTERVAL_MS` (y respeta `intervalMs` personalizado); al pasar `active` a `false` detiene el intervalo y al volver a `true` reinicia siempre en `stepIndex: 0`; al desmontar limpia el intervalo sin fugas.
  - `src/components/playlist/wrapped-loading-aura.test.tsx`:
    - **CA-1 / CA-4:** verifica `data-wrapped-loading="idle"` cuando `active={false}` y `data-wrapped-loading="active"` cuando `active={true}`, preservando siempre `children` interactivos; verifica `data-motion-mode="animated"` por defecto y `data-motion-mode="reduced"` cuando `prefers-reduced-motion: reduce` está activo (incluyendo cambio dinámico de `matchMedia`), asegurando que las capas decorativas tengan `aria-hidden="true"`.
  - `src/components/ui/glass-controls.test.tsx`:
    - **CA-1 / CA-4:** amplía pruebas existentes de `GlassActionButton` verificando el cambio fluido entre estado `idle` (ícono + etiqueta) y `loading` (`aria-busy="true"`, `data-loading="true"`, `loadingLabel`, bloqueo de clicks y teclado) tanto en modo normal como con `prefers-reduced-motion: reduce`.
  - `src/components/playlist/prompt-composer.test.tsx`:
    - **CA-1 / CA-2 / CA-3 / CA-4:** durante una petición diferida (`createDeferred`), verifica:
      - `WrappedLoadingAura` activo, `GlassActionButton` con `aria-busy="true"` y envíos duplicados bloqueados.
      - Rotación de los 4 micro-mensajes en `role="status"` usando timers falsos (`vi.useFakeTimers`) y actualización inmediata al cambiar `en` ↔ `es` en mitad de la carga sin cancelar la petición.
      - Cancelación mediante clic en el botón **Cancel** y mediante tecla `Escape`: aborta el `AbortSignal`, regresa a `idle`, conserva el texto del `<textarea>`, devuelve el foco al `<textarea>`, anuncia `composer.cancelledStatus`, descarta una resolución/rechazo tardío de la primera petición y permite enviar una segunda petición inmediatamente (arrancando de nuevo en el paso 0).
      - Comportamiento bajo `prefers-reduced-motion: reduce` (`data-motion-mode="reduced"`).
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/wrapped-loading-motion.spec.ts`:
    - **CA-1 / CA-2:** intercepta `POST /playlists/generate` con respuesta diferida; comprueba que el aura Wrapped se activa (`data-wrapped-loading="active"`), `GlassActionButton` entra en carga bloqueando envíos duplicados, los micro-mensajes rotan en `role="status"` y cambiar `EN` ↔ `ES` durante la carga traduce el progreso y el botón Cancel al instante sin abortar la petición; al liberar la respuesta, el modal/status anuncia `readySummary`.
    - **CA-3:** dispara una generación diferida, pulsa **Cancel** (y en otro caso prueba `Escape`), comprueba que la petición se aborta, el compositor vuelve a `idle` conservando el prompt y el foco en el `<textarea>`, una respuesta tardía no pisa el estado y un reenvío inmediato completa normalmente.
    - **CA-4:** bajo `page.emulateMedia({ reducedMotion: "reduce" })`, comprueba `data-motion-mode="reduced"`, ausencia de overflow horizontal en desktop (`1280×800`) y mobile (`375×812`, `320×568`) tanto en Dark como en Light mode durante `loading`, y cero errores de consola o hidratación.
  - **Regresión (`CA-5`):** todas las suites E2E existentes (`e2e/prompt-composer.spec.ts`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/landing-story-footer.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts`) en verde.
- **Mocks / Fakes:**
  - Vitest: cliente mock inyectado en `<PlaylistProvider client={mockClient}>`, `vi.useFakeTimers()` para la rotación de pasos y `window.matchMedia` mockeado para `prefers-reduced-motion: reduce`.
  - Playwright: `page.route("**/playlists/generate", ...)` con promesas diferidas controlables y payload `GeneratePlaylistResponseDto` mockeado; nunca llamadas reales a `feltlist-agent`, Deezer o iTunes.
