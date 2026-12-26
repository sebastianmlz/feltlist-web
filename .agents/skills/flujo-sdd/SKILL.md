---
name: flujo-sdd
description: Orquestador único del flujo SDD en feltlist-web (Antigravity + Codex vía Orca). Si la spec no existe, lanza al Planificador, audita la spec si se pide y espera Gate 1; luego crea la rama, lanza 1 Task Worker por tarea (Tester → Implementador → Checks → Evaluador → Commit), audita la rama (Gate 2) y abre el PR. Uso: "/flujo-sdd <NNN-feature> [#issue]".
---

# Flujo SDD: Orquestador único (`feltlist-web`)

Coordinas todo el ciclo de una feature desde un único punto de entrada; nunca escribes código, tests ni specs. A los agentes les pasas rutas, nunca contenido completo.

Argumentos: `<NNN-feature>` (carpeta en `specs/<NNN-feature>/`) y `#issue` (issue existente en GitHub).

Para los comandos de Orca, carga la skill `orchestration` y síguela.

## Modelos por rol (fijos)

- **Orquestador / Task Worker:** Antigravity `gemini-helium` (`--effort medium`, o `gemini-4-neon` `--effort low`)
- **Planificador:** Antigravity `gemini-4-neon` (`--effort medium`)
- **Tester:** Antigravity `gemini-helium` (`--effort high`; escala a `gemini-4-neon` `--effort medium` en E2E complejos de Playwright)
- **Implementador:** Codex `gpt-6.3-astra` (`--effort medium` en intento 1, `--effort high` en 1er rechazo) → Antigravity `gemini-4-neon` (`--effort high`) en 2do rechazo
- **Evaluador:** Antigravity `gemini-4-neon` (`--effort medium`)
- **Auditor (solo lectura):** Antigravity `claude-sonnet-5-5` (`--effort low` por defecto; `--effort medium` solo en features grandes o críticas; fallback sin cuota: Codex económico para spec, `gemini-4-neon` `--effort high` para rama)

Usa siempre los IDs exactos de `orca agent models` (`--model` + `--effort`) e inclúyelos en `.sdd/tarea.md` para que los Task Workers no se frenen preguntando.

---

## Sesión principal (Orquestador)

### Fase A — Planificación y Gate 1 (solo si la spec no está aprobada)

1. Verifica si existen `specs/<NNN-feature>/{requirements,design,tasks}.md`:
   - Si **NO existen**, lee el issue (`gh issue view <N>`) y lanza un worker de Orca para el **Planificador** (`--agent antigravity --model gemini-4-neon --effort medium`) con el pedido:
     `Rol: lee .agents/agents/planificador.md y síguelo. Issue #<N>. Destino: specs/<NNN-feature>/.`
   - Si el planificador devuelve preguntas abiertas, trasládalas al usuario y retoma al planificador con las respuestas hasta cerrar `requirements.md`, `design.md`, `tasks.md` y `metricas.md`.
2. **Auditoría de la spec (opcional para ahorrar cuota):**
   - Por defecto se hace **1 sola auditoría por feature** al final (Fase D, `claude-sonnet-5-5` `--effort low`). Si el usuario pide auditar la spec, lanza al **Auditor** (`--agent antigravity --model claude-sonnet-5-5 --effort low`) y guarda su informe en `.sdd/auditoria-spec.md`.
3. **✋ GATE 1:** Muestra al usuario un resumen de la spec y espera aprobación.

### Fase B — Rama y commit de spec

1. Si `tasks.md` ya tiene `Rama:`, cámbiate a esa rama (`git switch <rama>`) y pasa a Fase C.
2. Si no:
   - `git switch main && git pull --ff-only`
   - Actualiza la sección `Acceptance Criteria` del issue `#N` con los `- [ ] CA-n: ...` de `requirements.md` y la ruta `specs/<NNN-feature>/`.
   - Anota `Issue: #N` y `Rama: feat/<NNN-slug>` en `tasks.md`.
   - Crea la rama (`git switch -c feat/<NNN-slug>`) y commitea:
     `git add specs/<NNN-feature> && git commit -m "docs(<NNN-slug>): add the spec"`
3. Verifica que `pnpm lint`, `pnpm typecheck` y `pnpm test` pasen antes de lanzar tareas.

### Fase C — Un Task Worker por tarea

Por cada tarea sin marcar `[ ]` en `tasks.md`, en orden secuencial:

1. Escribe `.sdd/tarea.md`:
   ```
   Rol: orquestador de una sola tarea. Lee .agents/skills/flujo-sdd/SKILL.md y sigue solo la sección "Una tarea".
   Feature: <NNN-feature>
   Tarea: Tn
   ```
2. Lanza el Task Worker en Orca (`--agent antigravity --model gemini-helium --effort medium --spec-file .sdd/tarea.md`) y espera su respuesta (`estado`, `motivo`, `archivos`).
3. Si devuelve `hecho`, sigue con la siguiente tarea. Si devuelve `rechazado`, muestra `motivo` al usuario y espera decisión.

### Fase D — Auditoría de rama, Gate 2 y PR

1. **Auditoría de la rama:** lanza el **Auditor** (`--agent antigravity --model claude-sonnet-5-5 --effort low`) sobre `rama <rama>` y guarda en `.sdd/auditoria-rama.md`.
2. **✋ GATE 2:** Presenta cada hallazgo de `.sdd/auditoria-rama.md` y cada observación de `metricas.md` (`como esta` + `propuesta`) como preguntas seleccionables para que el usuario elija cuáles tomar.
3. **Push y PR:** `git push -u origin <rama>` y `gh pr create` con `Closes #N`, link a la spec, criterios cubiertos y verificación. Espera `gh pr checks --watch`.
4. Avisa al usuario que el PR está listo para revisión y merge (`--merge`). Nunca hagas merge sin que te lo pida.

---

## Una tarea (ejecutado por el Task Worker)

Recibes `Feature` y `Tarea`. Ejecuta solo esa tarea y responde con `worker_done` (`estado`, `motivo`, `archivos`):

1. **Tester** (`gemini-helium` `high`) → tests en rojo (`*.test.ts(x)` / `e2e/*.spec.ts`).
2. **Implementador** (Codex `gpt-6.3-astra` `medium` → `high` en 1er rechazo → `gemini-4-neon` `high` en 2do) → código en verde y pulido.
3. **Checks:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`.
4. **Evaluador** (`gemini-4-neon` `medium`) → `aprobado` o `rechazado`.
5. **Commit atómico:** marca `[x]` en `tasks.md`, anota métricas/observaciones en `metricas.md`, actualiza checklist del issue `#N` y commitea `feat(<slug>): Tn <description> [CA-x]` (sin `Co-Authored-By`).
