"""Sitio público: disponibilidad, solicitud de espacio y preinscripción (sin base de datos)."""

from datetime import date, datetime, time, timedelta

import pytest

from app.aplicacion.casos_uso.reportes.resumen_financiero import ResumenFinanciero
from app.aplicacion.casos_uso.sitio_publico.sitio_publico import (
    ConsultarDisponibilidad,
    GestionarSolicitudes,
    Preinscribir,
    SolicitarEspacio,
)
from app.aplicacion.casos_uso.autenticacion.recuperar_clave import hash_token
from app.dominio.excepciones.errores import Conflicto, DatoInvalido
from app.dominio.reglas import TERMINOS_VERSION, error_nombre_persona

AHORA = datetime(2026, 12, 1, 9, 0)  # martes
MIERCOLES = date(2026, 12, 2)
ESTADOS = {
    ("Pendiente", "solicitud"): 38, ("Aprobada", "solicitud"): 39, ("Rechazada", "solicitud"): 40,
    ("Por confirmar", "preinscripcion"): 31, ("Confirmada", "preinscripcion"): 32,
    ("En lista de espera", "preinscripcion"): 33,
}


class Repo:
    def __init__(self, periodo=True, cupos=None, publico=None, sede=None):
        self.solicitudes = {}
        self.preinscripciones = {}
        self.abierto = periodo
        edades = {"Infantil": (5, 11), "Adultos": (18, 99)}.get(publico, (None, None))
        self.convocatoria = {
            "idConvocatoria": 5, "nombre": "Hip Hop Kids", "periodo": "Matrícula 2027-1", "idPeriodo": 1,
            "fecha_inicio": date(2026, 11, 1), "fecha_fin": None, "idSede": sede, "sede": "Bello" if sede else "Todas las sedes",
            "idTipoPublico": 1 if publico else None, "tipoPublico": publico,
            "edadMin": edades[0], "edadMax": edades[1], "cupos": cupos,
        }

    def id_estado(self, nombre, categoria):
        return ESTADOS[(nombre, categoria)]

    def sede_publica(self, id_sede):
        return {"idSede": 1, "nombre": "Bello", "horaApertura": "07:00", "horaCierre": "21:00"} if id_sede == 1 else None

    def aulas_de_sede(self, id_sede):
        return [{"idAula": 1, "capacidad": 20}]

    def aula_activa(self, id_aula):
        return {"idAula": 1, "capacidad": 20, "idSede": 1, "sede": "Bello"} if id_aula == 1 else None

    def clases_del_dia(self, aulas, dia):
        return [{"idAula": 1, "hora_inicio": time(18), "hora_fin": time(19)}] if dia == "Miercoles" else []

    def clases_publicas_del_dia(self, dia):
        if dia != "Miercoles":
            return []
        return [
            {"idSede": 1, "sede": "Bello", "idAula": 2, "estilo": "Breaking", "nivel": "Básico", "edad_minima": 8,
             "edad_maxima": 12, "hora_inicio": time(18), "hora_fin": time(19), "capacidad": 15, "inscritos": 15},
            {"idSede": 1, "sede": "Bello", "idAula": 1, "estilo": "Hip Hop", "nivel": "Inicial", "edad_minima": None,
             "edad_maxima": None, "hora_inicio": time(17), "hora_fin": time(18), "capacidad": 20, "inscritos": 12},
        ]

    def reservas_del_dia(self, aulas, fecha, excluir=None):
        estado = {38: "Pendiente", 39: "Aprobada", 40: "Rechazada"}
        return [
            {**s, "estado": estado[s["idEstado"]]}
            for i, s in self.solicitudes.items()
            if s["fecha"] == fecha and i != excluir and s["idEstado"] in (38, 39)
        ]

    def crear_solicitud(self, datos):
        identificador = len(self.solicitudes) + 1
        self.solicitudes[identificador] = {**datos, "idSolicitud": identificador}
        return self.solicitud(identificador)

    def solicitud(self, identificador):
        s = self.solicitudes.get(identificador)
        if not s:
            return None
        nombres = {38: "Pendiente", 39: "Aprobada", 40: "Rechazada"}
        return {**s, "estado": nombres[s["idEstado"]], "sede": "Bello",
                "horaInicio": s["hora_inicio"].strftime("%H:%M"), "horaFin": s["hora_fin"].strftime("%H:%M")}

    def cambiar_estado_solicitud(self, identificador, id_estado):
        self.solicitudes[identificador]["idEstado"] = id_estado
        return self.solicitud(identificador)

    def periodos_publicos(self):
        return [{"idPeriodo": 1, "nombre": "Matrícula 2027-1", "inscripcionAbierta": self.abierto}] if self.abierto else []

    def convocatorias_de_periodos(self, ids):
        return [{**self.convocatoria, "ocupados": self._ocupados()}] if 1 in ids else []

    def _ocupados(self):
        return sum(1 for p in self.preinscripciones.values() if p["idEstado"] in (31, 32))

    def convocatoria_para_preinscribir(self, id_convocatoria):
        if id_convocatoria != 5:
            return None
        return {**self.convocatoria, "ocupados": self._ocupados(), "periodoAbierto": self.abierto}

    def en_espera_antes(self, id_convocatoria, id_preinscripcion):
        return sum(1 for i, p in self.preinscripciones.items() if p["idEstado"] == 33 and i < id_preinscripcion) + 1

    def nombre_tipo_documento(self, id_tipo):
        return {1: "Cedula de ciudadania", 2: "Tarjeta de identidad"}.get(id_tipo)

    def estilos_activos(self):
        return [{"idEstilo": 1}]

    def planes(self):
        return [{"idPlan": 1}]

    def preinscripcion_existe(self, id_convocatoria, documento):
        return any(p["documento"] == documento for p in self.preinscripciones.values())

    def crear_preinscripcion(self, datos):
        identificador = len(self.preinscripciones) + 1
        self.preinscripciones[identificador] = {**datos, "idPreinscripcion": identificador}
        estado = "En lista de espera" if datos["idEstado"] == 33 else "Por confirmar"
        return {**datos, "idPreinscripcion": identificador, "estado": estado, "sede": "Bello"}

    def confirmar_preinscripcion(self, token_hash, ahora, por_confirmar, confirmada):
        for p in self.preinscripciones.values():
            if p["token_hash"] and p["token_hash"] == token_hash and p["token_expira"] >= ahora and p["idEstado"] == por_confirmar:
                p.update(idEstado=confirmada, token_hash=None)
                return p["idPreinscripcion"]
        return None


