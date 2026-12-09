"""Castings y agenda: reglas del caso de uso con repositorios en memoria (sin base de datos)."""

from datetime import date, time
from decimal import Decimal

import pytest

from app.aplicacion.casos_uso.agenda.agenda import Agenda
from app.aplicacion.casos_uso.castings.gestionar_castings import GestionarCastings
from app.dominio.excepciones.errores import Conflicto, DatoInvalido, NoEncontrado
from app.dominio.reglas import se_cruzan

HOY = date(2026, 12, 10)  # jueves
ESTADOS = {
    ("Programado", "casting"): 26, ("Realizado", "casting"): 27, ("Cancelado", "casting"): 28,
    ("Citado", "casting_participante"): 29, ("Evaluado", "casting_participante"): 30,
    ("No asistio", "casting_participante"): 31,
}
NOMBRES = {v: k for k, v in ESTADOS.items()}


class AgendaMemoria:
    """Un grupo de los jueves de 18:00 a 20:00 en el aula 1 con el instructor 5."""

    def __init__(self, castings):
        self.castings = castings
        self.horario = [{"idHorario": 1, "idGrupo": 7, "titulo": "Hip Hop A", "idAula": 1, "idInstructor": 5,
                         "hora_inicio": time(18), "hora_fin": time(20), "dia": "Jueves"}]

    def eventos(self, desde, hasta, sede=None, instructor=None, aula=None):
        salida = [
            {**h, "tipo": "Clase", "idReferencia": h["idGrupo"], "fecha": desde}
            for h in self.horario if desde.weekday() == 3
        ]
        for c in self.castings.values():
            if desde <= c["fecha"] <= hasta and NOMBRES[c["idEstado"]][0] != "Cancelado":
                salida.append({**c, "tipo": "Casting", "idReferencia": c["idCasting"], "titulo": "Casting"})
        return salida

    def eventos_fechados_desde(self, desde, dia):
        return []

    def horarios_del_dia(self, dia):
        return [h for h in self.horario if h["dia"] == dia]


class CastingsMemoria:
    def __init__(self):
        self.castings, self.citas = {}, {}

    def _con_conteos(self, c):
        propios = [p for p in self.citas.values() if p["idCasting"] == c["idCasting"]]
        return {
            **c, "estado": NOMBRES[c["idEstado"]][0], "sede": "Bello", "instructor": "Ana", "estilo": "Hip Hop",
            "citados": len(propios), "evaluados": sum(1 for p in propios if p["idEstado"] == 30),
        }

    def listar(self, buscar, pagina, tamano, filtros):
        return list(self.castings.values()), len(self.castings)

    def obtener(self, i):
        return self._con_conteos(self.castings[i]) if i in self.castings else None

    def crear(self, datos):
        i = len(self.castings) + 1
        self.castings[i] = {**datos, "idCasting": i}
        return self.obtener(i)

    def actualizar(self, i, datos):
        self.castings[i].update(datos)
        return self.obtener(i)

    def cambiar_estado(self, i, e):
        self.castings[i]["idEstado"] = e
        return self.obtener(i)

    def de_instructor(self, i):
        return [self.obtener(c) for c, d in self.castings.items() if d["idInstructor"] == i]

    def id_estado(self, nombre, categoria):
        return ESTADOS[(nombre, categoria)]

    def estado(self, i):
        nombre, categoria = NOMBRES[i]
        return {"nombre": nombre, "categoria": categoria}

    def estados(self):
        return []

    def sede(self, i):
        return {"idEstado": 1, "hora_apertura": time(7), "hora_cierre": time(21)} if i in (1, 2) else None

    def aula(self, i):
        return {1: {"idSede": 1, "capacidad": 20, "idEstado": 1}, 2: {"idSede": 1, "capacidad": 15, "idEstado": 1}, 3: {"idSede": 2, "capacidad": 25, "idEstado": 1}}.get(i)

    def instructor_activo_en_sede(self, instructor, sede):
        return (instructor, sede) in {(5, 1), (6, 1)}

    def estilo_activo(self, i):
        return i == 1

    def nivel_activo(self, i):
        return i in (1, 2, 3)

    def instructor_por_documento(self, documento):
        return {"1000000005": 5, "1000000006": 6}.get(documento)

    def participantes(self, casting):
        return [self.participante(i) for i, p in self.citas.items() if p["idCasting"] == casting]

    def participante(self, i):
        p = self.citas.get(i)
        return {**p, "idParticipante": i, "estado": NOMBRES[p["idEstado"]][0]} if p else None

    def preinscripcion(self, i):
        return {10: {"idSede": 1, "estado": "Confirmada", "idEstudiante": None},
                11: {"idSede": 1, "estado": "Por confirmar", "idEstudiante": None},
                12: {"idSede": 2, "estado": "Confirmada", "idEstudiante": None}}.get(i)

    def estudiante(self, i):
        return {20: {"idSede": 1, "idEstado": 1}, 21: {"idSede": 1, "idEstado": 2}}.get(i)

    def candidatos(self, casting, sede):
        return []

    def agregar_participante(self, datos):
        i = len(self.citas) + 1
        self.citas[i] = dict(datos)
        return i

    def quitar_participante(self, i):
        del self.citas[i]

    def evaluar(self, i, datos):
        self.citas[i].update(datos)


