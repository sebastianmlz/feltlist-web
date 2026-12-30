# Requirements — 006-hero-split-layout

## Objetivo

Construir el layout **Hero split** responsivo above-the-fold (`HeroSection`) que presenta **FeltList** con una jerarquía editorial limpia y propuesta de valor concisa a la izquierda, y reserva un escenario visual equilibrado a la derecha, dejando puntos de integración estables para el compositor Liquid Glass (`#9`) y la pila interactiva 3D de portadas (`#7`) sin layout shift.

## Alcance

- **Incluye:**
  - Componente `HeroSection` (`src/components/landing/hero-section.tsx`) con distribución split de dos columnas en desktop y apilamiento vertical limpio en mobile, alineado a `DESIGN.md` (Dark mode por defecto y Light mode calibrado).
  - Copy editorial de bienvenida en **inglés (`en`)** y **español (`es`)** mediante nuevas claves tipadas `hero.*` en `src/lib/i18n/dictionaries.ts` (preservando `home.title` y `home.tagline` sin romper compatibilidad).
  - Único `<h1>` de la página dentro de la columna izquierda del Hero, acompañado por la propuesta de valor concisa (`messages.home.tagline`) con jerarquía tipográfica clara.
  - Dos slots de composición explícitos y estables:
    - `composer?: ReactNode` en la columna izquierda (integración futura de `#9`).
    - `stage?: ReactNode` en la columna derecha (integración futura de `#7`).
    - Cuando no se pasan props, ambos slots renderizan contenedores de reserva visualmente equilibrados y coherentes con `DESIGN.md` sin controles interactivos falsos ni jerga técnica.
  - Integración de `<HeroSection />` en `src/app/page.tsx` dentro de `<main>`, dejando estructura limpia para las secciones inferiores de `#8`.
  - Actualización de la aserción del `<h1>` heredado en `e2e/i18n.spec.ts` (sustituido el placeholder `<h1>FeltList</h1>` por el titular editorial) y nuevas pruebas unitarias (`hero-section.test.tsx`, `locale.test.ts`) y E2E offline (`e2e/hero.spec.ts`).
- **No incluye (para después):**
  - Pila interactiva 3D de portadas y halo reactivo (`#7`, `007-interactive-cover-deck`).
  - Secciones inferiores de historia de producto y footer de desarrollador (`#8`, `008-landing-story-footer`).
  - Input de prompt en Liquid Glass, validación de longitud, chips de ejemplo ni envío a `POST /playlists/generate` (`#9`, `009-prompt-composer`).
  - Animación de generación, modal Glass de playlist, tracklist o mini-reproductor de 30 s (`#10`–`#15`).
  - Cambios en `TopNav`, `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Layout split responsivo above-the-fold en Dark y Light mode):** Dado un usuario visitando `/` en desktop (`1280×800`) o mobile (`375×812` y `320×568`), tanto en Dark mode como en Light mode, cuando se renderiza el Hero, entonces:
  - En desktop (`1280×800`), la columna editorial izquierda y el escenario visual derecho se disponen lado a lado (split horizontal) sin solaparse, visibles above-the-fold debajo de `<header>` (`role="banner"`).
  - En mobile (`375×812` y `320×568`), ambas columnas se apilan verticalmente en orden natural (columna editorial primero, escenario visual debajo) sin solapamiento ni overflow horizontal (`scrollWidth <= clientWidth`).
  - Todos los textos y superficies mantienen contraste WCAG AA (`>= 4.5:1`) en Dark y Light mode.
- **CA-2 (Copy editorial bilingüe `en` / `es` con jerarquía clara):** Dado un usuario viendo el Hero en `/` (en `en` por defecto), cuando cambia el idioma a `es` y vuelve a `en` desde `TopNav`, entonces el eyebrow editorial, el titular principal (`<h1>`), la propuesta de valor (`messages.home.tagline`) y los nombres accesibles de los slots se actualizan inmediatamente sin recarga, sin textos huérfanos del idioma anterior y manteniendo exactamente un único `<h1>` en el documento.
- **CA-3 (Slots de integración estables sin layout shift):** Dado `HeroSection` usado tanto con sus reservas por defecto como con contenido inyectado en `composer` y `stage`, cuando se renderiza o reemplaza cada slot, entonces ambos slots están expuestos como regiones diferenciadas con nombre accesible (`composerSlotLabel` y `stageSlotLabel`), reservan espacio estable (sin colapsar a altura `0` ni provocar saltos bruscos de layout) y no muestran controles interactivos falsos o rotos en el estado por defecto.
- **CA-4 (Accesibilidad, teclado y movimiento reducido):** Dado un usuario navegando `/` con lector de pantalla, teclado o `prefers-reduced-motion: reduce`, cuando interactúa con la página, entonces `<main>` contiene una sección Hero asociada semánticamente a su `<h1>` (`aria-labelledby`), la decoración visual es `aria-hidden="true"`, cualquier animación de entrada respeta `prefers-reduced-motion: reduce` y no se introducen warnings de hidratación ni errores de consola.
- **CA-5 (Integración sin regresiones):** Dado el reemplazo del placeholder de `src/app/page.tsx` por `<HeroSection />` y la actualización puntual del `<h1>` esperado en `e2e/i18n.spec.ts`, cuando se ejecutan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, entonces pasan todas las pruebas nuevas (`hero-section.test.tsx`, `locale.test.ts`, `e2e/hero.spec.ts`) y todas las suites previas (`top-nav.test.tsx`, `e2e/theme.spec.ts`, `e2e/i18n.spec.ts`, `e2e/header.spec.ts`) sin regresiones.

## Casos límite y errores

- **SSR e hidratación determinista (`cacheComponents: true`):** `HeroSection` debe renderizar un árbol inicial determinista en `en` compatible con el script anti-flash de idioma (`002`) y tema (`001`), sin lecturas condicionales de `window` durante el render ni `setState` dentro de `useEffect`.
- **Viewport estrecho (`320px`–`375px`):** titulares en español (más largos que en inglés) no deben desbordar horizontalmente, cortarse ni empujar el contenido fuera del viewport (`scrollWidth <= clientWidth`).
- **Unicidad de `<h1>` y landmarks:** solo existe un `<h1>` en toda la página (el titular editorial del Hero); el eyebrow y las etiquetas de los slots nunca usan `<h1>` ni rompen la jerarquía de encabezados.
- **Slots vacíos o personalizados:** `HeroSection` acepta `composer` y `stage` opcionales; si se pasan elementos reales (como harán `#9` y `#7`), sustituyen limpiamente el contenido de reserva manteniendo las regiones contenedoras y el orden responsivo.
- **Sin llamadas de red ni catálogo musical:** esta feature no llama a `feltlist-agent` (`openapi/openapi.json`) ni reproduce audio, por lo que no aplican códigos de error HTTP, atribución de Deezer/iTunes ni estados `loading`, `empty`, `partial`, `error` o `playing`.
