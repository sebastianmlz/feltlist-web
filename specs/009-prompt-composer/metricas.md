# Métricas — 009-prompt-composer

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | :-: | --- |
| T1 | Codex Astra medium | 0 | ninguno | Aprobado en primer intento; lint/typecheck/unit/e2e (33/33) en verde |
| T2 | Codex Astra medium | 0 | ninguno | Aprobado en primer intento; lint/typecheck/unit (325)/e2e (33/33) en verde |
| T3 | Codex Astra medium | 0 | ninguno | Aprobado en primer intento; fixture SERVICE_UNAVAILABLE corregido a LLM_UNAVAILABLE por Tester; lint/typecheck/unit (342)/e2e (33/33) en verde |
| T4 | Codex Astra medium | 0 | ninguno | Aprobado en primer intento; `lg:py-9` en `HeroSection` mantiene ES above-the-fold en 1280×800; lint/typecheck/unit (342)/e2e (41/41) en verde |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 low | 0 | 0 | |
| Rama | Sonnet 5.5 low | 4 | 2 | Hallazgos #1 (`role="status"` persistente mientras `status === "success"`) y #2 (roles reales en `e2e/hero.spec.ts`) aplicados en Gate 2; #3 y #4 descartados |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/lib/i18n/dictionaries.ts`: `composer.tooLongError` y `composer.readySummary` usan plural fijo cuando el valor es 1 -> propuesta: soportar singular/plural si se refina el copy más adelante. | no |
| T2 | `src/components/playlist/playlist-provider.test.tsx`: no prueba el rechazo con un `Error` genérico ni un nuevo `generate` inmediato tras `cancel` con la promesa previa pendiente -> propuesta: añadir ambos casos si se amplían pruebas de regresión en futuras tareas. | no |
| T3 | `src/components/playlist/prompt-composer.tsx`: `<textarea>` sin `name` ni `autoComplete`, chips sin `touch-manipulation`, y anillo de foco de `GlassCard` siempre en `felt-blue` -> propuesta: añadir `name="prompt"`, `autoComplete="off"`, `touch-manipulation` en chips y color de error en el anillo de foco cuando `invalid` es `true`. | sí |
| T4 | Aprobado con 2 observaciones menores no bloqueantes (no recuperables tras compactar salida del evaluador); aprendizaje `lg:py-9` ES above-the-fold guardado en Engram (`id: 396`). | no |
