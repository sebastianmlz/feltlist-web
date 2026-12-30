# Requirements — 007-interactive-cover-deck

## Objetivo

Construir la pieza visual protagonista del lado derecho del Hero (`CoverDeck`): una pila 3D interactiva de portadas cuadradas curadas que el usuario puede pasar una a una por click, drag/swipe o teclado con física de resorte en bucle continuo, acompañada de un halo cromático sutil inspirado en Spotify Wrapped que reacciona a la portada activa.

## Alcance

- **Incluye:**
  - Catálogo curado y 100% offline de portadas cuadradas originales (`src/components/landing/cover-deck-data.ts`) con metadatos de mood y asignación de acento cromático del espectro Wrapped (`blue`, `coral`, `green`, `amber`, `orange`), sin peticiones de red externas ni riesgos de derechos de autor.
  - Componente cliente `CoverDeck` (`src/components/landing/cover-deck.tsx`) con pila apilada 3D de portadas cuadradas, física de resorte (`motion/react`), ciclado por click, drag/swipe y teclado (`Enter`, `Space`, `ArrowRight`/`ArrowDown` para avanzar enviando la portada superior al final de la cola; `ArrowLeft`/`ArrowUp` para retroceder a la portada anterior) en bucle infinito sin costuras.
  - Halo cromático sutil detrás de la pila que cambia suavemente según el acento de la portada activa, usando los tokens `--felt-*` calibrados de `DESIGN.md` tanto en Dark mode como en Light mode sin degradar el contraste del texto ni provocar overflow horizontal.
  - Fallback estático/discreto cuando `prefers-reduced-motion: reduce` está activo (sin vuelos 3D ni resortes continuos, manteniendo el ciclado completo y el cambio discreto de portada y halo).
  - Soporte bilingüe completo (`en` por defecto / `es`) mediante nuevas claves tipadas `deck.*` en `src/lib/i18n/dictionaries.ts` (y paridad validada en `src/lib/i18n/locale.test.ts`).
  - Integración de `<CoverDeck />` en el slot `stage` de `<HeroSection />` dentro de `src/app/page.tsx` (preservando intacto el fallback por defecto de `HeroSection` cuando no recibe `stage`).
  - Ajuste puntual en `e2e/hero.spec.ts` para reflejar que el slot `stage` en `/` ahora aloja un componente interactivo real (manteniendo el check de cero controles falsos en `composer`), más nueva suite E2E offline `e2e/cover-deck.spec.ts` y pruebas unitarias en Vitest.
- **No incluye (para después):**
  - Carga de portadas reales desde `feltlist-agent`, Deezer o iTunes (esta pila es un showcase editorial curado de la landing; el catálogo real llega en `#9`–`#15`).
  - Reproducción de audio o previews de 30 s al hacer click en las portadas del Hero (`#14`, `#15`).
  - Vinculación de una portada del Hero para precargar el compositor de prompts (`#9`).
  - Uso de Liquid Glass WebGL2 sobre las portadas (según `DESIGN.md`, Liquid Glass está reservado al compositor, botones principales y modal de playlist).
  - Cambios en `TopNav`, `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Ciclado interactivo en bucle continuo por click, drag/swipe y teclado):** Dado un usuario interactuando con `CoverDeck` en el slot `stage` del Hero, cuando hace click en la portada activa (o control de avance), arrastra/desliza la portada superior más allá del umbral, o usa el teclado (`Enter`, `Space`, `ArrowRight`, `ArrowDown` para avanzar; `ArrowLeft`, `ArrowUp` para retroceder), entonces la portada superior pasa al final de la cola (o vuelve al frente al retroceder), la siguiente portada queda activa con su estado accesible actualizado y, al recorrer toda la pila, vuelve sin costuras a la primera portada.
- **CA-2 (Halo cromático reactivo calibrado para Dark y Light mode):** Dado `CoverDeck` mostrando una portada activa con un acento Wrapped definido (`blue`, `coral`, `green`, `amber`, `orange`), cuando el usuario cicla a la siguiente portada, entonces el halo decorativo detrás de la pila actualiza su acento activo al de la nueva portada tanto en Dark mode como en Light mode, manteniendo contraste WCAG AA (`>= 4.5:1`) en todo el Hero y sin causar overflow horizontal en desktop (`1280×800`) ni mobile (`375×812`, `320×568`).
- **CA-3 (Respeto a `prefers-reduced-motion: reduce`):** Dado un usuario con `prefers-reduced-motion: reduce` activado, cuando carga `/` y cicla portadas con click o teclado, entonces la pila desactiva el movimiento 3D/resorte continuo y aplica transiciones discretas/estáticas, manteniendo 100% funcional el ciclado circular y la actualización del halo sin errores de hidratación ni de consola.
- **CA-4 (Accesibilidad ARIA y soporte bilingüe `en` / `es`):** Dado un usuario navegando con teclado o lector de pantalla en inglés (`en`, por defecto) o español (`es`), cuando cambia de idioma desde `TopNav` o cicla portadas, entonces los controles del deck son alcanzables por teclado con foco visible, las portadas traseras y el halo decorativo están ocultos para tecnologías asistivas (`aria-hidden="true"`), los nombres accesibles y el estado de la portada activa (título/mood y posición `X / N`) se expresan en el idioma activo sin textos huérfanos y sin añadir encabezados `<h1>` adicionales.
- **CA-5 (Integración limpia en `HomePage` sin regresiones):** Dado `<CoverDeck />` montado en el slot `stage` de `<HeroSection />` en `src/app/page.tsx`, cuando se ejecutan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, entonces pasan todas las pruebas nuevas (`cover-deck-data.test.ts`, `cover-deck.test.tsx`, `e2e/cover-deck.spec.ts`) y todas las suites existentes (`hero-section.test.tsx`, `locale.test.ts`, `e2e/hero.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts`, `e2e/theme.spec.ts`) sin regresiones ni layout shift above-the-fold.

## Casos límite y errores

- **SSR e hidratación determinista (`cacheComponents: true`):** `CoverDeck` debe renderizar la primera portada (`index = 0`) de forma determinista en SSR y primer pase de hidratación, sin usar `Math.random()`, `Date.now()` ni lecturas directas de `window` en el cuerpo del render, ni `setState` dentro de `useEffect`.
- **Interacciones rápidas consecutivas (clicks o teclas repetidas):** múltiples avances seguidos en menos de la duración de una animación deben actualizar la cola de forma determinista sin bloquear controles, perder portadas ni dejar índices fuera de rango.
- **Arrastre corto (debajo del umbral):** si el usuario inicia un drag/swipe y suelta antes de superar el umbral de distancia/velocidad, la portada superior vuelve a su posición sin avanzar la cola.
- **Lista corta o vacía en props opcionales:** si se pasan `items` personalizados con 1 sola portada, el componente renderiza esa portada sin fallar ni entrar en bucle infinito; si se recibe una lista vacía, hace fallback seguro al catálogo curado por defecto.
- **Viewport estrecho (`320px`–`375px`) y contención del halo:** el blur del halo reactivo y las rotaciones 3D de las tarjetas apiladas nunca deben provocar scroll horizontal (`document.documentElement.scrollWidth <= document.documentElement.clientWidth`).
- **Sin llamadas de red ni catálogo musical externo:** esta feature es 100% offline y no llama a `feltlist-agent` (`openapi/openapi.json`), Deezer ni iTunes, por lo que no aplican códigos de error HTTP, estados `loading`/`empty`/`partial`/`error`/`playing` ni atribución de catálogo musical.
