# Guardián de Claude Code

`guardian.py` se ejecuta antes de cada comando de terminal que lance Claude Code en este repo (está registrado en `.claude/settings.json`). Bloquea los comandos peligrosos y las instalaciones de skills que no pasen la política de `CLAUDE.md`.

## Requisitos (una vez por PC)

1. **Python 3.12 o 3.13.** En Windows se instala desde python.org y se marca la opción "py launcher". Para comprobarlo: `py -3 --version`.
2. **uv:** `winget install astral-sh.uv` (Windows) o `curl -LsSf https://astral.sh/uv/install.sh -o install.sh`, revisar el script y ejecutarlo (macOS/Linux).
3. **SkillSpector**, desde el repo oficial:
   ```bash
   uv tool install --python 3.13 'skillspector[mcp] @ git+https://github.com/NVIDIA/skillspector.git'
   skillspector --version
   claude mcp add skillspector -- skillspector mcp
   ```
   El guardián bloquea `claude mcp add`, así que ese último comando se corre en una terminal normal, no desde Claude Code.

## Probarlo

```bash
py -3 .claude/hooks/probar_guardian.py      # Windows
python3 .claude/hooks/probar_guardian.py    # macOS / Linux
```

Deben salir 27/27 pruebas correctas.

## Ojo

Si el hook no logra arrancar (por ejemplo, porque no hay Python), Claude Code **no** bloquea el comando: solo muestra un error y sigue. Si ves errores del hook, arréglalos antes de seguir trabajando.

Las decisiones quedan en `.security/guardian.log`, que no se sube a git.
