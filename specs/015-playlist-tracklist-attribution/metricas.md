# Métricas — 015-playlist-tracklist-attribution

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | :-: | --- |
| T1 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 621 unit / 71 E2E en verde |
| T2 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 641 unit / 71 E2E en verde |
| T3 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 646 unit / 71 E2E en verde (ajuste de `rerender` en test CA-2) |
| T4 | GPT-6.3 Astra | 0 | ninguno | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Codex Astra | 0 | 0 | |
| Rama | Codex Astra | 0 | 0 | |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/playlist/playlist-tracklist-utils.ts`: `normalizeTrackCoverUrl` valida `data:image/` con `startsWith` sensible a mayúsculas -> propuesta: usar comparación case-insensitive para alinear con el parsing de esquemas de URL. | pendiente |
| T2 | `src/components/playlist/track-row.tsx`: `<img>` en `TrackCover` sin `width`/`height` explícitos -> propuesta: agregar `width={56}` y `height={56}`. | pendiente |
| T2 | `src/components/playlist/track-row.tsx`: badge `E` sin `shrink-0` -> propuesta: agregar `shrink-0` al `<span>` explícito. | pendiente |
