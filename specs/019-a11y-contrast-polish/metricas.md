# Métricas — 019-a11y-contrast-polish

## Tareas

| Tarea | Implementador              | Rechazos | Escalamiento | Notas                                                                                 |
| ----- | -------------------------- | :------: | ------------ | ------------------------------------------------------------------------------------- |
| T1    | Codex gpt-6.3-astra medium |    0     | Ninguno      | CA-1 y CA-2 aprobados. Lint, typecheck, Vitest y Playwright (97/97) en verde.         |
| T2    | Codex gpt-6.3-astra medium |    0     | Ninguno      | CA-3 y CA-4 aprobados. Lint, typecheck, Vitest (661) y Playwright (105/105) en verde. |
| T3    | —                          |    —     | —            | Pendiente · CA-5                                                                      |
| T4    | —                          |    —     | —            | Pendiente · CA-6                                                                      |

## Evidencia de contraste

Registrar una fila por combinación medida, con el peor caso de cada superficie y el resultado tras la corrección. Identificar explícitamente las variantes sin verificar. El umbral se aplica antes de redondear.

| Superficie y estado      | Tema  | Modo Glass | Primer plano / fondo efectivo | Razón inicial | Razón final | Método y resultado                                      |
| ------------------------ | ----- | ---------- | ----------------------------- | ------------- | ----------- | ------------------------------------------------------- |
| Anillo sobre fondo plano | Claro | No aplica  | `#0066ff` / `#f8f8fa`         | 4,557:1       | —           | Cálculo de tokens previo a T3. Falta medir la interfaz. |

## Recorridos

| Escenario                                                  | Tema, idioma y viewport                                                                      | Evidencia                                                                                                                                                                                                                                                                                      | Resultado                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Teclado, cancelación y errores                             | Oscuro/en y claro/es. 1280×800 normal, 375×812 y 320×568 reducido                            | `a11y-keyboard.spec.ts` en Chromium. Foco recortado y parada extra de Motion. Compilación local con fuentes Geist simuladas y tráfico externo bloqueado.                                                                                                                                       | 5/12 antes, 12/12 después |
| Diálogo, reproducción y reapertura                         | 1280×800 normal en ambos temas e idiomas. 375×812 y 320×568 reducido en oscuro/en y claro/es | Chromium offline con Geist local y audio simulado en `mvp-offline-flows.spec.ts`. Se perdía el foco al deshabilitar Siguiente y se ocultaba la primera acción tras un error en claro/es a 320×568. Ciclos en ambos sentidos, controles, créditos, ambos cierres y reapertura con un solo POST. | 0/8 antes, 8/8 después    |
| Movimiento normal, reducido inicial y cambio durante carga | —                                                                                            | —                                                                                                                                                                                                                                                                                              | Pendiente                 |

## Auditorías

| Ronda | Auditor | Hallazgos | Tomados | Notas         |
| ----- | ------- | :-------: | :-----: | ------------- |
| Spec  | —       |     —     |    —    | Sin registrar |
| Rama  | —       |     —     |    —    | Sin registrar |

## Observaciones del evaluador

| Tarea | Observación                                                                                                                                                        |      ¿Se tomó?      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-----------------: |
| T1    | `e2e/a11y-keyboard.spec.ts` comprueba la edición tras 503 y la desaparición del reintento tras 422. Se propone probar la edición con teclado también tras 422.     | Pendiente de Gate 2 |
| T2    | El fallo de audio se simula con el foco en la fila. Se propone probar también el foco en el deslizador de posición cuando se deshabilita por error o fin de pista. | Pendiente de Gate 2 |
