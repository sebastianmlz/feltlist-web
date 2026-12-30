# Requirements — 005-top-navigation-bar

## Objetivo

Construir la barra de navegación superior minimalista (`TopNav`) que ancla la marca **FeltList** en toda la aplicación y ofrece acceso inmediato a los controles de tema (**Dark / Light**) e idioma (**EN / ES**) usando los primitivos focalizados de **Liquid Glass** (`004-liquid-glass-primitives`), manteniendo un diseño compacto, legible y accesible en mobile y desktop.

## Alcance

- **Incluye:**
  - Componente `TopNav` (`src/components/landing/top-nav.tsx`) montado en `src/app/layout.tsx` con landmark semántico `<header>`, marca/wordmark de **FeltList** enlazada a `/` y encuadre hairline sutil acorde a `DESIGN.md`.
  - Integración de los primitivos focalizados de Liquid Glass (`GlassButton` y `GlassSurface`) en `ThemeToggle` y `LanguageToggle`, preservando 100% sus contratos accesibles y de persistencia de `#1` y `#2` así como la degradación automática a CSS `backdrop-filter` (`data-glass-mode="fallback"`).
  - Nuevas claves tipadas `nav.*` en `src/lib/i18n/dictionaries.ts` (`en` y `es` con paridad en tiempo de compilación) para etiquetas accesibles del header.
  - Retiro del contenedor temporal de toggles flotantes en `src/app/page.tsx` (marcado con `Move to the top navigation in #5`).
  - Slot opcional extensible (`actions?: ReactNode`) en `TopNav` para futuras acciones discretas del MVP (p. ej. reapertura de la última playlist en Fase 4) sin acoplar aún lógica de playlists.
  - Pruebas unitarias (Vitest + Testing Library) y E2E offline (Playwright) verificando teclado, lectores de pantalla, cambio inmediato de tema e idioma, viewports mobile/desktop y ausencia de regresiones en `e2e/theme.spec.ts` y `e2e/i18n.spec.ts`.
- **No incluye (para después):**
  - Hero split, titular editorial o secciones de scroll inferior (Issue `#6`, `006-hero-split-layout`, y `#10`–`#11`).
  - Botón *"Open last playlist"* conectado a estado de sesión o modal de playlist (Fase 4, `#13`–`#15`).
  - Menús desplegables, navegación multipágina, autenticación o búsqueda en el header (fuera del alcance del MVP v1.0.0).
  - Cambios en `openapi/openapi.json`, `src/lib/api/schema.d.ts`, `AGENTS.md` o `package.json`.

## Criterios de aceptación

- **CA-1 (Accesibilidad de marca y controles por teclado y lector de pantalla):** Dado un usuario navegando `/` con teclado o lector de pantalla, cuando recorre el documento desde el inicio, entonces encuentra un landmark `<header>` (`role="banner"`) con:
  - Un enlace de marca **FeltList** (`<a href="/">`, nunca `<h1>` para preservar la jerarquía de encabezados de la página) enfocable por `Tab`, activable con `Enter` y con nombre accesible claro en el idioma activo (`en` / `es`).
  - El control de idioma (`LanguageToggle`: `role="group"` con botones `EN` / `ES`, `aria-pressed`, `Tab`/`Shift+Tab`, `Enter`/`Space`).
  - El control de tema (`ThemeToggle`: `role="button"`, `aria-label` estable por idioma, `aria-pressed`, `title`, `Tab`, `Enter`/`Space`).
  - Todos los elementos interactivos muestran foco visible y respetan `prefers-reduced-motion: reduce`.
- **CA-2 (Controles focalizados en Liquid Glass con degradación limpia):** Dado `ThemeToggle` y `LanguageToggle` integrados en `TopNav`, cuando se renderizan en un cliente con WebGL2 o sin WebGL2 / con `prefers-reduced-motion: reduce`, entonces ambos controles usan los primitivos de `004-liquid-glass-primitives` (`GlassButton` / `GlassSurface`), exponen `data-glass-mode` coherente (`"webgl"` o `"fallback"`), degradan limpiamente a CSS `backdrop-filter` sin perder interactividad y no introducen mismatches de hidratación ni warnings en consola.
- **CA-3 (Alineación, compacidad y contraste en mobile y desktop, Dark y Light):** Dado `TopNav` renderizado tanto en viewport mobile (p. ej. `375×812`) como en desktop (p. ej. `1280×800`), en Dark mode y Light mode, cuando el usuario visualiza la página, entonces la marca y los controles permanecen alineados, sin solapamiento, sin recorte ni overflow horizontal (`scrollWidth <= clientWidth`), sin tapar el contenido principal y cumpliendo contraste WCAG AA (`>= 4.5:1`).
- **CA-4 (Actualización inmediata al cambiar idioma o tema):** Dado el usuario interactuando con `LanguageToggle` o `ThemeToggle` desde `TopNav`, cuando cambia entre `en` y `es` o entre `dark` y `light`, entonces el header actualiza inmediatamente sus etiquetas accesibles (`aria-label`, `title`, `aria-pressed`), el tema visual (`html.dark`, `color-scheme`) y `html[lang]` sin recargar la página ni perder foco del control activado.
- **CA-5 (Integración sin regresiones en la suite existente):** Dado el traslado de los controles desde `src/app/page.tsx` hacia `TopNav` en `src/app/layout.tsx`, cuando se ejecutan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`, entonces pasan todas las pruebas nuevas (`top-nav.test.tsx`, `e2e/header.spec.ts`) y todas las suites previas (`theme-toggle.test.tsx`, `language-toggle.test.tsx`, `e2e/theme.spec.ts`, `e2e/i18n.spec.ts`) sin regresiones ni errores de consola/hidratación.

## Casos límite y errores

- **SSR e hidratación sin flash (`cacheComponents: true`):** `TopNav` y sus controles Glass deben renderizar un árbol inicial determinista compatible con los scripts inline anti-flash de tema (`001`) e idioma (`002`) y con el snapshot SSR `"fallback"` de `useGlassCapabilities()` (`004`), evitando cualquier warning de hidratación.
- **Viewport muy estrecho (`320px`–`375px`):** la marca **FeltList** y el grupo de controles (`EN/ES` + tema) no deben envolverse de forma rota, colapsarse ni generar scroll horizontal; los objetivos táctiles mantienen tamaño usable.
- **Unicidad de encabezados y controles:** no duplicar `<h1>` (el wordmark del header es enlace/texto, dejando el `<h1>` al contenido principal de la página) ni duplicar `ThemeToggle` / `LanguageToggle` al retirarlos de `src/app/page.tsx`.
- **Entornos sin WebGL2 o con `prefers-reduced-motion: reduce`:** frecuente en Playwright headless, dispositivos de bajo consumo o preferencias de accesibilidad; los controles Glass degradan a CSS `backdrop-filter` (`data-glass-mode="fallback"`) manteniendo legibilidad y bordes visibles en Dark y Light mode.
- **Sin llamadas de red ni atribución de catálogo musical:** esta feature no consume `openapi/openapi.json` ni muestra canciones/previews, por lo que no aplica atribución de Deezer/iTunes ni estados `loading`/`empty`/`partial`/`error`/`playing` de generación.
