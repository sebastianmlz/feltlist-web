# feltlist-web

Web frontend for **FeltList**, built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Base UI (`shadcn/ui`), and Motion. It turns a mood, activity, or time-limit prompt into a verified playlist of real tracks with 30-second previews by calling [`feltlist-agent`](https://github.com/sebastianmlz/feltlist-agent).

## Stack

- Next.js 16 (App Router, Turbopack, Cache Components)
- React 19, strict TypeScript (`noUncheckedIndexedAccess: true`), Tailwind CSS 4, `pnpm`
- `shadcn/ui` (`base-nova` over `@base-ui/react`), `lucide-react`, `motion`, Liquid Glass UI (`liquidglass.onemorethink.dev`)
- OpenAPI 3.0 types generated from `openapi/openapi.json` (`openapi-typescript`)
- Vitest + Testing Library (unit/component) and Playwright (offline E2E with mocked API routes)

## Running locally

You need Node.js `>= 22` and `pnpm >= 10`.

```bash
git clone https://github.com/sebastianmlz/feltlist-web.git
cd feltlist-web
pnpm install
```

Copy `.env.example` into your local environment file and set `NEXT_PUBLIC_API_URL` to point to a running `feltlist-agent` instance (defaults to `http://localhost:3001`), then start the dev server:

```bash
pnpm dev
```

## Commands

```bash
pnpm lint          # ESLint
pnpm format:check  # Prettier
pnpm typecheck     # next typegen + tsc --noEmit
pnpm test          # Vitest unit/component tests
pnpm test:e2e      # Playwright E2E tests (offline, mocked API)
pnpm build         # Production build
pnpm openapi:sync  # Sync openapi/openapi.json from ../feltlist-agent or API_URL
pnpm openapi:types # Regenerate src/lib/api/schema.d.ts
```

## Documentation

- [Design System](DESIGN.md)
- [Architecture](docs/architecture.md)
- [Spec-Driven Development (SDD) & Multi-Agent Flow](docs/sdd.md)
- [Git Workflow](docs/git.md)
- [Third-Party Licenses & Attributions](THIRD_PARTY_LICENSES.md)

## License

[MIT](LICENSE)
