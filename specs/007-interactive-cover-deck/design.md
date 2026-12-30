# Design — 007-interactive-cover-deck

## Decisiones de diseño

- **Composición sobre el slot `stage` de `HeroSection`:**
  - `HeroSection` (`src/components/landing/hero-section.tsx`) ya expone `stage?: ReactNode` dentro de una región accesible (`role="region"`, `aria-label={messages.hero.stageSlotLabel}`, `data-hero-slot="stage"`).
  - `src/app/page.tsx` monta `<HeroSection stage={<CoverDeck />} />`, manteniendo intacto el placeholder por defecto de `HeroSection` cuando se renderiza sin props (conservando compatibilidad 100% con `src/components/landing/hero-section.test.tsx`).
  - En `HeroSection`, se permite añadir contención horizontal (`overflow-x-clip`) en el `<section>` si hace falta para asegurar que el blur del halo reactivo nunca genere scroll horizontal en `320px` (observación documentada en `specs/006-hero-split-layout/metricas.md`).
- **Portadas curadas 100% offline (`cover-deck-data.ts`):**
  - Se define un catálogo curado de **5 portadas cuadradas** originales, una por cada acento del espectro Wrapped en `DESIGN.md` (`blue`, `coral`, `green`, `amber`, `orange`), representadas con artworks vectoriales/editorial propios renderizados localmente (sin URLs externas ni dependencias de red).
  - Cada ítem posee un `id` estable, un `accent` tipado (`CoverAccent`), una clave de diccionario para su título/mood bilingüe (`en` / `es`) y metadatos curados ligeros (p. ej. duración o etiquetas de ambiente), garantizando carga instantánea, cero fallos en CI/E2E offline y cero conflictos de copyright en repo público.
  - La lógica pura de ordenamiento circular (`getNextCoverIndex`, `getPreviousCoverIndex`, `getOrderedDeck`) vive en `src/components/landing/cover-deck-data.ts` para facilitar pruebas unitarias deterministas y evitar errores off-by-one o índices negativos en JavaScript (`((index - 1) + length) % length`).
- **Interacción y física con `motion/react`:**
  - Usar `motion` v15 desde `"motion/react"` (`motion`, `AnimatePresence`, `useReducedMotion`, etc.) con física de resorte (`type: "spring"`) cuando `prefers-reduced-motion` no está activo.
  - **Tres vías equivalentes de ciclado:**
    1. **Click / tap:** pulsar la portada superior activa (o un control discreto de siguiente portada) envía la portada superior al final de la cola (`next`).
    2. **Drag / swipe:** arrastrar horizontalmente la portada superior más allá de un umbral razonable (distancia o velocidad) envía la portada al final de la cola; soltar antes del umbral la devuelve con resorte a su posición inicial.
    3. **Teclado:** cuando el control interactivo del deck tiene foco, `Enter`, `Space`, `ArrowRight` y `ArrowDown` avanzan la pila (`next`), y `ArrowLeft` / `ArrowUp` retroceden a la portada anterior (`previous`).
  - **Fallback de movimiento reducido:** detectar `prefers-reduced-motion: reduce` de forma SSR-safe (reutilizando `useReducedMotion()` de `motion/react` tratando `null` como `false`, o `useSyncExternalStore` con snapshot SSR `false`, patrón ya validado en `src/lib/glass/capabilities.ts`). Cuando está activo, exponer `data-reduced-motion="true"`, omitir vuelos 3D/resortes/rotaciones dinámicas y realizar un cambio discreto/instantáneo de portada y halo.
- **Halo cromático reactivo:**
  - Renderizar un elemento decorativo detrás de la pila (`aria-hidden="true"`, `data-deck-halo="true"`, `data-accent={activeCover.accent}`) impulsado por los tokens CSS `--felt-blue`, `--felt-coral`, `--felt-green`, `--felt-amber` y `--felt-orange` de `src/app/globals.css` (ya calibrados para Dark y Light mode).
  - Exponer `data-active-cover={activeCover.id}` y `data-active-accent={activeCover.accent}` en la raíz de `CoverDeck` para permitir aserciones estables sobre el estado reactivo sin acoplarse a clases CSS ni valores RGB computados frágiles.
