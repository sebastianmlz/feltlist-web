# Métricas — 006-hero-split-layout

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en primer intento |
| T2 | Codex GPT-6.3 Astra Medium | 0 | ninguno | Aprobado en primer intento |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 3 | 1 | Se verifica el Hero completo bajo TopNav en ambos idiomas y temas a 1280×800. |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/landing/hero-section.tsx`: el halo `blur-3xl` de `CoverArtwork` puede sangrar visualmente más allá del padding horizontal en 320px -> propuesta: si en T2 o #7 molesta visualmente, añadir `overflow-x-clip` al `<section>`. | no |
| T2 | `e2e/hero.spec.ts`: el test de split above-the-fold en desktop 1280x800 valida Dark/Light en `en` pero no en `es` -> propuesta: añadir `expectDesktopSplitLayout` en `es` para asegurar que el titular en español tampoco exceda 800px de alto. | sí |
