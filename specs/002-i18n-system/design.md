# Design — 002-i18n-system

## Contexto y decisiones de diseño

- **Idioma inicial explícito (`en`):** `AGENTS.md`, `DESIGN.md` y el issue `#2` fijan inglés (`"en"`) como idioma inicial por defecto con cambio instantáneo a español (`"es"`) sin recargar la página. No se adopta `navigator.language` como valor por defecto.
- **Compatibilidad con `cacheComponents: true` (Next.js 16) y React 19:** `next.config.ts` tiene `cacheComponents: true`, por lo que la persistencia vive en `localStorage` (`"feltlist-locale"`), nunca en cookies leídas en servidor que forzarían renderizado dinámico. Al igual que en `001-theme-system`, `LanguageProvider` usa `useSyncExternalStore` con un store de módulo/instancia cuyo `getServerSnapshot` devuelve `defaultLocale` (`"en"`), evitando `setState` dentro de `useEffect` (`react-hooks/set-state-in-effect`) y mismatches de hidratación.
- **Sincronización temprana de `html[lang]`:** un script inline determinista (`getLocaleInitScript()`) inyectado en `<head>` de `src/app/layout.tsx` (junto a `getThemeInitScript()`) sincroniza `document.documentElement.lang` antes del primer paint si el usuario ya guardó `"es"`, manteniendo `<html lang="en" className="dark" suppressHydrationWarning>`.
- **Diccionarios tipados y paridad en compilación:**
  - `en` es la fuente de verdad de la estructura de claves (objeto anidado por dominio: `common`, `theme`, `language`, `home`).
  - Se deriva un tipo recursivo `Dictionary` (todas las hojas `string`) a partir de `typeof en`, y `es` se tipa estrictamente como `Dictionary`. Si falta una clave o sobra una clave en `es`, TypeScript falla en `pnpm typecheck`.
  - Se exporta un tipo recursivo `TranslationKey` con las rutas punteadas de todas las hojas válidas (p. ej. `"home.title"`, `"theme.ariaLabel"`, `"language.groupLabel"`), consumido por `t(key, params?)` con interpolación opcional `{param}`.
  - Además de `t()`, `useI18n()` expone `messages: Dictionary` para acceso directo tipado cuando convenga.