- **Semántica ARIA y accesibilidad:**
  - Las portadas traseras apiladas y el artwork SVG/halo decorativo llevan `aria-hidden="true"` y no son enfocables por teclado (`tabIndex={-1}` o no interactivas), evitando paradas fantasma en `Tab`.
  - La portada activa (o botón principal del deck) es un control interactivo semántico (`<button type="button">` o elemento con `role="button"` y soporte nativo de teclado) con `aria-label` claro en `en`/`es` que identifica la portada actual y la acción de pasar a la siguiente, acompañado de un indicador de estado legible (`role="status"` o `aria-live="polite"` + `aria-atomic="true"`) con posición `tabular-nums` (p. ej. `1 / 5`) y título/mood en el idioma activo.
  - Nunca añadir un `<h1>` dentro de `CoverDeck` (el único `<h1>` de la página pertenece a `HeroSection`).
- **Compatibilidad con suites existentes:**
  - `src/lib/i18n/locale.test.ts` valida estrictamente `EXPECTED_KEYS` contra todas las claves hoja de `dictionaries.ts`; cualquier clave nueva bajo `deck.*` debe añadirse en `en`, `es` y `EXPECTED_KEYS`.
  - `e2e/hero.spec.ts` incluía `expectNoFakeInteractiveControls(hero.stageRegion, ...)` cuando el slot `stage` solo tenía el placeholder estático de `#6`. En T3 se elimina ese check únicamente para `stageRegion` (ya que aloja el `CoverDeck` interactivo real), conservando intacto `expectNoFakeInteractiveControls(hero.composerRegion, ...)` hasta `#9`.
