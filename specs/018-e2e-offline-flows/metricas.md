# Métricas — 018-e2e-offline-flows

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | ninguno (solo `e2e/`, Tester `gemini-4-neon` `medium`) | 0 | ninguno | Guardia offline y bloqueo de `API_URL` no mockeado; 4 checks en verde (661 unit, 78 E2E) |
| T2 | ninguno (solo `e2e/`, Tester `gpt-6.3-astra` `medium`) | 0 | ninguno | 5 pruebas integradas y audio simulado observable. Evaluador `gpt-6.3-astra` `medium` aprobó CA-1 a CA-4. Pasaron lint, typecheck, Vitest y 83 E2E en Chromium. |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | pendiente | 0 | 0 | |
| Rama | `claude-sonnet-5-5` `low` | 4 | 4 | Se verificó el cierre con Escape y clic en el fondo durante la reproducción, se amplió la recuperación de errores a ambos tamaños móviles, se compartió el origen exacto de la app y se quitó el BOM conservando los imports usados y los diagnósticos de red. |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | Playwright y el guardia usan `BASE_URL` de `e2e/support/api.ts`. El guardia dejó de añadir orígenes según la URL de la página. Coincide con el tercer hallazgo de la auditoría. | sí |
| T1 | Las pruebas de carga y errores usan URL ficticias de `preview.feltlist.test` para las previews. | sí |
| T2 | Ajuste 6 en `e2e/mvp-offline-flows.spec.ts`. Se comprueban la URL y el estado de pausa de la única fuente en uso y la liberación de todas las fuentes al cerrar y reabrir con y sin recarga, sin depender del número ni del orden de las instancias de Audio. | sí |
