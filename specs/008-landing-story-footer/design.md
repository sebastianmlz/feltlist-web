# Design — 008-landing-story-footer

## Decisiones de diseño

- **Separación limpia entre secciones editoriales (`HomePage`) y footer global (`RootLayout`):**
  - `ProductStory` (`src/components/landing/product-story.tsx`, `"use client"`) se monta dentro de `<main className="flex-1">` en `src/app/page.tsx`, inmediatamente debajo de `<HeroSection stage={<CoverDeck />} />`. Esto preserva intacto el layout above-the-fold del Hero verificado por `e2e/hero.spec.ts` (`1280×800`).
  - `DeveloperFooter` (`src/components/landing/developer-footer.tsx`, `"use client"`) se monta en `src/app/layout.tsx` como hermano posterior a `{children}` (misma simetría que `<TopNav />` antes de `{children}`), dentro de `<LanguageProvider>`. Al estar fuera de `<main>`, el elemento `<footer>` conserva siempre su rol ARIA implícito `contentinfo` y permanece anclado al pie gracias a `flex min-h-dvh flex-col` en `<body>` y `flex-1` en `<main>`.
- **Datos estructurados y sin duplicación (`product-story-data.ts`):**
  - Centraliza `PRODUCT_STORY_ITEMS` (exactamente 3 ítems inmutables con `id`, `step`, `accent` del espectro Wrapped y claves tipadas `titleKey`/`bodyKey` sobre `TranslationKey`) y `DEVELOPER_LINKS` (`portfolio` y `github` con URLs exactas y claves i18n de etiqueta y `aria-label`), más `DEVELOPER_HANDLE = "sebastianmlz"`.
  - Facilita pruebas unitarias deterministas de integridad de datos, ausencia de jerga técnica y contratos de URLs sin acoplarse a estructura DOM.
- **Scroll-reveal con `motion/react` y fallback SSR-safe de movimiento reducido:**
  - En `ProductStory`, cada bloque editorial usa `motion` desde `"motion/react"` con `whileInView` y `viewport={{ once: true, amount: "some" }}` para que la revelación ocurra una sola vez al entrar en pantalla y nunca quede bloqueada en viewports móviles estrechos.
  - Detectar `prefers-reduced-motion: reduce` con el mismo patrón SSR-safe basado en `useSyncExternalStore` ya validado en `CoverDeck` y `src/lib/glass/capabilities.ts` (snapshot de servidor `false`, suscripción a `window.matchMedia("(prefers-reduced-motion: reduce)")` con guarda para `addEventListener`/`addListener`).
  - Cuando `prefers-reduced-motion: reduce` está activo, exponer `data-reduced-motion="true"` en la raíz de `ProductStory`, usar `initial={false}` y transiciones instantáneas (`{ duration: 0 }`) sin desplazamientos verticales ni escalas, garantizando visibilidad inmediata. Cuando no está activo, exponer `data-reduced-motion="false"`.
- **Semántica HTML y accesibilidad:**
  - `ProductStory` renderiza un `<section aria-labelledby={headingId}>` (usando `useId()` de React 19) con:
    - Eyebrow editorial como `<p>` (nunca un heading).
    - Encabezado de sección `<h2 id={headingId}>` (nunca `<h1>`).
    - Lista ordenada (`<ol>`) o colección de 3 `<article>` (cada uno con `<h3>` para el título y `<p>` para la descripción), sin controles interactivos (`button`, `link`, `textbox`, etc.) y con cualquier elemento decorativo (iconos, números decorativos, trazos de acento Wrapped) marcado con `aria-hidden="true"`.
  - `DeveloperFooter` renderiza un `<footer>` semántico (`aria-label={messages.footer.ariaLabel}`) con:
    - Texto de autoría usando `t("footer.craftedBy", { author: DEVELOPER_HANDLE })`.
    - Dos enlaces externos (`<a href={...} target="_blank" rel="noopener noreferrer" aria-label={...}>`) para Portfolio y GitHub, con foco visible (`focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring`) y área táctil cómoda en mobile.
    - Sin `<h1>`, sin controles duplicados de tema o idioma y sin Liquid Glass WebGL2.
