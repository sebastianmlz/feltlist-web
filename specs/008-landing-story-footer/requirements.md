# Requirements — 008-landing-story-footer

## Objetivo

Completar la parte inferior de la landing de **FeltList** con tres secciones editoriales concisas y con revelación al hacer scroll que explican en lenguaje humano cómo funciona el producto, seguidas de un footer sobrio del desarrollador (`sebastianmlz`) montado globalmente con enlaces accesibles y seguros a su portafolio y perfil de GitHub.

## Alcance

- **Incluye:**
  - Catálogo estructurado y tipado para las tres secciones de historia de producto y los enlaces externos del desarrollador (`src/components/landing/product-story-data.ts`).
  - Componente cliente `ProductStory` (`src/components/landing/product-story.tsx`) con **3 bloques puramente editoriales** (sin botones, inputs ni CTAs hacia el Hero) y animación sutil de revelación al hacer scroll (`motion/react` `whileInView` con `viewport={{ once: true, amount: "some" }}`) explicando:
    1. Prompts naturales por estado de ánimo, momento o límite de tiempo.
    2. Canciones reales verificadas con avances de 30 segundos para comprobar el ambiente al instante.
    3. Filtro limpio (sin letras explícitas cuando se pide) y balance natural entre canciones conocidas y descubrimiento.
  - Componente cliente `DeveloperFooter` (`src/components/landing/developer-footer.tsx`) con landmark semántico `<footer>` (`role="contentinfo"`), diseño sobrio alineado a `DESIGN.md`, crédito a `sebastianmlz` y exactamente dos enlaces externos seguros (`target="_blank"` y `rel="noopener noreferrer"`):
    - Portafolio: `https://sebastianmlz.github.io/portfolio/`
    - Perfil de GitHub: `https://github.com/sebastianmlz`
  - Copy completo y natural en **inglés (`en`, por defecto)** y **español (`es`)** mediante nuevos namespaces tipados `story.*` y `footer.*` en `src/lib/i18n/dictionaries.ts` (sin jerga técnica interna), con paridad validada en `src/lib/i18n/locale.test.ts`.
  - Soporte completo para **Dark mode** (por defecto) y **Light mode**, manteniendo legibilidad, espaciado cómodo y contraste WCAG AA (`>= 4.5:1`) en desktop (`1280×800`) y mobile (`375×812` y `320×568`).
  - Respeto estricto a `prefers-reduced-motion: reduce`: desactiva desplazamientos/revelaciones animadas y muestra el contenido inmediatamente visible sin errores de hidratación ni consola.
  - Integración de `<ProductStory />` debajo de `<HeroSection stage={<CoverDeck />} />` dentro de `<main className="flex-1">` en `src/app/page.tsx`, y montaje global de `<DeveloperFooter />` en `src/app/layout.tsx` como hermano posterior a `{children}` (fuera de `<main>` para garantizar un landmark `contentinfo` válido en toda la aplicación).
  - Pruebas unitarias en Vitest (`locale.test.ts`, `product-story-data.test.ts`, `product-story.test.tsx`, `developer-footer.test.tsx`) y nueva suite E2E offline en Playwright (`e2e/landing-story-footer.spec.ts`).
- **No incluye (para después):**
  - Botones, enlaces de salto o CTAs interactivos dentro de las tres secciones de producto hacia el compositor (el compositor llega en `#9`).
  - Enlace adicional al repositorio del proyecto o secciones legales extensas de atribución de Deezer/iTunes (la atribución de catálogo musical se muestra dentro del modal de playlist generada en `#12`–`#15`).
  - Uso de Liquid Glass WebGL2 en las secciones editoriales o el footer (según `DESIGN.md`, Liquid Glass se reserva al input del compositor, controles principales y modal de playlist).
  - Llamadas de red, API `feltlist-agent` (`openapi/openapi.json`) o reproducción de audio.
  - Cambios en `TopNav`, `HeroSection`, `CoverDeck`, `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Tres secciones editoriales claras y sin jerga técnica en `en` y `es`):** Dado un usuario visitando `/` (en `en` por defecto) y cambiando el idioma a `es` y de vuelta a `en` desde `TopNav`, cuando inspecciona las tres secciones de historia de producto debajo del Hero, entonces:
  - Se muestran las tres secciones explicando (1) prompts de estado de ánimo/tiempo, (2) canciones reales con avances de 30 segundos y (3) filtro limpio y balance de descubrimiento.
  - Todo el copy es claro, orientado al usuario final y libre de jerga técnica interna (sin menciones a LLM, API, OpenAPI, JSON, HTTP, WebGL, endpoints ni pipelines internos).
  - Las secciones son puramente editoriales (no exponen botones, inputs ni enlaces interactivos falsos o provisionales) y se actualizan inmediatamente al cambiar `en` ↔ `es` sin textos huérfanos del idioma anterior.
- **CA-2 (Footer sobrio de desarrollador con enlaces accesibles y seguros):** Dado un usuario navegando cualquier vista bajo `RootLayout` (en particular `/`), cuando llega al pie de página (`role="contentinfo"`, fuera de `<main>`), entonces:
  - Muestra el crédito a `sebastianmlz` en el idioma activo (`en` / `es`).
  - Expone los enlaces a Portfolio (`https://sebastianmlz.github.io/portfolio/`) y GitHub (`https://github.com/sebastianmlz`), ambos alcanzables por teclado con foco visible, con nombres accesibles descriptivos en el idioma activo (indicando apertura en nueva pestaña) y atributos de seguridad `target="_blank"` y `rel="noopener noreferrer"`.
