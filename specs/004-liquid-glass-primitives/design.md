# Design — 004-liquid-glass-primitives

## Contexto y decisiones de diseño

- **Liquid Glass focalizado (`DESIGN.md`):** el vidrio refractivo se reserva exclusivamente para puntos interactivos clave: el compositor de prompts (`#9`), los controles principales (`#5`, `#9`) y el modal de playlist (`#13`). Los primitivos de esta feature proveen la base reutilizable para esas tres pantallas sin contaminar el resto de la página.
- **Cero mismatches de hidratación y compatibilidad con React 19 + ESLint 10:**
  - `next.config.ts` habilita `cacheComponents: true` y ESLint 10 (`eslint-config-next`) aplica `react-hooks/set-state-in-effect`.
  - Igual que en `001-theme-system` y `002-i18n-system`, `useGlassCapabilities()` usa `useSyncExternalStore` con un `getServerSnapshot` estable (`{ supportsWebGL2: false, prefersReducedMotion: false, mode: "fallback" }`). Así el HTML de SSR y el primer pase de hidratación coinciden al 100%, y tras hidratar en cliente se promueve a `mode: "webgl"` solo si WebGL2 está disponible y `prefers-reduced-motion: reduce` está inactivo.
- **Detección segura de WebGL2 con liberación de contexto:**
  - `detectWebGL2Support()` crea un `<canvas>` temporal en cliente dentro de `try/catch`, solicita `getContext("webgl2", { failIfMajorPerformanceCaveat: false })`, verifica que el contexto sea no nulo, libera el contexto llamando a `gl.getExtension("WEBGL_lose_context")?.loseContext()` si existe, y cachea el resultado booleano para no abrir múltiples contextos de sonda.
  - Se exporta `resetGlassCapabilitiesCache()` para tests deterministas.
- **Capa WebGL2 desacoplada de los `children` (degradación sin pérdida de estado):**
  - `GlassSurface` renderiza siempre el contenedor semántico con las clases base de vidrio (`backdrop-filter`, `--glass-bg`, `--glass-border`, `--glass-shadow`) y los `children` en un slot estable por encima.
  - Cuando `mode === "webgl"`, monta una capa decorativa absoluta `<canvas aria-hidden="true" data-glass-canvas="true" className="pointer-events-none ...">` detrás del contenido que ejecuta el efecto refractivo WebGL2 (ya sea envolviendo los componentes/shaders de `liquidglass.onemorethink.dev` o una implementación WebGL2 equivalente ligera compatible con React 19 + Tailwind 4, sin inflar dependencias).
  - Si falla la inicialización WebGL2 o se dispara el evento `webglcontextlost` sobre el canvas, un estado interno cambia el modo efectivo de esa instancia a `"fallback"`, desmonta el canvas y mantiene intactos el contenedor CSS `backdrop-filter` y los `children` (preservando foco y contenido del usuario).
  - Si `prefers-reduced-motion: reduce` está activo, `resolveGlassMode` devuelve `"fallback"` directamente, garantizando cero loops `requestAnimationFrame` continuos y respetando `DESIGN.md` §5.
- **Contexto heredado de Engram y features `001`–`003` (importante para el Implementador):**
  - **Tailwind v4 border-color gotcha:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`, lo que sobreescribe clases `@layer utilities` de color de borde. Al aplicar el borde Glass, usar `border-(--glass-border)!` (patrón ya validado en `ThemeToggle` y `LanguageToggle`).
  - **No tocar `ThemeToggle`, `LanguageToggle`, `src/app/page.tsx` ni `src/app/layout.tsx`:** la integración de estos primitivos en el header corresponde a Issue `#5` (`005-top-navigation-bar`).
  - **Sin editar `package.json`/`pnpm-lock.yaml` a mano:** si el Implementador instala algo vía `shadcn` / `pnpm add`, respetar las reglas de `AGENTS.md` y actualizar `THIRD_PARTY_LICENSES.md` si se incorpora código de `liquidglass.onemorethink.dev`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, atributos `data-glass-mode`, degradación WebGL2 → CSS, tokens de `DESIGN.md` y accesibilidad ARIA/teclado.
  - Quedan a criterio del Implementador el ajuste visual del shader/refracción, bordes especulares, radios, espaciado interno, micro-interacciones y halos Wrapped en `GlassActionButton`, siempre respetando Dark + Light mode y contraste WCAG AA >= 4.5:1.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/glass/capabilities.ts` — detección WebGL2, `prefers-reduced-motion`, `resolveGlassMode`, `useGlassCapabilities`, `resetGlassCapabilitiesCache`.
  - `src/lib/glass/index.ts` — barrel export público de `src/lib/glass/`.
  - `src/components/ui/glass-surface.tsx` — primitivo base `"use client"` `GlassSurface` con capa WebGL2 + fallback CSS `backdrop-filter`.
  - `src/components/ui/glass-card.tsx` — `"use client"` `GlassCard` para superficies contenedoras focalizadas (compositor y modal).
  - `src/components/ui/glass-button.tsx` — `"use client"` `GlassButton` y `GlassActionButton` (con soporte `loading` / `aria-busy`).
  - `src/components/ui/glass-tabs.tsx` — `"use client"` `GlassTabs` con roles `tablist`/`tab` y navegación por teclado.
  - `src/components/ui/glass.ts` — barrel export público de los primitivos Glass en `src/components/ui/`.
  - `THIRD_PARTY_LICENSES.md` — registro actualizado si se incorpora código/shaders del registro `liquidglass.onemorethink.dev`.

- **Firmas exportadas:**

```ts
// src/lib/glass/capabilities.ts
export type GlassRenderMode = "webgl" | "fallback";

