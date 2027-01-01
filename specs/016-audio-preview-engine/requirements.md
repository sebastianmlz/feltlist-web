# Requirements — 016-audio-preview-engine

## Objetivo

Controlar las previews de una playlist desde una única instancia por modal y liberar el audio incluso si el cierre ocurre durante la carga.

## Alcance

Streaming directo mediante HTMLAudioElement sin descargas explícitas ni caché de aplicación. La interfaz, la conexión de las filas y los mensajes traducidos corresponden a #17.

## Criterios de aceptación

- **CA-1:** Al reproducir otra pista válida se detiene la anterior antes de iniciar la nueva. Pausar, reanudar y alternar conservan la posición.
- **CA-2:** Siguiente salta pistas sin preview válida. Sin sucesora mantiene el estado.
- **CA-3:** La posición se limita a la duración disponible y a 30 s. Al terminar se detiene y vuelve a cero. Volumen entre 0 y 1 y silencio independiente se conservan entre pistas.
- **CA-4:** Un fallo de carga o reproducción permite reintentar. Eventos y promesas obsoletos no afectan a la reproducción vigente.
- **CA-5:** Cerrar el modal, reemplazar la lista o desmontar detiene y libera la fuente, los listeners y el temporizador. Reabrir empieza en reposo.

## Casos límite y errores

Una lista vacía o una selección inválida no inicia audio. El fin de una pista no inicia otra automáticamente.
