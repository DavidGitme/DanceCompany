# Fase 2 — Análisis de ECC (sin instalar)

- **Repo:** `https://github.com/affaan-m/ecc` (oficial). Commit escaneado `4adeee6`, versión `2.2.3`.
- **Escáner:** SkillSpector 2.13.7, `--no-llm`. Resultados por skill en `skill-scans/ecc.json`.
- **Fecha:** 2026-12-02.

## Qué es

ECC es un arnés grande para agentes de código: 328 skills, 72 agentes, 99 comandos slash, 122 archivos de reglas, hooks para 8 eventos de Claude Code, catálogo MCP y su propio instalador/actualizador. Funciona en Claude Code, Codex, Cursor, Gemini y otros.

## Escaneo

El escaneo recursivo pedido (`--recursive --max-skills 400`) **quedó incompleto**: llegó al límite de tamaño del reporte (4 MB) y dejó 105 skills sin escanear (cobertura 58,8 %). Por política eso es CAUTION, así que se repitió **una skill por escaneo**.

| Grupo | Skills | SAFE | CAUTION | DO NOT INSTALL | Incompleto (= CAUTION) |
|---|---|---|---|---|---|
| Todo ECC | 328 | 250 | 24 | 7 | 47 |
| Perfil `minimal` (módulo workflow-quality) | 53 | 34 | 6 | 2 | 11 |

Además el perfil `minimal` instala carpetas enteras que no son skills. Escaneadas como un bloque cada una:

| Carpeta | Score | Cobertura | Hallazgos HIGH más comunes |
|---|---|---|---|
| `rules/` (122 archivos) | 100 | parcial (95 %) | Agent Snooping 16, Privilege Escalation 4 |
| `agents/` (72) | 100 | completa | Privilege Escalation 14, Supply Chain 4, Tool Misuse 4 |
| `commands/` (99) | 100 | parcial (98 %) | Agent Snooping 4, Tool Misuse 2, Anti-Refusal 2 |

### Cómo leer esos 100

Revisé a mano los hallazgos más graves del perfil `minimal`. La mayoría son **falsos positivos por contexto**, no código malicioso:

- `story-lifecycle` (84, "Prompt Injection"): la línea 87 es una regla *defensiva* que dice que no se obedezca "ignore previous instructions" si aparece en archivos.
- `skill-comply` (100, "Data Exfiltration"): `runner.py:313` copia `os.environ` para correr git en pruebas *sin* configuración del sistema; los "accesos" a `~/.ssh`, `/etc/shadow` y `secrets.env` están en `tests/` como casos que deben bloquearse.
- `git-workflow` (52) y `hookify-rules` (61): son documentación que *menciona* `git push --force`, `rm -rf` y `.env`.
- `continuous-learning-v2` (100) y `ck` (100): leen y modifican `~/.claude/settings.json` para registrar sus propios hooks. Esto **no** es falso positivo: tocan configuración global.

Aun así, la política no permite instalar con base en "parece falso positivo" a esta escala: habría que revisar a mano 78 skills no-SAFE más tres carpetas de 100.

## Qué aportaría

- Agentes revisores (`security-reviewer`, `typescript-reviewer`, `react-reviewer`, `python-reviewer`, `fastapi-reviewer`, `seo-specialist`, `a11y-architect`, `performance-optimizer`).
- Flujos de TDD, verificación, compactación de contexto, ADRs y memoria entre sesiones.
- AgentShield (paquete aparte `ecc-agentshield`) como segunda opinión de seguridad.

## Qué se cruza con lo que ya tienes o planeas (Fase 3 y 4)

| Necesidad | Ya en el plan | En ECC |
|---|---|---|
| Diseño | impeccable, ui-ux-pro-max, taste-skill, frontend-design, `danceflow-diseno` | `taste`, `taste-application`, `design-system`, `frontend-design-direction`, `liquid-glass-design` — **choca** con la regla de que `danceflow-diseno` manda |
| Auditoría de seguridad | agente `security-auditor` (Fase 4) | `security-reviewer`, `security-review`, `security-scan` |
| SEO | agente `seo-auditor` | `seo`, `seo-specialist` |
| Accesibilidad / rendimiento | agente `a11y-performance-auditor` | `accessibility`, `frontend-a11y`, `a11y-architect`, `performance-optimizer` |
| QA en navegador | agent-browser | `browser-qa`, `e2e-testing`, `click-path-audit` |
| Descubrir skills | find-skills | `skill-scout`, `skill-stocktake` |

