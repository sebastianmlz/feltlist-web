# Tasks — 006-hero-split-layout

- Issue: #6
- Rama: feat/006-hero-split-layout

## Tareas

- [x] **T1 — Add `hero` i18n keys and build `HeroSection` split layout component**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/landing/hero-section.tsx`, `src/components/landing/hero-section.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: añade el namespace `hero` (`eyebrow`, `headline`, `composerSlotLabel`, `stageSlotLabel`) en `en` y `es` manteniendo intactos `home.title` y `home.tagline`, actualiza `EXPECTED_KEYS` en `src/lib/i18n/locale.test.ts`, implementa `HeroSection` con layout split responsivo (dos columnas en desktop, apilado limpio en mobile), único `<h1>` editorial + propuesta de valor y slots de integración estables (`composer`, `stage`) con reservas visuales no interactivas, y añade pruebas unitarias de accesibilidad, i18n y slots.

- [x] **T2 — Mount `HeroSection` on `HomePage` and add offline Hero E2E coverage**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/page.tsx`, `e2e/i18n.spec.ts`, `e2e/hero.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: reemplaza el contenido placeholder de `src/app/page.tsx` por `<HeroSection />` dentro de `<main>`, actualiza la aserción del `<h1>` inicial en `e2e/i18n.spec.ts` al nuevo titular editorial en `en` conservando el resto de checks intactos, y añade `e2e/hero.spec.ts` verificando split horizontal en desktop (`1280×800`), apilado vertical en mobile (`375×812` y `320×568`), Dark/Light, cambio inmediato `en`/`es`, `reducedMotion: "reduce"` y cero regresiones.
