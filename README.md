# FeltList Web (`feltlist-web`)

Turn a mood, moment, or time limit into a verified playlist of real songs with 30-second audio previews.

**FeltList Web** is the public portfolio frontend for **FeltList**, built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Base UI (`shadcn/ui`)**, and **Motion**. It pairs a deep-dark Spotify Wrapped color energy and focalized **Liquid Glass** surfaces (WebGL2 with graceful CSS `backdrop-filter` fallback) with a typed OpenAPI client consuming [`feltlist-agent`](https://github.com/sebastianmlz/feltlist-agent).

---

## Highlights (`v1.0.0`)

- **Mood-to-playlist without login:** Describe a vibe, activity, or duration in plain English or Spanish, or pick from clickable starter chips.
- **Focalized Liquid Glass + Wrapped energy:** WebGL2 refractive glass reserved for key interactive touchpoints (prompt composer, navigation/action controls, playlist modal) with automatic CSS fallback when WebGL2 is unavailable or `prefers-reduced-motion: reduce` is active.
- **Interactive 3D cover deck:** Swipe, click, or cycle album covers by keyboard (`Enter`, `Space`, arrow keys) with reactive color halos.
- **Expressive loading & resilient error UX:** Animated Wrapped aura with rotating human progress messages, live cancellation (`Escape` or button), and clear localized feedback for every API error code (`400`, `422`, `429` with live `Retry-After` countdown, `503`, `504`).
- **Session reopen without extra API calls:** The latest generated playlist stays in session memory so you can close and reopen the modal—even across reloads—without spending another generation request.
- **Liquid Glass playlist modal & 30-second preview player:**
  - `2×2` cover collage, mood summary, applied constraint chips, and non-blocking banner for `partial` fulfillment.
  - Verified tracklist with duration (`tabular-nums`), explicit `E` badge, recommendation `reason`, external track links, and clear handling for tracks without previews (`previewUrl: null`).
  - Pinned mini-player with exclusive 30-second streaming playback, seek/progress bar, independent volume/mute, next playable track skipping, and automatic audio cleanup on close.
  - Visible catalog attribution to **Deezer** and _"provided courtesy of iTunes"_ whenever `attribution.providers` includes `itunes`.
- **Bilingual, dual-theme & accessible:** Instant `EN` (default) / `ES` switching, calibrated Dark (default) / Light themes without initial flash, full keyboard navigation, verified `>= 4.5:1` rendered contrast across themes and glass modes, and reduced-motion support.

---

## Tech Stack

| Layer              | Technologies                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Framework          | Next.js 16 (App Router, Turbopack, Cache Components), React 19                                                       |
| Language & Styling | TypeScript (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS 4                                                    |
| UI & Motion        | `shadcn/ui` (`base-nova` on `@base-ui/react`), `lucide-react`, `motion`, custom WebGL2 + CSS Liquid Glass primitives |
| API Contract       | OpenAPI 3.0 types generated from `openapi/openapi.json` via `openapi-typescript`                                     |
| Testing            | Vitest + Testing Library (666 unit/component tests), Playwright (120 offline E2E tests with mocked API & audio)      |

---

## Architecture Overview

```text
src/
  app/                 App Router layout, global theme tokens, landing page
  components/
    ui/                Base UI / shadcn primitives, Liquid Glass surfaces & modal, theme/language toggles
    landing/           TopNav, split Hero, 3D interactive CoverDeck, ProductStory, DeveloperFooter
    playlist/          PromptComposer, WrappedLoadingAura, ApiErrorBanner, PlaylistModal,
                       PlaylistHeader, PlaylistTracklist, useAudioPreview, pinned MiniPlayer
  lib/
    api/               Generated OpenAPI schema, typed fetch client, error.code mapping
    glass/             WebGL2 capability detection and reduced-motion fallback hook
    i18n/              EN/ES dictionaries, locale persistence, and provider
    theme/             Dark/Light anti-flash persistence and provider
```

`feltlist-web` communicates with [`feltlist-agent`](https://github.com/sebastianmlz/feltlist-agent) through `POST /playlists/generate` (`{ prompt }`). Audio previews are streamed directly from provider URLs (never downloaded or cached). See [docs/architecture.md](docs/architecture.md) for full details.

---

## Running Locally

### Prerequisites

- Node.js `>= 22`
- `pnpm >= 10`
- A running [`feltlist-agent`](https://github.com/sebastianmlz/feltlist-agent) instance for live playlist generation (optional if you only want to explore the UI or run the 100% offline test suites)

### Setup

```bash
git clone https://github.com/sebastianmlz/feltlist-web.git
cd feltlist-web
pnpm install
```

Copy `.env.example` into your local environment file and set `NEXT_PUBLIC_API_URL` to point to your running `feltlist-agent` instance (defaults to `http://localhost:3001`), then start the dev server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Demo & offline verification:** All Playwright E2E suites run 100% offline using mocked `POST /playlists/generate` responses, local SVG covers, simulated `Audio`, and a strict network guard that blocks external requests. Run `pnpm test:e2e` to exercise every flow without an API key or backend.

---

## Commands

| Command              | Description                                                       |
| -------------------- | ----------------------------------------------------------------- |
| `pnpm dev`           | Start Next.js development server (`http://localhost:3000`)        |
| `pnpm lint`          | Run ESLint (`eslint-config-next`)                                 |
| `pnpm format:check`  | Check formatting with Prettier                                    |
| `pnpm typecheck`     | Run `next typegen && tsc --noEmit`                                |
| `pnpm test`          | Run Vitest unit & component tests (`src/**/*.test.{ts,tsx}`)      |
| `pnpm test:e2e`      | Run Playwright offline E2E suites (`e2e/**/*.spec.ts`)            |
| `pnpm build`         | Create production build                                           |
| `pnpm openapi:sync`  | Sync `openapi/openapi.json` from `../feltlist-agent` or `API_URL` |
| `pnpm openapi:types` | Regenerate `src/lib/api/schema.d.ts` from `openapi/openapi.json`  |

---

## Documentation

- [Design System](DESIGN.md)
- [Architecture](docs/architecture.md)
- [Spec-Driven Development (SDD) & Multi-Agent Flow](docs/sdd.md)
- [Git Workflow](docs/git.md)
- [Changelog](CHANGELOG.md)
- [Third-Party Licenses & Attributions](THIRD_PARTY_LICENSES.md)

## License

[MIT](LICENSE)
