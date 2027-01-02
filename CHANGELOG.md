# Changelog

All notable changes to `feltlist-web` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2027-01-01

Initial public MVP release of **FeltList Web** — a no-login, bilingual, Dark/Light web frontend for generating verified mood-based playlists with 30-second previews via [`feltlist-agent`](https://github.com/sebastianmlz/feltlist-agent).

### Added

#### Phase 1 — Foundations, Theme, i18n, API Client & Liquid Glass Primitives

- **Theme system (`001-theme-system`):** Calibrated Dark (default) and Light mode tokens in `globals.css`, anti-flash persistence, and accessible `ThemeToggle`.
- **i18n system (`002-i18n-system`):** Instant `en` (default) and `es` switching with persisted locale, `html[lang]` sync, and `LanguageToggle`.
- **Typed API client (`003-api-client`):** OpenAPI-generated types (`src/lib/api/schema.d.ts`), typed `POST /playlists/generate` client, and normalized `error.code` / `Retry-After` handling.
- **Liquid Glass primitives (`004-liquid-glass-primitives`):** Custom WebGL2 + CSS `backdrop-filter` fallback primitives (`GlassSurface`, `GlassCard`, `GlassButton`, `GlassActionButton`, `GlassTabs`) honoring `prefers-reduced-motion`.

#### Phase 2 — Immersive Landing & Interactive 3D Cover Deck

- **Top navigation bar (`005-top-navigation-bar`):** Clean semantic `banner` landmark with brand link, language tabs, and theme toggle.
- **Split hero layout (`006-hero-split-layout`):** Responsive editorial split hero with composer and visual stage slots.
- **Interactive 3D cover deck (`007-interactive-cover-deck`):** Draggable, clickable, and keyboard-accessible circular album cover stack with reactive Wrapped color halos.
- **Product story & developer footer (`008-landing-story-footer`):** Three scroll-revealed feature blocks and semantic `contentinfo` footer with `sebastianmlz` portfolio/GitHub links.

#### Phase 3 — Liquid Glass Composer, Wrapped Loading & Resilient Error UX

- **Prompt composer (`009-prompt-composer`):** Liquid Glass textarea with starter example chips, client-side validation (3–1000 code points), IME-safe `Enter`/`Shift+Enter` submission, and duplicate-submit protection.
- **Wrapped loading motion (`010-wrapped-loading-motion`):** Animated Wrapped color aura, morphing submit button, rotating localized progress messages, and cancellation via button or `Escape`.
- **API error feedback (`011-api-error-feedback`):** Localized `role="alert"` banners for `400`, `422`, `429` (live `Retry-After` countdown), `503`, `504`, and network errors with safe retry recovery.
- **Session playlist reopen (`012-session-playlist-reopen`):** In-session persistence (`sessionStorage`) allowing instant modal reopening before and after reload with zero extra API calls.

#### Phase 4 — Glass Playlist Modal, Tracklist & 30-Second Audio Player

- **Glass modal shell (`013-glass-modal-shell`):** Accessible `@base-ui/react` + Motion Liquid Glass dialog with focus containment, smooth unmount, and focus restoration.
- **Playlist header & summary (`014-playlist-header-summary`):** `2×2` cover collage with graceful fallbacks, title, mood summary, applied constraint chips, and `partial` fulfillment status banner.
- **Tracklist & attribution (`015-playlist-tracklist-attribution`):** Track rows with cover, `tabular-nums` duration, explicit `E` badge, recommendation `reason`, external links, no-preview indicators (`previewUrl: null`), and Deezer / _"provided courtesy of iTunes"_ attribution.
- **Audio preview engine (`016-audio-preview-engine`):** Single-instance 30-second streaming audio controller (`useAudioPreview`) with exclusive playback, media-time cutoff, independent volume/mute, and full resource cleanup on close/unmount.
- **Pinned mini-player (`017-pinned-mini-player`):** Modal footer player synchronized with track rows, offering play/pause, seek slider, next playable track skipping, mute/volume sliders, and accessible error announcements.

#### Phase 5 — Offline E2E Verification, Accessibility Polish & Release

- **Offline E2E flows (`018-e2e-offline-flows`):** Strict network guard (`e2e/support/offline.ts`), local SVG covers, simulated `Audio`, and full integrated MVP journeys across desktop and mobile viewports.
- **Accessibility, contrast & reduced-motion polish (`019-a11y-contrast-polish`):** Full keyboard traversal audit, focus recovery when player controls disable, verified `>= 4.5:1` rendered contrast across Dark/Light and WebGL2/CSS glass modes, and live `prefers-reduced-motion: reduce` support.
- **Portfolio documentation & release (`v1.0.0`):** Polished root `README.md`, `CHANGELOG.md`, and `v1.0.0` release preparation.