- **Contexto heredado de Engram y features `001`–`006` (para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`, lo que sobreescribe utilidades de color de borde de Tailwind v4. Si una tarjeta o badge usa un borde distinto a `--border`, aplicar el modificador `!` (p. ej. `border-white/20!` o `border-(--glass-border)!`).
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** `eslint-config-next` aplica `react-hooks/set-state-in-effect`. No usar `setState` dentro de `useEffect` ni lógica no determinista en el render inicial; usar `useState(0)` y `useSyncExternalStore` / `useReducedMotion()` para media queries.
  - **Liquid Glass focalizado (`DESIGN.md`):** `CoverDeck` **no** debe montar instancias WebGL2 (`GlassSurface`) en las portadas; mantener superficies ligeras con CSS, SVG y `motion/react`.
  - **Atribución legal:** no se consumen portadas de Deezer ni iTunes en esta feature. Si el Implementador incorpora alguna pieza puntual de RareUI, registrarla en `THIRD_PARTY_LICENSES.md`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, catálogo base de 5 acentos, interacciones (click, drag/swipe, teclado), atributos de estado accesible, halo reactivo y fallback `prefers-reduced-motion`.
  - Quedan a criterio creativo del Implementador el diseño gráfico de cada portada cuadrada curada (paletas, geometría, tipografía editorial interna, grano/textura sutil), la profundidad 3D y ángulos de la pila, la curva de resorte, la estética del indicador de posición/controles y la difusión exacta del halo Wrapped en Dark y Light mode.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade el namespace `deck` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las claves `deck.*` a `EXPECTED_KEYS` y verifica paridad `en`/`es`.
  - `src/components/landing/cover-deck-data.ts` — tipos, catálogo curado de 5 portadas (`CURATED_COVERS`) y helpers puros de cola circular.
  - `src/components/landing/cover-deck-data.test.ts` — pruebas unitarias de catálogo y rotación circular.
  - `src/components/landing/cover-deck.tsx` — componente cliente `"use client"` `CoverDeck`.
  - `src/components/landing/cover-deck.test.tsx` — pruebas unitarias de interacción, teclado, drag, halo, i18n y `prefers-reduced-motion`.
  - `src/app/page.tsx` — integra `<HeroSection stage={<CoverDeck />} />`.
  - `src/components/landing/hero-section.tsx` — ajuste mínimo opcional (`overflow-x-clip`) si es necesario para contener el halo en `320px`.
  - `e2e/hero.spec.ts` — retira `expectNoFakeInteractiveControls` del slot `stage` (conservándolo en `composer`).
  - `e2e/cover-deck.spec.ts` — nueva suite E2E offline para `CoverDeck`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido en `en`:
deck: {
  nextCoverAction: "Next album cover: {title} ({position} of {total})",
  previousCoverAction: "Previous album cover",
  statusAnnouncement: "Showing {title} — {mood} ({position} of {total})",
  hint: "Click, drag, or use arrow keys to flip",
  covers: {
    midnightDriveTitle: "Midnight Drive",
    midnightDriveMood: "Neon rain & synth pulse",
    goldenHourTitle: "Golden Hour",
    goldenHourMood: "Warm grooves & late sun",
    velvetFocusTitle: "Velvet Focus",
    velvetFocusMood: "Deep emerald lo-fi flow",
    afterglowTitle: "Afterglow",
    afterglowMood: "Electric coral rooftop",
    sunburstTitle: "Sunburst Run",
    sunburstMood: "High-tempo amber energy",
  },
}

// Añadido en `es`:
deck: {
  nextCoverAction: "Siguiente portada: {title} ({position} de {total})",
  previousCoverAction: "Portada anterior",
  statusAnnouncement: "Mostrando {title} — {mood} ({position} de {total})",
  hint: "Haz clic, arrastra o usa las flechas para pasar",
  covers: {
    midnightDriveTitle: "Ruta de Medianoche",
    midnightDriveMood: "Lluvia neón y pulso synth",
    goldenHourTitle: "Hora Dorada",
    goldenHourMood: "Grooves cálidos al atardecer",
    velvetFocusTitle: "Enfoque Terciopelo",
    velvetFocusMood: "Flujo lo-fi esmeralda",
    afterglowTitle: "Resplandor",
    afterglowMood: "Azotea coral eléctrica",
    sunburstTitle: "Impulso Solar",
    sunburstMood: "Energía ámbar de alto ritmo",
  },
}
```

> Nota: `locale.test.ts` recorre recursivamente objetos anidados (`collectLeafEntries`), por lo que `deck.covers.*` es compatible con `TranslationKey` y `translate(locale, key, params)`. (En `locale.test.ts`, verificar que `getValueByKey` soporte rutas de 3 segmentos como `deck.covers.midnightDriveTitle`).

- **Firmas exportadas:**

```ts
// src/components/landing/cover-deck-data.ts
import type { TranslationKey } from "@/lib/i18n";

export type CoverAccent = "blue" | "coral" | "green" | "amber" | "orange";

export interface CoverDeckItem {
  readonly id: string;
  readonly accent: CoverAccent;
  readonly titleKey: TranslationKey;
  readonly moodKey: TranslationKey;
  readonly durationLabel: string;
  readonly trackCount: number;
}

export const CURATED_COVERS: readonly CoverDeckItem[];

export function getNextCoverIndex(currentIndex: number, total: number): number;
export function getPreviousCoverIndex(currentIndex: number, total: number): number;
export function getOrderedDeck<T>(items: readonly T[], activeIndex: number): T[];
```

```tsx
// src/components/landing/cover-deck.tsx
import type { CoverDeckItem } from "./cover-deck-data";

export interface CoverDeckProps {
  className?: string;
  /** Catálogo opcional; por defecto usa CURATED_COVERS. */
  items?: readonly CoverDeckItem[];
  /** Callback opcional al cambiar la portada activa. */
  onActiveChange?: (item: CoverDeckItem, index: number) => void;
}

export function CoverDeck(props?: CoverDeckProps): React.JSX.Element;
```

- **Estados obligatorios:**
  - **Activo / cola circular (`0 .. N-1`):** siempre existe exactamente 1 portada activa en el frente (`data-active-cover`, `data-active-accent`) y las restantes apiladas detrás (`aria-hidden="true"`).
  - **Movimiento (`normal` / `reduced`):** con `prefers-reduced-motion: reduce` activo, `data-reduced-motion="true"` y transición discreta/estática; sin `reduce`, `data-reduced-motion="false"` y física de resorte 3D.
  - **Idioma (`en` / `es`):** todos los títulos, moods, `aria-label`, pista de interacción y anuncios de estado se actualizan inmediatamente al cambiar el locale.
  - **Tema (`dark` / `light`):** halo y superficies de tarjetas calibrados con los tokens `--felt-*`, `--card`, `--foreground`, `--muted-foreground` y `--border` de `globals.css`.
  - **No aplican** en esta feature los estados de red/audio (`loading`, `empty`, `partial`, `error`, `playing`) ni contratos de `openapi/openapi.json`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-4 / CA-5:** incluye todas las claves nuevas `deck.*` en `EXPECTED_KEYS` (actualizando `getValueByKey` para soportar claves anidadas de 3 niveles) y verifica paridad no vacía entre `en` y `es` e interpolación de `{title}`, `{mood}`, `{position}`, `{total}`.
  - `src/components/landing/cover-deck-data.test.ts`:
    - **CA-1 / CA-2:** verifica que `CURATED_COVERS` define 5 portadas con `id` únicos, cubre los 5 acentos Wrapped (`blue`, `coral`, `green`, `amber`, `orange`), y que `getNextCoverIndex`, `getPreviousCoverIndex` y `getOrderedDeck` rotan circularmente sin perder elementos ni fallar en bordes (`0`, `total - 1`, `total <= 1`).
  - `src/components/landing/cover-deck.test.tsx`:
    - **CA-1:** renderiza la primera portada activa; hacer click en el botón de portada activa avanza a la segunda y, tras `N` clicks, vuelve a la primera en bucle continuo; invoca `onActiveChange` en cada cambio.
    - **CA-1 / CA-4:** con teclado (`Enter`, `Space`, `ArrowRight`, `ArrowDown`) avanza la cola y con `ArrowLeft` / `ArrowUp` retrocede a la anterior (incluyendo wrap de índice `0` a `N - 1`); las tarjetas traseras y el halo llevan `aria-hidden="true"` y no introducen `<h1>` adicionales.
    - **CA-2:** al avanzar portadas, actualiza `data-active-accent` y el atributo `data-accent` del halo decorativo (`data-deck-halo="true"`) al acento correspondiente de la nueva portada activa.
    - **CA-3:** con `window.matchMedia("(prefers-reduced-motion: reduce)")` devolviendo `matches: true`, expone `data-reduced-motion="true"` y mantiene completamente funcional el ciclado por click y teclado.
    - **CA-4:** al cambiar el idioma de `en` a `es` vía `LanguageProvider`, actualiza inmediatamente los nombres accesibles, títulos/moods y el anuncio de estado sin textos residuales en inglés.
    - **Caso límite:** con `items={[]}` hace fallback a `CURATED_COVERS`; con un único ítem renderiza y no falla al intentar ciclar.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/cover-deck.spec.ts`:
    - **CA-1:** en `/` (desktop `1280×800`), verifica que el deck vive dentro de la región `Featured album covers`, permite ciclar todas las portadas por click hasta volver a la inicial, permite navegar con teclado (`ArrowRight`, `ArrowLeft`, `Enter`/`Space`) y permite avanzar mediante arrastre/swipe real del puntero (`page.mouse` drag) sobre la portada activa.
    - **CA-2:** al ciclar portadas en Dark mode y Light mode, el halo reactivo actualiza su acento (`data-accent`), el deck permanece visible above-the-fold en desktop y sin overflow horizontal (`scrollWidth <= clientWidth`) en desktop (`1280×800`) y mobile (`375×812`, `320×568`).
    - **CA-3:** bajo `page.emulateMedia({ reducedMotion: "reduce" })`, el deck marca modo reducido (`data-reduced-motion="true"`), cicla normalmente por click y teclado y no emite errores de consola ni warnings de hidratación.
    - **CA-4:** cambiar `EN` → `ES` → `EN` desde `TopNav` actualiza inmediatamente las etiquetas accesibles y el estado del deck sin perder la portada activa ni recargar la página.
  - **Regresión (`CA-5`):** `e2e/hero.spec.ts` (ajustado para no exigir cero controles interactivos dentro del slot `stage`, manteniéndolo en `composer`), `e2e/header.spec.ts`, `e2e/i18n.spec.ts` y `e2e/theme.spec.ts` pasan en verde.
- **Mocks / Fakes:**
  - En unitarios: mockear `window.matchMedia` para simular `prefers-reduced-motion: reduce` y `vi.restoreAllMocks()` en `afterEach`.
  - Sin llamadas de red, sin APIs externas ni imágenes remotas; 100% offline.
