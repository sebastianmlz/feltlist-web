# Tareas — 019-a11y-contrast-polish

- Issue: #19
- Dependencia: #18 cerrada.
- Rama: feat/019-a11y-contrast-polish

## Tareas

- [x] **T1 — Recorrer la página y el compositor con teclado**
  - `cubre:` CA-1, CA-2
  - `archivos:` `e2e/a11y-keyboard.spec.ts`, `src/components/playlist/prompt-composer.tsx`, `src/components/landing/cover-deck.tsx`, `src/components/ui/glass-surface.tsx`
  - `complejidad:` media
  - Probar el recorrido bidireccional, cambios de idioma y tema, ejemplos, cancelación, recuperación ante error, controles del mazo y enlaces del pie. Corregir pérdidas o ambigüedades de foco reproducidas y verificar los casos existentes de IME y validación.

- [x] **T2 — Verificar el ciclo de foco y operar el reproductor en el diálogo**
  - `cubre:` CA-3, CA-4
  - `archivos:` `e2e/mvp-offline-flows.spec.ts`, `src/components/ui/glass-modal.tsx`, `src/components/playlist/playlist-modal.tsx`, `src/components/playlist/mini-player.tsx`
  - `complejidad:` alta
  - Extender el escenario con audio simulado, playlist mixta, controles de rango y enlaces. Comprobar el ciclo antes y después de montar el reproductor, la restauración en ambos cierres y la reapertura sin POST. Resolver cualquier ocultación o pérdida de foco sin duplicar el gestor del diálogo.

- [x] **T3 — Medir y corregir el contraste en ambos temas**
  - `cubre:` CA-5, CA-1, CA-3
  - `archivos:` `e2e/a11y-contrast.spec.ts`, `e2e/mvp-offline-flows.spec.ts`, `src/app/globals.css`, `src/components/ui/glass-button.tsx`
  - `complejidad:` alta
  - Automatizar los pares deterministas de la página y reutilizar los estados simulados del flujo completo para medir alertas, diálogo y reproductor. Ajustar los tokens o usos funcionales que fallen. Documentar las mediciones renderizadas de Glass y Wrapped en la bitácora de la tarea.

- [x] **T4 — Comprobar movimiento reducido al inicio y durante la carga**
  - `cubre:` CA-6, CA-2, CA-3
  - `archivos:` `e2e/wrapped-loading-motion.spec.ts`, `e2e/mvp-offline-flows.spec.ts`, `src/components/playlist/wrapped-loading-aura.tsx`, `src/components/ui/glass-button.tsx`
  - `complejidad:` media
  - Retener la generación para alternar la preferencia y verificar que no queden bucles. Cubrir mazo, historia al desplazarse, cancelación y transición del diálogo con el escenario integrado. Contrastar con el modo normal y corregir solo los efectos residuales detectados.

- [x] **T5 — Resolver los hallazgos F1–F7 de Gate 2**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5, CA-6
  - `archivos:` `src/components/playlist/mini-player.tsx`, `src/components/playlist/mini-player.test.tsx`, `src/components/playlist/api-error-banner.tsx`, `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/prompt-composer.test.tsx`, `src/components/playlist/track-row.tsx`, `src/components/landing/cover-deck.tsx`, `src/app/globals.css`, `e2e/a11y-keyboard.spec.ts`, `e2e/a11y-contrast.spec.ts`, `e2e/mvp-offline-flows.spec.ts`, `requirements.md`, `tasks.md`, `metricas.md`
  - `complejidad:` media
  - Recuperar el foco cuando se deshabilita el deslizador de posición. Medir el contraste de la insignia E y el motivo de la recomendación. Probar la edición tras un 422. Llevar los estilos específicos a sus componentes, identificar la capa de salida con un atributo estable, sustituir la espera fija por una condición verificable y actualizar el seguimiento SDD.

- [x] **T6 — Corregir los fallos de foco detectados en el CI del PR #44**
  - `cubre:` CA-2, CA-5
  - `archivos:` `src/app/globals.css`, `src/components/playlist/api-error-banner.tsx`, `tasks.md`, `metricas.md`
  - `complejidad:` baja
  - Aumentar el contraste del foco en la portada anterior y el campo inválido. Mantener visible el contorno de «Intentar de nuevo» al recibir el foco en móvil.

Cada tarea corresponde a un commit. Las rutas de producción son candidatas según el diagnóstico. Si el defecto reside en otro archivo, comunicar el ajuste en `motivo`. Al cerrar cada tarea ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.
