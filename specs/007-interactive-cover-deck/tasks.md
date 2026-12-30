# Tasks — 007-interactive-cover-deck

- Issue: #7
- Rama: feat/007-interactive-cover-deck

## Tareas

- [x] **T1 — Add `deck` i18n keys, curated cover catalog, and circular queue helpers**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/landing/cover-deck-data.ts`, `src/components/landing/cover-deck-data.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: añade el namespace `deck` (acciones accesibles, anuncio de estado, hint y metadatos de las 5 portadas curadas) en `en` y `es` dentro de `src/lib/i18n/dictionaries.ts`, actualiza `EXPECTED_KEYS` (y el helper de lectura anidada) en `src/lib/i18n/locale.test.ts`, y crea `src/components/landing/cover-deck-data.ts` con `CURATED_COVERS` (los 5 acentos Wrapped de `DESIGN.md`) y los helpers puros de cola circular (`getNextCoverIndex`, `getPreviousCoverIndex`, `getOrderedDeck`) cubiertos con pruebas unitarias.

- [x] **T2 — Build interactive 3D `CoverDeck` component with reactive halo and reduced-motion fallback**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/landing/cover-deck.tsx`, `src/components/landing/cover-deck.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `<CoverDeck />` (`"use client"`) con pila 3D de portadas cuadradas curadas 100% offline, ciclado circular por click, drag/swipe y teclado (`Enter`, `Space`, `ArrowRight`/`ArrowDown`, `ArrowLeft`/`ArrowUp`) con física de resorte en `motion/react`, halo cromático reactivo con tokens `--felt-*` calibrados para Dark y Light mode, modo discreto/estático bajo `prefers-reduced-motion: reduce`, estado accesible bilingüe `en`/`es` y pruebas unitarias basadas en comportamiento y roles ARIA.

- [ ] **T3 — Mount `CoverDeck` in `HomePage` Hero stage and add offline E2E coverage**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/page.tsx`, `src/components/landing/hero-section.tsx`, `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: monta `<CoverDeck />` en el slot `stage` de `<HeroSection />` en `src/app/page.tsx` (preservando el placeholder por defecto de `HeroSection` cuando se usa sin `stage` y aplicando contención horizontal `overflow-x-clip` en el `<section>` si hace falta para evitar sangrado del halo en `320px`), actualiza `e2e/hero.spec.ts` para retirar `expectNoFakeInteractiveControls` únicamente del slot `stage` (conservándolo en `composer`), y añade `e2e/cover-deck.spec.ts` cubriendo ciclado por click, teclado y drag/swipe en bucle completo, halo reactivo en Dark/Light, i18n `en`/`es`, `reducedMotion: "reduce"` y cero overflow en desktop y mobile.
