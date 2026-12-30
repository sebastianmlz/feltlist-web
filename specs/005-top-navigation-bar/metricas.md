# Métricas — 005-top-navigation-bar

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado al primer intento (240 unit + 10 E2E en verde) |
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
| T1 | `src/components/ui/language-toggle.tsx`: `GlassSurface` aplica `shadow-(--glass-shadow)` mientras `GlassButton` `variant="subtle"` no -> propuesta: alinear sombra entre ambos controles al integrarlos en `TopNav` (T2) si se nota asimetría visual | no |
| T1 | `src/components/ui/theme-toggle.test.tsx` y `src/components/ui/language-toggle.test.tsx`: helpers de mock WebGL2/`matchMedia` duplicados (~60 líneas cada uno) -> propuesta: extraer a un helper compartido de tests si T2 vuelve a necesitarlos | no |
