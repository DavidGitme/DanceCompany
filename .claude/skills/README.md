# Skills del proyecto

Cada skill está escaneada con SkillSpector y anotada en `.security/SKILL_REGISTRY.md`. No agregues ninguna sin pasar por esa política (ver `CLAUDE.md`).

## Diseño

Claude Code las carga solas al abrir el repo. Empieza siempre por `danceflow-diseno`: dice cuál usar y qué partes de la marca no se tocan.

| Skill | Para qué | Origen | Licencia |
|---|---|---|---|
| `danceflow-diseno` | Reglas de marca de DanceFlow y qué skill usar | Propia del proyecto | — |
| `web-design` | Páginas nuevas a partir de `DESIGN.md` (spec primero, código después) | [xiaopu-ai/web-design](https://github.com/xiaopu-ai/web-design) @ 22a4f48 | MIT |
| `web-design-guidelines` | Revisión de UI y accesibilidad (Vercel Web Interface Guidelines) | [nexu-io/open-design](https://github.com/nexu-io/open-design) @ 6a74a15 | MIT (Vercel Labs) |
| `redesign-existing-projects` | Rediseñar un módulo sin romper funcionalidad | open-design (original de Leonxlnx/taste-skill) | MIT |
| `impeccable-design-polish` | Pulir una pantalla ya hecha | open-design (inspirada en pbakaus/impeccable) | Apache-2.0 (open-design) |

## Flujo de trabajo

| Skill | Para qué | Origen | Licencia |
|---|---|---|---|
| `karpathy-guidelines` | Pensar antes de codificar, simplicidad, cambios quirúrgicos, metas verificables | [forrestchang/andrej-karpathy-skills](https://github.com/forrestchang/andrej-karpathy-skills) @ 2c60614 | MIT |
| `grill-me` + `grilling` | Interrogatorio de una pregunta a la vez antes de decisiones grandes (`grill-me` usa `grilling`) | [mattpocock/skills](https://github.com/mattpocock/skills) @ fe3b143 | MIT |
| `find-skills` | Buscar skills nuevas. Lo que sugiera **también** pasa por el guardián | [vercel-labs/skills](https://github.com/vercel-labs/skills) @ e097e34 | MIT |
| `agent-browser` | QA visual, móvil, enlaces rotos y formularios. Necesita el CLI `agent-browser@0.45.0` | [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser) @ 1db5fe0 | Apache-2.0 |

## Qué se dejó por fuera y por qué

- `web-design/scripts/`: crawler con Playwright, extractor que llama `curl` y descargador de Unsplash. Subían el riesgo del escaneo (59) y el proyecto no los usa (ver `danceflow-diseno`).
- `impeccable` (pbakaus), `ui-ux-pro-max`, `design-taste-frontend` (taste-skill), `stack-diagram` y `hyperframes`: sacaron 100 en SkillSpector. Detalle en `.security/SKILL_REGISTRY.md`.

- `web-design/references/design-systems/`: 1 MB de fichas que copian la marca de otras empresas (Apple, Airbnb...). No aplica a DanceFlow y la skill funciona sin ellas.
- Los 67 estilos de [bergside/awesome-design-skills](https://github.com/bergside/awesome-design-skills): cada uno trae sus propias fuentes y colores (por ejemplo Archivo Black y azul `#0077BC` en "bold") y chocarían con la marca. Nuestra identidad ya está en `DESIGN.md`.
- La mayoría de las 170 skills de open-design: son de video, presentaciones, imágenes o solo enlaces a otros repos.
- [gridaco/grida](https://github.com/gridaco/grida) y [rohitg00/awesome-claude-design](https://github.com/rohitg00/awesome-claude-design): son una app de diseño y una lista de recursos, no skills instalables.
