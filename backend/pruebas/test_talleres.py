"""Talleres por sesiones: reglas del caso de uso con repositorios en memoria."""

from datetime import date, time
from decimal import Decimal

import pytest

from app.aplicacion.casos_uso.agenda.agenda import Agenda
from app.aplicacion.casos_uso.talleres.gestionar_talleres import GestionarTalleres
from app.dominio.excepciones.errores import Conflicto, DatoInvalido

HOY = date(2026, 12, 10)  # jueves


class AgendaMemoria:
    """Un grupo los jueves de 18:00 a 20:00 en el aula 1 con el instructor 5."""

    def eventos(self, desde, hasta, sede=None, instructor=None, aula=None):
        if desde.weekday() != 3:
            return []
        return [{"tipo": "Clase", "idReferencia": 7, "titulo": "Hip Hop A", "fecha": desde, "idAula": 1,
                 "idInstructor": 5, "hora_inicio": time(18), "hora_fin": time(20)}]

    def eventos_fechados_desde(self, desde, dia):
        return []

    def horarios_del_dia(self, dia):
        return []


class TalleresMemoria:
    def __init__(self):
        self.talleres = {}

    def obtener(self, i):
        t = self.talleres.get(i)
        if not t:
            return None
        sesiones = [{"fecha": s["fecha"].isoformat(), "hora_inicio": f"{s['hora_inicio']:%H:%M}",
                     "hora_fin": f"{s['hora_fin']:%H:%M}"} for s in t["sesiones"]]
        return {**t, "idTaller": i, "sesiones": sesiones, "estado": "Activo"}

    def crear(self, datos):
        i = len(self.talleres) + 1
        self.talleres[i] = {**datos, "inscritos": 0}
        return self.obtener(i)

    def actualizar(self, i, datos):
        self.talleres[i].update(datos)
        return self.obtener(i)

    def sede(self, i):
        return {"idEstado": 1, "hora_apertura": time(7), "hora_cierre": time(21)} if i == 1 else None

    def aula(self, i):
        return {1: {"idSede": 1, "capacidad": 20, "idEstado": 1}, 2: {"idSede": 1, "capacidad": 15, "idEstado": 1},
                3: {"idSede": 2, "capacidad": 25, "idEstado": 1}}.get(i)

    def instructor_activo_en_sede(self, instructor, sede):
        return (instructor, sede) in {(5, 1), (6, 1)}

    def estilo_activo(self, i):
        return i == 1


def sesion(dia, inicio=10, fin=12):
    return {"fecha": dia, "hora_inicio": time(inicio), "hora_fin": time(fin)}


def nuevo(**cambios):
    datos = {"descripcion": "Taller de freestyle", "valor": Decimal("30000"), "idSede": 1, "idAula": 2,
             "idInstructor": 6, "idEstilo": 1, "cupos": 10, "sesiones": [sesion(date(2026, 12, 12))]}
    return {**datos, **cambios}


@pytest.fixture
def gestor():
    return GestionarTalleres(TalleresMemoria(), Agenda(AgendaMemoria()), hoy=lambda: HOY)


def test_crea_taller_con_varias_sesiones(gestor):
    taller = gestor.crear(nuevo(sesiones=[sesion(date(2026, 12, 12)), sesion(date(2026, 12, 13))]))
    assert len(taller["sesiones"]) == 2


@pytest.mark.parametrize(
    "cambios, mensaje",
    [
        ({"idAula": 3}, "no pertenece a la sede"),
        ({"idInstructor": 9}, "no trabaja en esa sede"),
        ({"idEstilo": 4}, "estilo"),
        ({"cupos": 16}, "capacidad"),
        ({"sesiones": []}, "al menos una sesión"),
        ({"sesiones": [sesion(date(2026, 12, 12), 12, 10)]}, "posterior"),
        ({"sesiones": [sesion(date(2026, 12, 1))]}, "fechas pasadas"),
        ({"sesiones": [sesion(date(2026, 12, 12), 6, 8)]}, "atiende"),
        ({"sesiones": [sesion(date(2026, 12, 12), 10, 12), sesion(date(2026, 12, 12), 11, 13)]}, "se cruzan entre sí"),
    ],
)
def test_reglas_del_taller(gestor, cambios, mensaje):
    with pytest.raises(DatoInvalido, match=mensaje):
        gestor.crear(nuevo(**cambios))


def test_la_sesion_no_choca_con_una_clase_del_aula_o_del_instructor(gestor):
    with pytest.raises(Conflicto, match="aula ya está ocupada"):
        gestor.crear(nuevo(idAula=1, sesiones=[sesion(HOY, 19, 21)]))
    with pytest.raises(Conflicto, match="instructor ya tiene"):
        gestor.crear(nuevo(idInstructor=5, sesiones=[sesion(HOY, 17, 19)]))


def test_las_sesiones_dictadas_no_se_cambian_ni_se_borran(gestor):
    gestor.hoy = lambda: date(2026, 12, 5)
    taller = gestor.crear(nuevo(sesiones=[sesion(date(2026, 12, 7)), sesion(date(2026, 12, 14))]))
    gestor.hoy = lambda: HOY  # el 7 ya pasó
    with pytest.raises(DatoInvalido, match="ya se dictó"):
        gestor.actualizar(taller["idTaller"], {"sesiones": [sesion(date(2026, 12, 14))]})
    # Conservar la pasada y mover la futura sí se puede
    editado = gestor.actualizar(
        taller["idTaller"], {"sesiones": [sesion(date(2026, 12, 7)), sesion(date(2026, 12, 15))]}
    )
    assert [s["fecha"] for s in editado["sesiones"]] == ["2026-12-07", "2026-12-15"]


def test_los_cupos_no_bajan_de_los_inscritos(gestor):
    taller = gestor.crear(nuevo())
    gestor.repositorio.talleres[taller["idTaller"]]["inscritos"] = 6
    with pytest.raises(DatoInvalido, match="inscritos"):
        gestor.actualizar(taller["idTaller"], {"cupos": 5})


def test_taller_anterior_a_la_migracion_exige_completar_datos(gestor):
    gestor.repositorio.talleres[1] = {"descripcion": "Viejo", "valor": Decimal("0"), "idSede": None, "idAula": None,
                                      "idInstructor": None, "idEstilo": None, "cupos": None, "sesiones": [],
                                      "inscritos": 0}
    with pytest.raises(DatoInvalido, match="Completa"):
        gestor.actualizar(1, {"valor": Decimal("10000")})
