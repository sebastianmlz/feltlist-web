# Requirements — 001-theme-system

## Objetivo

Establecer la base del sistema de temas de FeltList para que la aplicación abra en **Dark mode por defecto** y permita cambiar a **Light mode** de forma inmediata, accesible y persistida en `localStorage`, sin flash visual del tema incorrecto al recargar la página.

## Alcance

- **Incluye:**
  - Gestión de estado de tema (`"dark"` por defecto y `"light"`) mediante `ThemeProvider` y hook `useTheme` en `src/lib/theme/`.
  - Persistencia en `localStorage` bajo clave estable (`feltlist-theme`) y script inline anti-flash en `RootLayout` ejecutado antes del primer paint para sincronizar la clase `.dark` y `color-scheme` en `<html>`.
  - Sincronización entre pestañas mediante el evento `storage` de `window`.
  - Control reutilizable `ThemeToggle` en `src/components/ui/theme-toggle.tsx` respetando los tokens de `DESIGN.md` y `src/app/globals.css`, accesible por teclado y con estado/etiquetas ARIA claras.
  - Montaje de `ThemeProvider` y script anti-flash en `src/app/layout.tsx`, más montaje temporal y limpio de `ThemeToggle` en `src/app/page.tsx` para permitir verificación E2E hasta que la feature `#5` (`005-top-navigation-bar`) incorpore la barra superior definitiva.
- **No incluye (para después):**
  - Detección automática o tercer modo `"system"` (el producto define Dark como valor inicial explícito).
  - Diccionarios `en`/`es` ni `LanguageToggle` (Issue `#2`, `002-i18n-system`).
  - Primitivos WebGL2 Liquid Glass (Issue `#4`, `004-liquid-glass-primitives`); `ThemeToggle` usa únicamente tokens CSS existentes en `globals.css`.
  - Barra de navegación superior completa (Issue `#5`, `005-top-navigation-bar`).
  - Integración con `feltlist-agent` ni atribución de proveedores de audio (no aplica a esta feature).

## Criterios de aceptación

- **CA-1 (Dark por defecto):** Dado que el usuario visita la aplicación sin preferencia guardada en `localStorage`, cuando carga la página, entonces el tema activo es `"dark"`, `document.documentElement` tiene la clase `dark` y `color-scheme: dark`, y `useTheme()` expone `theme === "dark"`.
- **CA-2 (Cambio inmediato y persistencia):** Dado que la aplicación está cargada en Dark mode, cuando el usuario activa `ThemeToggle` (o llama a `setTheme("light")` / `toggleTheme()`), entonces la interfaz cambia inmediatamente a Light mode (`html` pierde la clase `dark` y `color-scheme` pasa a `light`) y `"light"` se guarda en `localStorage`.
- **CA-3 (Accesibilidad y teclado):** Dado `ThemeToggle` renderizado en pantalla, cuando el usuario navega con teclado (`Tab`) y lo activa con `Enter` o `Space`, entonces el tema alterna correctamente y el botón mantiene un nombre accesible claro (`aria-label`) y estado ARIA coherente (`aria-pressed`) reflejando si Dark mode está activo.
- **CA-4 (Sin flash al recargar):** Dado que el usuario guardó `"light"` en `localStorage`, cuando recarga la página, entonces el script inline aplica el estado Light (`html` sin clase `dark`) antes del primer paint y tras la hidratación la aplicación permanece en Light mode sin parpadeo ni advertencias de hidratación.
- **CA-5 (Preparado para i18n y movimiento reducido):** Dado `ThemeToggle`, cuando se omiten etiquetas personalizadas usa texto accesible en inglés por defecto, cuando se pasan etiquetas mediante props las respeta (para `#2`), y cualquier transición visual respeta `prefers-reduced-motion: reduce`.

## Casos límite y errores

- **`localStorage` bloqueado o no disponible (`SecurityError` / modo privado restringido):** tanto el script anti-flash como `ThemeProvider` atrapan cualquier excepción de almacenamiento, operan en memoria con `"dark"` por defecto y permiten alternar el tema durante la sesión sin romper el renderizado.
- **Valor corrupto o inesperado en `localStorage`** (p. ej. `"sepia"`, `""`, JSON inválido): se ignora de forma segura y se hace fallback a `"dark"`.
- **Uso de `useTheme()` fuera de `ThemeProvider`:** lanza un error explícito y descriptivo (`"useTheme must be used within a ThemeProvider"`) para detectar errores de cableado en desarrollo y tests.
- **Sincronización multi-pestaña:** si otra pestaña cambia la clave `feltlist-theme` en `localStorage` a un valor válido (`"dark"` o `"light"`), la pestaña activa actualiza el estado y la clase `.dark` en `<html>`; valores inválidos o claves ajenas se ignoran.
- **Hidratación SSR en Next.js 16 (`cacheComponents: true`):** el script anti-flash es determinista y estático (sin APIs dinámicas de servidor); `<html>` conserva `suppressHydrationWarning` y el proveedor no dispara mismatches ni warnings de React 19 / ESLint (`react-hooks/set-state-in-effect`).