export interface GlassCapabilities {
  supportsWebGL2: boolean;
  prefersReducedMotion: boolean;
  mode: GlassRenderMode;
}

export interface ResolveGlassModeOptions {
  supportsWebGL2: boolean;
  prefersReducedMotion: boolean;
  forceFallback?: boolean;
  contextLost?: boolean;
}

export interface UseGlassCapabilitiesOptions {
  forceFallback?: boolean;
}

export function detectWebGL2Support(): boolean;
export function resetGlassCapabilitiesCache(): void;
export function resolveGlassMode(options: ResolveGlassModeOptions): GlassRenderMode;
export function useGlassCapabilities(options?: UseGlassCapabilitiesOptions): GlassCapabilities;
```

```tsx
// src/components/ui/glass-surface.tsx
import type { ComponentPropsWithoutRef } from "react";

export type GlassSurfaceElement = "div" | "section" | "article" | "header" | "nav";
export type GlassSurfaceIntensity = "subtle" | "default" | "strong";

export interface GlassSurfaceProps extends ComponentPropsWithoutRef<"div"> {
  as?: GlassSurfaceElement;
  intensity?: GlassSurfaceIntensity;
  interactive?: boolean;
  forceFallback?: boolean;
  onModeChange?: (mode: GlassRenderMode) => void;
}

export function GlassSurface(props: GlassSurfaceProps): React.JSX.Element;
```

```tsx
// src/components/ui/glass-card.tsx
import type { GlassSurfaceProps } from "./glass-surface";

export interface GlassCardProps extends GlassSurfaceProps {
  elevated?: boolean;
}

export function GlassCard(props: GlassCardProps): React.JSX.Element;
```

```tsx
// src/components/ui/glass-button.tsx
import type { ComponentPropsWithoutRef, ReactNode } from "react";

export type GlassButtonSize = "sm" | "md" | "lg" | "icon";
export type GlassButtonVariant = "default" | "subtle";

export interface GlassButtonProps extends ComponentPropsWithoutRef<"button"> {
  size?: GlassButtonSize;
  variant?: GlassButtonVariant;
  forceFallback?: boolean;
}

export interface GlassActionButtonProps extends Omit<GlassButtonProps, "variant"> {
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
}

export function GlassButton(props: GlassButtonProps): React.JSX.Element;
export function GlassActionButton(props: GlassActionButtonProps): React.JSX.Element;
```

```tsx
// src/components/ui/glass-tabs.tsx
export interface GlassTabOption<T extends string = string> {
  value: T;
  label: string;
  ariaLabel?: string;
  title?: string;
  lang?: string;
  disabled?: boolean;
}

export interface GlassTabsProps<T extends string = string> {
  options: readonly GlassTabOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  forceFallback?: boolean;
}