- **Accesibilidad de `LanguageToggle` (`EN` / `ES`):** control segmentado con `role="group"` y `aria-label` localizado (`"Language"` / `"Idioma"`), conteniendo dos `<button type="button">` (`EN` y `ES`), cada uno con `aria-pressed={locale === option}` y nombre accesible claro (p. ej. `aria-label` `"English"` / `"Español"` o texto visible `EN` / `ES` + `title`/`aria-label` consistente, asegurando que los botones sean fáciles de localizar por rol `button` y estado `aria-pressed`). Pulsar el idioma ya activo es idempotente.
- **Libertad creativa y gotchas conocidos (desde Engram y `001-theme-system`):**
  - **Gotcha de Tailwind v4 en `src/app/globals.css`:** `globals.css` define `* { border-color: var(--border); }` fuera de `@layer base`, lo que pisa clases utility de color de borde en `@layer utilities`. Cuando `LanguageToggle` aplique `--glass-border`, usar el modificador `!` (p. ej. `border-(--glass-border)!`) igual que `ThemeToggle`.
  - **Compatibilidad con `e2e/theme.spec.ts`:** la suite E2E de `001-theme-system` busca el botón de tema por `getByRole("button", { name: "Dark mode" })`. Por tanto, la clave `theme.ariaLabel` en inglés **debe** ser exactamente `"Dark mode"` (y `theme.switchToLight` `"Switch to light mode"`, `theme.switchToDark` `"Switch to dark mode"`).
  - **Roadmap de Fase 1–2:** `#4` (`004-liquid-glass-primitives`) añadirá los primitivos WebGL2 Liquid Glass y `#5` (`005-top-navigation-bar`) moverá `ThemeToggle` y `LanguageToggle` a la barra superior. En esta feature, `LanguageToggle` usa los tokens CSS existentes (`--glass-bg`, `--glass-border`, `--foreground`, `--muted-foreground`, `--accent`, `--ring`), contraste WCAG AA >= 4.5:1 en Dark y Light mode, y respeta `prefers-reduced-motion: reduce`. Esta spec no dicta píxeles ni layout rígido para que Astra 6.3 + `impeccable` diseñen el control con criterio visual propio.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — tipo `Locale`, diccionarios `en` y `es`, tipos `Dictionary` y `TranslationKey`, `getDictionary(locale)` y `translate(locale, key, params?)`.
  - `src/lib/i18n/locale.ts` — constantes `DEFAULT_LOCALE`, `LOCALE_STORAGE_KEY`, `SUPPORTED_LOCALES`, validación `isLocale`, lectura/escritura segura en `localStorage`, `applyLocaleToDocument(locale)` y `getLocaleInitScript()`.
  - `src/lib/i18n/language-provider.tsx` — componente cliente `"use client"` `LanguageProvider` y hook `useI18n`.
  - `src/lib/i18n/index.ts` — barrel export de tipos, constantes, helpers, proveedor y hook públicos de `lib/i18n`.
  - `src/components/ui/language-toggle.tsx` — componente cliente `"use client"` `LanguageToggle`.
  - `src/app/layout.tsx` — inyección de `<script dangerouslySetInnerHTML={{ __html: getLocaleInitScript() }} />` en `<head>` y envoltura con `LanguageProvider`.
  - `src/app/page.tsx` — conexión de `useI18n()` para renderizar el copy inicial traducido, pasar `labels` localizadas a `ThemeToggle` y montar `LanguageToggle` temporalmente (hasta `#5`).

- **Firmas exportadas:**

```ts
// src/lib/i18n/locale.ts
export type Locale = "en" | "es";

export const DEFAULT_LOCALE: Locale = "en";
export const SUPPORTED_LOCALES = ["en", "es"] as const;
export const LOCALE_STORAGE_KEY = "feltlist-locale";

export function isLocale(value: unknown): value is Locale;
export function readStoredLocale(fallback?: Locale): Locale;
export function writeStoredLocale(locale: Locale): void;
export function applyLocaleToDocument(locale: Locale): void;
export function getLocaleInitScript(): string;
```

```ts
// src/lib/i18n/dictionaries.ts
export interface Dictionary {
  common: {
    brandName: string;
  };
  theme: {
    ariaLabel: string;
    switchToLight: string;
    switchToDark: string;
  };
  language: {
    groupLabel: string;
    enLabel: string;
    esLabel: string;
  };
  home: {
    title: string;
    tagline: string;
  };
}

export type TranslationKey = /* unión recursiva de rutas punteadas válidas de Dictionary */;
export type TranslationParams = Record<string, string | number>;

export const dictionaries: Record<Locale, Dictionary>;
export function getDictionary(locale: Locale): Dictionary;
export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: TranslationParams,
): string;
```

```ts
// src/lib/i18n/language-provider.tsx
export interface I18nContextValue {
  locale: Locale;
  messages: Dictionary;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

export interface LanguageProviderProps {
  children: React.ReactNode;
  defaultLocale?: Locale;
}

export function LanguageProvider(props: LanguageProviderProps): React.JSX.Element;
export function useI18n(): I18nContextValue;
```

```ts
// src/components/ui/language-toggle.tsx
export interface LanguageToggleProps {
  className?: string;
}

export function LanguageToggle(props: LanguageToggleProps): React.JSX.Element;
```

- **Estados obligatorios:**
  - `en` (estado inicial por defecto): `document.documentElement.lang === "en"`, `t("home.tagline")` en inglés, botón `EN` con `aria-pressed="true"` y botón `ES` con `aria-pressed="false"`.
  - `es`: `document.documentElement.lang === "es"`, `t("home.tagline")` en español, botón `ES` con `aria-pressed="true"` y botón `EN` con `aria-pressed="false"`.
  - No aplican estados de red (`loading`, `empty`, `partial`, `error`, `playing`) ni contrato `openapi/openapi.json` ni atribución de proveedores porque esta feature es 100% cliente/local.

