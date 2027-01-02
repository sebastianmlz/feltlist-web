# Diseño — 019-a11y-contrast-polish

## Decisiones de diseño

Conservar la identidad de `DESIGN.md` y los contratos de las specs 004, 007–013 y 015–018. Primero reproducir las brechas y fijar pruebas de regresión. Si un comportamiento ya cumple, conservar su implementación. La presentación concreta queda a criterio del implementador.

### Teclado y foco

- Respetar el orden natural de los controles nativos. Revisar el foco del campo en su superficie Glass, que actualmente usa un anillo en el contenedor, y el botón frontal de `CoverDeck` sobre cada halo. Evitar que el foco de un botón interno parezca corresponder a todo el formulario. Conservar las excepciones de composición IME y el bloqueo de envíos duplicados.
- `GlassModal` delega la contención a Base UI. Su cuerpo desplazable es enfocable. `PlaylistModal` usa `finalFocus` y `getModalFocusTarget()` para recuperar el disparador o el botón remontado. Mantener un único gestor de foco. Verificar el ciclo al aparecer el pie dinámico y al deshabilitarse Siguiente.
- `MiniPlayer` solo se monta si hay pista activa. Conservar los dos controles nativos de rango y sus `aria-valuetext`. Verificar la posición cuando el audio simulado esté listo y omitir controles deshabilitados en el recorrido.

### Contraste

Adoptar 4,5:1 como umbral uniforme de producto de #19 y `DESIGN.md`, también para iconos funcionales y foco. Excluir arte decorativo, halos sin información y controles inactivos del cómputo. La ayuda que explica la indisponibilidad sí se mide.

1. Identificar por rol y nombre las parejas de texto o indicador y superficie. Incluir texto secundario, validación, carga, alerta, aviso parcial, filas, créditos, enlaces, controles de audio y foco. Medir también el placeholder y las opacidades heredadas.
2. Componer transparencias sobre el fondo real antes de convertir cada canal sRGB normalizado a lineal. Usar `c / 12.92` si `c <= 0.04045`, en otro caso `((c + 0.055) / 1.055) ** 2.4`. Calcular `L = 0.2126R + 0.7152G + 0.0722B` y comparar `(Lmax + 0.05) / (Lmin + 0.05)` sin redondear.
3. Por ejemplo, el anillo claro actual `#0066ff` sobre `#f8f8fa` da aproximadamente 4,56:1. Ese dato solo cubre el fondo plano. Para desenfoque, gradientes, portadas y canvas, revisar muestras renderizadas del fondo adyacente en el punto de menor contraste, evitando bordes suavizados. Comparar Glass con WebGL2 disponible y fallback CSS. Registrar modo real, tema, estado, pareja y mínimo en `metricas.md`. Dejar explícita cualquier variante sin medir.
4. Priorizar tokens semánticos y estilos de foco compartidos. Si un acento decorativo necesita otra variante para comunicar información, ajustar su uso funcional conservando la paleta de la obra.

### Movimiento

`CoverDeck` y `ProductStory` observan la preferencia de forma independiente. `useGlassCapabilities` en `src/lib/glass/capabilities.ts` selecciona fallback al reducir movimiento y alimenta botón, aura, compositor y diálogo. Verificar las ramas existentes y sus cambios en vivo. Mantener mensajes de progreso discretos y el avance real del audio. Evitar reglas globales que oculten contenido o impidan desmontar el diálogo.

## Contratos e interfaces

Se conservan `openapi/openapi.json`, los tipos generados y `POST /playlists/generate` con `{ prompt }`. Cubrir `idle`, `empty`, `loading`, `error`, `fulfillment.status` completo o parcial (`complete` / `partial`) y `playing`. Preservar el manejo de errores de CA-2 y la sesión local. Ningún cambio de firmas públicas.

Mantener una sola preview de 30 s por streaming, sin descarga ni caché. Con `previewUrl: null` y `previewSource: "none"` conservar `externalUrl`. Respetar `attribution.providers`, el crédito a Deezer y “provided courtesy of iTunes” cuando corresponda. Conservar licencias de RareUI y diccionarios existentes.

## Pruebas

- **CA-1 y CA-2.** Recorrido Playwright desde el documento, sin clics ni llamadas a `focus()` para saltar pasos. Verificar rol, nombre, `toBeFocused()`, efecto de cada tecla, visibilidad del indicador propio o delegado y recuperación ante error. Reutilizar las pruebas de compositor, mazo, cabecera y pie.
- **CA-3 y CA-4.** Ampliar el flujo de `e2e/mvp-offline-flows.spec.ts`. Usar ambos sentidos hasta volver al inicio con un límite de seguridad. Verificar que cada parada pertenece al diálogo, comprobar nombres, valores y audio simulado. Revisar el foco tras desplazarse hasta los créditos y cerrar desde el reproductor. Complementa `e2e/glass-modal.spec.ts`.
- **CA-5.** Probar en Vitest pares conocidos (blanco y negro, iguales, alfa y caso justo por debajo del umbral) si se extrae el cálculo. En Playwright medir estilos efectivos de casos deterministas y completar superficies variables con la revisión renderizada anterior. Un atributo de foco o un token aislado no demuestra contraste.
- **CA-6.** Usar `page.emulateMedia({ reducedMotion: "reduce" })` antes de navegar y durante un POST retenido. Comparar con `no-preference`. Revisar animaciones activas y estabilidad visual en fotogramas sucesivos del mazo, historia, aura, botón y diálogo, sin depender solo de atributos de modo. Liberar la respuesta y comprobar apertura, cierre y ausencia de capas residuales.
- **Matriz.** Recorrer escritorio (1280×800) en oscuro/inglés y claro/español. Alternar idioma y tema para comprobar las combinaciones restantes. Repetir en móvil (375×812 y 320×568) con foco, scroll, carga y reproductor sin desbordamiento horizontal. Verificar ambos temas con movimiento reducido.
- **Aislamiento.** Reutilizar `e2e/support/{api,offline,audio}.ts`, `installOfflineGuard`, portadas locales, rutas simuladas y `mockPreviewAudio`. Bloquear service workers y comprobar `expectNoOfflineDiagnostics`. Inspeccionar destinos de enlaces sin visitar proveedores. Sin llamadas reales a la API ni a servicios externos.
