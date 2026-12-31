# Métricas — 015-playlist-tracklist-attribution

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | :-: | --- |
| T1 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 621 unit / 71 E2E en verde |
| T2 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 641 unit / 71 E2E en verde |
| T3 | GPT-6.3 Astra (medium) | 0 | ninguno | Aprobada en 1er intento; 646 unit / 71 E2E en verde (ajuste de `rerender` en test CA-2) |
| T4 | Ninguno (T1-T3 ya en verde; Tester Gemini 4 Neon medium) | 0 | ninguno | Aprobada en 1er intento; 646 unit / 78 E2E (7/7 nuevos) en verde |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | No ejecutada (ahorro cuota) | 0 | 0 | 1 auditoría al final según flujo-sdd |
| Rama | Claude Sonnet 5.5 (low) | 4 | 1 | Tomado A1 (WCAG 2.5.3 iTunes link); descartados A2, A3, A4 por decisión de Gate 2 |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/playlist/playlist-tracklist-utils.ts`: `normalizeTrackCoverUrl` valida `data:image/` con `startsWith` sensible a mayúsculas -> propuesta: usar comparación case-insensitive para alinear con el parsing de esquemas de URL. | sí |
| T2 | `src/components/playlist/track-row.tsx`: `<img>` en `TrackCover` sin `width`/`height` explícitos -> propuesta: agregar `width={56}` y `height={56}`. | no |
| T2 | `src/components/playlist/track-row.tsx`: badge `E` sin `shrink-0` -> propuesta: agregar `shrink-0` al `<span>` explícito. | no |
| T4 | `e2e/playlist-tracklist-attribution.spec.ts`: línea 364 usa `row2.locator("p")` para verificar ausencia de `reason` -> propuesta: evitar depender del tag `<p>` si `TrackRow` incorpora otro párrafo en futuras features. | no |
