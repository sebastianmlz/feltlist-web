# Métricas — 002-i18n-system

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en intento 1 (lint, typecheck, 56 unit, 4 e2e) |
| T2 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en intento 1 (lint, typecheck, 73 unit, 4 e2e) |
| T3 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en intento 1 (lint, typecheck, 82 unit, 4 e2e) |
| T4 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en intento 1 (lint, typecheck, 82 unit, 10 e2e) |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 4 | 1 | A4/E3 aplicado; A1, A2 y A3 descartados en Gate 2 |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/lib/i18n/locale.test.ts`: el test de interpolación muta `dictionaries.en.home.tagline` en `try/finally` -> propuesta: si se congelan los diccionarios con `readonly`/`Object.freeze`, probar la interpolación contra una clave parametrizada o helper interno. | No |
| T2 | `src/lib/i18n/language-provider.tsx`: usar `defaultLocale` en el reset de `onStorage` -> propuesta: al recibir `removeItem`/`clear`, restaurar `defaultLocale` en vez de `DEFAULT_LOCALE` fijo. | Sí |
| T2 | `src/lib/i18n/language-provider.test.tsx`: añadir cobertura de evento `storage` con `storageArea` distinta (`sessionStorage`) -> propuesta: verificar que eventos de `sessionStorage` se ignoren si aplica. | Sí |
| T3 | `src/components/ui/language-toggle.tsx`: solo usa `motion-safe:transition-transform` al cambiar estado -> propuesta: incluir transición de color/fondo en `motion-safe:transition-[background-color,color,transform]` para alinear suavidad con `ThemeToggle`; opcionalmente añadir `title` con el nombre completo del idioma. | Sí |
