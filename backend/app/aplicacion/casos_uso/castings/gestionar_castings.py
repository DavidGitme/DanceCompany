"""Castings: examen de nivelación de aspirantes (pre-matrícula) y estudiantes.

- El administrador programa la sesión (sede, aula, instructor, estilo, cupos) y cita a
  las personas. El instructor asignado evalúa desde su portal.
- Individual = un solo cupo. El aula debe ser de la sede y el instructor trabajar en ella.
- La franja no puede cruzarse con clases, otros castings ni talleres del aula o del instructor.
- Evaluado exige calificación (0 a 5) y nivel; No asistió no los lleva. Solo se evalúa
  desde el día del casting y mientras siga Programado. Cuando nadie queda Citado, el
  casting pasa a Realizado.
- El nivel asignado solo se registra y se sugiere al inscribir o matricular: no cambia grupos.
"""

from datetime import date
from typing import Any

from app.aplicacion.casos_uso.agenda.agenda import Agenda
from app.dominio.excepciones.errores import Conflicto, DatoInvalido, NoEncontrado
from app.dominio.reglas import (
    CASTING_CANCELADO,
    CASTING_PROGRAMADO,
    CASTING_REALIZADO,
    CATEGORIA_CASTING,
    CATEGORIA_PARTICIPANTE,
    ESTADO_ACTIVO,
    PARTICIPANTE_CITADO,
    PARTICIPANTE_EVALUADO,
    PARTICIPANTE_NO_ASISTIO,
    PREINSCRIPCION_ATENDIDA,
    PREINSCRIPCION_CONFIRMADA,
)
from app.dominio.repositorios.repositorio_castings import RepositorioCastings

CAMPOS = ("tipo", "fecha", "hora_inicio", "hora_fin", "idSede", "idAula", "idInstructor", "idEstilo", "cupos", "observacion")


