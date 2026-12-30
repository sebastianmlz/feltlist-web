# Design — 006-hero-split-layout

## Decisiones de diseño

- **Arquitectura de composición (`HeroSection` + `HomePage`):**
  - `HeroSection` vive en `src/components/landing/hero-section.tsx` (`"use client"`, siguiendo la convención de `TopNav` en `src/components/landing/`).
  - `src/app/page.tsx` renderiza `<main>` con `<HeroSection />` como primer bloque above-the-fold, dejando `<main>` preparado para apilar debajo las secciones de producto y el footer en `#8` (`008-landing-story-footer`).
  - `HeroSection` no implementa ni acopla lógica del compositor (`#9`) ni de la pila 3D (`#7`): expone dos slots tipados (`composer?: ReactNode` y `stage?: ReactNode`) para que las features posteriores se integren sin reestructurar el Hero ni introducir layout shift.
- **Semántica HTML y accesibilidad:**
  - El Hero renderiza un `<section aria-labelledby={headlineId}>` (usando `useId()` de React 19 para evitar colisiones de ID).
  - La columna izquierda contiene:
    - Eyebrow editorial breve (`messages.hero.eyebrow`) como `<p>` (nunca un heading).
    - Titular principal `<h1 id={headlineId}>{messages.hero.headline}</h1>` (único `<h1>` de la página).
    - Propuesta de valor concisa (`messages.home.tagline`) como `<p>`.
    - Región de integración del compositor (`role="region"`, `aria-label={messages.hero.composerSlotLabel}`, `data-hero-slot="composer"`).
  - La columna derecha contiene:
    - Región de integración del escenario visual (`role="region"`, `aria-label={messages.hero.stageSlotLabel}`, `data-hero-slot="stage"`).
  - Los elementos decorativos de los placeholders por defecto (siluetas, halos sutiles, marcos hairline) deben marcarse con `aria-hidden="true"` y **no** incluir `<button>`, `<input>` ni enlaces falsos o inactivos que confundan la navegación por teclado o lectores de pantalla.
- **Compatibilidad con `002-i18n-system` y `005-top-navigation-bar`:**
  - Se conservan intactas las claves `home.title` y `home.tagline` en `src/lib/i18n/dictionaries.ts`, y `HeroSection` reutiliza `messages.home.tagline` como propuesta de valor para preservar la continuidad con `language-provider.test.tsx` y `e2e/i18n.spec.ts`.
  - Se añade el namespace `hero` en `en` y `es` y se actualiza `EXPECTED_KEYS` en `src/lib/i18n/locale.test.ts` (donde existe validación estricta de paridad de todas las claves hoja del diccionario).
  - En `e2e/i18n.spec.ts`, la línea que buscaba el antiguo placeholder `<h1>FeltList</h1>` (`page.getByRole("heading", { name: EN_COPY.brandName })`) se actualiza para verificar el nuevo `<h1>` editorial en `en` (`messages.hero.headline`), manteniendo intactas todas las demás aserciones de `tagline`, `html[lang]`, teclado, recarga y sincronización entre pestañas.
  - En `e2e/header.spec.ts` y `e2e/theme.spec.ts` no se requieren cambios: el `<header>` (`TopNav`), su orden de tabulación (`brand -> EN -> ES -> ThemeToggle`) y la unicidad del `<h1>` fuera del `<header>` se mantienen intactos.
