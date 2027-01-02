# Métricas — 019-a11y-contrast-polish

## Tareas

| Tarea | Implementador              | Rechazos | Escalamiento | Notas                                                                                 |
| ----- | -------------------------- | :------: | ------------ | ------------------------------------------------------------------------------------- |
| T1    | Codex gpt-6.3-astra medium |    0     | Ninguno      | CA-1 y CA-2 aprobados. Lint, typecheck, Vitest y Playwright (97/97) en verde.         |
| T2    | Codex gpt-6.3-astra medium |    0     | Ninguno      | CA-3 y CA-4 aprobados. Lint, typecheck, Vitest (661) y Playwright (105/105) en verde. |
| T3    | Codex gpt-6.3-astra medium |    0     | Ninguno      | CA-5 aprobado. Lint, typecheck, Vitest (661) y Playwright (113/113) en verde.         |
| T4    | Codex gpt-6.3-astra medium |    1     | Codex high   | CA-6 aprobado. Lint, typecheck, Vitest (661) y Playwright (120/120) en verde.         |
| T5    | Codex                      |    —     | —            | CA-5 en Gate 2. Las 3200 lecturas cumplieron el umbral de 4,5:1.                      |
| T6    | Codex                      |    —     | —            | Ajustes de foco y contraste tras el primer CI del PR #44 (CA-2 y CA-5).               |

### T5 · Verificación local

Pasaron lint, typecheck y build. Tras agotar el tiempo al ejecutar varias suites simultáneamente, Vitest pasó 666/666 pruebas con dos workers. Playwright offline pasó 119/120. En CA-2, en español y escritorio, se agotó la espera de 750 ms. Al repetir por separado la suite de teclado pasaron las 12/12 pruebas, incluido ese caso.

### T6 · Primer CI del PR #44

Playwright pasó 117/120 pruebas. En claro/es a 375×812, el foco de la portada anterior alcanzó 4,4855:1 y el contorno de «Intentar de nuevo» quedó recortado. En oscuro/en a 1280×800, el foco del campo inválido alcanzó 4,4019:1. Se oscureció `--ring` en claro y se aclaró `--destructive` en oscuro. Al recibir el foco, el botón de reintento se desplaza lo mínimo necesario para mostrar su contorno con margen vertical.

