# Registro de skills

Toda skill, plugin o servidor MCP del proyecto tiene que estar aquí. El guardián
(`.claude/hooks/guardian.py`) lee esta tabla: solo deja instalar una skill si su
puntaje es 0–20, el commit coincide y la última columna dice **sí**.

La última columna la cambia **solo David**: escribe `sí` o `no` en cada fila. Las skills marcadas "recomiendo sí" ya están copiadas en `.claude/skills/` para que puedas revisarlas en el PR; si alguna queda en `no`, se borra su carpeta.

Reglas completas en `CLAUDE.md` → *Skill Security Policy*. Los reportes JSON de
cada escaneo están en `.security/skill-scans/<nombre>.json`.

| Nombre | Fuente | Commit/versión | Score | Veredicto | Fecha | Aprobada por David |
|---|---|---|---|---|---|---|
| danceflow-diseno | propia del repo (`.claude/skills/danceflow-diseno`) | - | 0 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| redesign-existing-projects | github.com/nexu-io/open-design (original Leonxlnx/taste-skill) | - | 0 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| web-design-guidelines | github.com/nexu-io/open-design | 6a74a15 | 7 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| impeccable-design-polish | github.com/nexu-io/open-design | - | 21 | CAUTION (falso positivo revisado a mano) | 2026-12-02 | pendiente — recomiendo sí |
| web-design | github.com/xiaopu-ai/web-design, sin `scripts/` | 22a4f48 | 43 (antes 59) | CAUTION (escaneo parcial, revisado a mano) | 2026-12-02 | pendiente — recomiendo sí |
| find-skills | github.com/vercel-labs/skills | e097e34892e3 | 12 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| karpathy-guidelines | github.com/forrestchang/andrej-karpathy-skills | 2c606141936f | 0 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| grill-me | github.com/mattpocock/skills | fe3b143d813e | 0 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| grilling | github.com/mattpocock/skills | fe3b143d813e | 8 | SAFE | 2026-12-02 | pendiente — recomiendo sí |
| agent-browser | github.com/vercel-labs/agent-browser · npm agent-browser@0.45.0 | 1db5fe0ee5fb | 0 | SAFE (CLI revisado aparte) | 2026-12-02 | pendiente — recomiendo sí |
| impeccable | github.com/pbakaus/impeccable | b5394650b94d | 100 | DO NOT INSTALL | 2026-12-02 | pendiente — recomiendo no |
| ui-ux-pro-max | github.com/nextlevelbuilder/ui-ux-pro-max-skill | a242a3ed43da | 100 | DO NOT INSTALL | 2026-12-02 | pendiente — recomiendo no |
| design-taste-frontend | github.com/Leonxlnx/taste-skill | 952435f63ace | 100 | DO NOT INSTALL | 2026-12-02 | pendiente — recomiendo no |
| stack-diagram | github.com/caru-ini/stack-diagram | 1b375941783f | 100 | DO NOT INSTALL | 2026-12-02 | pendiente — recomiendo no |
| hyperframes (opcional) | github.com/heygen-com/hyperframes | d0e22b3fd137 | 100 | DO NOT INSTALL | 2026-12-02 | pendiente — recomiendo no |
| ecc (arnés completo) | github.com/affaan-m/ecc · npm ecc-universal@2.2.3 | 4adeee6 | 100 (328 skills: 250 SAFE, 24 CAUTION, 7 DNI, 47 incompletas) | DO NOT INSTALL — ver ECC_ANALISIS.md | 2026-12-02 | pendiente — recomiendo no |

## Notas de los escaneos (SkillSpector 2.13.7, `--no-llm`)

- **impeccable-design-polish (21, CAUTION).** Un solo hallazgo: *MCP Tool Poisoning*
  (HIGH) en `SKILL.md:1`, por mezclar alfabetos en un identificador. La causa es el
  trigger `"反 AI 味"` (chino + "AI") de la línea 14. Revisado a mano: no hay
  caracteres invisibles ni nombres de herramienta falsos. Parece falso positivo,
  pero por política necesita tu "sí".
- **web-design (59 → 43, CAUTION).** Ya estaba instalada antes de esta política. Se quitó la carpeta `scripts/` (crawler con Playwright, `curl` con `subprocess`, descarga de Unsplash): `danceflow-diseno` ya decía saltarse la fase que la usa y no usar Unsplash. Sin ella sale 43; lo único que queda es que dos archivos de referencia grandes (`interaction-patterns.md`, `scroll-story-patterns.md`) superan el límite del analizador. Esos dos archivos se revisaron a mano: son ejemplos de animación, sin instrucciones ocultas; los dominios externos son `cdn.jsdelivr.net` (librerías en ejemplos) y ejemplos.
- **web-design-guidelines (7, SAFE).** *Trigger Abuse* (MEDIUM): el trigger
  `"review UX"` choca con el comando `review`. Inofensivo.
- **find-skills (12, SAFE).** 12 avisos *MCP Rug Pull* (MEDIUM): el SKILL.md sugiere
  `npx skills ...` sin versión fija. Toda skill que sugiera tiene que pasar por el guardián.
- **danceflow-diseno** y **redesign-existing-projects**: sin hallazgos.

## Fase 3 (2026-12-02)

Copiadas en `.claude/skills/` exactamente desde la carpeta escaneada de cada commit (lo mismo que hace `npx skills add`, sin pasos ocultos) y re-escaneadas ya copiadas: mismo puntaje.

- **grilling (8).** *Excessive Agency* (MEDIUM) por "don't ask the user" en `SKILL.md:28`: dice que no se le pregunte al usuario lo que el agente puede averiguar solo; las decisiones sí se le preguntan. Inofensivo.
- **agent-browser (0).** El CLI de npm va aparte: `agent-browser@0.45.0` (2026-11-25), publicado por GitHub Actions de vercel-labs con atestación, sin dependencias. Tiene `postinstall` que descarga el binario nativo de la release de GitHub de esa misma versión si falta. Instalar con versión fija: `npm i -g agent-browser@0.45.0` y luego `agent-browser install` (descarga Chromium). Nunca guardar archivos de sesión o login dentro del repo.

Recomiendo no instalar:

- **impeccable (100).** Escaneo parcial (92 %) y 52 hallazgos, varios HIGH: lecturas de `~/.claude/settings.json` y `.npmrc`, frases tipo "new identity is" / "never judge", scripts ejecutables. Pueden ser falsos positivos, pero son demasiados para revisar a mano. `impeccable-design-polish` (21) cubre el mismo uso.
- **ui-ux-pro-max (100).** Escaneo parcial (81 %), 84 hallazgos, scripts en Python y CSV grandes. `web-design-guidelines` ya cubre la revisión de UI/WCAG.
- **design-taste-frontend (100).** Escaneo parcial (93 %), scripts `.mjs`. El núcleo de taste-skill ya está como `redesign-existing-projects` (0).
- **stack-diagram (100).** CRÍTICO: `scripts/share.py` sube los diagramas a una galería **pública** (`stacks.caru.moe`). Para la Fase 8 se usará un diagrama Mermaid en `docs/`.
- **hyperframes (100).** Opcional y no pedido; escaneo parcial, scripts que leen `.npmrc`, plantillas marcadas como inyección, y requiere cuenta de HeyGen.
- **n8n-skills.** No aplica: el proyecto no usa n8n.
- **frontend-design (Anthropic).** No se duplica: `danceflow-diseno` ya decide qué skill de diseño usar.
