# Requirements — 004-liquid-glass-primitives

## Objetivo

Proveer los primitivos focalizados de **Liquid Glass** (`GlassSurface`, `GlassCard`, `GlassButton`, `GlassActionButton` y `GlassTabs`) bajo `src/components/ui/` junto con detección segura en cliente de WebGL2 y `prefers-reduced-motion`, garantizando renderizado limpio en Dark y Light mode sin mismatches de hidratación y degradación elegante a CSS `backdrop-filter` cuando WebGL2 no esté disponible o falle.

## Alcance

- **Incluye:**
  - Utilidad y hook cliente-seguro de detección de capacidades en `src/lib/glass/` (`detectWebGL2Support`, `resolveGlassMode`, `useGlassCapabilities`) que evalúa disponibilidad de WebGL2 y `prefers-reduced-motion: reduce` sin romper SSR ni provocar mismatches de hidratación en Next.js 16 / React 19.
  - Primitivo base `GlassSurface` (`src/components/ui/glass-surface.tsx`) que integra la capa refractiva WebGL2 (inspirada/adaptada de `liquidglass.onemorethink.dev`) cuando está soportada y degrada automáticamente a CSS `backdrop-filter` usando los tokens `--glass-bg`, `--glass-border` y `--glass-shadow` de `DESIGN.md` cuando WebGL2 no existe, falla en runtime (`webglcontextlost` / error de shader) o el usuario activa `prefers-reduced-motion: reduce`.
  - Primitivos focalizados listos para las features posteriores (`#5`, `#9`, `#13`):
    - `GlassCard` (`src/components/ui/glass-card.tsx`) para contenedores Glass (compositor del prompt y modal de playlist).
    - `GlassButton` y `GlassActionButton` (`src/components/ui/glass-button.tsx`) para controles focalizados y botón principal de generación (incluyendo estado `loading` accesible).
    - `GlassTabs` (`src/components/ui/glass-tabs.tsx`) para controles segmentados accesibles por teclado.
  - Barrel exports públicos (`src/components/ui/glass.ts`, `src/lib/glass/index.ts`).
  - Actualización de `THIRD_PARTY_LICENSES.md` si se instala o adapta código/shaders desde el registro de `liquidglass.onemorethink.dev`.
  - Pruebas unitarias 100% offline en Vitest cubriendo tanto la ruta WebGL2 como todas las rutas de fallback CSS y accesibilidad.
- **No incluye (para después):**
  - Integración en la barra superior (`ThemeToggle`, `LanguageToggle`) ni cambios en `src/app/page.tsx` o `src/app/layout.tsx` (Issue `#5`, `005-top-navigation-bar`).
  - Compositor de prompts, validación de longitud o conexión con `POST /playlists/generate` (Issue `#9`, `009-prompt-composer`).
  - Modal completo de playlist, focus trap de diálogo o animaciones de entrada/salida del modal (Issue `#13`, `013-glass-modal-shell`).
  - Modificaciones a `openapi/openapi.json`, `src/lib/api/schema.d.ts` o `AGENTS.md`.

## Criterios de aceptación

- **CA-1 (Render limpio en Dark y Light sin mismatch de hidratación):** Dado cualquier primitivo Liquid Glass (`GlassSurface`, `GlassCard`, `GlassButton`, `GlassActionButton`, `GlassTabs`) renderizado en SSR y luego hidratado en cliente bajo Dark mode o Light mode, cuando se monta la vista, entonces no se producen errores ni warnings de hidratación, las superficies utilizan los tokens `--glass-bg`, `--glass-border` y `--glass-shadow` de `DESIGN.md` y mantienen contraste legible (WCAG AA >= 4.5:1) para el contenido y estados de foco.
- **CA-2 (Detección segura de WebGL2 y `prefers-reduced-motion`):** Dado un entorno cliente con o sin soporte WebGL2 y con `prefers-reduced-motion: reduce` activo o inactivo, cuando se evalúan las capacidades mediante `detectWebGL2Support()` / `useGlassCapabilities()`, entonces:
  - En SSR o cuando WebGL2 no está disponible (`getContext("webgl2")` devuelve `null` o lanza excepción), resuelve el modo `"fallback"`.
  - Cuando WebGL2 está disponible y `prefers-reduced-motion: reduce` está inactivo, resuelve el modo `"webgl"` tras montar en cliente.
  - Cuando `prefers-reduced-motion: reduce` está activo (o cambia dinámicamente en runtime), resuelve `"fallback"` para desactivar animaciones continuas de shader.