Las lecturas de T5 son históricas y preceden a estos ajustes. La verificación final se consulta en los [checks del PR #44](https://github.com/sebastianmlz/feltlist-web/pull/44/checks).

## Evidencia de contraste

### T5 · Verificación de Gate 2

En Chromium, las 3200 lecturas alcanzaron al menos 4,5:1 sin redondear. El mínimo global fue 4,51191125984017:1 en el icono de reapertura con foco (#0066ff sobre #f7f7f7), en tema claro, inglés y movimiento reducido a 1280×800.

Se midieron la insignia de contenido explícito y el motivo de la recomendación en reposo y durante la reproducción. Los mínimos de ambos elementos se dieron durante la reproducción.

| Tema   | Glass  | Insignia E | Motivo «Steady beat» |
| ------ | ------ | ---------: | -------------------: |
| Claro  | CSS    |  10,6342:1 |             8,4489:1 |
| Claro  | WebGL2 |  11,1012:1 |             8,5067:1 |
| Oscuro | CSS    |  10,3542:1 |             9,6004:1 |
| Oscuro | WebGL2 |  10,4658:1 |             9,6004:1 |

### T3 · Comparación histórica antes y después de la corrección

En Chromium se tomaron 3184 lecturas por versión. Antes, 98 quedaron por debajo de 4,5:1. Después, ninguna. La prueba compara sin redondear. El mínimo final fue 4,51191125984017:1 en el icono de reapertura claro y 4,512343669742614:1 en el foco del campo inválido oscuro con WebGL2.

Cada celda muestra el estado de Playwright, el elemento, los colores efectivos de primer plano y fondo y la razón mínima de la superficie. El peor elemento puede cambiar entre versiones. Para facilitar la lectura, los canales se muestran en hexadecimal y las razones con cuatro decimales. Se muestreó el fondo renderizado ocultando los glifos, se compusieron las opacidades y se midió el anillo delegado sobre el fondo adyacente. Se usaron reposo, foco, hover y activación según el control.

Se comprobó el contexto WebGL2 activo en escritorio normal (1280×800, oscuro/en y claro/es) y el fallback CSS con movimiento reducido (1280×800, oscuro/es y claro/en, y 375×812 y 320×568, oscuro/en y claro/es). El guion indica elementos fuera de Glass, incluidas las cinco portadas Wrapped. La carga incluye el aura Wrapped. No se midió WebGL2 móvil ni el fallback con movimiento normal. Se usaron Geist local, proxy aislado, portadas locales, API y audio simulados.

| Superficie       | Tema   | Glass  | Antes                                                     | Después                                                   |
| ---------------- | ------ | ------ | --------------------------------------------------------- | --------------------------------------------------------- |
| Alertas          | Claro  | —      | warning · icono · #c97a00/#f5f5f5 · 3,0734                | warning · icono · #935600/#f5f5f5 · 5,3929                |
| Alertas          | Oscuro | —      | retry focus · foco · #2f80ff/#121216 · 5,0297             | error · icono · #ff3b5c/#101013 · 5,4562                  |
| Cabecera         | Claro  | CSS    | selected language focus · foco · #0066ff/#e0e0e1 · 3,6641 | navigation · texto · #5a5a68/#fdfdfe · 6,6701             |
| Cabecera         | Claro  | WebGL2 | selected language focus · foco · #0066ff/#e0e0e1 · 3,6641 | navigation · texto · #5a5a68/#fafbfd · 6,5487             |
| Cabecera         | Claro  | —      | home focus · foco · #0066ff/#f8f8fa · 4,5571              | home focus · foco · #003da8/#f8f8fa · 8,8667              |
| Cabecera         | Oscuro | CSS    | selected language focus · foco · #2f80ff/#2f2f33 · 3,5883 | selected language focus · foco · #86bdff/#2f2f33 · 6,8158 |
| Cabecera         | Oscuro | WebGL2 | selected language focus · foco · #2f80ff/#46464a · 2,5287 | selected language focus · foco · #86bdff/#46464a · 4,8031 |
| Cabecera         | Oscuro | —      | home focus · foco · #2f80ff/#09090b · 5,3552              | home focus · foco · #86bdff/#09090b · 10,1719             |
| Campo y ejemplos | Claro  | CSS    | placeholder focus · foco · #0062f5/#dddddf · 3,8082       | empty · texto · #5a5a68/#f0f0f1 · 5,9537                  |
| Campo y ejemplos | Claro  | WebGL2 | placeholder focus · foco · #0062f7/#dedee0 · 3,8216       | empty · texto · #5a5a68/#fafafb · 6,5003                  |
| Campo y ejemplos | Claro  | —      | example focus · foco · #0066ff/#e7e7ea · 3,9167           | example focus · foco · #003da8/#e7e7ea · 7,6206           |
| Campo y ejemplos | Oscuro | CSS    | placeholder focus · foco · #286edc/#040405 · 4,2490       | empty · texto · #9b9baa/#1d1d21 · 6,1304                  |
| Campo y ejemplos | Oscuro | WebGL2 | placeholder focus · foco · #276cd8/#040405 · 4,1210       | empty · texto · #9b9baa/#1f1f23 · 5,9934                  |
| Campo y ejemplos | Oscuro | —      | example focus · foco · #2f80ff/#080809 · 5,3885           | example focus · foco · #86bdff/#080809 · 10,2352          |
| Carga            | Claro  | CSS    | loading focus · foco · #0061f3/#d5d4d9 · 3,5585           | loading · texto · #5a5a68/#eeecee · 5,7694                |
| Carga            | Claro  | WebGL2 | loading focus · foco · #0061f3/#d0b9b8 · 2,8255           | loading focus · foco · #003aa0/#d1bcbc · 5,5047           |
| Carga            | Claro  | —      | loading · texto · #0d0d12/#e4d9da · 14,0632               | loading · texto · #0d0d12/#e4d9da · 14,0632               |
| Carga            | Oscuro | CSS    | loading focus · foco · #2567cd/#050508 · 3,7806           | loading · texto · #9b9baa/#141318 · 6,7448                |
| Carga            | Oscuro | WebGL2 | loading focus · foco · #2566cc/#291311 · 3,2213           | loading focus · foco · #6b97cc/#261210 · 5,8854           |
| Carga            | Oscuro | —      | loading · texto · #f4f4f7/#1c0c0a · 17,2911               | loading · texto · #f4f4f7/#1b0c0a · 17,3346               |
| Créditos         | Claro  | CSS    | credits · texto · #312f31/#c4bcb3 · 7,0633                | credits · texto · #312f31/#c4bcb3 · 7,0633                |
| Créditos         | Claro  | WebGL2 | credits · texto · #36363b/#e0e0e1 · 9,0626                | credits · texto · #36363b/#e0e0e1 · 9,0626                |
| Créditos         | Oscuro | CSS    | credits · texto · #cac9cb/#221c15 · 10,2060               | credits · texto · #cac9cb/#221c15 · 10,2060               |
| Créditos         | Oscuro | WebGL2 | credits · texto · #c6c6ca/#0d0d11 · 11,3653               | credits · texto · #c6c6ca/#0d0d11 · 11,3653               |
| Diálogo          | Claro  | CSS    | close active · icono · #0d0d12/#c4bfba · 10,6224          | close active · icono · #0d0d12/#c4bfba · 10,6224          |
| Diálogo          | Claro  | WebGL2 | close active · icono · #0d0d12/#c1bdba · 10,3889          | close active · icono · #0d0d12/#c1bdba · 10,3889          |
| Diálogo          | Oscuro | CSS    | close active · icono · #f4f4f7/#4e4846 · 8,1776           | close active · icono · #f4f4f7/#4e4846 · 8,1776           |
| Diálogo          | Oscuro | WebGL2 | close active · icono · #f4f4f7/#534d48 · 7,5825           | close active · icono · #f4f4f7/#534d48 · 7,5825           |
| Generación       | Claro  | CSS    | generate focus · foco · #0066ff/#eeeef0 · 4,1715          | generate focus · foco · #003da8/#eeeef0 · 8,1165          |
| Generación       | Claro  | WebGL2 | generate focus · foco · #0066ff/#e6e8ec · 3,9402          | generate focus · foco · #003da8/#e6e8ec · 7,6664          |
| Generación       | Oscuro | CSS    | generate focus · foco · #2f80ff/#0f0f13 · 5,1478          | generate hover · texto · #f4f4f7/#4b594a · 6,7669         |
| Generación       | Oscuro | WebGL2 | generate focus · foco · #2f80ff/#101015 · 5,1063          | generate hover · texto · #f4f4f7/#4b594d · 6,7471         |
| Pistas           | Claro  | CSS    | preview focus · foco · #0d0d12/#1257ad · 2,7620           | preview hover · icono · #000000/#149e47 · 6,0115          |
| Pistas           | Claro  | WebGL2 | preview focus · foco · #0d0d12/#1257ad · 2,7620           | preview hover · icono · #000000/#149e47 · 6,0115          |
| Pistas           | Oscuro | CSS    | preview focus · foco · #f4f4f7/#1257ad · 6,3928           | playing · texto · #c7cbcd/#152820 · 9,4969                |
| Pistas           | Oscuro | WebGL2 | preview focus · foco · #f4f4f7/#1257ad · 6,3928           | playing · texto · #c7cbcd/#152920 · 9,4160                |
| Página y pie     | Claro  | —      | previous focus · foco · #0066ff/#aba29b · 1,9272          | previous focus · foco · #003da8/#b4b4b4 · 4,5358          |
| Página y pie     | Oscuro | —      | previous focus · foco · #2f80ff/#291b0e · 4,4954          | deck hint · texto · #9b9baa/#291b10 · 6,0886              |
| Reapertura       | Claro  | —      | reopen focus · foco · #0066ff/#e7e7ea · 3,9167            | reopen focus · icono · #0066ff/#f7f7f7 · 4,5119           |
| Reapertura       | Oscuro | —      | reopen focus · icono · #2f80ff/#101014 · 5,1096           | reopen focus · icono · #2f80ff/#101014 · 5,1096           |
| Reproductor      | Claro  | CSS    | player · icono · #000000/#149e47 · 6,0115                 | player · icono · #000000/#149e47 · 6,0115                 |
| Reproductor      | Claro  | WebGL2 | player · icono · #000000/#149e47 · 6,0115                 | player · icono · #000000/#149e47 · 6,0115                 |
| Reproductor      | Oscuro | CSS    | player · texto · #c8c8cc/#17171b · 10,6941                | player · texto · #c8c8cc/#17171b · 10,6941                |
| Reproductor      | Oscuro | WebGL2 | player · icono · #000000/#1ed760 · 10,9443                | player · icono · #000000/#1ed760 · 10,9443                |
| Validación       | Claro  | CSS    | invalid focus · foco · #d02b1e/#dddddf · 3,8264           | invalid focus · foco · #ad1d18/#dddddf · 5,2204           |
| Validación       | Claro  | WebGL2 | invalid focus · foco · #d22b1f/#dedee0 · 3,8071           | invalid focus · foco · #af1e18/#dedee0 · 5,1729           |
| Validación       | Claro  | —      | too short · texto · #0d0d12/#e9e9eb · 15,9864             | too short · texto · #0d0d12/#e9e9eb · 15,9864             |
| Validación       | Oscuro | CSS    | invalid focus · foco · #dc3b4b/#040405 · 4,6552           | invalid focus · foco · #dc3b4b/#040405 · 4,6552           |
| Validación       | Oscuro | WebGL2 | invalid focus · foco · #d83a4a/#040405 · 4,5123           | invalid focus · foco · #d83a4a/#040405 · 4,5123           |
| Validación       | Oscuro | —      | too short · texto · #f4f4f7/#08080a · 18,2287             | too short · texto · #f4f4f7/#08080a · 18,2287             |
| Wrapped          | Claro  | —      | Wrapped 1 focus · foco · #0066ff/#7a7681 · 1,0901         | Wrapped 1 focus · foco · #003da8/#c0c0c0 · 5,1691         |
| Wrapped          | Oscuro | —      | Wrapped 5 focus · foco · #2f80ff/#2a3d62 · 2,9102         | Wrapped 1 focus · texto · #ffffff/#57595f · 7,0013        |

## Recorridos

| Escenario                                                  | Tema, idioma y viewport                                                                                      | Evidencia                                                                                                                                                                                                                                                                                      | Resultado                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Teclado, cancelación y errores                             | Oscuro/en y claro/es. 1280×800 normal, 375×812 y 320×568 reducido                                            | `a11y-keyboard.spec.ts` en Chromium. Foco recortado y parada extra de Motion. Compilación local con fuentes Geist simuladas y tráfico externo bloqueado.                                                                                                                                       | 5/12 antes, 12/12 después |
| Diálogo, reproducción y reapertura                         | 1280×800 normal en ambos temas e idiomas. 375×812 y 320×568 reducido en oscuro/en y claro/es                 | Chromium offline con Geist local y audio simulado en `mvp-offline-flows.spec.ts`. Se perdía el foco al deshabilitar Siguiente y se ocultaba la primera acción tras un error en claro/es a 320×568. Ciclos en ambos sentidos, controles, créditos, ambos cierres y reapertura con un solo POST. | 0/8 antes, 8/8 después    |
| Movimiento normal, reducido inicial y cambio durante carga | 1280×800 oscuro/en normal e inicial y claro/es en vivo. 375×812 claro/es inicial y 320×568 oscuro/en en vivo | Chromium con Geist local, proxy aislado, POST retenido y audio simulado. Fotogramas de mazo, historia, aura, botón y diálogo. Mensajes, cancelación, teclado, reproducción y cierre sin capas residuales.                                                                                      | 6/7 antes, 7/7 después    |

La revelación normal de ProductStory fallaba tras hidratar porque Motion solo lee el estado inicial al montar. Se remontan los artículos cuando cambia el modo de revelación. En la primera revisión faltaba medir la portada saliente. Con el selector anterior la nueva comprobación dejó 4/5 casos integrados en verde. Tras separar la capa de salida del fondo estático pasaron 5/5 en dos ejecuciones.

## Auditorías

| Ronda | Auditor           | Hallazgos | Tomados | Notas                                                                                  |
| ----- | ----------------- | :-------: | :-----: | -------------------------------------------------------------------------------------- |
| Spec  | —                 |     —     |    —    | Sin registrar                                                                          |
| Rama  | agy (Antigravity) |     7     |    7    | Se tomaron F1–F7, incluido F6, opcional, para sustituir las esperas fijas del diálogo. |

## Observaciones del evaluador

| Tarea | Observación                                                                                                                                                                          | ¿Se tomó? |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------: |
| T1    | `e2e/a11y-keyboard.spec.ts` comprueba la edición tras 503 y la desaparición del reintento tras 422. Se propone probar la edición con teclado también tras 422.                       |    Sí     |
| T2    | El fallo de audio se simula con el foco en la fila. Se propone probar también el foco en el deslizador de posición cuando se deshabilita por error o fin de pista.                   |    Sí     |
| T3    | En `e2e/a11y-contrast.spec.ts` las pistas simuladas carecen de `explicit` y `reason`. Se propone añadir una pista con ambos para medir la insignia E y el texto secundario opcional. |    Sí     |
| T4    | El selector de la capa saliente en mvp-offline-flows.spec.ts depende de su posición junto a la portada frontal.                                                                      |    Sí     |