class Correo:
    def __init__(self):
        self.enviados = []

    def enviar(self, destino, asunto, texto, html=None, **diseno):
        self.enviados.append((destino, texto))
        return True


def solicitud(**cambios):
    datos = {
        "nombre": "Ana Pérez", "email": "ANA@x.com", "telefono": "300 111 2233", "idAula": 1,
        "fecha": MIERCOLES, "hora_inicio": time(14), "hora_fin": time(15), "personas": 5, "mensaje": None,
    }
    return {**datos, **cambios}


def test_nombre_de_persona_no_acepta_numeros():
    assert error_nombre_persona("María José O'Neil-Ruiz") is None
    assert "números" in error_nombre_persona("Ana2 Pérez")
    assert error_nombre_persona("Ana_Pérez")


def test_disponibilidad_marca_clases_y_reservas_sin_datos_personales():
    repo = Repo()
    SolicitarEspacio(repo).crear(solicitud(), AHORA)
    dia = ConsultarDisponibilidad(repo).del_dia(1, MIERCOLES)
    franjas = dia["aulas"][0]["ocupado"]
    assert [f["motivo"] for f in franjas] == ["En revisión", "Clase"]
    assert all(set(f) == {"horaInicio", "horaFin", "motivo"} for f in franjas)


def test_clases_del_dia_muestran_lo_util_sin_datos_de_personas():
    clases = ConsultarDisponibilidad(Repo()).clases_de(MIERCOLES)
    assert [c["estilo"] for c in clases] == ["Hip Hop", "Breaking"]  # ordenadas por hora
    assert clases[0]["cuposLibres"] == 8 and clases[1]["cuposLibres"] == 0
    assert clases[1]["aula"] == "Aula 2" and clases[1]["edadMin"] == 8
    assert all("grupo" not in c and "instructor" not in c for c in clases)


