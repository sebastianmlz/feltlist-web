# Métricas — 013-glass-modal-shell

## Tareas

| Tarea | Implementador | Rechazos | Escalamiento | Notas |
| --- | --- | :-: | --- | --- |
| T1 | Astra medium | 0 | ninguno | aprobado en 1er intento; sin observaciones |
| T2 | Astra medium | 0 | ninguno | aprobado en 1er intento; 1 observación no bloqueante |
| T3 | Astra medium | 0 | ninguno | aprobado en 1er intento; 1 observación no bloqueante |
| T4 | Astra medium | 0 | ninguno | aprobado en 1er intento; 2 observaciones no bloqueantes |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas |
| --- | --- | :-: | --- | --- |
| Spec | Sonnet 5.5 low | 0 | 0 | |
| Rama | Sonnet 5.5 low | 4 | 3 | H1, H2 y H4 aplicados en Gate 2; H3 descartado (clamp en shell por defecto) |

## Observaciones del evaluador

| Tarea | Observación | ¿Se tomó? |
| --- | --- | :-: |
| T2 | `src/components/ui/glass-modal.tsx`: `initial` usa valores animados aunque `transition.duration` sea `0` en `reduced-motion` -> propuesta: pasar `initial={false}` cuando `prefersReducedMotion` es `true` para omitir el frame inicial de transformación. | sí |
| T3 | `src/components/playlist/playlist-modal.tsx`: el índice numérico de cada canción no lleva `shrink-0` -> propuesta: agregar `shrink-0` al `span` del índice para evitar compresión en viewports muy estrechos. | sí |
| T4 | `e2e/glass-modal.spec.ts`: tras cerrar con Escape en 200 OK valida `activeElement` distinto de `body` -> propuesta: validar que el foco vuelva dentro de `composer.region`. | sí |
| T4 | `e2e/glass-modal.spec.ts`: el clic en backdrop usa coordenadas fijas `(8, 8)` -> propuesta: derivar el punto respecto al `boundingBox` del diálogo. | sí |
