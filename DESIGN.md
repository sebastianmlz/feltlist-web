# FeltList — Design System (`DESIGN.md`)

Guía visual y de experiencia de usuario para `feltlist-web`. Define identidad, tokens, uso de color, movimiento y reglas de calidad para que el Implementador (GPT-6.3 Astra + `impeccable`) diseñe con libertad creativa sin perder coherencia.

---

## 1. Identidad y referencias

FeltList une cuatro influencias concretas:

1. **Spotify + Spotify Wrapped** — Lienzo oscuro profundo, portadas cuadradas como protagonistas y energía cromática vibrante/fosforescente (azul eléctrico, coral/rojo, verde neón, amarillo, naranja) que cobra vida al interactuar y al generar.
2. **Apple + `sebastianmlz/portfolio` (`capas`)** — Precisión tipográfica, curvas limpias (squircles / radios cuidados), jerarquía sin ruido y un **Light mode** igual de cuidado que el Dark mode.
3. **Raycast + Stripe** — Superficies oscuras finas con bordes hairline `1px` y mallas/gradientes luminosos fluidos que respiran sin tapar el texto.
4. **Liquid Glass focalizado** (`https://liquidglass.onemorethink.dev/`) — Vidrio refractivo reservado para los **puntos interactivos clave** (nunca abusado en toda la página):
   - El **input del prompt** donde se escribe la instrucción.
   - Los **botones y controles principales** (`GlassActionButton` para Generate, `GlassTabs` / `GlassButton` para controles `EN/ES` y `Dark/Light`).
   - El **modal Glass animado** donde aparece la playlist generada.

**Fuentes de inspiración y componentes:**
- `https://liquidglass.onemorethink.dev/` (WebGL2 Liquid Glass para React 19 + Tailwind 4, vía registro `shadcn`)
- `https://getdesign.md/` (referencias de `DESIGN.md`: Spotify, Raycast, Stripe, Apple, Linear)
- `https://styles.refero.design/` (referencias visuales reales: `dark + vibrant`, `gradient`, `glass`, `music/media`)
- `https://rareui.com` (piezas puntuales vía registro `shadcn`; registrar cada uso en `THIRD_PARTY_LICENSES.md`)

---

## 2. Temas y tokens (`src/app/globals.css`)

Soporta **Dark mode** (por defecto, protagonista) y **Light mode** (toggle persistido sin flash inicial).

| Token | Dark mode | Light mode | Uso |
| --- | --- | --- | --- |
| `--background` | `#09090b` | `#f8f8fa` | Lienzo principal |
| `--card` | `#121216` | `#ffffff` | Superficies sólidas |
| `--foreground` | `#f4f4f7` | `#0d0d12` | Texto principal |
| `--muted-foreground` | `#9b9baa` | `#5a5a68` | Texto secundario y metadatos |
| `--border` | `rgba(255,255,255,0.09)` | `rgba(13,13,18,0.10)` | Bordes hairline `1px` |
| `--glass-bg` | `rgba(18,18,24,0.62)` | `rgba(255,255,255,0.68)` | Fondo de superficies glass |
| `--glass-border` | `rgba(255,255,255,0.14)` | `rgba(13,13,18,0.12)` | Borde refractivo glass |
| `--felt-blue` | `#2f80ff` | `#0066ff` | Acento espectro Wrapped |
| `--felt-coral` | `#ff3b5c` | `#e5384f` | Acento espectro Wrapped |
| `--felt-green` | `#1ed760` | `#149e47` | Acento espectro Wrapped / estado activo |
| `--felt-amber` | `#ffd23f` | `#c97a00` | Acento espectro Wrapped (calibrado en light) |
| `--felt-orange` | `#ff6b2c` | `#e05319` | Acento espectro Wrapped |

**Regla de oro del color:** en reposo la pantalla respira limpia; la paleta Wrapped aparece en líneas finas, halos detrás de portadas y se **enciende con energía** al enfocar el input, interactuar con el stack de portadas y sobre todo al pulsar **Generate**. En Light mode todos los textos y controles deben mantener contraste WCAG AA (mínimo `4.5:1`).

