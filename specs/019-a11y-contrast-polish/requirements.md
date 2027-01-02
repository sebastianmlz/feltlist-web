# Requisitos — 019-a11y-contrast-polish

## Objetivo

Completar el recorrido de FeltList desde el primer Tab hasta la reapertura de una playlist usando solo teclado. Mantener legibles las superficies Glass y los acentos Wrapped en ambos temas y permitir el mismo recorrido con movimiento reducido.

## Alcance

- Incluye la ruta `/`, el diálogo y todos sus estados en inglés (predeterminado) y español, con tema oscuro (predeterminado) y claro. Parte de las pruebas offline de #18.
- Quedan fuera el rediseño de la interfaz, los cambios al contrato HTTP o de audio, las páginas externas y una certificación global de conformidad WCAG.

## Criterios de aceptación

- [x] CA-1: Desde la primera carga, Tab y Mayús+Tab recorren en orden lógico todos los controles disponibles de navegación, compositor, portadas y pie. El foco se distingue sin quedar recortado u oculto. Enter activa enlaces y botones, Espacio activa botones. Cambiar tema o idioma conserva el foco y actualiza los nombres accesibles. En la portada activa, Enter, Espacio, derecha o abajo avanzan y arriba o izquierda retroceden, con vuelta circular, posición actualizada y sin exigir arrastre.
- [x] CA-2: Al elegir un ejemplo, el foco vuelve al campo. Mayús+Enter inserta una línea y Enter envía una sola solicitud válida. Durante la carga se puede cancelar por botón o Escape dentro del compositor sin perder texto ni foco en el campo al volver. Tras un error se puede editar y, cuando corresponda, activar el reintento con teclado.
- [x] CA-3: Tras generar o reabrir, el foco entra al diálogo y Tab y Mayús+Tab permanecen dentro durante una vuelta completa en cada sentido. Se alcanzan cierre, lista desplazable, acciones de pistas, enlaces y créditos. Escape y el botón de cierre detienen el audio y restauran el foco al disparador o al botón de reapertura si aquel desapareció. Reabrir no genera otra solicitud.
- [x] CA-4: Al iniciar una preview desde una fila, el foco sigue visible dentro del diálogo. Se puede reproducir, pausar, saltar a la siguiente preview disponible, silenciar y restaurar sonido. Las flechas cambian posición y volumen en sus respectivos deslizadores y se actualizan los valores accesibles. El reproductor fijo no tapa el control enfocado. Las pistas sin preview mantienen su indicación y enlace, sin acción de reproducción.
- [x] CA-5: En oscuro y claro, texto informativo, placeholder, etiquetas, iconos funcionales e indicadores necesarios para distinguir controles habilitados y su foco alcanzan al menos 4,5:1 contra el fondo efectivo en reposo, foco, hover y activación donde apliquen. Se comprueba también sobre Glass y acentos Wrapped. Los estados de error, selección y disponibilidad se identifican además por texto, forma o icono.
- [x] CA-6: Con `prefers-reduced-motion: reduce` al cargar o activado durante la generación, cesan las animaciones continuas. El mazo cambia sin vuelo ni inclinación animada, la historia se lee sin esperar revelaciones, el indicador de generación conserva mensajes sin ondas, pulsos ni giros y el diálogo abre y cierra sin desplazamiento ni escala animada. Siguen operativos teclado, cancelación, reproducción y cierre. Con preferencia normal se conservan los efectos existentes.

## Casos límite y errores

- En vacío, sin playlist previa o con entrada inválida, el usuario distingue la ayuda y no encuentra acciones fantasma. Los controles deshabilitados no deben ejecutar acciones.
- Mantener el tratamiento por `error.code` de 400, 422, 429, 503 y 504, incluido `Retry-After`. Una respuesta tardía tras cancelar no abre el diálogo.
- Probar resultado parcial, última pista reproducible, fallo de audio, textos largos y fallback sin WebGL2. El desplazamiento debe permitir llegar al último enlace aun con el reproductor visible.
