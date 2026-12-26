# Tasks — 001-theme-system

- Issue: #1
- Rama: feat/001-theme-system

## Tareas

- [x] **T1 — Implement theme store, anti-flash script, `ThemeProvider`, and `useTheme` hook**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/theme/theme.ts`, `src/lib/theme/theme-provider.tsx`, `src/lib/theme/index.ts`, `src/lib/theme/theme-provider.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: crea el núcleo del sistema de temas (`Theme`, `DEFAULT_THEME`, `THEME_STORAGE_KEY`, lectura/escritura segura en `localStorage` con fallback a `"dark"`, sincronización al DOM de `.dark` y `color-scheme`, `getThemeInitScript()`, `ThemeProvider` con soporte multi-pestaña compatible con React 19 y `useTheme()`) junto con sus pruebas unitarias.

- [x] **T2 — Build accessible, i18n-ready `ThemeToggle` control**
  - `cubre:` CA-2, CA-3, CA-5
  - `archivos:` `src/components/ui/theme-toggle.tsx`, `src/components/ui/theme-toggle.test.tsx`
  - `complejidad:` baja
  - Qué cambia y por qué: implementa el botón reutilizable `ThemeToggle` conectado a `useTheme()`, con accesibilidad completa por teclado y ARIA (`aria-label` estable + `aria-pressed`), etiquetas en inglés por defecto sobrescribibles vía `labels` para `#2`, tokens de `DESIGN.md`/`globals.css` y respeto a `prefers-reduced-motion`, junto con sus pruebas de componente.

- [ ] **T3 — Wire anti-flash script and `ThemeProvider` in `RootLayout`, mount toggle on home, and add E2E tests**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/app/layout.tsx`, `src/app/page.tsx`, `e2e/theme.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: inyecta `getThemeInitScript()` en `<head>` de `RootLayout` antes del primer paint, envuelve la aplicación en `ThemeProvider`, monta `ThemeToggle` de forma limpia y temporal en `HomePage` (hasta `#5`) y añade la suite E2E de Playwright verificando default Dark, alternancia accesible, persistencia y ausencia de flash al recargar.