- **Contexto heredado de Engram y features `001`–`007` (para el Implementador):**
  - **Tailwind v4 unlayered `border-color`:** `src/app/globals.css` declara `* { border-color: var(--border); }` fuera de `@layer base`, por lo que sobreescribe clases utility de color de borde de Tailwind v4. Si un divisor, tarjeta o acento usa un borde distinto a `--border`, aplicar el modificador `!` (p. ej. `border-felt-blue/30!`).
  - **React 19 + Next.js 16 (`cacheComponents: true`) + ESLint 10:** `eslint-config-next` aplica `react-hooks/set-state-in-effect`. No usar `setState` dentro de `useEffect` ni lecturas condicionales de `window` durante el render; usar `useI18n()` y `useSyncExternalStore`.
  - **Liquid Glass focalizado (`DESIGN.md`):** ni `ProductStory` ni `DeveloperFooter` deben montar instancias WebGL2 (`GlassSurface`); usar superficies sólidas/limpias con tokens de `globals.css` (`--background`, `--card`, `--foreground`, `--muted-foreground`, `--border` y acentos sutiles `--felt-*`).
  - **Paridad estricta en `locale.test.ts`:** `src/lib/i18n/locale.test.ts` valida todas las claves hoja de `dictionaries.ts` contra `EXPECTED_KEYS` (ya soporta claves anidadas de 3 segmentos). Toda clave nueva bajo `story.*` y `footer.*` debe añadirse en `en`, `es` y `EXPECTED_KEYS`.
  - **Atribución legal:** no se consumen datos de Deezer ni iTunes en esta feature. Si el Implementador incorpora alguna pieza puntual de RareUI, registrarla en `THIRD_PARTY_LICENSES.md`.
- **Libertad creativa para el Implementador (Astra 6.3 + `impeccable`):**
  - Esta spec fija únicamente contratos TypeScript, copy bilingüe base libre de jerga técnica, URLs exactas del footer, restricciones de accesibilidad/landmarks, carácter puramente editorial de las 3 secciones y fallback `prefers-reduced-motion`.
  - Quedan a criterio creativo del Implementador la composición visual de los 3 bloques (grid editorial, ritmo vertical, numeración `tabular-nums`, iconografía o micro-ilustraciones vectoriales con acentos Wrapped en Dark y Light mode), la curva de entrada `whileInView`, el tratamiento visual del borde superior del footer y el refinamiento tipográfico dentro de `DESIGN.md`.

## Contratos e interfaces

- **Módulos / archivos:**
  - `src/lib/i18n/dictionaries.ts` — añade los namespaces `story` y `footer` en `en` y `es`.
  - `src/lib/i18n/locale.test.ts` — añade las claves `story.*` y `footer.*` a `EXPECTED_KEYS` y verifica paridad, interpolación de `footer.craftedBy` y ausencia de jerga técnica.
  - `src/components/landing/product-story-data.ts` — tipos, constantes `PRODUCT_STORY_ITEMS` (3 ítems), `DEVELOPER_HANDLE` y `DEVELOPER_LINKS` (Portfolio y GitHub).
  - `src/components/landing/product-story-data.test.ts` — pruebas unitarias de integridad de datos, URLs seguras y ausencia de jerga técnica.
  - `src/components/landing/product-story.tsx` — componente cliente `"use client"` `ProductStory`.
  - `src/components/landing/product-story.test.tsx` — pruebas unitarias de las 3 secciones, semántica ARIA, i18n `en`/`es` y `prefers-reduced-motion`.
  - `src/components/landing/developer-footer.tsx` — componente cliente `"use client"` `DeveloperFooter`.
  - `src/components/landing/developer-footer.test.tsx` — pruebas unitarias del landmark `contentinfo`, crédito a `sebastianmlz`, enlaces accesibles/seguros e i18n `en`/`es`.
  - `src/app/page.tsx` — añade `className="flex-1"` a `<main>` y monta `<ProductStory />` debajo de `<HeroSection stage={<CoverDeck />} />`.
  - `src/app/layout.tsx` — monta `<DeveloperFooter />` después de `{children}` dentro de `<LanguageProvider>`.
  - `e2e/landing-story-footer.spec.ts` — nueva suite E2E offline en Playwright.

- **Claves i18n nuevas (`src/lib/i18n/dictionaries.ts`):**

