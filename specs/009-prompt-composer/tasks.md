# Tasks — 009-prompt-composer

- Issue: #9
- Rama: feat/009-prompt-composer

## Tareas

- [x] **T1 — Add `composer` i18n keys, Unicode prompt validation, and example prompts catalog**
  - `cubre:` CA-1, CA-2, CA-4
  - `archivos:` `src/lib/i18n/dictionaries.ts`, `src/lib/i18n/locale.test.ts`, `src/components/playlist/prompt-validation.ts`, `src/components/playlist/prompt-validation.test.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: añade el namespace `composer` completo en `en` y `es` (etiquetas, contador, mensajes de validación, 4 chips de ejemplo y resumen de resultado) en `src/lib/i18n/dictionaries.ts`; actualiza `EXPECTED_KEYS` y pruebas de interpolación en `src/lib/i18n/locale.test.ts`; crea `src/components/playlist/prompt-validation.ts` con `PROMPT_MIN_LENGTH`, `PROMPT_MAX_LENGTH`, `countUnicodeCodePoints`, `validatePrompt` y `EXAMPLE_PROMPTS` cubiertos por pruebas unitarias.

- [x] **T2 — Build `PlaylistProvider` and `usePlaylist` hook wired to typed API client**
  - `cubre:` CA-3, CA-5
  - `archivos:` `src/components/playlist/playlist-provider.tsx`, `src/components/playlist/playlist-provider.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa el proveedor y hook cliente `PlaylistProvider` / `usePlaylist()` conectado a `apiClient.generatePlaylist` (con `client` inyectable para pruebas offline), exponiendo `status`, `playlist`, `lastPrompt`, `error`, `generate`, `cancel` y `clearError`; valida longitud Unicode antes de llamar a la API, bloquea envíos duplicados en vuelo y maneja `AbortController` sin fugas ni estados obsoletos.

- [x] **T3 — Build Liquid Glass `PromptComposer` with length guidance and example chips**
  - `cubre:` CA-1, CA-2, CA-3, CA-4
  - `archivos:` `src/components/playlist/prompt-composer.tsx`, `src/components/playlist/prompt-composer.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: crea `PromptComposer` sobre `GlassCard` y `GlassActionButton` con `<textarea>` accesible (sin `maxLength` HTML), contador Unicode `tabular-nums`, guía inline para `< 3` y `> 1000` puntos de código, 4 chips clickeables en `en`/`es` que rellenan y enfocan el campo sin auto-enviar, envío por teclado (`Enter` sin `Shift` y `Ctrl`/`Cmd+Enter`), anuncio accesible del resultado (`role="status"`) y respaldo seguro ante error preservando el prompt, con pruebas basadas en comportamiento y roles ARIA.

- [x] **T4 — Mount `PlaylistProvider` and `PromptComposer` in `HomePage` and add offline E2E coverage**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/app/page.tsx`, `e2e/hero.spec.ts`, `e2e/prompt-composer.spec.ts`
  - `complejidad:` baja
  - Qué cambia y por qué: envuelve el contenido de `HomePage` en `<PlaylistProvider>` y monta `<PromptComposer />` en el slot `composer` de `<HeroSection />`; retira en `e2e/hero.spec.ts` la verificación obsoleta de placeholder sin controles sobre `composerRegion` conservando todos los checks above-the-fold (`1280×800`) y mobile; añade `e2e/prompt-composer.spec.ts` 100% offline con `page.route` verificando chips, validación Unicode sin llamadas de red, envío válido, Dark/Light, `en`/`es` y `reducedMotion: "reduce"`.
