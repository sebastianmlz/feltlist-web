# Third-Party Licenses and Attributions

## Design & UI Component Sources

- **Liquid Glass UI (visual & WebGL2 design reference)** — [liquidglass.onemorethink.dev](https://liquidglass.onemorethink.dev/) (MIT). The primitives in `src/components/ui/glass-surface.tsx`, `src/components/ui/glass-card.tsx`, `src/components/ui/glass-button.tsx`, and `src/components/ui/glass-tabs.tsx` are a lightweight custom WebGL2 + CSS `backdrop-filter` implementation inspired by Liquid Glass UI; no external Liquid Glass package or `shadcn` registry component is currently installed.
- **RareUI** — [rareui.com](https://rareui.com) (components installed selectively via `shadcn` registry; maintain copyright notice and visible credit when used).
- **shadcn/ui & Base UI** — [ui.shadcn.com](https://ui.shadcn.com) / [@base-ui/react](https://base-ui.com) (MIT).

## Music Catalog Attribution (Runtime UI)

- **Deezer Public API** — Track metadata, ISRC identifiers, cover artwork, and 30-second audio previews. Streamed directly from provider URLs with visible credit and external link per track.
- **iTunes Search API** — Fallback previews and artwork displayed with visible notice _"provided courtesy of iTunes"_ whenever `attribution.providers` includes `itunes`.

## Agent Skills (`.agents/skills/`)

See `.agents/skills/SOURCES.md` for exact upstream repositories, commits, and licenses (`impeccable`, `modern-web-guidance`, `web-design-guidelines`, `systematic-debugging`, `grilling`).