```ts
// Añadido en `en`:
story: {
  eyebrow: "How it works",
  heading: "Made for the way you actually listen",
  items: {
    moodTimeTitle: "Describe the moment, not a formula",
    moodTimeBody:
      "Write how you feel, what you are doing, or how much time you have — from a 25-minute evening walk to a late-night focus session.",
    verifiedPreviewsTitle: "Real songs you can hear right away",
    verifiedPreviewsBody:
      "Every track is matched to a real catalog so you never hit dead links, with instant 30-second previews to check the vibe before saving.",
    cleanDiscoveryTitle: "Clean when you need it, fresh when you want it",
    cleanDiscoveryBody:
      "Ask for a clean playlist for work or family, and get a natural balance between familiar favorites and new songs worth keeping.",
  },
},
footer: {
  ariaLabel: "Developer information",
  craftedBy: "Crafted by {author}",
  portfolioLabel: "Portfolio",
  portfolioAriaLabel: "Visit sebastianmlz portfolio (opens in a new tab)",
  githubLabel: "GitHub",
  githubAriaLabel: "Visit sebastianmlz on GitHub (opens in a new tab)",
}

// Añadido en `es`:
story: {
  eyebrow: "Cómo funciona",
  heading: "Pensado para cómo escuchas música de verdad",
  items: {
    moodTimeTitle: "Describe el momento, sin fórmulas",
    moodTimeBody:
      "Escribe cómo te sientes, qué estás haciendo o cuánto tiempo tienes: desde una caminata de 25 minutos hasta una noche de concentración.",
    verifiedPreviewsTitle: "Canciones reales que puedes escuchar al instante",
    verifiedPreviewsBody:
      "Cada canción corresponde a un catálogo real para evitar enlaces rotos, con avances de 30 segundos para comprobar el ambiente al momento.",
    cleanDiscoveryTitle: "Limpia cuando lo necesitas, fresca cuando buscas algo nuevo",
    cleanDiscoveryBody:
      "Pide una playlist sin letras explícitas para el trabajo o en familia, con un balance natural entre canciones familiares y hallazgos nuevos.",
  },
},
footer: {
  ariaLabel: "Información del desarrollador",
  craftedBy: "Creado por {author}",
  portfolioLabel: "Portafolio",
  portfolioAriaLabel: "Visitar el portafolio de sebastianmlz (se abre en una nueva pestaña)",
  githubLabel: "GitHub",
  githubAriaLabel: "Visitar a sebastianmlz en GitHub (se abre en una nueva pestaña)",
}
```

- **Firmas exportadas:**

```ts
// src/components/landing/product-story-data.ts
import type { TranslationKey } from "@/lib/i18n";

export type StoryAccent = "blue" | "green" | "coral";

export interface ProductStoryItem {
  readonly id: "mood-time" | "verified-previews" | "clean-discovery";
  readonly step: "01" | "02" | "03";
  readonly accent: StoryAccent;
  readonly titleKey: TranslationKey;
  readonly bodyKey: TranslationKey;
}

export interface DeveloperLinkItem {
  readonly id: "portfolio" | "github";
  readonly href: string;
  readonly labelKey: TranslationKey;
  readonly ariaLabelKey: TranslationKey;
}

export const DEVELOPER_HANDLE = "sebastianmlz";

export const PRODUCT_STORY_ITEMS: readonly ProductStoryItem[];

export const DEVELOPER_LINKS: readonly DeveloperLinkItem[];
```

```tsx
// src/components/landing/product-story.tsx
export interface ProductStoryProps {
  className?: string;
}

export function ProductStory(props?: ProductStoryProps): React.JSX.Element;
```

```tsx
// src/components/landing/developer-footer.tsx
export interface DeveloperFooterProps {
  className?: string;
}

export function DeveloperFooter(props?: DeveloperFooterProps): React.JSX.Element;
```

- **Estados obligatorios:**
  - **Movimiento (`normal` / `reduced`):** `ProductStory` expone `data-reduced-motion="false"` en modo normal (con scroll-reveal `once: true, amount: "some"`) y `data-reduced-motion="true"` cuando `prefers-reduced-motion: reduce` está activo (contenido visible de inmediato sin animaciones de desplazamiento).
  - **Idioma (`en` / `es`):** inicia en `en`; al cambiar a `es` actualiza inmediatamente el eyebrow, `<h2>`, los tres bloques `<h3>`/`<p>`, el texto de autoría del footer y las etiquetas/`aria-label` de los enlaces externos.
  - **Tema (`dark` / `light`):** responde automáticamente a los tokens de `src/app/globals.css` manteniendo legibilidad y contraste WCAG AA en ambos temas.
  - **No aplican** en esta feature los estados de red/audio (`loading`, `empty`, `partial`, `error`, `playing`) ni contratos de `openapi/openapi.json`.

## Pruebas

