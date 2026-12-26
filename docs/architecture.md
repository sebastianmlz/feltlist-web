# Arquitectura de `feltlist-web`

## Objetivo

`feltlist-web` es la interfaz web de **FeltList** (v1.0.0 MVP, sin login). Permite describir un estado de ánimo, contexto o restricción de tiempo en lenguaje natural, enviar la petición a `feltlist-agent` (`POST /playlists/generate`) y explorar la playlist resultante en un modal Liquid Glass con previews de 30 s, collage de portadas y enlaces a la plataforma.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript estricto, Tailwind CSS 4, `pnpm`.
- **UI y movimiento:** `shadcn/ui` (`base-nova` sobre `@base-ui/react`), `lucide-react`, `motion`, componentes focalizados de Liquid Glass (`liquidglass.onemorethink.dev`) y piezas puntuales de RareUI (`rareui.com`).
- **Contrato API:** `openapi/openapi.json` sincronizado desde `feltlist-agent` + tipos generados con `openapi-typescript` en `src/lib/api/schema.d.ts`.
- **Testing:** Vitest + Testing Library (unitarios/componentes) y Playwright (E2E offline con `page.route`).

## Estructura prevista (`src/`)

```text
src/
  app/           App Router (layout, globals.css, page, error boundaries)
  components/
    ui/          Primitivos shadcn (Base UI) y componentes Liquid Glass / RareUI
    landing/     Hero split, pila interactiva 3D de portadas, secciones de producto y cierre dev
    playlist/    Compositor Liquid Glass, animación de generación, modal Glass, tracklist y mini-reproductor 30 s
  lib/
    api/         schema.d.ts (generado), cliente HTTP tipado y mapeo de errores por error.code
    i18n/        Diccionarios en/es y helpers de idioma
    theme/       Persistencia y toggle Dark / Light mode
    utils.ts     Helper cn()
```

## Contrato HTTP consumido (`feltlist-agent`)

- **`POST /playlists/generate`**: recibe `{ prompt }` (con `X-Request-Id` opcional) y devuelve `title`, `moodSummary`, `coverCollageUrls`, `totalDurationSec`, `trackCount`, `fulfillment` (`complete` / `partial`), `constraintsApplied`, `attribution`, `metrics` y `tracks[]`.
- **Errores unificados (`error.code`):** `VALIDATION_ERROR` (400), `INSUFFICIENT_TRACKS` (422), `RATE_LIMITED` / `LLM_QUOTA_EXCEEDED` (429, respetando `Retry-After`), `LLM_UNAVAILABLE` / `CATALOG_UNAVAILABLE` (503), `REQUEST_TIMEOUT` (504).
- **Precios y cuotas:** para cuidar el tier gratuito de Gemini (~20 RPD), la última playlist generada se conserva en memoria de sesión para reabrir el modal sin repetir la llamada a la API.

## Reglas de producto

- **Idioma:** Inglés (`en`) por defecto con cambio inmediato a Español (`es`).
- **Tema:** Dark mode por defecto + Light mode calibrado (`DESIGN.md`).
- **Audio:** solo streaming de previews de 30 s (1 track a la vez); canciones con `previewUrl: null` (`previewSource: "none"`) se mantienen visibles marcadas sin preview + enlace `externalUrl`.
- **Atribución:** crédito visible a Deezer y *"provided courtesy of iTunes"* cuando `attribution.providers` incluye `itunes`.
