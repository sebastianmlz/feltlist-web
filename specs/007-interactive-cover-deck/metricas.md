# Métricas — 007-interactive-cover-deck

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Antigravity Gemini 4 Neon High (fallback) | 0 | cuota Codex (resets 07:35Z) | |
| T2 | Codex GPT-6.3 Astra Medium | 0 | ninguno | |
| T3 | Codex GPT-6.3 Astra Medium | 0 | ninguno | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 0 | 0 | |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/landing/cover-deck-data.test.ts`: cubre índices en rango y `total <= 1` -> propuesta: sumar un caso con `activeIndex` negativo o mayor al total en `getOrderedDeck` para fijar también esa normalización. | no |
