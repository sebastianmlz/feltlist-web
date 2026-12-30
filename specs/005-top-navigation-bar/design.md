# Design — 005-top-navigation-bar

## Contexto y decisiones de diseño

- **Ubicación en el árbol de la app (`src/app/layout.tsx`):**
  - `TopNav` se monta dentro de `RootLayout` (adentro de `<ThemeProvider><LanguageProvider>`) inmediatamente antes de `{children}` para anclar la marca y los controles globales de forma consistente en toda la aplicación.
  - Se elimina el bloque temporal flotante (`{/* Move to the top navigation in #5. */}`) de `src/app/page.tsx` para evitar controles duplicados.
- **Semántica HTML y accesibilidad:**
  - `TopNav` renderiza un `<header>` raíz (landmark `banner` implícito) con un contenedor interior alineado al ancho editorial de la app y borde inferior hairline (`--border`).
  - La marca **FeltList** usa `next/link` (`<Link href="/">`) con un icono/isotipo decorativo (`aria-hidden="true"`) y el wordmark visible `messages.common.brandName` (`"FeltList"`), con `aria-label={messages.nav.homeAriaLabel}` para anunciar destino claro en `en` y `es`. **Nunca** usar `<h1>` en el header: el único `<h1>` pertenece al Hero de `src/app/page.tsx` (requerido además por `e2e/i18n.spec.ts`).
  - Los controles de preferencias (`LanguageToggle` y `ThemeToggle`) se agrupan en un contenedor semántico (`role="region"` o `<div aria-label={messages.nav.controlsLabel}>` sin introducir un `<nav>` vacío si no hay links de navegación adicionales) para mantener limpia la navegación por landmarks.
- **Integración focalizada de Liquid Glass sin romper contratos de `#1` y `#2`:**
  - **`ThemeToggle`** (`src/components/ui/theme-toggle.tsx`): reemplaza el `<button>` crudo por `GlassButton` (`size="icon"`, `variant="subtle"` o `"default"`), conservando exactamente `type="button"`, `aria-label`, `aria-pressed={isDark}`, `title`, `onClick={toggleTheme}` y el reenvío de `className`. Así hereda `data-glass-mode` (WebGL2 + fallback CSS) manteniendo 100% compatibles `theme-toggle.test.tsx` y `e2e/theme.spec.ts`.
  - **`LanguageToggle`** (`src/components/ui/language-toggle.tsx`): envuelve su grupo en `GlassSurface` (`as="div"`, `role="group"`, `aria-label={messages.language.groupLabel}`, `intensity="subtle"`) manteniendo los dos `<button type="button">` internos con `aria-pressed={locale === option}`, `lang={option}`, `aria-label` y navegación `Tab` / `Shift+Tab`.
  - **Por qué `GlassSurface` + `<button>` y NO `GlassTabs` en `LanguageToggle`:** los tests existentes de `002-i18n-system` (`src/components/ui/language-toggle.test.tsx` y `e2e/i18n.spec.ts`) verifican explícitamente `role="group"`, `role="button"`, `aria-pressed` y navegación `Tab` / `Shift+Tab` entre `EN` y `ES`. Cambiar a `role="tablist"` / `role="tab"` con roving `tabIndex` rompería ese contrato ya cerrado en `main`. Con `GlassSurface` se obtiene el vidrio refractivo WebGL2 + fallback CSS preservando cero regresiones.
- **Contexto heredado de Engram y features `001`–`004` (importante para el Implementador):**
  - **Tailwind v4 unlayered `border-color` gotcha:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`, lo que sobreescribe clases de color de borde en `@layer utilities`. Los primitivos `GlassSurface` y `GlassButton` ya resuelven esto con `border-(--glass-border)!`; si el header añade un borde personalizado distinto a `--border`, tener en cuenta esta regla de cascada.
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** `eslint-config-next` aplica `react-hooks/set-state-in-effect`. No introducir `setState` dentro de `useEffect` en `TopNav`; consumir directamente `useI18n()` y los primitivos Glass existentes (ya basados en `useSyncExternalStore`).
  - **Limpieza de contexto WebGL2 en Strict Mode:** ya resuelta en `src/lib/glass/use-glass-canvas.ts` (`queueMicrotask`); reutilizar `GlassButton` / `GlassSurface` directamente sin crear contextos WebGL2 manuales en `TopNav`.
  - **Estabilidad de `e2e/theme.spec.ts` y `e2e/i18n.spec.ts`:** ambos recorren controles con `Tab` (máximo 10 pasos) buscando el botón `"Dark mode"` y los botones `EN`/`ES` dentro de `role="group"`. Mantener un orden de tabulación natural y corto: enlace de marca → `LanguageToggle` (`EN`, `ES`) → `ThemeToggle`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec define únicamente contratos, semántica, estados, compatibilidad de tests y restricciones responsivas.
  - Quedan a criterio del Implementador el diseño del isotipo/marca FeltList (p. ej. acento sutil del espectro Wrapped), altura exacta del header, comportamiento sticky + backdrop translúcido del propio `<header>`, espaciado, radios y micro-interacciones dentro de `DESIGN.md`.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade el namespace `nav` a `en` y `es` (verificado por `Dictionary`).
  - `src/components/ui/theme-toggle.tsx` — actualiza `ThemeToggle` sobre `GlassButton`.
  - `src/components/ui/language-toggle.tsx` — actualiza `LanguageToggle` sobre `GlassSurface`.
  - `src/components/landing/top-nav.tsx` — nuevo componente cliente `"use client"` `TopNav`.
  - `src/app/layout.tsx` — monta `<TopNav />` dentro de `ThemeProvider` / `LanguageProvider`.
  - `src/app/page.tsx` — elimina el `div` temporal de `LanguageToggle` y `ThemeToggle` y ajusta el layout del `<main>` para convivir limpiamente con `<TopNav />`.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido en `en`:
nav: {
  homeAriaLabel: "FeltList — Home",
  controlsLabel: "Display and language preferences",
}

// Añadido en `es`:
nav: {
  homeAriaLabel: "FeltList — Inicio",
  controlsLabel: "Preferencias de apariencia e idioma",
}
```