- **Contexto heredado de Engram y features `001`–`005` (para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`, lo que sobreescribe clases utility de color de borde de Tailwind v4. Si un contenedor usa un color de borde distinto a `--border`, aplicar el modificador `!` (p. ej. `border-(--glass-border)!`) o estilos explícitos compatibles.
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** `eslint-config-next` aplica `react-hooks/set-state-in-effect`. No usar `setState` dentro de `useEffect` ni lógica dependiente de `window` en el render inicial; consumir `useI18n()` directamente.
  - **Liquid Glass focalizado:** según `DESIGN.md`, Liquid Glass (WebGL2) está reservado para el input del compositor (`#9`), botones principales y modal (`#12`). `HeroSection` **no** debe montar instancias WebGL2 propias; su fondo y marcos deben mantenerse ligeros con CSS y tokens de `globals.css`.
  - **Movimiento reducido:** si el Implementador añade transiciones sutiles o revelación con `motion` o CSS, respetar `prefers-reduced-motion: reduce` (`motion-safe:` / `useReducedMotion`).
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos, slots, copy bilingüe, restricciones responsivas, contraste y accesibilidad.
  - Quedan a criterio creativo del Implementador la escala tipográfica del titular editorial, el tratamiento visual del eyebrow, la composición estética del halo/acento sutil del espectro Wrapped en Dark y Light mode, la estética de las reservas visuales por defecto en los slots `composer` y `stage`, el espaciado vertical y cualquier micro-animación respetuosa con `prefers-reduced-motion`.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade el namespace `hero` en `en` y `es` (verificado por `Dictionary`).
  - `src/lib/i18n/locale.test.ts` — añade las nuevas claves `hero.*` a `EXPECTED_KEYS`.
  - `src/components/landing/hero-section.tsx` — nuevo componente cliente `HeroSection`.
  - `src/components/landing/hero-section.test.tsx` — pruebas unitarias de `HeroSection`.
  - `src/app/page.tsx` — monta `<HeroSection />` dentro de `<main>`.
  - `e2e/i18n.spec.ts` — actualiza la aserción del `<h1>` inicial al nuevo titular editorial.
  - `e2e/hero.spec.ts` — nueva suite E2E offline del Hero split.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido en `en`:
hero: {
  eyebrow: "Mood-to-playlist studio",
  headline: "Turn a mood into a real playlist",
  composerSlotLabel: "Prompt composer",
  stageSlotLabel: "Featured album covers",
}

// Añadido en `es`:
hero: {
  eyebrow: "Estudio de playlists por estado de ánimo",
  headline: "Convierte tu estado de ánimo en una playlist real",
  composerSlotLabel: "Compositor de prompt",
  stageSlotLabel: "Portadas destacadas",
}
```

- **Firmas exportadas:**

```tsx
// src/components/landing/hero-section.tsx
import type { ReactNode } from "react";

export interface HeroSectionProps {
  className?: string;
  /** Slot izquierdo reservado para el compositor de prompts (#9). */
  composer?: ReactNode;
  /** Slot derecho reservado para la pila interactiva 3D de portadas (#7). */
  stage?: ReactNode;
}

export function HeroSection(props?: HeroSectionProps): React.JSX.Element;
```

- **Estados obligatorios:**
  - **Idioma (`en` / `es`):** inicia en `en`; al cambiar a `es` actualiza inmediatamente eyebrow, `<h1>`, propuesta de valor (`home.tagline`) y los `aria-label` de las regiones `composer` y `stage`.
  - **Tema (`dark` / `light`):** responde automáticamente a los tokens de `src/app/globals.css` manteniendo legibilidad y contraste WCAG AA en ambos temas.
  - **Slots (`default` / `injected`):** funciona tanto sin props (reservas visuales equilibradas sin controles interactivos falsos) como con `composer` y/o `stage` personalizados inyectados.
  - **No aplican** en esta feature los estados de generación/audio (`loading`, `empty`, `partial`, `error`, `playing`), códigos de error de `openapi/openapi.json` ni atribución de Deezer/iTunes. Si el Implementador usa alguna pieza puntual de RareUI, registrarla en `THIRD_PARTY_LICENSES.md`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-2 / CA-5:** incluye `hero.eyebrow`, `hero.headline`, `hero.composerSlotLabel` y `hero.stageSlotLabel` en `EXPECTED_KEYS`, verificando paridad no vacía entre `en` y `es` y traducción con `translate()`.
  - `src/components/landing/hero-section.test.tsx`:
    - **CA-1 / CA-4:** renderiza un `<section>` accesible nombrado por el único `<h1>` (`aria-labelledby`), muestra eyebrow, `<h1>` y propuesta de valor (`messages.home.tagline`), y acepta `className`.
    - **CA-2:** al cambiar el idioma de `en` a `es` y volver a `en` (vía `LanguageProvider`), actualiza inmediatamente eyebrow, `<h1>`, propuesta de valor y los `aria-label` de las regiones `composer` y `stage`.
    - **CA-3:** expone las regiones `composer` (`data-hero-slot="composer"`) y `stage` (`data-hero-slot="stage"`) con reservas por defecto sin controles interactivos falsos (`button`/`textbox`/`link` dentro de los placeholders por defecto), y reemplaza limpiamente cada slot cuando se pasan `composer` y/o `stage` como props.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/hero.spec.ts`:
    - **CA-1 / CA-3:** en desktop (`1280×800`), la columna editorial izquierda (`<h1>`, propuesta de valor y slot `composer`) y el slot `stage` derecho se renderizan lado a lado (`stage.x >= leftColumnRight` o `stage` claramente a la derecha), visibles above-the-fold sin solaparse entre sí ni con `<header>` (`role="banner"`), con dimensiones no nulas y sin overflow horizontal (`scrollWidth <= clientWidth`), tanto en Dark mode como en Light mode.
    - **CA-1 / CA-3:** en mobile (`375×812` y `320×568`), la columna editorial y el slot `stage` se apilan verticalmente (`stage.y >= composer.y + composer.height`), sin solapamiento ni overflow horizontal en Dark y Light mode.
    - **CA-2:** cambiar `EN` → `ES` → `EN` desde `TopNav` actualiza inmediatamente el `<h1>`, el eyebrow, la propuesta de valor y los nombres accesibles de ambos slots sin recargar la página ni emitir errores de consola o warnings de hidratación.
    - **CA-4:** bajo `reducedMotion: "reduce"`, el Hero y ambos slots renderizan visibles, legibles y sin errores de consola/hidratación, manteniendo exactamente un único `<h1>` en la página.
  - **Regresión (`CA-5`):** `e2e/i18n.spec.ts` (con la aserción de `<h1>` actualizada al nuevo titular editorial), `e2e/theme.spec.ts` y `e2e/header.spec.ts` deben pasar en verde.
- **Mocks / Fakes:**
  - Sin llamadas externas ni mocks de API; todo se ejecuta 100% offline.
