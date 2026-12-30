# Tasks — 008-landing-story-footer

- Issue: #8
- Rama: feat/008-landing-story-footer

## Tareas

- [x] **T1 — Add `story` and `footer` i18n keys and product story data definitions**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/landing/product-story-data.ts`, `src/components/landing/product-story-data.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: añade los namespaces `story` (eyebrow, titular y los 3 bloques en lenguaje claro orientado al usuario, sin jerga técnica) y `footer` (landmark, autoría con `{author}` y etiquetas accesibles para Portfolio y GitHub) en `en` y `es` dentro de `src/lib/i18n/dictionaries.ts`; actualiza `EXPECTED_KEYS` y pruebas de paridad/interpolación en `src/lib/i18n/locale.test.ts`; crea `src/components/landing/product-story-data.ts` con `PRODUCT_STORY_ITEMS`, `DEVELOPER_HANDLE` y `DEVELOPER_LINKS` cubiertos por pruebas unitarias.

- [x] **T2 — Build `ProductStory` scroll-reveal sections and sober `DeveloperFooter` component**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/landing/product-story.tsx`, `src/components/landing/product-story.test.tsx`, `src/components/landing/developer-footer.tsx`, `src/components/landing/developer-footer.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa `<ProductStory />` (`"use client"`) con las 3 secciones puramente editoriales (`<h2>`/`<h3>`, sin botones ni CTAs), scroll-reveal en `motion/react` (`whileInView`, `viewport={{ once: true, amount: "some" }}`) y fallback SSR-safe para `prefers-reduced-motion: reduce` (`data-reduced-motion`), más `<DeveloperFooter />` (`"use client"`) como landmark `<footer>` (`contentinfo`) sobrio que acredita a `sebastianmlz` con enlaces accesibles y seguros (`target="_blank"`, `rel="noopener noreferrer"`) a su portafolio y GitHub, calibrados para Dark/Light y `en`/`es` con pruebas unitarias basadas en comportamiento y roles ARIA.

- [x] **T3 — Mount `ProductStory` in `HomePage`, `DeveloperFooter` in `RootLayout`, and add offline E2E coverage**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/page.tsx`, `src/app/layout.tsx`, `e2e/landing-story-footer.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: monta `<ProductStory />` debajo de `<HeroSection stage={<CoverDeck />} />` dentro de `<main className="flex-1">` en `src/app/page.tsx`, monta `<DeveloperFooter />` como hermano posterior a `{children}` en `src/app/layout.tsx` (fuera de `<main>` para mantener un landmark `contentinfo` global válido), y añade `e2e/landing-story-footer.spec.ts` verificando las 3 secciones editoriales, el footer y sus enlaces seguros, cambio de idioma `en`/`es`, Dark/Light, `reducedMotion: "reduce"` y cero overflow ni regresiones en desktop y mobile.
