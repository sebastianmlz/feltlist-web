# Tasks — 017-pinned-mini-player

- Issue: #17
- Rama: feat/017-pinned-mini-player

## Tareas

- [x] **T1 — Construir el mini-reproductor accesible**
  - `cubre:` CA-1 a CA-4 a nivel de componente
  - `archivos:` src/components/playlist/mini-player.tsx, src/components/playlist/mini-player.test.tsx, src/components/playlist/track-row.tsx, src/lib/i18n/dictionaries.ts
  - `complejidad:` media
  - Probar metadatos, estados, controles, límites y traducciones.
- [x] **T2 — Integrar el motor, las filas y el cierre del modal**
  - `cubre:` CA-1 a CA-5
  - `archivos:` src/components/playlist/playlist-modal.tsx, src/components/playlist/playlist-modal.test.tsx, e2e/playlist-tracklist-attribution.spec.ts, e2e/support/audio.ts, src/lib/i18n/locale.test.ts
  - `complejidad:` alta
  - Verificar sincronización, teclado, scroll, cierre y reapertura con audio simulado.
