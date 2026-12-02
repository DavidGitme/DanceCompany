#!/usr/bin/env python3
"""
Guardián de Claude Code (hook PreToolUse) para DanceFlow.

Claude Code ejecuta este script ANTES de cada comando de terminal (Bash o
PowerShell). El script recibe por stdin un JSON con el comando y decide:

    exit 0  -> el comando se permite
    exit 2  -> el comando se BLOQUEA; lo que se escriba en stderr se le
               muestra a Claude para que le explique al usuario por qué.

Revisa dos cosas:

1. Instalaciones de skills / plugins / servidores MCP
   (npx skills add, claude plugin install, claude mcp add, git clone en
   carpetas de skills...). Para esas descarga el repositorio, lo escanea
   con NVIDIA SkillSpector (solo análisis estático, --no-llm) y solo deja
   pasar si el puntaje es <= 20 Y la skill está aprobada en
   .security/SKILL_REGISTRY.md con el mismo commit.

2. Comandos destructivos o peligrosos (rm -rf, git push --force,
   git reset --hard, curl | sh, sudo, leer archivos .env, ~/.ssh...).

Cada decisión queda en .security/guardian.log.

Solo usa la librería estándar de Python (3.9+), así funciona en
Windows, macOS y Linux sin instalar nada más (aparte de SkillSpector).
"""

import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

# ---------------------------------------------------------------------------
# Configuración
# ---------------------------------------------------------------------------

# Raíz del proyecto: Claude Code la pasa en CLAUDE_PROJECT_DIR.
PROYECTO = Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd())
CARPETA_SEGURIDAD = PROYECTO / ".security"
CARPETA_REPORTES = CARPETA_SEGURIDAD / "skill-scans"
REGISTRO = CARPETA_SEGURIDAD / "SKILL_REGISTRY.md"
LOG = CARPETA_SEGURIDAD / "guardian.log"

PUNTAJE_MAXIMO_SEGURO = 20          # 0-20 = SAFE según la política
TIEMPO_MAXIMO_ESCANEO = 240         # segundos por escaneo

# Carpetas que sí se pueden borrar con rm -rf (se regeneran solas).
CARPETAS_BORRABLES = {
    "node_modules", "dist", "build", ".vite", ".cache", "coverage",
    "__pycache__", ".pytest_cache", ".turbo", ".next", "out",
}


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

def registrar(decision, motivo, comando):
    """Escribe una línea JSON en .security/guardian.log."""
    try:
        CARPETA_SEGURIDAD.mkdir(parents=True, exist_ok=True)
        # No guardamos posibles secretos que vengan en el comando.
        limpio = re.sub(r"(?i)(key|token|secret|password|pwd)=\S+", r"\1=***", comando)
        linea = {
            "fecha": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "decision": decision,
            "motivo": motivo,
            "comando": limpio[:400],
        }
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(linea, ensure_ascii=False) + "\n")
    except OSError:
        pass  # Si no se puede escribir el log, igual seguimos decidiendo.


def bloquear(motivo, comando, detalle=""):
    """Bloquea el comando (exit 2) y explica el motivo."""
    registrar("BLOQUEADO", motivo, comando)
    mensaje = f"[guardian] BLOQUEADO: {motivo}"
    if detalle:
        mensaje += "\n" + detalle
    mensaje += "\nNo intentes otra forma de hacerlo: explícale esto al usuario y pregúntale."
    print(mensaje, file=sys.stderr)
    sys.exit(2)


def permitir(motivo, comando):
    registrar("PERMITIDO", motivo, comando)
    sys.exit(0)


def dividir(comando):
    """Parte un comando en palabras. Si las comillas están mal, usa split simple."""
    # Las rutas de Windows usan \ y shlex las trataría como escapes: las pasamos a /.
    comando = comando.replace("\\", "/")
    try:
        return shlex.split(comando, posix=True)
    except ValueError:
        return comando.split()


def subcomandos(comando):
    """Separa 'a && b ; c | d' en partes para revisarlas una por una."""
    return [p.strip() for p in re.split(r"&&|\|\||;|\n", comando) if p.strip()]


# ---------------------------------------------------------------------------
# 1. Comandos peligrosos
# ---------------------------------------------------------------------------

def es_archivo_env(ruta):
    """True para .env, .env.local, backend/.env... pero NO para .env.example."""
    nombre = re.split(r"[\\/]", ruta.strip("\"'<"))[-1].lower()
    return nombre == ".env" or (nombre.startswith(".env.") and nombre != ".env.example")


