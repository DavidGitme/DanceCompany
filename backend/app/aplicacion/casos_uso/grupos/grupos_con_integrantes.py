"""Grupos que se arman con estudiantes aceptados en una convocatoria.

- Grupo de competencia: se crea desde Grupos (ya no es un módulo aparte). Nivel Avanzado
  por defecto en el formulario; sus integrantes son los aceptados de la sede.
- Grupo regular: al crearlo se pueden matricular aceptados de una convocatoria (misma
  sede y edad del nivel). Cada matrícula genera sus cuentas de cobro.
"""

from datetime import date

from app.aplicacion.casos_uso.grupos.gestionar_grupos import GestionarGrupos
from app.aplicacion.casos_uso.grupos_competencia.gestionar_grupos_competencia import GestionarGruposCompetencia
from app.aplicacion.casos_uso.matriculas.gestionar_matriculas import GestionarMatriculas
from app.dominio.excepciones.errores import DatoInvalido, ErrorDominio, NoEncontrado
from app.dominio.reglas import TIPO_GRUPO_COMPETENCIA, edad_en

CAMPOS_GRUPO = ("nombre", "idNivel", "idEstilo", "idInstructor", "idSede", "idAula", "capacidad")


class GruposConIntegrantes:
    def __init__(self, grupos: GestionarGrupos, competencia: GestionarGruposCompetencia, matriculas: GestionarMatriculas):
        self.grupos = grupos
        self.competencia = competencia
        self.matriculas = matriculas

    def _tipo_competencia(self) -> int:
        tipo = next((t for t in self.grupos.tipos() if t["nombre"] == TIPO_GRUPO_COMPETENCIA), None)
        if not tipo:
            raise DatoInvalido(f"Falta el tipo de grupo «{TIPO_GRUPO_COMPETENCIA}».")
        return tipo["idTipoGrupo"]

    # ---------- Candidatos ----------
    def candidatos(self, id_convocatoria: int, sede: int | None, id_nivel: int | None = None):
        """Aceptados de la convocatoria (de la sede). Con nivel, solo los que tienen la edad del nivel."""
        nivel = self.grupos.repositorio.rango_nivel(id_nivel) if id_nivel else None
        hoy = date.today()
        resultado = []
        for e in self.competencia.repositorio.aceptados(id_convocatoria, sede):
            edad = edad_en(e["fecha_nacimiento"], hoy) if e.get("fecha_nacimiento") else None
            if nivel and edad is not None and not (nivel["edadMin"] <= edad <= nivel["edadMax"]):
                continue
            resultado.append({**e, "edad": edad})
        return resultado

    # ---------- Competencia ----------
    def crear_competencia(self, datos: dict):
        integrantes = self.competencia._integrantes(datos["idConvocatoria"], datos["idSede"], datos["estudiantes"])
        grupo = self.grupos.crear(
            {**{c: datos[c] for c in CAMPOS_GRUPO}, "idTipoGrupo": self._tipo_competencia()}
        )
        self.competencia.repositorio.crear(grupo["idGrupo"], datos["idConvocatoria"], integrantes)
        return self.grupos.obtener(grupo["idGrupo"])

    def actualizar_competencia(self, id_grupo: int, datos: dict):
        actual = self.grupos.obtener(id_grupo)
        if not actual.get("idGrupoCompetencia"):
            raise NoEncontrado("grupo de competencia", "Ese grupo no es de competencia.")
        integrantes = self.competencia._integrantes(datos["idConvocatoria"], datos["idSede"], datos["estudiantes"])
        self.grupos.actualizar(id_grupo, {c: datos[c] for c in CAMPOS_GRUPO})
        self.competencia.repositorio.actualizar(actual["idGrupoCompetencia"], datos["idConvocatoria"], integrantes)
        return self.grupos.obtener(id_grupo)

    # ---------- Regular con aceptados ----------
    def crear_regular(self, datos: dict):
        aceptados = datos.pop("aceptados", None)
        if datos["idTipoGrupo"] == self._tipo_competencia():
            raise DatoInvalido("Usa «Nuevo grupo de competencia» para crear un grupo de competencia.")
        if not aceptados:
            return self.grupos.crear(datos)

        if aceptados.get("aceptaTerminos") is not True:
            raise DatoInvalido("Confirma que los estudiantes aceptaron los términos y condiciones en la sede.")
        estudiantes = list(dict.fromkeys(aceptados["estudiantes"]))
        if len(estudiantes) > datos["capacidad"]:
            raise DatoInvalido(f"Elegiste {len(estudiantes)} estudiantes y el grupo tiene {datos['capacidad']} cupos.")
        candidatos = {c["idEstudiante"]: c for c in self.candidatos(aceptados["idConvocatoria"], datos["idSede"])}
        if any(e not in candidatos for e in estudiantes):
            raise DatoInvalido("Solo se matriculan estudiantes de la sede aceptados en la convocatoria.")

        grupo = self.grupos.crear(datos)
        avisos = []
        for id_estudiante in estudiantes:
            try:
                self.matriculas.crear({
                    "idEstudiante": id_estudiante,
                    "idGrupo": grupo["idGrupo"],
                    "idPlan": candidatos[id_estudiante].get("idPlan") or aceptados["idPlan"],
                    "cuotas": 1,
                    "aceptaTerminos": True,
                    "terminosVersion": aceptados["terminosVersion"],
                })
            except ErrorDominio as error:
                avisos.append(f"{candidatos[id_estudiante]['nombre']}: {error.mensaje}")
        return {**self.grupos.obtener(grupo["idGrupo"]), "avisos": avisos}