def nuevo(**cambios):
    datos = {"tipo": "Grupal", "fecha": date(2026, 12, 12), "hora_inicio": time(10), "hora_fin": time(11),
             "idSede": 1, "idAula": 1, "idInstructor": 5, "idEstilo": 1, "cupos": 5, "observacion": None}
    return {**datos, **cambios}


@pytest.fixture
def gestor():
    repo = CastingsMemoria()
    return GestionarCastings(repo, Agenda(AgendaMemoria(repo.castings)), hoy=lambda: HOY)


def test_crea_casting_programado(gestor):
    casting = gestor.crear(nuevo())
    assert casting["estado"] == "Programado" and casting["citados"] == 0


@pytest.mark.parametrize(
    "cambios, mensaje",
    [
        ({"tipo": "Individual", "cupos": 2}, "un solo cupo"),
        ({"hora_fin": time(9)}, "posterior"),
        ({"idAula": 3}, "no pertenece a la sede"),
        ({"idInstructor": 9}, "no trabaja en esa sede"),
        ({"idEstilo": 4}, "estilo"),
        ({"cupos": 30}, "capacidad"),
        ({"hora_inicio": time(6), "hora_fin": time(7)}, "atiende"),
        ({"fecha": date(2026, 12, 1)}, "anterior a hoy"),
    ],
)
def test_reglas_al_crear(gestor, cambios, mensaje):
    with pytest.raises(DatoInvalido, match=mensaje):
        gestor.crear(nuevo(**cambios))


def test_no_se_cruza_con_una_clase_del_aula_ni_del_instructor(gestor):
    # El grupo Hip Hop A ocupa el aula 1 los jueves de 18:00 a 20:00 con el instructor 5
    with pytest.raises(Conflicto, match="aula ya está ocupada"):
        gestor.crear(nuevo(fecha=HOY, hora_inicio=time(19), hora_fin=time(20)))
    with pytest.raises(Conflicto, match="instructor ya tiene"):
        gestor.crear(nuevo(fecha=HOY, idAula=2, hora_inicio=time(17), hora_fin=time(18, 30), idInstructor=5))


def test_dos_castings_no_se_cruzan_pero_al_editar_se_excluye_a_si_mismo(gestor):
    primero = gestor.crear(nuevo())
    with pytest.raises(Conflicto):
        gestor.crear(nuevo(idInstructor=6, hora_inicio=time(10, 30), hora_fin=time(11, 30)))
    editado = gestor.actualizar(primero["idCasting"], {"hora_fin": time(11, 30)})
    assert editado["hora_fin"] == time(11, 30)


def test_citar_valida_origen_sede_estado_y_cupos(gestor):
    casting = gestor.crear(nuevo(tipo="Individual", cupos=1))
    i = casting["idCasting"]
    with pytest.raises(DatoInvalido, match="solo uno"):
        gestor.citar(i, {"idPreinscripcion": 10, "idEstudiante": 20})
    with pytest.raises(DatoInvalido, match="solo uno"):
        gestor.citar(i, {})
    with pytest.raises(DatoInvalido, match="confirmadas"):
        gestor.citar(i, {"idPreinscripcion": 11})
    with pytest.raises(DatoInvalido, match="otra sede"):
        gestor.citar(i, {"idPreinscripcion": 12})
    with pytest.raises(DatoInvalido, match="activos"):
        gestor.citar(i, {"idEstudiante": 21})
    citado = gestor.citar(i, {"idPreinscripcion": 10})
    assert citado["estado"] == "Citado"
    with pytest.raises(Conflicto, match="cupos"):
        gestor.citar(i, {"idEstudiante": 20})


