# Design — 001-theme-system

## Contexto y decisiones de diseño

- **Tema inicial explícito (`dark`):** `DESIGN.md` define Dark mode como lienzo protagonista por defecto (`#09090b`, clase `.dark` en `<html>` con `@custom-variant dark (&:is(.dark *));` ya configurada en `src/app/globals.css`). No se adopta `prefers-color-scheme` como default; el usuario inicia siempre en `"dark"` salvo preferencia guardada `"light"`.
- **Anti-flash sin bloqueo SSR ni romper `cacheComponents: true`:** `next.config.ts` habilita `cacheComponents: true`. Por ello la persistencia vive en `localStorage` (no en cookies de servidor que forzarían render dinámico) y se aplica antes del primer paint con un `<script>` inline determinista en `<head>` de `src/app/layout.tsx`, manteniendo `className="dark"` y `suppressHydrationWarning` en `<html>`.
- **Estado reactivo compatible con React 19 y ESLint 10 (`eslint-config-next`):** para evitar `setState` síncrono dentro de `useEffect` (regla `react-hooks/set-state-in-effect`) y evitar mismatches de hidratación, `ThemeProvider` puede apoyarse en `useSyncExternalStore` (con `getServerSnapshot` retornando `"dark"`) o un store de módulo ligero suscrito a cambios locales y al evento `window` `"storage"`. Al montar/cambiar, se sincronizan `document.documentElement.classList.toggle("dark", theme === "dark")` y `document.documentElement.style.colorScheme = theme`.
- **Accesibilidad ARIA sin contradicción:** en `ThemeToggle`, usar `<button type="button">` con nombre accesible estable (`aria-label` en inglés por defecto, p. ej. `"Dark mode"`) combinado con `aria-pressed={theme === "dark"}`. Evitar mezclar `aria-pressed` con un `aria-label` que cambie de verbo entre estados (patrón desaconsejado por WAI-ARIA).
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):** esta spec fija contratos, accesibilidad y uso de tokens (`--glass-bg`, `--glass-border`, `--foreground`, `--ring`, contraste WCAG AA >= 4.5:1 en Light y Dark, iconos `lucide-react` como `Sun`/`Moon` y respeto a `prefers-reduced-motion`). No dicta píxeles, dimensiones fijas ni estética rígida.
- **Contexto de roadmap (desde Engram):** `#1` (`001-theme-system`) es la primera feature de Phase 1 (Foundation). `#2` (`002-i18n-system`) añadirá `en`/`es`, `#4` (`004-liquid-glass-primitives`) añadirá los componentes WebGL2 de Liquid Glass y `#5` (`005-top-navigation-bar`) ubicará `ThemeToggle` y `LanguageToggle` en la barra superior. Por eso `ThemeToggle` expone props opcionales de etiquetas para i18n futura y se monta de forma minimalista en `src/app/page.tsx` para permitir pruebas E2E hoy.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/theme/theme.ts` — tipos, constantes, validación, lectura/escritura segura en `localStorage`, aplicación al DOM y generador de script inline anti-flash.
  - `src/lib/theme/theme-provider.tsx` — componente cliente `"use client"` `ThemeProvider` y hook `useTheme`.
  - `src/lib/theme/index.ts` — barrel export de tipos, constantes y hooks/componentes públicos de `lib/theme`.
  - `src/components/ui/theme-toggle.tsx` — componente cliente `"use client"` `ThemeToggle`.
  - `src/app/layout.tsx` — inyección de `<script dangerouslySetInnerHTML={{ __html: getThemeInitScript() }} />` en `<head>` y envoltura con `ThemeProvider`.
  - `src/app/page.tsx` — montaje temporal y limpio de `ThemeToggle` sobre la página inicial actual.

- **Firmas exportadas:**

```ts
// src/lib/theme/theme.ts
export type Theme = "dark" | "light";

export const DEFAULT_THEME: Theme = "dark";
export const THEME_STORAGE_KEY = "feltlist-theme";

export function isTheme(value: unknown): value is Theme;
export function readStoredTheme(): Theme;
export function writeStoredTheme(theme: Theme): void;
export function applyThemeToDocument(theme: Theme): void;
export function getThemeInitScript(): string;
```

```ts
// src/lib/theme/theme-provider.tsx
export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
}