@pytest.mark.parametrize(
    "cambios, error",
    [
        ({"hora_inicio": time(18, 30), "hora_fin": time(19, 30)}, Conflicto),  # cruza con una clase
        ({"hora_inicio": time(6), "hora_fin": time(8)}, DatoInvalido),  # antes de abrir
        ({"hora_inicio": time(15), "hora_fin": time(14)}, DatoInvalido),
        ({"fecha": date(2026, 11, 30)}, DatoInvalido),  # ya pasó
        ({"personas": 21}, DatoInvalido),  # supera la capacidad
        ({"telefono": "123"}, DatoInvalido),
    ],
)
def test_solicitud_invalida(cambios, error):
    with pytest.raises(error):
        SolicitarEspacio(Repo()).crear(solicitud(**cambios), AHORA)


def test_dos_solicitudes_no_se_cruzan_y_aprobar_revalida():
    repo = Repo()
    caso = SolicitarEspacio(repo, Correo())
    creada = caso.crear(solicitud(), AHORA)
    assert creada["estado"] == "Pendiente" and creada["correoEnviado"]
    with pytest.raises(Conflicto):
        caso.crear(solicitud(hora_inicio=time(14, 30), hora_fin=time(16)), AHORA)
    aprobada = GestionarSolicitudes(repo, Correo()).cambiar_estado(creada["idSolicitud"], 39)
    assert aprobada["estado"] == "Aprobada"
    with pytest.raises(Conflicto):
        GestionarSolicitudes(repo).cambiar_estado(creada["idSolicitud"], 40)


MARTA = {"nombre": "Marta Gómez", "idTipoDocumento": 1, "documento": "43.111.222", "telefono": "3104445566",
         "email": "marta@x.com"}


def preinscripcion(**cambios):
    datos = {
        "idConvocatoria": 5, "nombre": "Sofía Gómez", "idTipoDocumento": 2, "documento": "1.098.765.432",
        "fecha_nacimiento": date(2014, 3, 2), "telefono": "3001112233", "email": "Sofia@x.com",
        "idSede": 1, "idEstilo": None, "idPlan": 1, "experiencia": "  Dos años   de breaking ",
        "acudiente": dict(MARTA), "autorizaDatos": True,
        "aceptaTerminos": True, "terminosVersion": TERMINOS_VERSION,
    }
    return {**datos, **cambios}


def test_preinscripcion_solo_con_periodo_abierto():
    caso = Preinscribir(Repo(periodo=False))
    assert caso.estado_publico()["abierta"] is False
    with pytest.raises(Conflicto):
        caso.crear(preinscripcion(), AHORA)


@pytest.mark.parametrize(
    "cambios",
    [
        {"aceptaTerminos": False},
        {"terminosVersion": "2020-01"},
        {"autorizaDatos": False},  # el acudiente no autorizó los datos del menor
        {"idTipoDocumento": 1},  # cédula para un menor
        {"nombre": "Sofía 2"},
        {"idSede": None},  # convocatoria de todas las sedes: hay que elegir sede
    ],
)
def test_preinscripcion_invalida(cambios):
    with pytest.raises(DatoInvalido):
        Preinscribir(Repo()).crear(preinscripcion(**cambios), AHORA)


def test_preinscripcion_guarda_autorizacion_y_experiencia_sin_datos_del_acudiente():
    repo = Repo(sede=1)
    caso = Preinscribir(repo)
    creada = caso.crear(preinscripcion(idSede=None), AHORA)
    guardada = repo.preinscripciones[creada["idPreinscripcion"]]
    # Convocatoria de una sede: la sede sale de la convocatoria
    assert guardada["idSede"] == 1 and guardada["experiencia"] == "Dos años de breaking"
    # Los datos del acudiente se registran en la sede: el sitio solo guarda la autorización
    assert guardada["documento_acudiente"] is None and guardada["autoriza_datos"] is True
    assert "edad" not in guardada
    # Adulto: no se guardan datos de acudiente
    adulto = caso.crear(preinscripcion(documento="80111222", idTipoDocumento=1, fecha_nacimiento=date(1990, 1, 1)), AHORA)
    assert repo.preinscripciones[adulto["idPreinscripcion"]]["nombre_acudiente"] is None


