# Métricas — 007-interactive-cover-deck

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Antigravity Gemini 4 Neon High (fallback) | 0 | cuota Codex (resets 07:35Z) | |
| T2 | Antigravity Gemini 4 Neon High (fallback) | 0 | cuota Codex (resets 07:35Z) | |
| T3 | Antigravity Gemini 4 Neon High (fallback) | 0 | cuota Codex (resets 07:35Z) | |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 6 | 1 | #1 offset mínimo en flick |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T1 | `src/components/landing/cover-deck-data.test.ts`: cubre índices en rango y `total <= 1` -> propuesta: sumar un caso con `activeIndex` negativo o mayor al total en `getOrderedDeck` para fijar también esa normalización. | sí |
| T2 | `src/components/landing/cover-deck.tsx`: los indicadores de puntos usan `transition-all` -> propuesta: limitar a `transition-[width,background-color]`. | sí |
| T2 | `src/components/landing/cover-deck.tsx`: el botón anterior usa `size-8` -> propuesta: ampliar área táctil a 44px en mobile. | sí |
| T2 | `src/components/landing/cover-deck.test.tsx`: no ejercita click en el botón anterior -> propuesta: añadir aserción de click en `previousCoverAction`. | sí |
| T3 | `e2e/cover-deck.spec.ts`: `trackDiagnostics` compara origin con `http://localhost:3100` fijo -> propuesta: derivar el origin desde `baseURL` o `page.url()` para soportar puertos configurables. | sí |
| T3 | `e2e/cover-deck.spec.ts`: `previousButton` verifica visibilidad mientras el retroceso se prueba con `ArrowLeft` -> propuesta: sumar un click puntual a `previousButton` en CA-1. | sí |
