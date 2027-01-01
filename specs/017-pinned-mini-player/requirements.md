# Requirements — 017-pinned-mini-player

## Objetivo

Controlar la preview desde cualquier fila y desde el pie del modal sin perder el control al desplazarse por la lista.

## Criterios de aceptación

- **CA-1:** Al activar una fila reproducible aparece de inmediato la barra con portada o sustituto, título y artista. Cambiar de pista, pausar y reanudar desde cualquiera de los dos puntos mantiene ambos sincronizados. Antes de seleccionar no hay barra.
- **CA-2:** La barra permanece visible al desplazar la lista, sin tapar la última fila ni los créditos. En móvil y escritorio, ambos temas e idiomas, los controles tienen nombre accesible, foco visible y funcionan con teclado.
- **CA-3:** El progreso permite buscar y refleja tiempo transcurrido y total en cifras tabulares hasta el menor entre duración y 30 s. Al terminar vuelve a cero y permite repetir. Un error se anuncia y permite reintentar.
- **CA-4:** Volumen y silencio son independientes y se conservan entre pistas. Siguiente reproduce la próxima preview válida, salta las ausentes y queda deshabilitado si no hay sucesora. No hay bucle ni avance automático.
- **CA-5:** Cerrar con botón, Escape o fondo detiene y libera el audio incluso durante la carga. Reabrir empieza en reposo sin otra petición de playlist.

## Alcance

Conservar los enlaces, avisos sin preview y atribuciones de #15 en listas completas y parciales. Sin cambios de API, descargas ni caché de audio.