- **Firmas exportadas:**

```tsx
// src/components/landing/top-nav.tsx
import type { ReactNode } from "react";

export interface TopNavProps {
  className?: string;
  /** Slot opcional para acciones contextuales futuras (p. ej. "Open last playlist" en Fase 4). */
  actions?: ReactNode;
}

export function TopNav(props?: TopNavProps): React.JSX.Element;
```

```tsx
// src/components/ui/theme-toggle.tsx (contrato existente preservado + prop opcional forceFallback)
export interface ThemeToggleProps {
  className?: string;
  labels?: ThemeToggleLabels;
  forceFallback?: boolean;
}
```

```tsx
// src/components/ui/language-toggle.tsx (contrato existente preservado + prop opcional forceFallback)
export interface LanguageToggleProps {
  className?: string;
  forceFallback?: boolean;
}
```

- **Estados obligatorios:**
  - **Idioma (`en` / `es`):** arranca en `en`; al cambiar a `es` actualiza inmediatamente `aria-label` del enlace de marca, etiqueta del grupo de idioma y `aria-label`/`title` de `ThemeToggle`.
  - **Tema (`dark` / `light`):** arranca en `dark`; al cambiar a `light` actualiza inmediatamente `aria-pressed`, `title`, icono visible y superficie/contraste del header y controles Glass.
  - **Liquid Glass (`webgl` / `fallback`):** ambos controles exponen `data-glass-mode="webgl"` cuando WebGL2 está disponible y `prefers-reduced-motion` está inactivo, y `data-glass-mode="fallback"` en SSR, ausencia de WebGL2, `prefers-reduced-motion: reduce` o `forceFallback={true}`.
  - **No aplican** en esta feature los estados de generación/audio (`loading`, `empty`, `partial`, `error`, `playing`) ni el contrato `openapi/openapi.json`.

- **Códigos de error y atribución:**
  - Sin llamadas HTTP ni códigos de error de API.
  - Si el Implementador reutiliza algún componente adicional de RareUI (`rareui.com`), registrarlo en `THIRD_PARTY_LICENSES.md`. Liquid Glass ya cuenta con atribución registrada en `004-liquid-glass-primitives`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/components/ui/theme-toggle.test.tsx`:
    - **CA-2 / CA-5:** mantiene todos los tests existentes de `#1` y añade verificación de que `ThemeToggle` renderiza con primitivo `GlassButton` exponiendo `data-glass-mode="fallback"` (default `jsdom`) y `data-glass-mode="webgl"` con WebGL2 mockeado, respetando `forceFallback`.
  - `src/components/ui/language-toggle.test.tsx`:
    - **CA-2 / CA-5:** mantiene todos los tests existentes de `#2` y añade verificación de que `LanguageToggle` renderiza su `role="group"` sobre `GlassSurface` exponiendo `data-glass-mode="fallback"` y `data-glass-mode="webgl"` con WebGL2 mockeado, respetando `forceFallback`.
  - `src/components/landing/top-nav.test.tsx`:
    - **CA-1:** renderiza landmark `banner` (`<header>`), enlace de marca **FeltList** (`role="link"`, `href="/"`, sin `<h1>`), `LanguageToggle` y `ThemeToggle` accesibles por teclado (`Tab`, `Enter`, `Space`).
    - **CA-2:** ambos controles dentro del header exponen `data-glass-mode` coherente en ruta fallback y WebGL2 mockeado.
    - **CA-4:** al activar `ES` desde el header, se actualizan inmediatamente el `aria-label` del enlace de marca, el `aria-label` del grupo de idioma y el `aria-label`/`title` de `ThemeToggle`; al activar `ThemeToggle`, cambia `html.dark`, `color-scheme` y `aria-pressed` inmediatamente.
    - **Extensibilidad:** si se pasa `actions`, se renderiza dentro del header sin romper los controles principales.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/header.spec.ts`:
    - **CA-1 / CA-3:** en desktop (`1280×800`) y mobile (`375×812`), tanto en Dark mode como en Light mode, el `<header>` (`role="banner"`), el enlace **FeltList**, `LanguageToggle` y `ThemeToggle` son visibles, están alineados dentro del viewport sin solaparse ni provocar overflow horizontal (`scrollWidth <= clientWidth`), y no existe más de un `<h1>` en la página.
    - **CA-1 / CA-4:** navegación por teclado (`Tab`, `Enter`, `Space`) recorre marca → idioma → tema; cambiar a Español y a Light mode actualiza inmediatamente el header y sus atributos ARIA sin recargar la página ni emitir errores de consola/hidratación.
    - **CA-2:** bajo `reducedMotion: "reduce"`, los controles Glass del header renderizan en `data-glass-mode="fallback"` y siguen siendo totalmente interactivos.
  - **Regresión (`CA-5`):** `e2e/theme.spec.ts` y `e2e/i18n.spec.ts` deben pasar intactos.
- **Mocks / Fakes:**
  - En tests unitarios de ruta WebGL2, mockear `HTMLCanvasElement.prototype.getContext` + `resetGlassCapabilitiesCache()` y `vi.restoreAllMocks()` en `beforeEach`/`afterEach`.
  - Nunca realizar llamadas reales a red, `feltlist-agent`, Deezer o iTunes.