- **Códigos de error / manejo de fallos:**
  - Sin errores HTTP.
  - Fallo de `localStorage` (`getItem`/`setItem` lanzan `SecurityError`): degradación silenciosa a estado en memoria con `DEFAULT_LOCALE` (`"en"`).
  - `useI18n()` fuera de `LanguageProvider`: lanza `Error("useI18n must be used within a LanguageProvider")`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1:** verifica paridad de estructura/claves entre `dictionaries.en` y `dictionaries.es` (ninguna cadena vacía), `translate("en", ...)` vs `translate("es", ...)`, interpolación con `params` y conservación segura de placeholders faltantes.
    - **CA-4 (storage y script):** `readStoredLocale()` devuelve `"en"` si está vacío o corrupto y `"es"` si está guardado; `writeStoredLocale()` maneja `SecurityError` sin lanzar; `getLocaleInitScript()` ejecutado en DOM fija `document.documentElement.lang = "es"` cuando `localStorage["feltlist-locale"] === "es"` y mantiene `"en"` con storage vacío o corrupto.
  - `src/lib/i18n/language-provider.test.tsx`:
    - **CA-1:** renderiza con `"en"` por defecto cuando `localStorage` está vacío y sincroniza `document.documentElement.lang = "en"`.
    - **CA-2:** `setLocale("es")` y `toggleLocale()` actualizan `locale`, `messages`, `t(...)`, `document.documentElement.lang` y persisten en `localStorage`.
    - **CA-4 y casos límite:** `localStorage` bloqueado (`SecurityError`), valor corrupto en `localStorage`, evento `storage` cross-tab (`"es"`, `"en"`, `removeItem` con `newValue: null`, `clear` con `key: null`, clave ajena ignorada) y error explícito al llamar `useI18n()` fuera de `LanguageProvider`.
  - `src/components/ui/language-toggle.test.tsx`:
    - **CA-2 / CA-3:** expone grupo accesible (`role="group"`) y botones para `EN` y `ES` con `aria-pressed` coherente (`EN` activo por defecto); click y activación por teclado (`Tab`, `Enter`, `Space`) cambian el idioma inmediatamente, actualizan `document.documentElement.lang` y persisten en `localStorage`; pulsar el idioma ya activo mantiene el estado sin errores.
- **E2E (`e2e/**/*.spec.ts` — Playwright 100% offline):**
  - `e2e/i18n.spec.ts`:
    - **CA-1:** al visitar `/` con almacenamiento limpio, `html[lang="en"]`, el texto visible está en inglés y `EN` está marcado con `aria-pressed="true"`.
    - **CA-2 / CA-3:** al enfocar y activar `ES` con teclado/click, el copy visible de la página cambia inmediatamente a español, `html[lang="es"]`, `ES` pasa a `aria-pressed="true"` y `localStorage.getItem("feltlist-locale")` es `"es"`.
    - **CA-4:** al recargar la página (`page.reload()`), el idioma español persiste (`html[lang="es"]`, texto visible en español, `ES` con `aria-pressed="true"`) sin errores de consola ni warnings de hidratación.
    - **CA-5:** al cambiar a español, el botón de `ThemeToggle` actualiza su etiqueta accesible al español y sigue alternando el tema correctamente; al volver a inglés, recupera `"Dark mode"`.
- **Mocks / Fakes:**
  - En unitarios: limpiar `localStorage` y restablecer `document.documentElement.lang = "en"` en `beforeEach`/`afterEach`; simular `localStorage` bloqueado con `vi.spyOn(Storage.prototype, "getItem" | "setItem")` solo en el test correspondiente.
  - En E2E: 100% offline contra el servidor local configurado en `playwright.config.ts`, sin llamadas externas.
