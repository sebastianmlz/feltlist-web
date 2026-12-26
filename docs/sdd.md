# Flujo SDD multi-provider (Antigravity + Codex vía Orca)

## Principio clave

Cada feature arranca con una spec escrita y aprobada; el código viene después y se mide contra ella. En `feltlist-web`, **el Orquestador es el único punto de entrada** (`.agents/skills/flujo-sdd/SKILL.md`), corriendo sobre **Antigravity (`agy`) + Codex** vía Orca.

Para sacar el máximo provecho de **GPT-6.3 Astra** en frontend:
- **El Planificador (`Neon`) define el qué y las restricciones** (flujos, contratos OpenAPI, estados obligatorios, accesibilidad, `en`/`es`, Dark/Light y criterios `CA-n`), **nunca** el layout rígido ni la posición de botones.
- **El Tester (`Helium`) prueba comportamiento y roles ARIA**, sin acoplar assertions a clases CSS ni estructura DOM frágil.
- **El Implementador (`Astra 6.3`) tiene autonomía creativa total** guiado por `DESIGN.md`, **`impeccable`**, `modern-web-guidance` y las fuentes de diseño.

## El equipo y matriz de modelos

| Rol | Provider (vía Orca) | Modelo y esfuerzo | Escalamiento / Fallback | Responsabilidad |
| --- | --- | --- | --- | --- |
| **Orquestador + Task Workers** | Antigravity | **Helium Medium** | `Neon Low` | Coordina flujo, ramas, checks, commits y PRs; nunca escribe código ni tests |
| **Planificador** | Antigravity | **Neon Medium** | `Neon High` en specs grandes | Convierte issue en `requirements.md`, `design.md`, `tasks.md`, `metricas.md` sin microgestionar UI |
| **Tester** | Antigravity | **Helium High** | `Neon Medium` en E2E complejos | Escribe tests en rojo (Vitest / Playwright) basados en comportamiento y ARIA |
| **Implementador** | Codex | **GPT-6.3 Astra Medium** | 1er rechazo: `Astra High` · 2do: Antigravity `Neon High` | Diseña, implementa y pule la UI con autonomía creativa dentro de `DESIGN.md` |
| **Evaluador** | Antigravity | **Neon Medium** | — | Revisa diff + UX/accesibilidad contra spec, `DESIGN.md` y guías web; guarda aprendizajes en Engram |
| **Auditor (solo lectura)** | Antigravity | **Sonnet 5.5 Low** (default) | `Medium` en features críticas · Fallback: `Neon High` | 1 auditoría independiente al final de la rama |

## Skills y MCPs

| Herramienta | Planificador | Tester | Implementador (Astra) | Evaluador | Auditor |
| --- | :-: | :-: | :-: | :-: | :-: |
| Skill `grilling` | ✓ | | | | |
| Skill `impeccable` | | | ✓ | ✓ (critique/audit) | |
| Skill `modern-web-guidance` | | | ✓ | ✓ | |
| Skill `web-design-guidelines` | | | | ✓ | ✓ |
| Skill `systematic-debugging` | | | ✓ | | |
| MCP **Context7** (Next 16, React 19, Tailwind 4, Base UI, Motion, Playwright) | ✓ | | ✓ | | ✓ |
| MCP **Engram** | Lectura | | | Lectura + `mem_save` | |

## Fronteras mecánicas (`.agents/hooks/reglas.mjs`)

El hook `PreToolUse` garantiza automáticamente:
- Bloqueo total de archivos secretos de entorno (permite `.env.example`) para todos los roles.
- **Planificador:** solo escribe dentro de `specs/`; Engram en solo lectura.
- **Tester:** solo escribe `*.test.ts(x)` y `e2e/**`; sin MCPs ni `git commit/push`.
- **Implementador:** bloqueado de modificar `*.test.ts(x)` y `e2e/**`; sin `git commit/push`.
- **Evaluador y Auditor:** solo lectura de archivos; comandos restringidos.