class GestionarCastings:
    def __init__(self, repositorio: RepositorioCastings, agenda: Agenda | None = None, hoy=None):
        self.repositorio = repositorio
        self.agenda = agenda
        self.hoy = hoy or date.today

    # ---------- Consulta ----------
    def listar(self, buscar, pagina, tamano, filtros=None):
        datos, total = self.repositorio.listar(buscar, pagina, tamano, filtros or {})
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def obtener(self, identificador: int) -> dict[str, Any]:
        casting = self.repositorio.obtener(identificador)
        if not casting:
            raise NoEncontrado("casting", "Casting no encontrado.")
        return casting

    def estados(self):
        return self.repositorio.estados()

    # ---------- Crear y editar ----------
    def crear(self, datos: dict[str, Any]) -> dict[str, Any]:
        datos = {campo: datos.get(campo) for campo in CAMPOS}
        if datos["fecha"] < self.hoy():
            raise DatoInvalido("La fecha del casting no puede ser anterior a hoy.")
        self.validar(datos)
        datos["idEstado"] = self.repositorio.id_estado(CASTING_PROGRAMADO, CATEGORIA_CASTING)
        return self.repositorio.crear(datos)

    def actualizar(self, identificador: int, cambios: dict[str, Any]) -> dict[str, Any]:
        """Se edita todo, en cualquier estado (también el estado mismo)."""
        actual = self.obtener(identificador)
        datos = {campo: cambios.get(campo, actual.get(campo)) for campo in CAMPOS}
        if "observacion" in cambios:
            datos["observacion"] = cambios["observacion"]
        nuevo_estado = None
        if cambios.get("idEstado") and cambios["idEstado"] != actual.get("idEstado"):
            nuevo_estado = self._estado_de_casting(cambios["idEstado"])
        estado_final = nuevo_estado["nombre"] if nuevo_estado else actual["estado"]
        if datos["fecha"] != actual["fecha"] and datos["fecha"] < self.hoy() and estado_final == CASTING_PROGRAMADO:
            raise DatoInvalido("La fecha del casting no puede ser anterior a hoy.")
        if datos["cupos"] < actual["citados"]:
            raise DatoInvalido(f"Ya hay {actual['citados']} personas citadas: los cupos no pueden ser menos.")
        if datos["idSede"] != actual["idSede"] and actual["citados"]:
            raise DatoInvalido("No se puede cambiar la sede de un casting con personas citadas.")
        # Un casting cancelado ya no ocupa el aula ni al instructor
        self.validar(datos, identificador, revisar_agenda=estado_final != CASTING_CANCELADO)
        if nuevo_estado:
            self._validar_paso_a(nuevo_estado["nombre"], {**actual, **datos}, identificador)
        editado = self.repositorio.actualizar(identificador, datos)
        if nuevo_estado:
            editado = self.repositorio.cambiar_estado(identificador, cambios["idEstado"])
        return editado

    def validar(self, datos: dict[str, Any], identificador: int | None = None, revisar_agenda: bool = True) -> None:
        if datos["tipo"] == "Individual" and datos["cupos"] != 1:
            raise DatoInvalido("Un casting individual tiene un solo cupo.")
        if datos["hora_fin"] <= datos["hora_inicio"]:
            raise DatoInvalido("La hora de fin debe ser posterior a la hora de inicio.")
        sede = self.repositorio.sede(datos["idSede"])
        if not sede or sede["idEstado"] != ESTADO_ACTIVO:
            raise DatoInvalido("La sede no existe o está inactiva.")
        apertura, cierre = sede.get("hora_apertura"), sede.get("hora_cierre")
        if apertura and cierre and (datos["hora_inicio"] < apertura or datos["hora_fin"] > cierre):
            raise DatoInvalido(f"La sede atiende de {apertura:%H:%M} a {cierre:%H:%M}.")
        aula = self.repositorio.aula(datos["idAula"])
        if not aula or aula["idEstado"] != ESTADO_ACTIVO:
            raise DatoInvalido("El aula no existe o está inactiva.")
        if aula["idSede"] != datos["idSede"]:
            raise DatoInvalido("El aula no pertenece a la sede seleccionada.")
        if datos["cupos"] > aula["capacidad"]:
            raise DatoInvalido(f"El aula tiene capacidad para {aula['capacidad']} personas.")
        if not self.repositorio.instructor_activo_en_sede(datos["idInstructor"], datos["idSede"]):
            raise DatoInvalido("El instructor no existe, está inactivo o no trabaja en esa sede.")
        if not self.repositorio.estilo_activo(datos["idEstilo"]):
            raise DatoInvalido("El estilo no existe o está inactivo.")
        if self.agenda and revisar_agenda:
            excluir = ("Casting", identificador) if identificador else None
            self.agenda.exigir_libre_en_fecha(
                datos["fecha"], datos["hora_inicio"], datos["hora_fin"], datos["idAula"], datos["idInstructor"], excluir
            )

    # ---------- Estado del casting ----------
    def cambiar_estado(self, identificador: int, id_estado: int) -> dict[str, Any]:
        """Cualquier estado de casting; un cancelado se puede volver a programar."""
        casting = self.obtener(identificador)
        estado = self._estado_de_casting(id_estado)
        self._validar_paso_a(estado["nombre"], casting, identificador)
        return self.repositorio.cambiar_estado(identificador, id_estado)

    def _estado_de_casting(self, id_estado: int) -> dict[str, Any]:
        estado = self.repositorio.estado(id_estado)
        if not estado or estado["categoria"] != CATEGORIA_CASTING:
            raise DatoInvalido("El estado indicado no es un estado de casting.")
        return estado

    def _validar_paso_a(self, nombre: str, casting: dict[str, Any], identificador: int) -> None:
        if nombre == CASTING_REALIZADO:
            if casting["fecha"] > self.hoy():
                raise DatoInvalido("Un casting solo se marca Realizado desde el día en que se hace.")
            if any(p["estado"] == PARTICIPANTE_CITADO for p in self.repositorio.participantes(identificador)):
                raise DatoInvalido("Aún hay personas sin evaluar: el instructor debe registrar su resultado.")
        # Volver a programar ocupa otra vez el aula y al instructor
        if nombre == CASTING_PROGRAMADO and casting.get("estado") == CASTING_CANCELADO and self.agenda:
            self.agenda.exigir_libre_en_fecha(
                casting["fecha"], casting["hora_inicio"], casting["hora_fin"], casting["idAula"],
                casting["idInstructor"], ("Casting", identificador),
            )

    def _exigir_programado(self, casting: dict[str, Any], accion: str) -> None:
        if casting["estado"] != CASTING_PROGRAMADO:
            raise Conflicto(f"El casting está {casting['estado'].lower()}: ya no se puede {accion}.")

    # ---------- Participantes ----------
    def participantes(self, identificador: int):
        self.obtener(identificador)
        return self.repositorio.participantes(identificador)

    def candidatos(self, identificador: int):
        casting = self.obtener(identificador)
        return self.repositorio.candidatos(identificador, casting["idSede"])

    def citar(self, identificador: int, datos: dict[str, Any]):
        casting = self.obtener(identificador)
        self._exigir_programado(casting, "citar personas")
        id_pre, id_est = datos.get("idPreinscripcion"), datos.get("idEstudiante")
        if (id_pre is None) == (id_est is None):
            raise DatoInvalido("Indica la pre-matrícula o el estudiante (solo uno).")
        if casting["citados"] >= casting["cupos"]:
            raise Conflicto(f"El casting ya tiene sus {casting['cupos']} cupos ocupados.")
        if id_pre is not None:
            pre = self.repositorio.preinscripcion(id_pre)
            if not pre:
                raise NoEncontrado("pre-matrícula", "La pre-matrícula no existe.")
            if pre["idSede"] != casting["idSede"]:
                raise DatoInvalido("La pre-matrícula es de otra sede.")
            if pre["estado"] not in (PREINSCRIPCION_CONFIRMADA, PREINSCRIPCION_ATENDIDA) or pre["idEstudiante"]:
                raise DatoInvalido("Solo se citan pre-matrículas confirmadas que aún no son estudiantes.")
        else:
            estudiante = self.repositorio.estudiante(id_est)
            if not estudiante:
                raise NoEncontrado("estudiante", "El estudiante no existe.")
            if estudiante["idSede"] != casting["idSede"] or estudiante["idEstado"] != ESTADO_ACTIVO:
                raise DatoInvalido("Solo se citan estudiantes activos de la sede del casting.")
        if any(
            (id_pre and p["idPreinscripcion"] == id_pre) or (id_est and p["idEstudiante"] == id_est)
            for p in self.repositorio.participantes(identificador)
        ):
            raise Conflicto("Esa persona ya está citada a este casting.")
        nuevo = self.repositorio.agregar_participante({
            "idCasting": identificador,
            "idPreinscripcion": id_pre,
            "idEstudiante": id_est,
            "idEstado": self.repositorio.id_estado(PARTICIPANTE_CITADO, CATEGORIA_PARTICIPANTE),
        })
        return self.repositorio.participante(nuevo)

    def quitar(self, identificador: int, id_participante: int) -> None:
        casting = self.obtener(identificador)
        participante = self._participante_de(identificador, id_participante)
        self._exigir_programado(casting, "quitar personas")
        if participante["estado"] != PARTICIPANTE_CITADO:
            raise Conflicto("Esa persona ya tiene resultado: no se puede quitar.")
        self.repositorio.quitar_participante(id_participante)

    def _participante_de(self, identificador: int, id_participante: int) -> dict[str, Any]:
        participante = self.repositorio.participante(id_participante)
        if not participante or participante["idCasting"] != identificador:
            raise NoEncontrado("participante", "Esa persona no está citada a este casting.")
        return participante

    # ---------- Portal del instructor ----------
    def instructor_de(self, documento: str) -> int:
        id_instructor = self.repositorio.instructor_por_documento(documento)
        if not id_instructor:
            raise NoEncontrado("instructor", "No se encontró el instructor de esta cuenta.")
        return id_instructor

    def de_instructor(self, documento: str):
        id_instructor = self.instructor_de(documento)
        return [
            {**c, "participantes": self.repositorio.participantes(c["idCasting"])}
            for c in self.repositorio.de_instructor(id_instructor)
        ]

    def evaluar(self, documento: str, identificador: int, id_participante: int, datos: dict[str, Any]):
        """El instructor asignado registra el resultado: Evaluado (calificación y nivel) o No asistió."""
        casting = self.obtener(identificador)
        if casting["idInstructor"] != self.instructor_de(documento):
            # No se revela si el casting existe
            raise NoEncontrado("casting", "Casting no encontrado.")
        if casting["estado"] == CASTING_CANCELADO:
            raise Conflicto("El casting está cancelado.")
        if casting["estado"] != CASTING_PROGRAMADO:
            raise Conflicto("El casting ya se cerró: los resultados no cambian.")
        if casting["fecha"] > self.hoy():
            raise DatoInvalido("Los resultados se registran desde el día del casting.")
        self._participante_de(identificador, id_participante)

        resultado = datos["resultado"]
        if resultado == PARTICIPANTE_EVALUADO:
            if datos.get("calificacion") is None:
                raise DatoInvalido("Escribe la calificación (de 0 a 5).")
            if not datos.get("idNivelAsignado"):
                raise DatoInvalido("Asigna el nivel del estudiante.")
            if not self.repositorio.nivel_activo(datos["idNivelAsignado"]):
                raise DatoInvalido("El nivel no existe o está inactivo.")
            cambios = {"calificacion": datos["calificacion"], "idNivelAsignado": datos["idNivelAsignado"]}
        elif resultado == PARTICIPANTE_NO_ASISTIO:
            cambios = {"calificacion": None, "idNivelAsignado": None}
        else:
            raise DatoInvalido("El resultado debe ser Evaluado o No asistió.")
        self.repositorio.evaluar(id_participante, {
            **cambios,
            "observacion": datos.get("observacion"),
            "idEstado": self.repositorio.id_estado(resultado, CATEGORIA_PARTICIPANTE),
        })
        # Cuando nadie queda citado, el casting se cierra solo
        if not any(p["estado"] == PARTICIPANTE_CITADO for p in self.repositorio.participantes(identificador)):
            self.repositorio.cambiar_estado(identificador, self.repositorio.id_estado(CASTING_REALIZADO, CATEGORIA_CASTING))
        return self.repositorio.participante(id_participante)