def es_borrado_permitido(rutas):
    """True si todas las rutas a borrar son carpetas regenerables (node_modules, dist...)."""
    if not rutas:
        return False
    for ruta in rutas:
        partes = [p for p in re.split(r"[\\/]+", ruta) if p not in ("", ".")]
        if not partes or ".." in partes or ruta.startswith(("/", "~")) or re.match(r"^[A-Za-z]:", ruta):
            return False
        if partes[-1] not in CARPETAS_BORRABLES:
            return False
    return True


def revisar_peligrosos(comando):
    """Devuelve el motivo si el comando es peligroso, o None si está bien."""
    texto = comando.lower()

    for parte in subcomandos(comando):
        palabras = dividir(parte)
        if not palabras:
            continue
        # Quitamos prefijos como "env VAR=1" o "time".
        while palabras and (palabras[0] in ("time", "env", "command") or re.match(r"^\w+=", palabras[0])):
            palabras = palabras[1:]
        if not palabras:
            continue
        programa = os.path.basename(palabras[0]).lower()
        banderas = [p for p in palabras[1:] if p.startswith("-")]
        argumentos = [p for p in palabras[1:] if not p.startswith("-")]
        letras = "".join(b.lstrip("-") for b in banderas if not b.startswith("--"))

        # sudo
        if programa == "sudo":
            return "sudo no está permitido."

        # rm -rf fuera de node_modules / dist / build
        if programa == "rm":
            recursivo = "r" in letras.lower() or "--recursive" in banderas
            forzado = "f" in letras or "--force" in banderas
            if recursivo and forzado and not es_borrado_permitido(argumentos):
                return "rm -rf solo se permite sobre node_modules, dist, build y carpetas de caché."

        # PowerShell: Remove-Item -Recurse, y cmd: rd /s
        if programa in ("remove-item", "ri", "del", "erase") and any(b.lower().startswith("-r") for b in banderas):
            if not es_borrado_permitido(argumentos):
                return "Borrado recursivo (Remove-Item -Recurse) fuera de carpetas regenerables."
        if programa in ("rd", "rmdir") and "/s" in [p.lower() for p in palabras[1:]]:
            return "rd /s (borrado recursivo en Windows) no está permitido."

        # chmod -R 777
        if programa == "chmod" and "777" in palabras and ("-R" in palabras or "--recursive" in palabras):
            return "chmod -R 777 no está permitido."

        if programa == "git" and len(palabras) > 1:
            accion = palabras[1]
            if accion == "push":
                if any(b in ("-f", "--force", "--force-with-lease", "--force-if-includes", "--mirror", "--delete", "-d") for b in banderas) \
                        or any(a.startswith("+") for a in argumentos):
                    return "git push --force / --delete reescribe o borra historia remota."
                if any(re.search(r"(^|:)(refs/heads/)?main$", a) for a in argumentos[2:] if a not in ("origin",)):
                    return "No se hace push directo a main; usa una rama y un PR."
            if accion == "reset" and "--hard" in banderas:
                return "git reset --hard borra cambios sin confirmación."
            if accion == "clean" and "f" in letras:
                return "git clean -f borra archivos que no están en git."
            if accion == "add" and any(es_archivo_env(a) for a in argumentos):
                return "No se agregan archivos .env a git."

    # curl/wget/iwr ... | sh / bash / iex
    if re.search(r"\b(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^|]*\|\s*(sudo\s+)?(sh|bash|zsh|python3?|node|iex|invoke-expression)\b", texto):
        return "Descargar un script y ejecutarlo directo (curl | sh) no está permitido."
    if re.search(r"\b(iex|invoke-expression)\b.*\b(downloadstring|iwr|irm|invoke-webrequest|invoke-restmethod)\b", texto):
        return "Invoke-Expression con código descargado no está permitido."

    # Borrar bases de datos que no sean locales
    if re.search(r"\b(drop\s+(database|table|schema)|truncate\s+(table\s+)?\w)", texto):
        if not re.search(r"\b(localhost|127\.0\.0\.1)\b", texto):
            return "DROP/TRUNCATE contra una base que no es local (por ejemplo Neon)."

    # Credenciales del sistema
    if re.search(r"(~|\$home|\$env:userprofile|%userprofile%|/home/[^/\s]+|/users/[^/\s]+|c:\\users\\[^\\\s]+)[\\/]\.(ssh|aws|gnupg)\b", texto) \
            or re.search(r"(^|[\s\"'])\.(ssh|aws)[\\/]", texto) or re.search(r"\bid_(rsa|ed25519|ecdsa)\b", texto):
        return "Acceso a ~/.ssh, ~/.aws o llaves privadas."

    # Mostrar archivos .env (se permite .env.example)
    lectores = {"cat", "type", "less", "more", "head", "tail", "bat", "nl", "grep", "rg", "sed", "awk",
                "cut", "sort", "strings", "xxd", "od", "get-content", "gc", "select-string", "curl",
                "base64", "source", "findstr"}
    copiadores = {"cp", "copy", "mv", "move", "scp", "copy-item", "move-item"}
    for parte in subcomandos(comando.replace("|", "\n")):
        palabras = dividir(parte)
        if not palabras:
            continue
        programa = os.path.basename(palabras[0]).lower()
        args = [p for p in palabras[1:] if not p.startswith("-")]
        if programa in copiadores:
            args = args[:-1]  # el último es el destino: copiar .env.example -> .env.local está bien
        elif programa not in lectores:
            continue
        if any(es_archivo_env(a) for a in args):
            return "No se leen ni se copian archivos .env (tienen secretos). Pide al usuario la variable de entorno."
    if re.search(r"(^|\s)\.\s+\S*\.env\b|\bprintenv\b|^\s*env\s*$|\bget-childitem\s+env:", texto):
        return "No se imprimen variables de entorno ni se carga .env en la terminal."

    return None