- **CA-3 (Degradación limpia a CSS `backdrop-filter` ante ausencia o fallo de WebGL2):** Dado un primitivo Glass renderizado cuando WebGL2 no está disponible, `forceFallback` está activo o ocurre un fallo en runtime (`webglcontextlost` o error de inicialización del contexto/shader), cuando se renderiza o degrada la superficie, entonces expone `data-glass-mode="fallback"`, no renderiza canvas WebGL2 activo, aplica el estilo CSS `backdrop-filter` con los tokens de `DESIGN.md`, y conserva intactos el layout, los `children`, el foco y toda interacción del usuario.
- **CA-4 (Semántica ARIA, teclado y estados interactivos en controles Glass):**
  - `GlassButton` y `GlassActionButton` renderizan `<button>` semánticos accesibles por teclado (`Tab`, `Enter`, `Space`) con foco visible; en `GlassActionButton`, cuando `loading={true}`, expone `aria-busy="true"` y bloquea disparos duplicados de `onClick`.
  - `GlassTabs` expone roles `tablist` y `tab` con `aria-selected`, soporte de selección por click y navegación por teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`), omitiendo opciones marcadas como `disabled`.
  - Ningún texto visible o `aria-label` de negocio queda hardcodeado en un idioma fijo: los labels y contenido se reciben por props para soportar `en` y `es` en los consumidores.
- **CA-5 (Cobertura unitaria de rutas WebGL2 y fallback + licencia):** Dado el suite de Vitest en `src/lib/glass/` y `src/components/ui/`, cuando se ejecuta `pnpm test`, entonces se verifican de forma determinista y 100% offline tanto el camino WebGL2 (`data-glass-mode="webgl"` con canvas decorativo `aria-hidden="true"`) como el camino fallback (`data-glass-mode="fallback"`), la transición ante `webglcontextlost`, `prefers-reduced-motion` y la accesibilidad de controles; además, `THIRD_PARTY_LICENSES.md` refleja la atribución correspondiente si se incorpora código de `liquidglass.onemorethink.dev`.

## Casos límite y errores

- **SSR / hidratación (Next.js 16 `cacheComponents: true`):** `window`, `document` y `HTMLCanvasElement` no existen en servidor; el snapshot inicial de servidor y del primer render de hidratación debe ser determinista (`mode: "fallback"`) antes de promover a `"webgl"` en cliente.
- **`HTMLCanvasElement.prototype.getContext("webgl2")` lanza excepción o devuelve `null`:** común en `jsdom`, navegadores sin aceleración por hardware, políticas de privacidad o contextos agotados; nunca debe romper el árbol React ni propagar excepciones no capturadas.
- **Pérdida de contexto en runtime (`webglcontextlost`):** si el navegador pierde el contexto WebGL2 mientras la superficie está montada, el componente captura el evento, desmonta o desactiva la capa WebGL2 y cambia inmediatamente a `data-glass-mode="fallback"` sin perder estado de los `children` (por ejemplo, el texto escrito en el input del compositor `#9`).
- **`window.matchMedia` ausente o implementación parcial (entornos de test / browsers antiguos):** tratar como `prefersReducedMotion: false` sin lanzar errores.
- **Múltiples superficies Glass simultáneas:** la detección de soporte WebGL2 se cachea a nivel de módulo (con helper para resetear en tests) y libera el contexto de prueba (`WEBGL_lose_context`) para no agotar el límite de contextos WebGL del navegador (~8–16 contextos).
- **Gotcha de cascada en `src/app/globals.css`:** `* { border-color: var(--border); }` está fuera de `@layer base`, por lo que las utilidades de borde que usen `--glass-border` deben garantizar especificidad (p. ej. `border-(--glass-border)!`) para que el borde refractivo se vea correctamente en Dark y Light mode.
- **Sin llamadas de red ni atribución de catálogo musical:** esta feature no consume `openapi/openapi.json` ni APIs externas (Deezer/iTunes).