- **CA-3 (Revelación al scroll y respeto a `prefers-reduced-motion: reduce`):** Dado un usuario desplazándose hacia abajo en `/` con movimiento normal o con `prefers-reduced-motion: reduce` activado, cuando las tres secciones entran en pantalla, entonces:
  - En modo normal, las secciones se revelan limpiamente una sola vez al entrar en el viewport y quedan completamente visibles (nunca atrapadas en opacidad `0`, incluso en viewports estrechos).
  - Con `prefers-reduced-motion: reduce`, el componente desactiva animaciones de desplazamiento/revelación (`data-reduced-motion="true"`) y renderiza todo el contenido inmediatamente visible y legible sin errores de consola ni warnings de hidratación.
- **CA-4 (Legibilidad, espaciado, jerarquía semántica y Dark/Light en desktop y mobile):** Dado un usuario visualizando `/` en desktop (`1280×800`) y mobile (`375×812` y `320×568`), tanto en Dark mode como en Light mode y en ambos idiomas (`en` y `es`), cuando recorre las secciones de producto y el footer, entonces:
  - Todos los bloques y enlaces permanecen legibles, bien espaciados, sin solapamientos ni overflow horizontal (`scrollWidth <= clientWidth`), respetando contraste WCAG AA (`>= 4.5:1`).
  - La página conserva exactamente un único `<h1>` (en `HeroSection`), usando `<h2>` y `<h3>` coherentes en `ProductStory` y un único landmark `contentinfo` (`<footer>`) fuera de `<main>`.
- **CA-5 (Integración limpia y cero regresiones):** Dado `<ProductStory />` montado en `src/app/page.tsx` y `<DeveloperFooter />` montado en `src/app/layout.tsx`, cuando se ejecutan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, entonces pasan todas las pruebas nuevas (`locale.test.ts`, `product-story-data.test.ts`, `product-story.test.tsx`, `developer-footer.test.tsx`, `e2e/landing-story-footer.spec.ts`) y todas las suites existentes (`e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts` y unitarios previos) sin regresiones ni degradación del above-the-fold del Hero.

## Casos límite y errores

- **SSR e hidratación determinista (`cacheComponents: true`):** tanto `ProductStory` como `DeveloperFooter` deben renderizar un árbol determinista en SSR y primer pase de hidratación sin leer `window` directamente en el render ni llamar `setState` dentro de `useEffect` (usar `useSyncExternalStore` con snapshot SSR `false` para `prefers-reduced-motion`).
- **Contenido nunca atrapado en `opacity: 0`:** en viewports altos/estrechos (`320×568`) o entornos sin `IntersectionObserver` (como `jsdom` en pruebas unitarias), la configuración de scroll-reveal (`viewport={{ once: true, amount: "some" }}` y fallback en reduced-motion) debe garantizar que las secciones siempre queden visibles al llegar a ellas y nunca queden ocultas permanentemente.
- **Textos más largos en español en `320px`:** los títulos, párrafos de las 3 secciones y enlaces del footer en español no deben desbordar horizontalmente ni encimarse (`scrollWidth <= clientWidth`).
- **Jerarquía de landmarks y encabezados:** `<footer>` debe vivir fuera de `<main>` (en `RootLayout`) para conservar su rol implícito `contentinfo`, y ni `ProductStory` ni `DeveloperFooter` deben introducir un `<h1>` adicional.
- **Sin llamadas de red ni catálogo musical:** esta feature es 100% offline y estática en contenido; no interactúa con `feltlist-agent` (`openapi/openapi.json`), Deezer ni iTunes, por lo que no aplican códigos de error HTTP ni estados `loading`, `empty`, `partial`, `error` o `playing`.
