# Métricas — 004-liquid-glass-primitives

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex Astra medium | 0 | ninguno | Evaluador (Neon medium) aprobó en intento 1; checks 201/201 unit y 10/10 E2E verdes |
| T2 | Gemini Neon high (fallback por límite de uso de Codex Astra medium) | 0 | fallback cuota | Evaluador (Neon medium) aprobó en intento 1; checks 221/221 unit y 10/10 E2E verdes |
| T3 | Gemini Neon high (fallback por límite de uso de Codex Astra) | 0 | fallback cuota | Evaluador (Neon medium) aprobó en intento 1; checks 230/230 unit y 10/10 E2E verdes; observaciones: ninguna |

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
| T2 | `src/components/ui/glass-controls.test.tsx`: falta test directo de `webglcontextlost` en `GlassButton`/`GlassActionButton` -> propuesta: añadir test de pérdida de contexto WebGL2 para ambos botones | pendiente |
| T2 | `src/components/ui/glass-button.tsx`: duplicación menor del montaje WebGL2 respecto a `glass-surface.tsx` -> propuesta: extraer helper compartido de capa WebGL2 cuando corresponda | pendiente |
| T2 | `src/components/ui/glass-button.tsx`: `aria-disabled` en `GlassActionButton` sobreescribe props cuando `loading` es `false` -> propuesta: respetar `props["aria-disabled"]` si `loading` es `false` | pendiente |
