# Métricas — 008-landing-story-footer

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | GPT-6.3 Astra Medium | 0 | ninguno | Tester Gemini Helium High, Evaluador Gemini Neon Medium (aprobado sin observaciones) |
| T2 | GPT-6.3 Astra Medium | 0 | ninguno | Tester Gemini Helium High, Evaluador Gemini Neon Medium (aprobado con 2 observaciones menores) |
| T3 | GPT-6.3 Astra Medium | 0 | ninguno | Tester Gemini Helium High (2da pasada para fix de cajas simultáneas en E2E), Evaluador Gemini Neon Medium (aprobado con 2 observaciones menores) |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | :-: | --- |
| Spec | Sonnet 5.5 Low | 0 | 0 | |
| Rama | Sonnet 5.5 Low | 2 | 2 | Hallazgos #1 (evitar parpadeo post-hidratación) y #2 (test IntersectionObserver + opacity=1 en E2E) aplicados en Gate 2 |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T2 | `product-story.tsx`: `matchMedia(query)` sin optional chaining -> propuesta: usar `matchMedia?.(query)?.matches` | no |
| T2 | `product-story.tsx`: 3 `<article>` sin wrapper `<ol>` -> propuesta: envolver en `<ol>` semántico si aporta claridad secuencial | no |
| T3 | `e2e/landing-story-footer.spec.ts`: duplica el copy EN/ES en línea -> propuesta: considerar importar textos desde `src/lib/i18n/dictionaries.ts` si se busca una única fuente de verdad | no |
| T3 | `e2e/landing-story-footer.spec.ts`: el test de teclado valida `Tab` y foco pero no el estilo visible de `focus-visible` -> propuesta: verificar `outlineStyle` distinto de `none` al enfocar | no |
