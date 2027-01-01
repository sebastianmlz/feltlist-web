# Design — 017-pinned-mini-player

## Integración

Usar una instancia de useAudioPreview por PlaylistModal, con playlist.tracks estable, alternativa vacía estable e isModalOpen. Invocar stop antes de cerrar y conservar onBeforeClose y las personalizaciones existentes. El motor de #16 cubre reemplazo de lista y desmontaje.

Compartir activeTrack.deezerTrackId, toggle y estado entre PlaylistTracklist y MiniPlayer. Durante loading se puede pausar. En ended o error conservar la selección y desactivar la búsqueda hasta reiniciar. Calcular la disponibilidad de siguiente con hasTrackPreview y el orden original.

Usar el footer de GlassModal fuera del cuerpo desplazable solo con pista activa. Reutilizar las reglas de portada de TrackRow. Seguir DESIGN.md, respetar movimiento reducido y admitir títulos largos. Usar botones y rangos nativos con valores comprensibles en inglés y español. Anunciar errores sin leer cada cambio de tiempo.

## Pruebas

Vitest con Audio simulado para estados, interacciones, errores y cierre durante carga. Playwright con simulación instalada antes de abrir la página, incluidas las activaciones de teclado de #15. Verificar por roles la sincronización, los rangos y el cierre. Comprobar que el pie sigue visible al llegar a los créditos en móvil y escritorio. API y portadas locales o interceptadas, sin tráfico real de audio.