export function ThemeProvider(props: ThemeProviderProps): React.JSX.Element;
export function useTheme(): ThemeContextValue;
```

```ts
// src/components/ui/theme-toggle.tsx
export interface ThemeToggleLabels {
  /** Nombre accesible estable para el toggle (default: "Dark mode") */
  ariaLabel?: string;
  /** Tooltip/descripción cuando el tema actual es dark (default: "Switch to light mode") */
  switchToLight?: string;
  /** Tooltip/descripción cuando el tema actual es light (default: "Switch to dark mode") */
  switchToDark?: string;
}

export interface ThemeToggleProps {
  className?: string;
  labels?: ThemeToggleLabels;
}

export function ThemeToggle(props: ThemeToggleProps): React.JSX.Element;
```

- **Estados obligatorios:**
  - `dark` (estado inicial por defecto): `html.classList.contains("dark") === true`, `html.style.colorScheme === "dark"`, `aria-pressed="true"`.
  - `light`: `html.classList.contains("dark") === false`, `html.style.colorScheme === "light"`, `aria-pressed="false"`.
  - No aplican estados de red (`loading`, `empty`, `partial`, `error`, `playing`) porque esta feature es 100% cliente/local sin llamadas a `feltlist-agent`.

- **Códigos de error / manejo de fallos:**
  - Sin errores HTTP (no consume `openapi/openapi.json`).
  - Fallo de `localStorage` (`getItem`/`setItem` lanzan error): degradación silenciosa a estado en memoria con `DEFAULT_THEME` (`"dark"`).
  - `useTheme()` fuera de `ThemeProvider`: lanza `Error("useTheme must be used within a ThemeProvider")`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`):**
  - `src/lib/theme/theme-provider.test.tsx`:
    - **CA-1:** renderiza con `"dark"` por defecto cuando `localStorage` está vacío y aplica clase `dark` + `colorScheme = "dark"` en `document.documentElement`.
    - **CA-2:** `setTheme("light")` y `toggleTheme()` actualizan estado, clase `.dark`, `colorScheme` y persisten en `localStorage`.
    - **CA-4 (script):** `getThemeInitScript()` ejecutado en contexto DOM con `localStorage["feltlist-theme"] = "light"` remueve `.dark` y fija `colorScheme = "light"`; sin valor o con valor corrupto mantiene `.dark`.
    - **Casos límite:** `localStorage` lanzando `SecurityError`, valor corrupto en `localStorage`, evento `storage` cross-tab, y error explícito al llamar `useTheme()` fuera de `ThemeProvider`.
  - `src/components/ui/theme-toggle.test.tsx`:
    - **CA-2 / CA-3:** expone rol `button`, `aria-label` accesible y `aria-pressed="true"` en Dark mode; click y activación por teclado (`Enter` / `Space` vía `userEvent` o interacción de teclado) alternan a Light (`aria-pressed="false"`, `html` sin `.dark`) y de vuelta a Dark.
    - **CA-5:** acepta `labels` personalizados (p. ej. español) y actualiza `aria-label`/`title` sin romper el comportamiento.
- **E2E (`e2e/**/*.spec.ts` — Playwright 100% offline):**
  - `e2e/theme.spec.ts`:
    - **CA-1:** al visitar `/` con almacenamiento limpio, `html` tiene clase `dark` y el botón de tema tiene `aria-pressed="true"`.
    - **CA-2 / CA-3:** al enfocar y activar el toggle por teclado/click, `html` pierde la clase `dark`, `aria-pressed` cambia a `"false"` y `localStorage.getItem("feltlist-theme")` es `"light"`.
    - **CA-4:** al recargar la página (`page.reload()`), un `addInitScript` con `MutationObserver` o lectura temprana verifica que `html` no queda en modo `dark` tras ejecutar el script de `<head>` y que el estado Light persiste intacto tras la hidratación, sin errores de consola ni warnings de hidratación.
- **Mocks / Fakes:**
  - En unitarios: limpiar `localStorage` y `document.documentElement.className`/`style.colorScheme` en `beforeEach`/`afterEach`; simular `localStorage` bloqueado mediante `vi.spyOn(Storage.prototype, "getItem" | "setItem")` solo en el test correspondiente.
  - En E2E: sin llamadas externas; corre contra el build local de Playwright (`playwright.config.ts`).