---

## 3. Tipografía y ritmo

- **Sans:** `Geist` (`--font-geist-sans`) para titulares editoriales, interfaz y lista de canciones.
- **Mono:** `Geist Mono` (`--font-geist-mono`) para duraciones (`03:42`), contadores, badges técnicos y etiquetas cortas.
- Números de duración y progreso siempre con `tabular-nums`.

---

## 4. Arquitectura de experiencia (v1.0.0)

### 4.1 Landing inmersiva
- **Hero (split):**
  - **Izquierda:** bienvenida editorial limpia, breve descripción de valor, compositor en superficie **Liquid Glass** (input + `GlassActionButton` de generar) y 3–4 chips de ejemplo clickeables que precargan un prompt.
  - **Derecha:** **pila interactiva de portadas cuadradas** apiladas una encima de otra. El usuario puede pasarlas una a una (click o drag/swipe) y la portada superior viaja animadamente al final de la cola con física de resorte y profundidad 3D; un halo cromático sutil detrás reacciona a la portada activa.
- **Scroll inferior (orientado al usuario, no técnico):**
  - 3 bloques claros que se revelan al bajar explicando qué hace FeltList (describir un momento o tiempo, canciones reales con previews de 30 s, filtro limpio y balance de descubrimiento).
  - Cierre sobrio con sección del desarrollador (`sebastianmlz`, links a portfolio y GitHub).

### 4.2 Estado "Generating"
- Al disparar `POST /playlists/generate`:
  - El botón de generar funde su flecha/gota en estado de carga (`GlassActionButton`).
  - Se activan líneas/ondas fluidas con los colores Wrapped (azul, verde, amarillo, naranja, coral) rodeando el compositor.
  - Rotan micro-mensajes humanos (*"Reading your mood…"*, *"Matching real tracks…"*, *"Fitting duration & balance…"*).

### 4.3 Modal Glass de la playlist generada
- Al recibir `200 OK`, aparece animadamente un **modal amplio en Liquid Glass** (`max-w-4xl` en desktop, casi pantalla completa en mobile, scroll interno suave, cierra con `Esc` o backdrop):
  - **Cabecera:** collage `2×2` con `coverCollageUrls`, título, `moodSummary`, chips de `constraintsApplied` (duración, cantidad, Clean) y aviso claro si `fulfillment.status === "partial"`.
  - **Tracklist:** portada cuadrada, título, artista, álbum, duración (`tabular-nums`), badge `E` si `explicit`, línea breve con `reason`, botón play/pause de **preview de 30 s** y enlace `externalUrl`. Si `previewUrl === null`, se muestra marcado sin preview + enlace externo.
  - **Mini-reproductor fijo en el borde inferior del modal:** suena 1 preview a la vez con barra de progreso de 30 s, volumen/mute y siguiente preview disponible. Al cerrar el modal el audio se detiene limpiamente.
  - **Reapertura sin gastar cuota:** si el usuario cierra el modal, la última playlist queda en memoria de sesión con un botón discreto (*"Open last playlist"*) para reabrirla sin volver a llamar a la API.
  - **Atribución visible:** crédito a Deezer y *"provided courtesy of iTunes"* cuando `attribution.providers` incluye `itunes`.

---

## 5. Idioma, accesibilidad y resiliencia

- **i18n:** Inglés (`en`) por defecto con selector instantáneo a Español (`es`).
- **Movimiento reducido:** respetar `prefers-reduced-motion: reduce` (desactivar ondas continuas y tilt 3D, mantener transiciones discretas).
- **Fallback de Glass:** si WebGL2 no está disponible o falla el contexto gráfico, degradar limpiamente a `backdrop-filter: blur()` + `--glass-bg` y `--glass-border` sin romper layout ni interacción.
- **Audio ToS:** streaming directo de previews de 30 s únicamente; nunca descargar ni cachear audio.
