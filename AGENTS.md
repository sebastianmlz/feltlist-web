# feltlist-web

Frontend web de **FeltList** construido con **Next.js 16**, **React 19**, **Tailwind CSS 4**, **shadcn/Base UI** y **Motion**: convierte prompts de estado de ánimo en playlists verificadas con canciones reales y previews de 30 s consumiendo `feltlist-agent`. Repo público y de portafolio.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Arranca Next.js en modo desarrollo (`http://localhost:3000`) |
| `pnpm lint` | ESLint (`eslint-config-next`) |
| `pnpm format:check` | Verifica formato con Prettier |
| `pnpm typecheck` | `next typegen && tsc --noEmit` con TypeScript estricto |
| `pnpm test` | Vitest unitarios/componentes: `src/**/*.test.{ts,tsx}` |
| `pnpm test:e2e` | Playwright (`e2e/**/*.spec.ts`), 100% offline con API mockeada |
| `pnpm build` | Build de producción de Next.js |
| `pnpm openapi:sync` | Copia `openapi/openapi.json` desde `../feltlist-agent` (o `API_URL`) |
| `pnpm openapi:types` | Regenera `src/lib/api/schema.d.ts` desde `openapi/openapi.json` |

Una tarea está hecha cuando pasan `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.

## Stack y convenciones

- Next.js 16 (App Router, Turbopack, Cache Components), React 19, TypeScript estricto (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind CSS 4, `pnpm`. Alias `@/*` → `src/*`.
- UI: `shadcn/ui` (preset `base-nova` sobre `@base-ui/react`), `lucide-react`, `motion`, Liquid Glass (`liquidglass.onemorethink.dev`) en input/botones/modal y piezas puntuales de RareUI (`rareui.com`, registrar en `THIRD_PARTY_LICENSES.md`).
- Diseño e identidad: `DESIGN.md` en la raíz manda sobre tokens, Dark + Light mode, energía cromática Wrapped y uso focalizado de Liquid Glass.
- Idiomas: interfaz en **inglés (`en`) por defecto** con toggle a **español (`es`)**. Identificadores, ramas y commits en inglés; documentación interna y specs en español.
- Contrato con `feltlist-agent`: tipos generados en `src/lib/api/schema.d.ts` desde `openapi/openapi.json`. Manejar `fulfillment` (`complete` / `partial`), `attribution` y errores por `error.code` (`400`, `422`, `429`, `503`, `504`).
- Audio y atribución: streaming directo de previews de 30 s únicamente (nunca descargar audio); canciones con `previewUrl: null` (`previewSource: "none"`) se muestran marcadas sin preview + enlace `externalUrl`; mostrar crédito a Deezer y *"provided courtesy of iTunes"* cuando aplique.
- Tests: unitarios junto al código (`src/**/*.test.{ts,tsx}`) y E2E en `e2e/**/*.spec.ts`. **Nunca** hacer llamadas reales a `feltlist-agent`, Deezer o iTunes en tests. Probar por comportamiento y roles ARIA (no estructura DOM/CSS frágil).

## Reglas para todos los agentes

- No leas archivos secretos de entorno ni pidas secretos. Usa `.env.example` para ver qué variables existen.
- No hagas `git push` ni reescribas la historia. La rama de la feature y los commits (uno por tarea) los hace el orquestador; ningún otro agente cambia de rama. Ramas, commits y PRs: `docs/git.md`.
- No edites a mano `pnpm-lock.yaml` (usa `pnpm add`) ni `src/lib/api/schema.d.ts` (usa `pnpm openapi:types`).
- Toca solo los archivos de tu tarea. Si necesitas otro, dilo en `motivo`.
- Este archivo no cambia a mitad de una feature: invalidaría el caché de todos los agentes. El estado va en `tasks.md`, nunca acá.

## Flujo SDD

El proceso completo está en `docs/sdd.md`. Cada feature vive en `specs/NNN-<feature>/` (`requirements.md`, `design.md`, `tasks.md`, `metricas.md`), con plantillas en `specs/_plantillas/`.

Cuando un agente termina su parte, responde solo con esto:

```
estado: aprobado | rechazado | hecho
motivo: máximo 3 líneas
archivos: lista de rutas tocadas
```

El evaluador suma una línea, `observaciones:`, con lo menor que no bloquea (máximo 3 líneas, o `ninguna`).

Commits: uno por tarea, en inglés, con la forma `feat(<feature>): T3 <description> [CA-2]` (o `fix`, `test`, `chore`, `docs`). Sin `Co-Authored-By` de ningún agente.