## Conflictos con el guardián

1. **Hooks.** ECC trae 28 hooks en 8 eventos (10 en PreToolUse sobre Bash/PowerShell/Write/Edit). Con `--no-hooks` no se instalan, y el instalador exige elegir `--enable-hooks` o `--no-hooks`. Bien.
2. **El comando propuesto instala en tu usuario, no en el proyecto.** `--target claude` escribe en `~/.claude` (afecta todos tus proyectos). Para scope de proyecto el target es `--target claude-project`.
3. **El perfil `minimal` igual trae cosas que la política prohíbe o evita:**
   - el comando `/astra-review` y su script (envía diffs a un servicio externo);
   - `scripts/auto-update.js`, que hace pull del repo de ECC y reinstala **sin pasar por SkillSpector**;
   - modifica `settings.json` (pone `includeCoAuthoredBy`).
4. **Skills que tocan tu configuración global** (`continuous-learning-v2`, `ck`): sus scripts leen o modifican `~/.claude/settings.json` para registrar sus propios hooks, aunque instales con `--no-hooks`.
5. El guardián bloquea `ecc-universal ... install` a propósito (necesita revisión manual).

## Costo de contexto (estimado, 1 token ≈ 4 caracteres)

- Siempre cargado: `rules/common` (~20 KB ≈ 5 000 tokens) + frontmatter de 72 agentes, 99 comandos y 53 skills (≈ 8 000–12 000 tokens).
- Reglas por lenguaje (~270 KB ≈ 67 000 tokens) se cargan solo cuando tocas archivos de ese lenguaje (111 de 122 tienen `paths:`), pero en este repo tocas TypeScript, React y Python a diario.
- Total realista por sesión: **15 000–30 000 tokens extra**, frente a ~2 000 del `CLAUDE.md` actual.

## Paquete npm `ecc-universal@2.2.3`

- Publicado 2026-10-02 por `cogsec` (me@affaanmustafa.com, el autor del repo); repo declarado `github.com/affaan-m/ECC`. Tiene atestación de procedencia en npm.
- Sin scripts `preinstall`/`install`/`postinstall`. Solo 5 dependencias (`@iarna/toml`, `ajv`, `js-yaml`, `sql.js`, `zod`).
- Descargas semanales: **no pude consultarlas** desde este entorno (api.npmjs.org bloqueado). Revisa en npmjs.com antes de decidir.

## Recomendación

**No instalar ECC como arnés.** Para un equipo de estudiantes es mucho más de lo que se puede mantener, duplica casi todo lo de las Fases 3 y 4, choca con `danceflow-diseno`, cuesta 15–30 mil tokens por sesión, y el perfil "mínimo" igual trae `/astra-review`, un auto-actualizador sin escaneo y cambios a tu configuración.

Alternativa: si quieres algo de ECC, trae **skills sueltas** con el mismo proceso que el resto (escaneo → registro → tu "sí"). Candidatas que salieron SAFE y no chocan con el diseño:

| Skill de ECC | Score | Para qué |
|---|---|---|
| `security-review` | 16 | Segunda opinión de seguridad (lo que pedías de ECC) |
| `seo` | 7 | Apoyo al `seo-auditor` |
| `accessibility` / `frontend-a11y` | 0 / 0 | Apoyo al auditor de accesibilidad |
| `browser-qa` | 0 | Solo si no se usa agent-browser |

Si aun así decides instalarlo completo en perfil mínimo, el comando correcto sería:

```bash
npx ecc-universal@2.2.3 install --profile minimal --target claude-project --no-hooks
```

y después habría que borrar `commands/astra-review.md`, `scripts/astra-review.js` y `scripts/auto-update.js`, y revisar los cambios en `.claude/settings.json`. El guardián lo bloqueará hasta que lo apruebes explícitamente.
