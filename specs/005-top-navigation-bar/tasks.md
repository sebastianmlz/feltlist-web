# Tasks — 005-top-navigation-bar

- Issue: #5
- Rama: feat/005-top-navigation-bar

## Tareas

- [x] **T1 — Integrate focalized Liquid Glass primitives into `ThemeToggle` and `LanguageToggle`**
  - `cubre:` CA-2, CA-4, CA-5
  - `archivos:` `src/components/ui/theme-toggle.tsx`, `src/components/ui/language-toggle.tsx`, `src/components/ui/theme-toggle.test.tsx`, `src/components/ui/language-toggle.test.tsx`
  - `complejidad:` baja
  - Qué cambia y por qué: migra `ThemeToggle` sobre `GlassButton` (`size="icon"`) y `LanguageToggle` sobre `GlassSurface` (`role="group"`), añadiendo prop opcional `forceFallback`, preservando intactos todos los contratos ARIA/teclado de `#1` y `#2` (`role="button"`, `role="group"`, `aria-pressed`, `Tab`/`Shift+Tab`, `className`) y cubriendo con tests unitarios ambas rutas (`webgl` y `fallback`).

- [ ] **T2 — Build `TopNav` header component and `nav` i18n dictionary keys**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/components/landing/top-nav.tsx`, `src/components/landing/top-nav.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: añade las claves `nav.homeAriaLabel` y `nav.controlsLabel` en `en` y `es` con paridad tipada, crea el componente `TopNav` (`<header>` banner landmark, marca/wordmark **FeltList** en `<Link href="/">` sin `<h1>`, encuadre hairline, layout compacto mobile/desktop, `LanguageToggle` + `ThemeToggle` y slot opcional `actions`) y agrega pruebas unitarias de accesibilidad, cambio inmediato de idioma/tema y degradación Liquid Glass.

- [ ] **T3 — Mount `TopNav` in `RootLayout`, clean up `HomePage`, and add E2E header tests**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/layout.tsx`, `src/app/page.tsx`, `e2e/header.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: monta `<TopNav />` en `src/app/layout.tsx` dentro de los providers de tema e idioma, retira el contenedor temporal de toggles de `src/app/page.tsx` ajustando el espaciado del `<main>`, y añade `e2e/header.spec.ts` cubriendo viewports mobile/desktop, Dark/Light, cambio inmediato `en`/`es`, teclado, `reducedMotion` y cero regresiones con `e2e/theme.spec.ts` y `e2e/i18n.spec.ts`.
