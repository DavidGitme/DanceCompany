"""Agenda de programas de formación y de instructores, y control de cruces.

Una misma regla para todo lo que ocupa un aula o a un instructor:
- Clases: bloques semanales de los grupos (tabla horario).
- Castings: una fecha y una franja.
- Talleres: una o varias sesiones con fecha y franja.

Dos actividades se cruzan si comparten aula o instructor y sus franjas se tocan
(una empieza antes de que la otra termine).
"""

from datetime import date, time, timedelta
from typing import Any

from app.dominio.excepciones.errores import Conflicto, DatoInvalido
from app.dominio.reglas import DIAS_MAXIMOS_AGENDA, dia_de, se_cruzan
from app.dominio.repositorios.repositorio_agenda import RepositorioAgenda

NOMBRE_TIPO = {"Clase": "la clase", "Casting": "el casting", "Taller": "el taller"}


def _hora(valor: time) -> str:
    return f"{valor:%H:%M}"


def mensaje_cruce(evento: dict[str, Any], recurso: str, fecha_o_dia: str) -> str:
    """'El aula ya está ocupada el Lunes de 10:00 a 11:00 por la clase «Hip Hop A».'"""
    quien = "El aula ya está ocupada" if recurso == "aula" else "El instructor ya tiene otra actividad"
    return (
        f"{quien} el {fecha_o_dia} de {_hora(evento['hora_inicio'])} a {_hora(evento['hora_fin'])}: "
        f"{NOMBRE_TIPO.get(evento.get('tipo', 'Clase'), 'la actividad')} «{evento['titulo']}»."
    )


def _choca(evento, inicio, fin, aula, instructor) -> str | None:
    """'aula' o 'instructor' si el evento ocupa ese recurso en la franja; None si no."""
    if not se_cruzan(inicio, fin, evento["hora_inicio"], evento["hora_fin"]):
        return None
    if aula is not None and evento.get("idAula") == aula:
        return "aula"
    if instructor is not None and evento.get("idInstructor") == instructor:
        return "instructor"
    return None


class Agenda:
    def __init__(self, repositorio: RepositorioAgenda):
        self.repositorio = repositorio

    # ---------- Consulta ----------
    def eventos(self, desde: date, dias: int = 7, sede=None, instructor=None, aula=None):
        if not 1 <= dias <= DIAS_MAXIMOS_AGENDA:
            raise DatoInvalido(f"La agenda se consulta de 1 a {DIAS_MAXIMOS_AGENDA} días.")
        hasta = desde + timedelta(days=dias - 1)
        return self.repositorio.eventos(desde, hasta, sede, instructor, aula)

    # ---------- Cruces de una fecha (castings y sesiones de taller) ----------
    def cruce_en_fecha(
        self, fecha: date, inicio: time, fin: time, aula: int | None, instructor: int | None,
        excluir: tuple[str, int] | None = None,
    ) -> str | None:
        """Mensaje del primer cruce, o None si la franja está libre."""
        for evento in self.repositorio.eventos(fecha, fecha, None, None, None):
            if excluir and (evento["tipo"], evento["idReferencia"]) == excluir:
                continue
            recurso = _choca(evento, inicio, fin, aula, instructor)
            if recurso:
                return mensaje_cruce(evento, recurso, f"{fecha:%Y-%m-%d}")
        return None

    def exigir_libre_en_fecha(self, *args, **kwargs) -> None:
        mensaje = self.cruce_en_fecha(*args, **kwargs)
        if mensaje:
            raise Conflicto(mensaje)

    # ---------- Cruces semanales (horario de los grupos) ----------
    def cruce_semanal(
        self, dia: str, inicio: time, fin: time, aula: int | None, instructor: int | None,
        excluir_grupo: int | None, hoy: date,
    ) -> str | None:
        """Un bloque semanal no puede chocar con otro grupo ni con castings o talleres futuros."""
        for bloque in self.repositorio.horarios_del_dia(dia):
            if bloque["idGrupo"] == excluir_grupo:
                continue
            recurso = _choca(bloque, inicio, fin, aula, instructor)
            if recurso:
                return mensaje_cruce({**bloque, "tipo": "Clase"}, recurso, dia)
        for evento in self.repositorio.eventos_fechados_desde(hoy, dia):
            recurso = _choca(evento, inicio, fin, aula, instructor)
            if recurso:
                return mensaje_cruce(evento, recurso, f"{evento['fecha']:%Y-%m-%d} ({dia_de(evento['fecha'])})")
        return None
