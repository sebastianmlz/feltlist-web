# Métricas — 014-playlist-header-summary

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en primer intento; checks en verde (537 unit + 65 E2E); sin observaciones |
| T2 | GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en primer intento; checks en verde (565 unit + 65 E2E); sin observaciones |
| T3 | GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en primer intento; lint/typecheck/569 unit en verde; E2E 59/65 (6 fallos previstos en `e2e/glass-modal.spec.ts` para T4) |
| T4 | N/A (solo E2E; Tester Gemini 4 Neon Medium) | 0 | ninguno | Aprobado en primer intento; lint/typecheck/569 unit/71 E2E en verde (26/26 en las 4 suites de T4) |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | N/A | 0 | 0 | Omitida en Gate 1 (auditoría única al final) |
| Rama | Sonnet 5.5 Low | 4 | 0 | 4 hallazgos no bloqueantes (2 media, 2 baja) descartados en Gate 2 |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T3 | `e2e/glass-modal.spec.ts` (líneas 495 y 515) usa `dialog.getByText` sin `exact: true` y colisiona con el chip Target/Meta → ajustar en T4 junto con las portadas offline | sí (T4) |
| T3 | `src/components/ui/glass.ts` no re-exporta `type GlassModalHeaderSlots` → opcionalmente re-exportarlo si se consume desde el barrel | no (Gate 2) |
| T4 | `e2e/*.spec.ts`: `createOfflineCoverDataUri` está duplicada en 4 archivos → propuesta: extraer helper compartido en `e2e/` en una refactorización futura | no (Gate 2) |
| T4 | `e2e/playlist-header-summary.spec.ts`: CA-3 valida fallo 404 en una portada → propuesta: se puede complementar en el futuro con `route.abort` para error de red puro | no (Gate 2) |