def test_preinscripcion_respeta_el_publico_de_la_convocatoria():
    with pytest.raises(DatoInvalido, match=r"adultos \(18 a 99 años\)"):
        Preinscribir(Repo(publico="Adultos")).crear(preinscripcion(), AHORA)
    nina = preinscripcion(fecha_nacimiento=date(2017, 5, 1))
    assert Preinscribir(Repo(publico="Infantil")).crear(nina, AHORA)["estado"] == "Por confirmar"


def test_con_cupos_recibe_el_doble_y_luego_lista_de_espera():
    repo, correo = Repo(cupos=1), Correo()
    caso = Preinscribir(repo, correo, "https://sitio")
    primeras = [caso.crear(preinscripcion(documento=f"10987654{i}"), AHORA) for i in range(2)]
    assert not any(p["listaEspera"] for p in primeras)
    publica = caso.estado_publico()["periodos"][0]["convocatorias"][0]
    assert publica["limitePreinscripcion"] == 2 and publica["disponibles"] == 0 and publica["listaEspera"]
    tercera = caso.crear(preinscripcion(documento="1098765499"), AHORA)
    assert tercera["listaEspera"] and tercera["posicionEspera"] == 1 and tercera["estado"] == "En lista de espera"
    # En lista de espera no hay enlace de confirmación: el correo avisa su lugar
    assert repo.preinscripciones[tercera["idPreinscripcion"]]["token_hash"] is None
    assert "lista de espera" in correo.enviados[-1][1]


def test_preinscripcion_se_confirma_con_el_enlace_una_sola_vez():
    repo, correo = Repo(), Correo()
    caso = Preinscribir(repo, correo, "https://sitio")
    creada = caso.crear(preinscripcion(), AHORA)
    assert creada["correoEnviado"] and creada["email"] == "sofia@x.com"
    guardada = repo.preinscripciones[creada["idPreinscripcion"]]
    assert guardada["documento"] == "1098765432" and guardada["terminos_version"] == TERMINOS_VERSION
    token = correo.enviados[0][1].split("token=")[1].split()[0]
    assert guardada["token_hash"] == hash_token(token)  # solo se guarda el hash
    with pytest.raises(Conflicto):
        caso.crear(preinscripcion(), AHORA)
    assert "confirmado" in caso.confirmar(token, AHORA)["mensaje"]
    with pytest.raises(DatoInvalido):
        caso.confirmar(token, AHORA)


def test_enlace_vencido_no_confirma():
    repo, correo = Repo(), Correo()
    caso = Preinscribir(repo, correo, "https://sitio")
    caso.crear(preinscripcion(), AHORA)
    token = correo.enviados[0][1].split("token=")[1].split()[0]
    with pytest.raises(DatoInvalido):
        caso.confirmar(token, AHORA + timedelta(hours=49))


class ReportesMemoria:
    def mensualidades_por_mes(self, sede, desde, hasta, hoy):
        return [{"periodo": "2026-11", "esperado": 300, "recaudado": 200, "pendiente": 100, "cantidad": 3, "pagadas": 2}]

    def recibido_por_mes(self, sede, desde, hasta):
        return [{"periodo": "2026-10", "total": 50, "mensualidad": 50, "matricula": 0, "taller": 0, "cantidad": 1}]

    def vencidas(self, sede, hoy):
        return {"cantidad": 1, "valor": 100, "estudiantes": 1}

    def estudiantes(self, sede, hoy):
        return {"matriculados": 4, "con_vencidas": 1}

    def detalle_vencidas(self, sede, hoy):
        return []


def test_resumen_financiero_arma_la_serie_con_meses_vacios():
    resumen = ResumenFinanciero(ReportesMemoria()).ejecutar(None, "2026-11", 3, date(2026, 11, 26))
    assert [p["periodo"] for p in resumen["serie"]] == ["2026-09", "2026-10", "2026-11"]
    assert resumen["serie"][1]["recibido"] == 50 and resumen["serie"][0]["esperado"] == 0
    assert resumen["estudiantes"] == {"matriculados": 4, "conVencidas": 1, "alDia": 3}
    assert resumen["mensualidades"]["pendiente"] == 100


def test_menor_sin_datos_del_acudiente_pero_con_autorizacion_se_recibe():
    creada = Preinscribir(Repo()).crear(preinscripcion(acudiente=None), AHORA)
    assert creada["estado"] == "Por confirmar"
