"""Talleres: actividad con precio, sede, aula, instructor, estilo, cupos y una o varias sesiones.

Reglas:
- Aula activa de la sede; instructor activo que trabaje en esa sede; estilo activo.
- Cupos: mayores que 0, sin pasar la capacidad del aula ni bajar de los ya inscritos.
- Cada sesión termina después de empezar, dentro del horario de la sede, sin repetirse ni
  cruzarse con otra sesión del taller, ni con clases, castings u otros talleres del aula o
  del instructor.
- Una sesión nueva no puede ser en el pasado; una sesión ya dictada no se cambia ni se borra.
"""

from datetime import date, time
from typing import Any

from app.aplicacion.casos_uso.agenda.agenda import Agenda
from app.aplicacion.casos_uso.gestionar_catalogo import GestionarCatalogo
from app.dominio.excepciones.errores import DatoInvalido
from app.dominio.reglas import ESTADO_ACTIVO, se_cruzan
from app.dominio.repositorios.repositorio_talleres import RepositorioTalleres

CAMPOS_LUGAR = ("idSede", "idAula", "idInstructor", "idEstilo", "cupos")


def _clave(sesion: dict[str, Any]) -> tuple:
    return (sesion["fecha"], sesion["hora_inicio"], sesion["hora_fin"])


def _normalizar(sesion: dict[str, Any]) -> dict[str, Any]:
    """Las sesiones guardadas vienen como texto (JSON); las nuevas, como fecha y hora."""

    def hora(valor):
        return valor if isinstance(valor, time) else time.fromisoformat(str(valor)[:5])

    fecha = sesion["fecha"] if isinstance(sesion["fecha"], date) else date.fromisoformat(str(sesion["fecha"]))
    return {"fecha": fecha, "hora_inicio": hora(sesion["hora_inicio"]), "hora_fin": hora(sesion["hora_fin"])}


class GestionarTalleres(GestionarCatalogo):
    recurso = "taller"
    mensaje_no_encontrado = "Taller no encontrado"
    campos = ("descripcion", "valor", *CAMPOS_LUGAR, "sesiones")
    repositorio: RepositorioTalleres

    def __init__(self, repositorio: RepositorioTalleres, agenda: Agenda | None = None, hoy=None):
        super().__init__(repositorio)
        self.agenda = agenda
        self.hoy = hoy or date.today

    def listar(self, estado, buscar, pagina, tamano, sede=None):
        datos, total = self.repositorio.listar(estado, buscar, pagina, tamano, sede)
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def crear(self, datos: dict[str, Any]) -> dict[str, Any]:
        datos = {**datos, "sesiones": [_normalizar(s) for s in datos.get("sesiones") or []]}
        return super().crear(datos)

    def actualizar(self, identificador: int, cambios: dict[str, Any]) -> dict[str, Any]:
        if cambios.get("sesiones") is not None:
            cambios = {**cambios, "sesiones": [_normalizar(s) for s in cambios["sesiones"]]}
        return super().actualizar(identificador, cambios)

    def valores_actuales(self, registro: dict[str, Any]) -> dict[str, Any]:
        return {**registro, "sesiones": [_normalizar(s) for s in registro.get("sesiones") or []]}

    def validar(self, datos: dict[str, Any], identificador: int | None = None) -> None:
        # Talleres creados antes de bd/09: al editarlos se exige completar lo que falta
        if any(datos.get(campo) is None for campo in CAMPOS_LUGAR) or not datos.get("sesiones"):
            raise DatoInvalido("Completa sede, aula, instructor, estilo, cupos y al menos una sesión.")
        actual = self.repositorio.obtener(identificador) if identificador else None

        sede = self.repositorio.sede(datos["idSede"])
        if not sede or sede["idEstado"] != ESTADO_ACTIVO:
            raise DatoInvalido("La sede no existe o está inactiva.")
        aula = self.repositorio.aula(datos["idAula"])
        if not aula or aula["idEstado"] != ESTADO_ACTIVO:
            raise DatoInvalido("El aula no existe o está inactiva.")
        if aula["idSede"] != datos["idSede"]:
            raise DatoInvalido("El aula no pertenece a la sede seleccionada.")
        if datos["cupos"] > aula["capacidad"]:
            raise DatoInvalido(f"El aula tiene capacidad para {aula['capacidad']} personas.")
        if actual and datos["cupos"] < actual.get("inscritos", 0):
            raise DatoInvalido(f"Ya hay {actual['inscritos']} inscritos: los cupos no pueden ser menos.")
        if not self.repositorio.instructor_activo_en_sede(datos["idInstructor"], datos["idSede"]):
            raise DatoInvalido("El instructor no existe, está inactivo o no trabaja en esa sede.")
        if not self.repositorio.estilo_activo(datos["idEstilo"]):
            raise DatoInvalido("El estilo no existe o está inactivo.")
        self._validar_sesiones(datos, sede, actual, identificador)

    def _validar_sesiones(self, datos, sede, actual, identificador) -> None:
        hoy = self.hoy()
        sesiones = sorted(datos["sesiones"], key=_clave)
        nuevas = {_clave(s) for s in sesiones}

        # Las sesiones ya dictadas no se cambian ni se borran
        if actual:
            for pasada in (s for s in self.valores_actuales(actual)["sesiones"] if s["fecha"] < hoy):
                if _clave(pasada) not in nuevas:
                    raise DatoInvalido(f"La sesión del {pasada['fecha']:%Y-%m-%d} ya se dictó: no se puede cambiar ni quitar.")
        guardadas = {_clave(s) for s in self.valores_actuales(actual)["sesiones"]} if actual else set()

        apertura, cierre = sede.get("hora_apertura"), sede.get("hora_cierre")
        for i, sesion in enumerate(sesiones):
            fecha, inicio, fin = _clave(sesion)
            if fin <= inicio:
                raise DatoInvalido(f"Sesión del {fecha:%Y-%m-%d}: la hora de fin debe ser posterior a la de inicio.")
            if fecha < hoy and _clave(sesion) not in guardadas:
                raise DatoInvalido(f"Sesión del {fecha:%Y-%m-%d}: no se programan sesiones en fechas pasadas.")
            if apertura and cierre and (inicio < apertura or fin > cierre):
                raise DatoInvalido(f"Sesión del {fecha:%Y-%m-%d}: la sede atiende de {apertura:%H:%M} a {cierre:%H:%M}.")
            siguiente = sesiones[i + 1] if i + 1 < len(sesiones) else None
            if siguiente and siguiente["fecha"] == fecha and se_cruzan(inicio, fin, siguiente["hora_inicio"], siguiente["hora_fin"]):
                raise DatoInvalido(f"Dos sesiones del {fecha:%Y-%m-%d} se cruzan entre sí.")
            # Las sesiones pasadas no se vuelven a revisar contra la agenda
            if self.agenda and fecha >= hoy:
                excluir = ("Taller", identificador) if identificador else None
                self.agenda.exigir_libre_en_fecha(fecha, inicio, fin, datos["idAula"], datos["idInstructor"], excluir)