# ---------------------------------------------------------------------------
# 2. Instalación de skills / plugins / MCP
# ---------------------------------------------------------------------------

def detectar_instalacion(comando):
    """
    Si el comando instala una skill/plugin/MCP devuelve un diccionario
    {"tipo", "fuente", "skills"}; si no, None.
    """
    for parte in subcomandos(comando):
        palabras = dividir(parte)
        bajas = [p.lower() for p in palabras]

        # npx skills update -> actualiza todo sin escanear: siempre se bloquea.
        if "skills" in bajas:
            i = bajas.index("skills")
            if i + 1 < len(bajas) and bajas[i + 1] in ("update", "upgrade"):
                return {"tipo": "skills update", "fuente": None, "skills": []}
            if i + 1 < len(bajas) and bajas[i + 1] in ("add", "install", "a", "i"):
                resto = palabras[i + 2:]
                skills, fuente, j = [], None, 0
                while j < len(resto):
                    p = resto[j]
                    if p in ("--skill", "-s") and j + 1 < len(resto):
                        skills.append(resto[j + 1].strip("\"'"))
                        j += 2
                        continue
                    if p.startswith("--skill="):
                        skills.append(p.split("=", 1)[1].strip("\"'"))
                    elif p in ("--agent", "-a") and j + 1 < len(resto):
                        j += 2
                        continue
                    elif not p.startswith("-") and fuente is None:
                        fuente = p
                    j += 1
                # Formato corto owner/repo@skill
                if fuente and "@" in fuente and not fuente.startswith(("http", "git@")):
                    fuente, nombre = fuente.split("@", 1)
                    skills.append(nombre)
                return {"tipo": "skills add", "fuente": fuente, "skills": skills}

        # /plugin install  o  claude plugin install
        if ("plugin" in bajas or "/plugin" in bajas) and "install" in bajas:
            resto = palabras[bajas.index("install") + 1:]
            fuente = next((p for p in resto if not p.startswith("-")), None)
            return {"tipo": "plugin install", "fuente": fuente, "skills": []}

        # claude mcp add
        if "mcp" in bajas and "add" in bajas and bajas.index("add") == bajas.index("mcp") + 1:
            return {"tipo": "mcp add", "fuente": None, "skills": []}

        # Instaladores de arneses (por ejemplo ecc-universal install)
        if any(re.match(r"^ecc-universal(@|$)", p) for p in bajas) and "install" in bajas:
            return {"tipo": "ecc install", "fuente": None, "skills": []}

        # git clone hacia una carpeta de skills
        if len(bajas) > 2 and bajas[0] == "git" and bajas[1] == "clone":
            args = [p for p in palabras[2:] if not p.startswith("-")]
            destino = args[1] if len(args) > 1 else ""
            if re.search(r"(^|[\\/])(skills|\.claude|\.agents)([\\/]|$)", destino):
                return {"tipo": "git clone", "fuente": args[0] if args else None, "skills": []}
    return None