def test_no_cita_dos_veces_a_la_misma_persona(gestor):
    i = gestor.crear(nuevo())["idCasting"]
    gestor.citar(i, {"idEstudiante": 20})
    with pytest.raises(Conflicto, match="ya está citada"):
        gestor.citar(i, {"idEstudiante": 20})


def test_el_instructor_evalua_solo_sus_castings_desde_el_dia_del_casting(gestor):
    i = gestor.crear(nuevo())["idCasting"]
    p = gestor.citar(i, {"idEstudiante": 20})["idParticipante"]
    evaluado = {"resultado": "Evaluado", "calificacion": Decimal("4.5"), "idNivelAsignado": 2}
    with pytest.raises(NoEncontrado):
        gestor.evaluar("1000000006", i, p, evaluado)  # otro instructor
    with pytest.raises(DatoInvalido, match="desde el día"):
        gestor.evaluar("1000000005", i, p, evaluado)  # el casting es el 12, hoy es 10
    gestor.hoy = lambda: date(2026, 12, 12)
    with pytest.raises(DatoInvalido, match="nivel"):
        gestor.evaluar("1000000005", i, p, {**evaluado, "idNivelAsignado": None})
    with pytest.raises(DatoInvalido, match="calificación"):
        gestor.evaluar("1000000005", i, p, {**evaluado, "calificacion": None})
    resultado = gestor.evaluar("1000000005", i, p, evaluado)
    assert resultado["estado"] == "Evaluado" and resultado["idNivelAsignado"] == 2
    # Sin nadie citado, el casting se cierra solo
    assert gestor.obtener(i)["estado"] == "Realizado"
    with pytest.raises(Conflicto, match="cerró"):
        gestor.evaluar("1000000005", i, p, evaluado)


def test_no_asistio_no_guarda_calificacion_ni_nivel(gestor):
    gestor.hoy = lambda: date(2026, 12, 12)
    i = gestor.crear(nuevo())["idCasting"]
    p = gestor.citar(i, {"idEstudiante": 20})["idParticipante"]
    r = gestor.evaluar("1000000005", i, p, {"resultado": "No asistio", "calificacion": Decimal("3"), "idNivelAsignado": 1})
    assert r["estado"] == "No asistio" and r["calificacion"] is None and r["idNivelAsignado"] is None


def test_cancelado_se_edita_y_se_vuelve_a_programar(gestor):
    i = gestor.crear(nuevo())["idCasting"]
    gestor.citar(i, {"idEstudiante": 20})
    gestor.hoy = lambda: date(2026, 12, 12)
    with pytest.raises(DatoInvalido, match="sin evaluar"):
        gestor.cambiar_estado(i, 27)
    gestor.cambiar_estado(i, 28)
    # Un casting cancelado se puede editar todo, estado incluido
    assert gestor.actualizar(i, {"cupos": 3})["cupos"] == 3
    with pytest.raises(DatoInvalido, match="sin evaluar"):
        gestor.actualizar(i, {"idEstado": 27})
    assert gestor.actualizar(i, {"idEstado": 26, "observacion": "Se reprograma"})["estado"] == "Programado"
    with pytest.raises(DatoInvalido, match="no es un estado de casting"):
        gestor.cambiar_estado(i, 29)


def test_cupos_no_bajan_de_los_citados(gestor):
    i = gestor.crear(nuevo(cupos=2))["idCasting"]
    gestor.citar(i, {"idEstudiante": 20})
    gestor.citar(i, {"idPreinscripcion": 10})
    with pytest.raises(DatoInvalido, match="citadas"):
        gestor.actualizar(i, {"cupos": 1})


def test_agenda_semanal_detecta_cruce_de_instructor():
    agenda = Agenda(AgendaMemoria({}))
    mensaje = agenda.cruce_semanal("Jueves", time(19), time(21), aula=2, instructor=5, excluir_grupo=8, hoy=HOY)
    assert mensaje and "instructor" in mensaje
    assert agenda.cruce_semanal("Jueves", time(19), time(21), 1, 5, excluir_grupo=7, hoy=HOY) is None
    assert se_cruzan(time(10), time(11), time(11), time(12)) is False
