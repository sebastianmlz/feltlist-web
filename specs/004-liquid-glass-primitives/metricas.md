# Métricas — 004-liquid-glass-primitives

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex Astra medium | 0 | ninguno | Evaluador (Neon medium) aprobó en intento 1; checks 201/201 unit y 10/10 E2E verdes |
| T2 | Codex Astra medium | 0 | ninguno | |
| T3 | Codex Astra medium | 0 | ninguno | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 low | 0 | 0 | |
| Rama | Sonnet 5.5 low | 0 | 0 | |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/ui/glass-surface.tsx`: `draw()` dimensiona el canvas en píxeles CSS 1x -> propuesta: escalar buffer y uniforms por `Math.min(devicePixelRatio \|\| 1, 2)` para nitidez HiDPI | pendiente |
| T1 | `src/components/ui/glass-surface.tsx`: `interactive` aplica `focus-within:outline-2` en cualquier foco -> propuesta: usar `has-[:focus-visible]:outline-2` con `outline-ring` para foco solo por teclado | pendiente |
