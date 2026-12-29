# Tasks — 004-liquid-glass-primitives

- Issue: #4
- Rama: feat/004-liquid-glass-primitives

## Tareas

- [x] **T1 — Add WebGL2 / reduced-motion capability detection and base `GlassSurface`**
  - `cubre:` CA-1, CA-2, CA-3, CA-5
  - `archivos:` `src/lib/glass/capabilities.ts`, `src/lib/glass/index.ts`, `src/components/ui/glass-surface.tsx`, `src/lib/glass/capabilities.test.ts`, `src/components/ui/glass-surface.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: implementa la detección cliente-segura de WebGL2 y `prefers-reduced-motion` vía `useSyncExternalStore` (sin mismatches de hidratación ni `setState` en `useEffect`) y el primitivo base `GlassSurface` con capa WebGL2 decorativa (`aria-hidden="true"`) + degradación limpia a CSS `backdrop-filter` (`--glass-bg`, `--glass-border` con `!`, `--glass-shadow`) ante ausencia de WebGL2, `prefers-reduced-motion` o `webglcontextlost`, junto con pruebas unitarias offline para ambas rutas.

- [x] **T2 — Implement focalized `GlassCard`, `GlassButton` and `GlassActionButton` primitives**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/ui/glass-card.tsx`, `src/components/ui/glass-button.tsx`, `src/components/ui/glass-controls.test.tsx`
  - `complejidad:` media
  - Qué cambia y por qué: construye `GlassCard` (para compositor `#9` y modal `#13`), `GlassButton` (controles focalizados `#5`/`#13`) y `GlassActionButton` (CTA principal Generate con estado `loading` / `aria-busy` que bloquea clicks duplicados), heredando soporte Dark/Light y degradación WebGL2 → CSS fallback, con pruebas unitarias de accesibilidad y ambas rutas de renderizado.

- [ ] **T3 — Implement accessible `GlassTabs`, public glass exports and license notice**
  - `cubre:` CA-1, CA-2, CA-3, CA-4, CA-5
  - `archivos:` `src/components/ui/glass-tabs.tsx`, `src/components/ui/glass-tabs.test.tsx`, `src/components/ui/glass.ts`, `THIRD_PARTY_LICENSES.md`
  - `complejidad:` baja
  - Qué cambia y por qué: implementa `GlassTabs` como control segmentado focalizado con roles `tablist`/`tab`, `aria-selected`, navegación por teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`) y soporte de opciones deshabilitadas sobre superficie Glass/fallback; expone el barrel público `src/components/ui/glass.ts` y verifica/actualiza `THIRD_PARTY_LICENSES.md` con la atribución exacta de Liquid Glass.
