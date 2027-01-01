# Design — 016-audio-preview-engine

## Decisiones de diseño

Crear Audio únicamente desde una orden de reproducción. Reutilizar hasTrackPreview y deezerTrackId de #15. Aislar cada fuente y descartar resultados tardíos al pausar o sustituirla. Combinar eventos de tiempo con un temporizador de corte para fuentes largas.

## Contratos e interfaces

En src/components/playlist, useAudioPreview(tracks, open) expone pista activa, estado (idle, loading, playing, paused, ended, error), posición y duración en segundos, volumen y silencio. Acciones play, pause, toggle, seek, setVolume, setMuted, next y stop. La lista debe conservar su referencia durante la sesión. El consumidor de #17 podrá llamar a stop desde onBeforeClose.

## Pruebas

Vitest y renderHook con Audio simulado, eventos, promesas diferidas y reloj controlado para CA-1 a CA-5. Verificar el cambio de open sin desmontaje. Ejecutar la suite Playwright offline como regresión. La prueba de interacción visual corresponde a #17.
