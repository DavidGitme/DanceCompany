# Registro de skills

Toda skill, plugin o servidor MCP del proyecto tiene que estar aquí. El guardián
(`.claude/hooks/guardian.py`) lee esta tabla: solo deja instalar una skill si su
puntaje es 0–20, el commit coincide y la última columna dice **sí**.

Reglas completas en `CLAUDE.md` → *Skill Security Policy*. Los reportes JSON de
cada escaneo están en `.security/skill-scans/<nombre>.json`.

| Nombre | Fuente | Commit/versión | Score | Veredicto | Fecha | Aprobada por David |
|---|---|---|---|---|---|---|
| danceflow-diseno | propia del repo (`.claude/skills/danceflow-diseno`) | - | 0 | SAFE | 2026-12-02 | pendiente |
| redesign-existing-projects | github.com/nexu-io/open-design (original Leonxlnx/taste-skill) | - | 0 | SAFE | 2026-12-02 | pendiente |
| web-design-guidelines | github.com/nexu-io/open-design | 6a74a15 | 7 | SAFE | 2026-12-02 | pendiente |
| impeccable-design-polish | github.com/nexu-io/open-design | - | 21 | CAUTION | 2026-12-02 | pendiente |
| web-design | github.com/xiaopu-ai/web-design | 22a4f48 | 59 | DO NOT INSTALL (ver nota) | 2026-12-02 | pendiente |
| find-skills | github.com/vercel-labs/skills | 45961128e9e3 | 12 | SAFE | 2026-12-02 | pendiente |
| ecc (arnés completo) | github.com/affaan-m/ecc · npm ecc-universal@2.2.3 | 4adeee6 | 100 (328 skills: 250 SAFE, 24 CAUTION, 7 DNI, 47 incompletas) | DO NOT INSTALL — ver ECC_ANALISIS.md | 2026-12-02 | pendiente |

## Notas de los escaneos (SkillSpector 2.13.7, `--no-llm`)

- **impeccable-design-polish (21, CAUTION).** Un solo hallazgo: *MCP Tool Poisoning*
  (HIGH) en `SKILL.md:1`, por mezclar alfabetos en un identificador. La causa es el
  trigger `"反 AI 味"` (chino + "AI") de la línea 14. Revisado a mano: no hay
  caracteres invisibles ni nombres de herramienta falsos. Parece falso positivo,
  pero por política necesita tu "sí".
- **web-design (59, DO NOT INSTALL).** Ya estaba instalada antes de esta política.
  El puntaje sale sobre todo de que el análisis quedó **parcial** (85,7 %): dos
  archivos de referencia grandes (`interaction-patterns.md`, `scroll-story-patterns.md`)
  superan el límite del analizador estático. Otros hallazgos: no declara permisos
  pero sus scripts leen/escriben archivos y usan red (MEDIUM), y
  `scripts/extract_design_tokens.py:53` llama `curl` con `subprocess` (MEDIUM; usa
  lista de argumentos, sin `shell=True`). Revisé a mano esos dos archivos: son
  ejemplos de código de animación; los únicos dominios externos son
  `cdn.jsdelivr.net` (librerías en los ejemplos), `images.unsplash.com` y ejemplos.
  **Decisión pendiente:** según la política se bloquea; propuesta: quitarla del
  repo o dejar solo `SKILL.md` + `references/` y borrar `scripts/`.
- **web-design-guidelines (7, SAFE).** *Trigger Abuse* (MEDIUM): el trigger
  `"review UX"` choca con el comando `review`. Inofensivo.
- **find-skills (12, SAFE).** 12 avisos *MCP Rug Pull* (MEDIUM): el SKILL.md sugiere
  `npx skills ...` sin versión fija. Escaneada como prueba del guardián; aún no
  está instalada.
- **danceflow-diseno** y **redesign-existing-projects**: sin hallazgos.
