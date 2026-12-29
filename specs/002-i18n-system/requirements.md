# Requirements — 002-i18n-system

## Objetivo

Proveer una capa de internacionalización ligera y tipada para FeltList de modo que la interfaz abra en **inglés (`en`) por defecto** y permita cambiar de forma instantánea a **español (`es`)** (y de vuelta) sin recargar la página, sincronizando `html[lang]` y persistiendo la elección en `localStorage`.

## Alcance

- **Incluye:**
  - Diccionarios tipados `en` y `es` en `src/lib/i18n/` con seguridad de claves en tiempo de compilación (faltar una clave o introducir una clave inexistente en `es` o en `t(...)` falla `pnpm typecheck`) y soporte opcional de interpolación `{variable}`.
  - Gestión de estado de idioma (`"en"` por defecto y `"es"`) mediante `LanguageProvider` y hook `useI18n` en `src/lib/i18n/`.
  - Persistencia en `localStorage` bajo clave estable (`feltlist-locale`), sincronización inmediata de `document.documentElement.lang`, script inline ligero en `<head>` para aplicar `html[lang]` antes del primer paint y sincronización entre pestañas mediante el evento `storage` de `window`.
  - Control reutilizable `LanguageToggle` (`EN` / `ES`) en `src/components/ui/language-toggle.tsx` respetando los tokens de `DESIGN.md` y `src/app/globals.css`, compatible con Dark y Light mode, accesible por teclado y con roles/estados ARIA claros.
  - Montaje de `LanguageProvider` y script de inicialización de `lang` en `src/app/layout.tsx`, y conexión temporal de `LanguageToggle`, textos visibles y etiquetas localizadas de `ThemeToggle` en `src/app/page.tsx` para verificación E2E hasta que `#5` (`005-top-navigation-bar`) incorpore la barra superior definitiva.
- **No incluye (para después):**
  - Detección automática por `navigator.language` o rutas con prefijo (`/en`, `/es`): el producto define inglés (`en`) como valor inicial explícito y cambio cliente instantáneo sin recarga.
  - Copy definitivo de features futuras (compositor, modal de playlist, errores de API, secciones de scroll o atribución de proveedores); cada feature añadirá sus propias claves a los diccionarios conforme se implemente.
  - Primitivos WebGL2 Liquid Glass (Issue `#4`, `004-liquid-glass-primitives`); `LanguageToggle` usa únicamente tokens CSS existentes en `globals.css`.
  - Barra de navegación superior completa (Issue `#5`, `005-top-navigation-bar`).
  - Integración con `feltlist-agent` ni atribución de proveedores de audio (Deezer / iTunes / RareUI no aplican a esta feature).

## Criterios de aceptación

- **CA-1 (Inglés por defecto y seguridad de tipos):** Dado que el usuario visita la aplicación sin preferencia guardada en `localStorage`, cuando carga la página, entonces el idioma activo es `"en"`, `document.documentElement.lang` es `"en"`, el texto visible aparece en inglés y los diccionarios `en` y `es` mantienen paridad estricta de claves verificada en compilación (`pnpm typecheck`).
- **CA-2 (Cambio inmediato sin recarga):** Dado que la aplicación está cargada en inglés, cuando el usuario selecciona español en `LanguageToggle` (o llama a `setLocale("es")` / `toggleLocale()`), entonces los textos visibles de la interfaz y `document.documentElement.lang` cambian inmediatamente a `"es"` sin recargar la página, y lo mismo ocurre al volver a `"en"`.
- **CA-3 (Accesibilidad, teclado y compatibilidad Dark/Light):** Dado `LanguageToggle` renderizado en pantalla, cuando el usuario navega con teclado (`Tab`) y activa la opción `ES` o `EN` con `Enter` o `Space`, entonces el idioma cambia correctamente, el grupo y sus botones exponen nombres accesibles claros y estado `aria-pressed` coherente, manteniendo contraste legible en Dark y Light mode y respetando `prefers-reduced-motion: reduce`.
- **CA-4 (Persistencia al recargar y sincronización multi-pestaña):** Dado que el usuario seleccionó `"es"`, cuando recarga la página, entonces `"es"` se lee desde `localStorage`, `document.documentElement.lang` permanece en `"es"` y la interfaz muestra el copy en español sin errores de consola ni advertencias de hidratación; además, si otra pestaña modifica o limpia `feltlist-locale`, la pestaña activa sincroniza su idioma.
- **CA-5 (Integración sin regresiones con `ThemeToggle`):** Dado `HomePage` con `ThemeToggle` y `LanguageToggle` montados juntos, cuando el idioma es `"en"`, `ThemeToggle` conserva su nombre accesible en inglés (`"Dark mode"`) sin romper la suite E2E de `001-theme-system`, y cuando el idioma cambia a `"es"`, `ThemeToggle` actualiza sus etiquetas accesibles al español mediante la prop `labels`.

## Casos límite y errores

- **`localStorage` bloqueado o no disponible (`SecurityError` / modo privado restringido):** tanto el script inline como `LanguageProvider` atrapan cualquier excepción de almacenamiento, operan en memoria con `"en"` por defecto y permiten alternar entre `en` y `es` durante la sesión sin romper el renderizado.
- **Valor corrupto o inesperado en `localStorage`** (p. ej. `"fr"`, `""`, JSON inválido): se ignora de forma segura y se hace fallback a `"en"`.
- **Uso de `useI18n()` fuera de `LanguageProvider`:** lanza un error explícito y descriptivo (`"useI18n must be used within a LanguageProvider"`) para detectar errores de cableado en desarrollo y tests.
- **Evento `storage` multi-pestaña:** si otra pestaña cambia `feltlist-locale` a `"en"` o `"es"`, la pestaña activa actualiza idioma y `html[lang]`; si la clave se elimina (`newValue === null`) o se ejecuta `localStorage.clear()` (`key === null`), vuelve a `"en"`; claves ajenas o valores inválidos se ignoran.
- **Parámetros faltantes en interpolación:** si una cadena contiene `{placeholder}` y no se provee el valor correspondiente en `params`, la función `t()` no lanza excepción y conserva el placeholder de forma segura.
- **Hidratación SSR en Next.js 16 (`cacheComponents: true`):** el script de inicialización de `lang` es determinista y estático (sin APIs dinámicas de servidor); `<html>` mantiene `suppressHydrationWarning` y `LanguageProvider` no dispara mismatches ni warnings de React 19 / ESLint (`react-hooks/set-state-in-effect`).
