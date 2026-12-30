# Métricas — 005-top-navigation-bar

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado al primer intento (240 unit + 10 E2E en verde) |
| T2 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado al primer intento (249 unit + 10 E2E en verde; Tester actualizó `EXPECTED_KEYS` en `locale.test.ts`) |
| T3 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado al primer intento (249 unit + 15 E2E en verde) |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 4 | 1 | Se descartó el falso positivo #1 en Chromium. Como prevención, se agruparon marca y controles en una fila y se añadió cobertura E2E a `320px`. |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/ui/language-toggle.tsx`: `GlassSurface` aplica `shadow-(--glass-shadow)` mientras `GlassButton` `variant="subtle"` no -> propuesta: alinear sombra entre ambos controles al integrarlos en `TopNav` (T2) si se nota asimetría visual | no |
| T1 | `src/components/ui/theme-toggle.test.tsx` y `src/components/ui/language-toggle.test.tsx`: helpers de mock WebGL2/`matchMedia` duplicados (~60 líneas cada uno) -> propuesta: extraer a un helper compartido de tests si T2 vuelve a necesitarlos | no |
| T2 | `src/components/landing/top-nav.tsx`: `LanguageToggle` lleva `shadow-none` mientras `ThemeToggle` conserva la sombra por defecto de `GlassButton` -> propuesta: alinear la elevación entre ambos controles Glass si se nota asimetría visual en T3 | no |
| T2 | `src/components/landing/top-nav.tsx`: el SVG del isotipo omite `fill="none"` -> propuesta: añadir `fill="none"` explícito por higiene SVG | no |
| T3 | `e2e/header.spec.ts`: prueba `375x812` y `1280x800` -> propuesta: añadir cobertura opcional para el borde estrecho de `320px` | sí |
