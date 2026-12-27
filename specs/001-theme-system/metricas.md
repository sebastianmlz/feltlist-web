# Métricas — 001-theme-system

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | GPT-6.3 Astra Medium | 0 | ninguno | |
| T2 | GPT-6.3 Astra Medium | 0 | ninguno | |
| T3 | GPT-6.3 Astra Medium | 0 | ninguno | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 4 | 2 | A1 y A4 aplicados; A2 y A3 descartados en Gate 2 |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/lib/theme/theme-provider.tsx`: `getServerSnapshot` retorna `DEFAULT_THEME` en lugar de `defaultTheme` -> propuesta: retornar `defaultTheme` para coherencia SSR si se pasa la prop | Sí |
| T1 | `src/lib/theme/theme-provider.tsx`: `value` se recrea en cada render -> propuesta: envolver `value` en `useMemo` con `[theme, store]` para evitar re-renders innecesarios de consumidores | Sí |
| T2 | `src/components/ui/theme-toggle.tsx`: usa `border-(--glass-border)!` por el reset `* { border-color: var(--border) }` sin `@layer base` en `globals.css` -> propuesta: mover ese reset a `@layer base` en un ajuste futuro para evitar `!important` | No |
| T2 | `src/components/ui/theme-toggle.tsx`: no incluye `touch-manipulation` -> propuesta: agregar `touch-manipulation` para evitar retraso de doble tap en táctil | Sí |