def url_de_fuente(fuente):
    """Convierte 'owner/repo' en URL de GitHub. Devuelve None si no se puede."""
    if not fuente:
        return None
    if fuente.startswith(("https://", "http://", "git@")):
        return fuente.rstrip("/")
    if re.match(r"^[\w.-]+/[\w.-]+$", fuente):
        return f"https://github.com/{fuente}"
    return None


def nombre_en_frontmatter(skill_md):
    """Lee el campo name: del encabezado de un SKILL.md."""
    try:
        texto = skill_md.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    m = re.search(r"^name:\s*[\"']?([^\"'\n]+)", texto, re.MULTILINE)
    return m.group(1).strip() if m else ""


def buscar_carpetas_skill(repo, nombres):
    """Devuelve {nombre: carpeta} de las skills pedidas dentro del repo clonado."""
    encontradas = {}

    def prioridad(skill_md):
        # Algunos repos traen la misma skill copiada para muchos agentes (.cursor, .gemini...).
        # Preferimos la de .claude/skills, luego carpetas normales, y al final tests/ y ocultas.
        partes = skill_md.relative_to(repo).parts
        if ".claude" in partes:
            return (0, len(partes))
        oculta = any(p.startswith(".") or p in ("tests", "test", "examples") for p in partes)
        return (2 if oculta else 1, len(partes))

    for skill_md in sorted(repo.rglob("SKILL.md"), key=prioridad):
        if ".git" in skill_md.parts:
            continue
        carpeta = skill_md.parent
        nombre = nombre_en_frontmatter(skill_md) or carpeta.name
        if nombres:
            for pedido in nombres:
                if pedido in (nombre, carpeta.name) and pedido not in encontradas:
                    encontradas[pedido] = carpeta
        elif carpeta == repo:
            return {nombre: carpeta}  # el repo es una sola skill
        elif not any(p.startswith(".") for p in carpeta.relative_to(repo).parts):
            encontradas.setdefault(nombre, carpeta)
    return encontradas


def escanear(carpeta, nombre):
    """Corre SkillSpector sobre una carpeta. Devuelve (puntaje, completo, hallazgos)."""
    CARPETA_REPORTES.mkdir(parents=True, exist_ok=True)
    reporte = CARPETA_REPORTES / f"{re.sub(r'[^\w.-]', '_', nombre)}.json"
    subprocess.run(
        ["skillspector", "scan", str(carpeta), "--no-llm", "--format", "json", "--output", str(reporte)],
        capture_output=True, text=True, timeout=TIEMPO_MAXIMO_ESCANEO,
    )
    datos = json.loads(reporte.read_text(encoding="utf-8"))
    riesgo = datos.get("risk_assessment") or {}
    puntaje = riesgo.get("score", datos.get("max_risk_score"))
    estado = (datos.get("analysis_completeness") or {}).get("status", "")
    completo = estado in ("complete", "complete_with_caveats") and datos.get("execution_successful", False)
    hallazgos = []
    for h in datos.get("issues", [])[:5]:
        ubic = h.get("location") or {}
        hallazgos.append(f"  - {h.get('severity')} {h.get('category')} en {ubic.get('file')}:{ubic.get('start_line')}")
    return puntaje, completo, hallazgos


def leer_registro():
    """Lee la tabla de .security/SKILL_REGISTRY.md -> {nombre: {"commit", "aprobada"}}."""
    filas = {}
    if not REGISTRO.exists():
        return filas
    for linea in REGISTRO.read_text(encoding="utf-8").splitlines():
        celdas = [c.strip().strip("`") for c in linea.strip().strip("|").split("|")]
        if len(celdas) < 7 or celdas[0].lower() in ("nombre", "") or set(celdas[0]) <= set("-: "):
            continue
        filas[celdas[0]] = {
            "commit": celdas[2],
            "aprobada": celdas[-1].lower().startswith(("sí", "si", "yes")),
        }
    return filas