export function GlassTabs<T extends string = string>(
  props: GlassTabsProps<T>,
): React.JSX.Element;
```

- **Estados obligatorios:**
  - `webgl` (`data-glass-mode="webgl"`): WebGL2 disponible, `prefers-reduced-motion` inactivo, `forceFallback` falso y sin pérdida de contexto; renderiza `<canvas aria-hidden="true" data-glass-canvas="true">` no interactivo detrás del contenido.
  - `fallback` (`data-glass-mode="fallback"`): SSR, WebGL2 no disponible, fallo en inicialización/contexto perdido (`webglcontextlost`), `prefers-reduced-motion: reduce` o `forceFallback={true}`; sin canvas activo, superficie estilizada con `backdrop-filter` + `--glass-bg` + `--glass-border` + `--glass-shadow`.
  - `GlassActionButton`: `idle` (`aria-busy` ausente o `false`, click activo), `loading` (`aria-busy="true"`, click bloqueado, texto/etiqueta accesible de carga opcional vía `loadingLabel`), `disabled`.
  - `GlassTabs`: tab activa (`aria-selected="true"`, `tabIndex={0}`), tabs inactivas (`aria-selected="false"`, `tabIndex={-1}`), tab deshabilitada (`disabled`, saltada en navegación por flechas).
  - No aplican estados de red (`empty`, `partial`, `error`, `playing`) ni contrato `openapi/openapi.json` en esta feature.

- **Códigos de error / manejo de fallos:**
  - Sin errores HTTP.
  - `getContext("webgl2")` devolviendo `null` o lanzando excepción: capturado silenciosamente → `supportsWebGL2 = false` → `mode = "fallback"`.
  - Error al compilar/inicializar WebGL2 o evento `webglcontextlost`: capturado en `GlassSurface` → `mode = "fallback"` sin romper el render ni desmontar `children`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/glass/capabilities.test.ts`:
    - **CA-2 / CA-5:** `detectWebGL2Support()` devuelve `false` cuando `getContext("webgl2")` devuelve `null` o lanza error; devuelve `true` cuando `getContext("webgl2")` retorna un contexto válido y libera el contexto vía `WEBGL_lose_context` si existe; respeta caché y `resetGlassCapabilitiesCache()`.
    - **CA-2 / CA-5:** `resolveGlassMode()` cubre todas las combinaciones de `supportsWebGL2`, `prefersReducedMotion`, `forceFallback` y `contextLost`.
    - **CA-1 / CA-2 / CA-5:** `useGlassCapabilities()` devuelve `mode: "webgl"` cuando WebGL2 está disponible y `prefers-reduced-motion` es `false`; cambia dinámicamente a `mode: "fallback"` cuando la media query `prefers-reduced-motion: reduce` emite evento `change`; maneja `window.matchMedia` ausente sin lanzar; `renderToString` (SSR) produce `mode: "fallback"` consistente para evitar mismatch de hidratación.
  - `src/components/ui/glass-surface.test.tsx`:
    - **CA-1 / CA-3 / CA-5:** en entorno sin WebGL2 (default `jsdom`), `GlassSurface` renderiza `data-glass-mode="fallback"`, sin canvas WebGL2, preservando `children` y atributos semánticos (`as="section"`, `aria-label`, etc.).
    - **CA-2 / CA-3 / CA-5:** con WebGL2 mockeado disponible y sin movimiento reducido, `GlassSurface` renderiza `data-glass-mode="webgl"` y un `<canvas aria-hidden="true" data-glass-canvas="true">` decorativo; con `forceFallback` o `prefers-reduced-motion: reduce`, renderiza `data-glass-mode="fallback"`.
    - **CA-3 / CA-5:** al disparar `webglcontextlost` sobre el canvas WebGL2, `GlassSurface` degrada a `data-glass-mode="fallback"`, invoca `onModeChange("fallback")` y conserva los `children` montados.
  - `src/components/ui/glass-controls.test.tsx`:
    - **CA-1 / CA-3 / CA-4 / CA-5:** `GlassCard` renderiza contenido en rutas WebGL2 y fallback con `data-glass-mode` coherente.
    - **CA-4 / CA-5:** `GlassButton` expone rol `button`, `type="button"` por defecto, responde a click y teclado (`Enter` / `Space`), respeta `disabled`, y funciona en modo WebGL2 y fallback.
    - **CA-4 / CA-5:** `GlassActionButton` ejecuta `onClick` en estado normal; cuando `loading={true}`, expone `aria-busy="true"`, impide invocaciones de `onClick` y muestra `loadingLabel` cuando se provee; funciona tanto en WebGL2 como en fallback.
  - `src/components/ui/glass-tabs.test.tsx`:
    - **CA-3 / CA-4 / CA-5:** `GlassTabs` expone `role="tablist"` con `aria-label` y botones `role="tab"` con `aria-selected` y roving `tabIndex`; click selecciona una opción y dispara `onValueChange`; pulsar la tab activa no falla; teclado (`ArrowRight`, `ArrowLeft`, `Home`, `End`) mueve foco/selección saltando tabs `disabled`; funciona idénticamente en modo WebGL2 y fallback.
- **E2E (`e2e/**/*.spec.ts`):**
  - No se añade un spec E2E nuevo porque los primitivos todavía no se montan en `/` (se integran en `#5`, `#9` y `#13`); la suite E2E existente (`e2e/theme.spec.ts`, `e2e/i18n.spec.ts`) debe seguir pasando sin regresiones.
- **Mocks / Fakes:**
  - Mockear `HTMLCanvasElement.prototype.getContext` con `vi.spyOn` para simular soporte WebGL2 (devolviendo un stub ligero de `WebGL2RenderingContext` con los métodos usados por el shader + `getExtension`) y ausencia/error de WebGL2.
  - Mockear `window.matchMedia` para simular `prefers-reduced-motion: reduce` y cambios dinámicos (`change`).
  - Llamar `resetGlassCapabilitiesCache()` y `vi.restoreAllMocks()` en `beforeEach` / `afterEach`.
  - Nunca realizar llamadas reales a red ni depender de GPU real en CI.
