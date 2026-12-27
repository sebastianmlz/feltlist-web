# Tasks — 002-i18n-system

- Issue: #2
- Rama: feat/002-i18n-system

## Tareas

- [x] **T1 — Implement typed `en`/`es` dictionaries and locale persistence helpers**
  - `cubre:` CA-1, CA-4
  - `archivos:` `src/lib/i18n/locale.ts`, `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: define `Locale`, `DEFAULT_LOCALE`, `LOCALE_STORAGE_KEY`, lectura/escritura segura en `localStorage`, sincronización de `html[lang]` y `getLocaleInitScript()`, junto con los diccionarios tipados `en`/`es` (`Dictionary`, `TranslationKey`, `translate` con interpolación opcional) y sus pruebas unitarias.

- [x] **T2 — Implement `LanguageProvider` and `useI18n` hook with cross-tab sync**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/i18n/language-provider.tsx`, `src/lib/i18n/index.ts`, `src/lib/i18n/language-provider.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: crea `LanguageProvider` (basado en `useSyncExternalStore` compatible con React 19 y `cacheComponents: true`) y `useI18n()` con persistencia en `localStorage`, actualización inmediata de `document.documentElement.lang`, sincronización cross-tab vía evento `storage` (incluyendo `removeItem`/`clear`), barrel export y pruebas unitarias.

- [x] **T3 — Build accessible `LanguageToggle` (`EN` / `ES`) control**
  - `cubre:` CA-2, CA-3
  - `archivos:` `src/components/ui/language-toggle.tsx`, `src/components/ui/language-toggle.test.tsx`
  - `complejidad:` baja
  - Qué cambia y por qué: implementa el control segmentado reutilizable `LanguageToggle` (`EN` / `ES`) conectado a `useI18n()`, con `role="group"`, `aria-pressed` por opción, navegación completa por teclado, tokens CSS de `DESIGN.md`/`globals.css` (recordando `border-(--glass-border)!` en Tailwind v4), soporte Dark/Light y `prefers-reduced-motion`, junto con sus pruebas de componente.

- [ ] **T4 — Wire `LanguageProvider` in `RootLayout`, localize `HomePage`, and add E2E tests**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/layout.tsx`, `src/app/page.tsx`, `e2e/i18n.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: inyecta `getLocaleInitScript()` en `<head>` de `RootLayout`, envuelve la aplicación con `LanguageProvider`, conecta el copy inicial y las `labels` de `ThemeToggle` a `useI18n()` montando `LanguageToggle` de forma limpia y temporal en `HomePage` (hasta `#5`), y añade la suite E2E de Playwright verificando default `en`, cambio instantáneo, accesibilidad, persistencia al recargar y compatibilidad con `ThemeToggle`.