def revisar_instalacion(info, comando):
    tipo = info["tipo"]

    if tipo == "skills update":
        bloquear("npx skills update actualiza sin escanear.", comando,
                 "Actualiza cada skill por separado con 'npx skills add' para que se re-escanee.")
    if tipo in ("mcp add", "ecc install"):
        bloquear(f"'{tipo}' necesita revisión manual.", comando,
                 "SkillSpector no cubre servidores MCP ni instaladores npm. Revisa el paquete "
                 "(publicador, descargas, fecha, scripts de instalación), fija la versión y pide aprobación al usuario.")

    url = url_de_fuente(info["fuente"])
    if not url:
        bloquear(f"No pude identificar el repositorio de '{tipo}'.", comando,
                 "Usa la URL completa de GitHub para que se pueda escanear.")
    if not shutil.which("skillspector"):
        bloquear("SkillSpector no está instalado, no se puede escanear.", comando,
                 "Instálalo: uv tool install --python 3.13 'skillspector[mcp] @ git+https://github.com/NVIDIA/skillspector.git'")

    registro = leer_registro()
    temporal = tempfile.mkdtemp(prefix="guardian_")
    try:
        repo = Path(temporal) / "repo"
        clon = subprocess.run(["git", "clone", "--depth", "1", "--quiet", url, str(repo)],
                              capture_output=True, text=True, timeout=180)
        if clon.returncode != 0:
            bloquear(f"No se pudo descargar {url} para escanearlo (¿existe?).", comando, clon.stderr.strip()[:300])
        commit = subprocess.run(["git", "-C", str(repo), "rev-parse", "HEAD"],
                                capture_output=True, text=True).stdout.strip()

        carpetas = buscar_carpetas_skill(repo, info["skills"])
        faltan = [s for s in info["skills"] if s not in carpetas]
        if faltan or not carpetas:
            bloquear(f"No encontré la(s) skill(s) {faltan or '(ninguna)'} en {url}.", comando)

        problemas = []
        for nombre, carpeta in carpetas.items():
            try:
                puntaje, completo, hallazgos = escanear(carpeta, nombre)
            except (subprocess.TimeoutExpired, OSError, ValueError) as error:
                problemas.append(f"{nombre}: el escaneo falló ({error}) -> se trata como CAUTION.")
                continue
            fila = registro.get(nombre)
            if puntaje is None or not completo:
                problemas.append(f"{nombre}: escaneo incompleto (puntaje {puntaje}) -> CAUTION.")
            elif puntaje > 50:
                problemas.append(f"{nombre}: puntaje {puntaje} -> DO NOT INSTALL.")
            elif puntaje > PUNTAJE_MAXIMO_SEGURO:
                problemas.append(f"{nombre}: puntaje {puntaje} -> CAUTION, necesita el 'sí' explícito del usuario.")
            elif not fila or not fila["aprobada"]:
                problemas.append(f"{nombre}: puntaje {puntaje} (SAFE) pero no está aprobada en SKILL_REGISTRY.md.")
            elif fila["commit"] and fila["commit"] not in ("-", "") and not commit.startswith(fila["commit"]):
                problemas.append(f"{nombre}: se aprobó el commit {fila['commit']} pero ahora es {commit[:12]}. Hay que re-aprobar.")
            if problemas and hallazgos and problemas[-1].startswith(nombre):
                problemas.extend(hallazgos)

        if problemas:
            bloquear("La instalación no pasó la política de skills.", comando,
                     f"Repo: {url} @ {commit[:12]}\n" + "\n".join(problemas) +
                     "\nReportes en .security/skill-scans/. Muéstrale los hallazgos al usuario y regístralos en SKILL_REGISTRY.md.")
        permitir(f"{tipo} aprobado ({url} @ {commit[:12]})", comando)
    finally:
        shutil.rmtree(temporal, ignore_errors=True)


# ---------------------------------------------------------------------------
# Programa principal
# ---------------------------------------------------------------------------

def main():
    try:
        evento = json.load(sys.stdin)
    except ValueError:
        # Si no llega un JSON válido no sabemos qué se va a ejecutar: bloqueamos.
        print("[guardian] No se pudo leer el evento del hook; se bloquea por seguridad.", file=sys.stderr)
        sys.exit(2)

    comando = (evento.get("tool_input") or {}).get("command") or ""
    if not comando.strip():
        sys.exit(0)

    motivo = revisar_peligrosos(comando)
    if motivo:
        bloquear(motivo, comando)

    instalacion = detectar_instalacion(comando)
    if instalacion:
        revisar_instalacion(instalacion, comando)

    permitir("sin riesgos detectados", comando)


if __name__ == "__main__":
    main()