- **Unitarios (`src/**/*.test.{ts,tsx}` — Vitest + Testing Library en `jsdom`, 100% offline):**
  - `src/lib/i18n/locale.test.ts`:
    - **CA-1 / CA-2 / CA-5:** incluye todas las claves nuevas `story.*` y `footer.*` en `EXPECTED_KEYS`, verifica paridad no vacía `en`/`es`, interpolación de `footer.craftedBy` con `{ author: "sebastianmlz" }` y ausencia de jerga técnica en `story.*`.
  - `src/components/landing/product-story-data.test.ts`:
    - **CA-1 / CA-2:** verifica que `PRODUCT_STORY_ITEMS` contiene exactamente 3 ítems con `id` y `step` (`01`, `02`, `03`) únicos, acentos válidos y claves traducibles no vacías en `en`/`es` libres de jerga técnica interna; verifica que `DEVELOPER_HANDLE` es `"sebastianmlz"` y `DEVELOPER_LINKS` expone exactamente las dos URLs HTTPS esperadas (`https://sebastianmlz.github.io/portfolio/` y `https://github.com/sebastianmlz`).
  - `src/components/landing/product-story.test.tsx`:
    - **CA-1 / CA-4:** renderiza un `<section>` accesible nombrado por su `<h2>` (`aria-labelledby`), exactamente 3 encabezados `<h3>` con sus descripciones correspondientes, ningún `<h1>` y cero controles interactivos (`button`, `link`, `textbox`) dentro de la sección.
    - **CA-1:** al cambiar el idioma de `en` a `es` vía `LanguageProvider`, actualiza inmediatamente eyebrow, `<h2>` y los 3 bloques sin dejar textos residuales en inglés.
    - **CA-3:** con `window.matchMedia("(prefers-reduced-motion: reduce)")` devolviendo `matches: true`, expone `data-reduced-motion="true"` y mantiene los 3 bloques visibles; con `matches: false`, expone `data-reduced-motion="false"`.
  - `src/components/landing/developer-footer.test.tsx`:
    - **CA-2 / CA-4:** renderiza un landmark `contentinfo` (`<footer>`) con `aria-label` localizado, muestra el crédito a `sebastianmlz`, expone exactamente 2 enlaces (`Portfolio` y `GitHub`) con `href` exacto, `target="_blank"`, `rel="noopener noreferrer"` y nombres accesibles en `en`, sin añadir ningún `<h1>`.
    - **CA-2:** al cambiar el idioma a `es` vía `LanguageProvider`, actualiza inmediatamente el crédito (`Creado por sebastianmlz`), el `aria-label` del footer y las etiquetas/`aria-label` de ambos enlaces.
- **E2E (`e2e/**/*.spec.ts` — Playwright, 100% offline):**
  - `e2e/landing-story-footer.spec.ts`:
    - **CA-1 / CA-4:** en `/` (desktop `1280×800` y mobile `375×812`, `320×568`), hace scroll hasta `ProductStory`, verifica la visibilidad de los 3 bloques editoriales con sus `<h3>` y descripciones sin jerga técnica y sin controles interactivos dentro de la sección, mantiene exactamente un único `<h1>` en toda la página y cero overflow horizontal (`scrollWidth <= clientWidth`) en Dark mode y Light mode.
    - **CA-1 / CA-2:** cambia `EN` → `ES` → `EN` desde `TopNav` sin recarga y confirma que tanto `ProductStory` como `DeveloperFooter` actualizan inmediatamente todos sus textos y nombres accesibles sin textos huérfanos del idioma anterior.
    - **CA-2:** verifica un único landmark `contentinfo` (`<footer>`) fuera de `<main>`, el crédito a `sebastianmlz`, la alcanzabilidad por teclado (`Tab`) de los enlaces Portfolio (`https://sebastianmlz.github.io/portfolio/`) y GitHub (`https://github.com/sebastianmlz`), sus atributos `target="_blank"` y `rel="noopener noreferrer"`, y que no haya solapamientos en desktop ni mobile (Dark y Light).
    - **CA-3:** bajo `page.emulateMedia({ reducedMotion: "reduce" })`, verifica `data-reduced-motion="true"`, visibilidad inmediata de las 3 secciones y del footer, y cero errores de consola o warnings de hidratación.
  - **Regresión (`CA-5`):** `e2e/hero.spec.ts`, `e2e/cover-deck.spec.ts`, `e2e/header.spec.ts`, `e2e/i18n.spec.ts` y `e2e/theme.spec.ts` pasan en verde sin modificaciones.
- **Mocks / Fakes:**
  - En unitarios: mockear `window.matchMedia` para simular `prefers-reduced-motion: reduce` y `vi.restoreAllMocks()` en `afterEach`.
  - Sin llamadas de red ni mocks de API; 100% offline.
