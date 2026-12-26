# Issues, ramas, commits y PRs

Modelo: **GitHub Flow**. `main` está siempre verde y lista para desplegar; todo cambio después del bootstrap inicial entra por una rama de vida corta y un PR.

## Qué rama para qué

| Rama | Cuándo | Ejemplo | La crea | Su issue |
| --- | --- | --- | --- | --- |
| `feat/NNN-<feature>` | Una feature con spec (flujo SDD completo) | `feat/001-theme-and-i18n` | El orquestador (`/flujo-sdd`) | Feature (`sdd`) |
| `fix/<tema>` | Arreglar algo que ya está en `main` | `fix/modal-audio-cleanup` | Tú / Orquestador | Bug |
| `docs/<tema>` | Solo documentación: README, `docs/`, `DESIGN.md`, `AGENTS.md` | `docs/design-tokens` | Tú | Task + `documentation` |
| `chore/<tema>` | Infra, agentes, skills, CI, dependencias | `chore/ci-pipeline` | Tú | Task |
| `release/<x.y.z>` | Subir versión y `CHANGELOG.md` antes de etiquetar | `release/1.0.0` | Tú | Task |

Los nombres de rama y commits van en **inglés**, minúsculas y con guiones.

## Commits

Conventional Commits en inglés, **uno por tarea** en features SDD:

```text
feat(001-theme-and-i18n): T2 add language switcher and dark/light persistence [CA-2]
```

Sin `Co-Authored-By` de ningún agente.

## PRs

1. `git push -u origin <rama>` y `gh pr create` con título estilo commit, resumen, link a la spec, criterios cubiertos, cómo se probó y `Closes #N`.
2. El CI (`lint`, `typecheck`, `test`, `test:e2e`, `build`) debe estar en verde. En PRs de solo documentación el CI no corre.
3. Mergear con **Create a merge commit** (nunca squash) para conservar los commits atómicos por tarea en `main`.
4. Limpieza local tras mergear: `git switch main && git pull --ff-only && git fetch --prune && git branch -d <rama>`.
