# Métricas — 018-e2e-offline-flows

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | ninguno (solo `e2e/`, Tester `gemini-4-neon` `medium`) | 0 | ninguno | Guardia offline y bloqueo de `API_URL` no mockeado; 4 checks en verde (661 unit, 78 E2E) |
| T2 | pendiente | 0 | ninguno | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | pendiente | 0 | 0 | |
| Rama | pendiente | 0 | 0 | |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `e2e/support/offline.ts`: `DEFAULT_FRONTEND_ORIGINS` fija puerto `3100` en literal -> propuesta: compartir `BASE_URL` o `PORT` desde `e2e/support/api.ts` para evitar desincronización con `playwright.config.ts` | no |
| T1 | `e2e/wrapped-loading-motion.spec.ts` y `e2e/api-error-feedback.spec.ts`: `previewUrl` conserva URLs `dzcdn.net` en el DTO aunque no se reproducen -> propuesta: usar URLs sintéticas offline si alguna vez se reutilizan con audio | no |
