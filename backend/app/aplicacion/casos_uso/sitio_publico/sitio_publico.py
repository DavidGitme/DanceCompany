"""Casos de uso del sitio público y de su revisión en el panel.

- Disponibilidad: franjas ocupadas de cada aula en una fecha (clases semanales de grupos
  activos + solicitudes aprobadas o en revisión) dentro del horario de la sede.
- Solicitud de espacio: se guarda Pendiente; la sede la aprueba o rechaza en el panel.
- Preinscripción: a una convocatoria de un periodo de matrícula abierto; exige aceptar los
  términos y confirmar el correo con un enlace de un solo uso. Con cupos, pasado el doble
  de los cupos queda en lista de espera. No crea persona, estudiante ni cuenta: la
  inscripción sigue siendo presencial (el panel la convierte con «Inscribir»).
"""

import secrets
from datetime import date, datetime, time, timedelta

from app.aplicacion.casos_uso.autenticacion.recuperar_clave import hash_token
from app.dominio.excepciones.errores import Conflicto, DatoInvalido, NoEncontrado
from app.dominio.reglas import (
    PREINSCRIPCION_ATENDIDA,
    PREINSCRIPCION_DESCARTADA,
    PREINSCRIPCION_EN_ESPERA,
    ahora_colombia,
    cuotas_permitidas,
    limite_preinscripciones,
    CATEGORIA_PREINSCRIPCION,
    CATEGORIA_SOLICITUD,
    DIAS_ATENCION,
    EDAD_ADULTO,
    ESTADO_ACTIVO,
    ESTADO_INACTIVO,
    HORAS_CONFIRMAR_PREINSCRIPCION,
    PREINSCRIPCION_CONFIRMADA,
    PREINSCRIPCION_POR_CONFIRMAR,
    SOLICITUD_APROBADA,
    SOLICITUD_PENDIENTE,
    SOLICITUD_RECHAZADA,
    TERMINOS_VERSION,
    dia_de,
    edad_en,
    error_documento,
    error_nombre_persona,
    error_tipo_para_edad,
    normalizar_documento,
    normalizar_telefono,
    se_cruzan,
    telefono_valido,
)

MENSAJE_SIN_PERIODO = "La preinscripción no está abierta en este momento."


def _hora(texto_o_hora) -> time:
    if isinstance(texto_o_hora, time):
        return texto_o_hora
    return time.fromisoformat(str(texto_o_hora))


def _texto_hora(valor) -> str:
    return _hora(valor).strftime("%H:%M")


def _telefono(valor: str, campo: str = "El teléfono") -> str:
    telefono = normalizar_telefono(valor or "")
    if not telefono_valido(telefono):
        raise DatoInvalido(f"{campo} debe tener exactamente 10 dígitos.")
    return telefono


class ConsultarDisponibilidad:
    def __init__(self, repositorio):
        self.repositorio = repositorio

    def horario_sede(self, id_sede):
        sede = self.repositorio.sede_publica(id_sede)
        if not sede:
            raise NoEncontrado("sede", "La sede no existe o no está activa.")
        return sede

    def del_dia(self, id_sede: int, fecha: date):
        sede = self.horario_sede(id_sede)
        dia = dia_de(fecha)
        abierta = dia in DIAS_ATENCION and sede["horaApertura"] and sede["horaCierre"]
        aulas = self.repositorio.aulas_de_sede(id_sede)
        ids = [a["idAula"] for a in aulas]
        clases = self.repositorio.clases_del_dia(ids, dia) if abierta else []
        reservas = self.repositorio.reservas_del_dia(ids, fecha) if abierta else []
        resultado = []
        for aula in aulas:
            ocupado = [
                {"horaInicio": _texto_hora(c["hora_inicio"]), "horaFin": _texto_hora(c["hora_fin"]), "motivo": "Clase"}
                for c in clases if c["idAula"] == aula["idAula"]
            ] + [
                {
                    "horaInicio": _texto_hora(r["hora_inicio"]),
                    "horaFin": _texto_hora(r["hora_fin"]),
                    "motivo": "Reservado" if r["estado"] == SOLICITUD_APROBADA else "En revisión",
                }
                for r in reservas if r["idAula"] == aula["idAula"]
            ]
            ocupado.sort(key=lambda f: f["horaInicio"])
            resultado.append({**aula, "nombre": f"Aula {aula['idAula']}", "ocupado": ocupado})
        return {
            "idSede": sede["idSede"],
            "sede": sede["nombre"],
            "fecha": fecha,
            "dia": dia,
            "abierta": bool(abierta),
            "horaApertura": sede["horaApertura"] if abierta else None,
            "horaCierre": sede["horaCierre"] if abierta else None,
            "aulas": resultado,
        }

    def clases_de(self, fecha: date):
        """Clases de ese día en todas las sedes, con lo que sirve para decidir: estilo, nivel,
        edades, sede, aula y cupos libres. Ordenadas por hora."""
        dia = dia_de(fecha)
        if dia not in DIAS_ATENCION:
            return []
        clases = []
        for c in self.repositorio.clases_publicas_del_dia(dia):
            capacidad = c.get("capacidad")
            libres = max(0, capacidad - (c.get("inscritos") or 0)) if capacidad else None
            clases.append({
                "idSede": c["idSede"],
                "sede": c["sede"],
                "aula": f"Aula {c['idAula']}",
                "estilo": c["estilo"],
                "nivel": c["nivel"],
                "edadMin": c.get("edad_minima"),
                "edadMax": c.get("edad_maxima"),
                "horaInicio": _texto_hora(c["hora_inicio"]),
                "horaFin": _texto_hora(c["hora_fin"]),
                "cuposLibres": libres,
            })
        clases.sort(key=lambda c: (c["horaInicio"], c["idSede"]))
        return clases

    def validar_franja(self, id_aula, fecha: date, inicio: time, fin: time, ahora: datetime, excluir=None):
        """Devuelve el aula si la franja cabe en el horario y no se cruza con nada."""
        aula = self.repositorio.aula_activa(id_aula)
        if not aula:
            raise DatoInvalido("El aula no existe o no está disponible.")
        if fin <= inicio:
            raise DatoInvalido("La hora de fin debe ser posterior a la de inicio.")
        if fecha < ahora.date() or (fecha == ahora.date() and inicio <= ahora.time()):
            raise DatoInvalido("Elige una fecha y hora que todavía no hayan pasado.")
        sede = self.horario_sede(aula["idSede"])
        if dia_de(fecha) not in DIAS_ATENCION or not sede["horaApertura"]:
            raise DatoInvalido(f"La sede {sede['nombre']} no tiene horario de atención registrado.")
        apertura, cierre = _hora(sede["horaApertura"]), _hora(sede["horaCierre"])
        if inicio < apertura or fin > cierre:
            raise DatoInvalido(
                f"La sede {sede['nombre']} atiende de {sede['horaApertura']} a {sede['horaCierre']}."
            )
        for bloque in self.repositorio.clases_del_dia([id_aula], dia_de(fecha)):
            if se_cruzan(inicio, fin, _hora(bloque["hora_inicio"]), _hora(bloque["hora_fin"])):
                raise Conflicto("El aula tiene clase en ese horario. Elige otra franja o aula.")
        for reserva in self.repositorio.reservas_del_dia([id_aula], fecha, excluir):
            if se_cruzan(inicio, fin, _hora(reserva["hora_inicio"]), _hora(reserva["hora_fin"])):
                raise Conflicto("Esa franja ya está reservada o en revisión. Elige otra franja o aula.")
        return aula


class SolicitarEspacio:
    def __init__(self, repositorio, correo=None):
        self.repositorio = repositorio
        self.disponibilidad = ConsultarDisponibilidad(repositorio)
        self.correo = correo

    def crear(self, datos: dict, ahora: datetime | None = None):
        ahora = ahora or datetime.now()
        if error := error_nombre_persona(datos["nombre"]):
            raise DatoInvalido(error)
        datos["telefono"] = _telefono(datos["telefono"])
        datos["email"] = datos["email"].strip().lower()
        aula = self.disponibilidad.validar_franja(
            datos["idAula"], datos["fecha"], datos["hora_inicio"], datos["hora_fin"], ahora
        )
        if datos["personas"] > aula["capacidad"]:
            raise DatoInvalido(f"El aula admite máximo {aula['capacidad']} personas.")
        datos["idEstado"] = self.repositorio.id_estado(SOLICITUD_PENDIENTE, CATEGORIA_SOLICITUD)
        creada = self.repositorio.crear_solicitud(datos)
        enviado = False
        if self.correo:
            enviado = self.correo.enviar(
                datos["email"],
                "Recibimos tu solicitud de espacio · F&A Dance Company",
                f"Hola {datos['nombre']}:\n\n"
                f"Recibimos tu solicitud para el aula {aula['idAula']} de la sede {aula['sede']} "
                f"el {datos['fecha']:%d/%m/%Y} de {_texto_hora(datos['hora_inicio'])} a {_texto_hora(datos['hora_fin'])}.\n"
                "La sede la revisará y te responderá a este correo o a tu teléfono.\n"
                f"Número de seguimiento: {creada['idSolicitud']}.\n",
            )
        return {"idSolicitud": creada["idSolicitud"], "estado": creada["estado"], "correoEnviado": enviado}

    # ---------- Panel ----------
    def decidir(self, identificador: int, aprobar: bool, ahora: datetime | None = None):
        solicitud = self.repositorio.solicitud(identificador)
        if not solicitud:
            raise NoEncontrado("solicitud", "Solicitud no encontrada.")
        if solicitud["estado"] != SOLICITUD_PENDIENTE:
            raise Conflicto("Esta solicitud ya fue respondida.")
        if aprobar:
            # Al aprobar se revisa de nuevo: pudo crearse un grupo en esa aula después
            self.disponibilidad.validar_franja(
                solicitud["idAula"], solicitud["fecha"], _hora(solicitud["hora_inicio"]),
                _hora(solicitud["hora_fin"]), ahora or datetime.now(), excluir=identificador,
            )
        nombre = SOLICITUD_APROBADA if aprobar else SOLICITUD_RECHAZADA
        actualizada = self.repositorio.cambiar_estado_solicitud(
            identificador, self.repositorio.id_estado(nombre, CATEGORIA_SOLICITUD)
        )
        if self.correo:
            texto = (
                "La sede aprobó tu solicitud. Te esperamos en el horario acordado."
                if aprobar
                else "La sede no pudo aprobar tu solicitud para esa franja. Puedes pedir otra desde el sitio."
            )
            self.correo.enviar(
                solicitud["email"],
                f"Tu solicitud de espacio fue {nombre.lower()} · F&A Dance Company",
                f"Hola {solicitud['nombre']}:\n\n{texto}\n"
                f"Aula {solicitud['idAula']} · sede {solicitud['sede']} · {solicitud['fecha']:%d/%m/%Y} "
                f"de {solicitud['horaInicio']} a {solicitud['horaFin']}.\n",
            )
        return actualizada


def _convocatoria_publica(c: dict) -> dict:
    limite = limite_preinscripciones(c["cupos"])
    disponibles = None if limite is None else max(limite - c["ocupados"], 0)
    return {**c, "limitePreinscripcion": limite, "disponibles": disponibles, "listaEspera": disponibles == 0}


def _fecha_hora(valor: datetime) -> str:
    return f"{valor:%d/%m/%Y} a las {valor:%I:%M %p}".replace("AM", "a. m.").replace("PM", "p. m.")


class Preinscribir:
    """Preinscripción del sitio a una convocatoria de un periodo de matrícula abierto.

    Con cupos, se reciben hasta el doble de los cupos (FACTOR_CUPOS_PREINSCRIPCION); las
    siguientes quedan En lista de espera y se les avisa por correo y en pantalla.
    """

    def __init__(self, repositorio, correo=None, frontend_url: str = ""):
        self.repositorio = repositorio
        self.correo = correo
        self.frontend_url = frontend_url.rstrip("/")

    def estado_publico(self):
        periodos = self.repositorio.periodos_publicos()
        convocatorias = self.repositorio.convocatorias_de_periodos([p["idPeriodo"] for p in periodos])
        resultado = []
        for periodo in periodos:
            propias = [_convocatoria_publica(c) for c in convocatorias if c["idPeriodo"] == periodo["idPeriodo"]]
            # Un periodo sin convocatorias no tiene a qué preinscribirse
            if propias:
                resultado.append({**periodo, "convocatorias": propias})
        return {
            "abierta": any(p["inscripcionAbierta"] for p in resultado),
            "periodos": resultado,
            "terminosVersion": TERMINOS_VERSION,
        }

    def _acudiente(self, datos: dict, edad: int):
        """Menor de edad: acudiente completo y su autorización de datos. Adulto: nada."""
        acudiente = datos.pop("acudiente", None)
        autoriza = bool(datos.pop("autorizaDatos", False))
        vacio = {"nombre_acudiente": None, "idTipoDocAcudiente": None, "documento_acudiente": None,
                 "telefono_acudiente": None, "email_acudiente": None}
        if edad >= EDAD_ADULTO:
            datos.update(vacio, autoriza_datos=False)
            return
        if not acudiente:
            raise DatoInvalido("Para inscribir a un menor de edad escribe los datos de su acudiente.")
        if not autoriza:
            raise DatoInvalido(
                "El acudiente debe autorizar el tratamiento de los datos del menor para continuar."
            )
        nombre = " ".join(acudiente["nombre"].split())
        if error := error_nombre_persona(nombre):
            raise DatoInvalido(f"Acudiente: {error[0].lower()}{error[1:]}")
        tipo = self.repositorio.nombre_tipo_documento(acudiente["idTipoDocumento"])
        if not tipo:
            raise DatoInvalido("El tipo de documento del acudiente no existe.")
        documento = normalizar_documento(acudiente["documento"])
        if error := error_documento(tipo, documento):
            raise DatoInvalido(f"Acudiente: {error[0].lower()}{error[1:]}")
        if documento == datos["documento"]:
            raise DatoInvalido("El acudiente no puede ser la misma persona que se inscribe.")
        datos.update(
            nombre_acudiente=nombre,
            idTipoDocAcudiente=acudiente["idTipoDocumento"],
            documento_acudiente=documento,
            telefono_acudiente=_telefono(acudiente["telefono"], "El teléfono del acudiente"),
            email_acudiente=acudiente["email"].strip().lower(),
            autoriza_datos=True,
        )

    def crear(self, datos: dict, ahora: datetime | None = None):
        ahora = ahora or ahora_colombia()
        if datos.pop("aceptaTerminos") is not True or datos.get("terminosVersion") != TERMINOS_VERSION:
            raise DatoInvalido("Debes aceptar los términos y condiciones vigentes.")
        datos.pop("terminosVersion", None)
        convocatoria = self.repositorio.convocatoria_para_preinscribir(datos["idConvocatoria"])
        if not convocatoria or not convocatoria["periodoAbierto"]:
            raise Conflicto(MENSAJE_SIN_PERIODO)
        if convocatoria["fecha_fin"] and convocatoria["fecha_fin"] < ahora.date():
            raise Conflicto("Esta convocatoria ya cerró. Elige otra del periodo.")

        if error := error_nombre_persona(datos["nombre"]):
            raise DatoInvalido(error)
        tipo = self.repositorio.nombre_tipo_documento(datos["idTipoDocumento"])
        if not tipo:
            raise DatoInvalido("El tipo de documento no existe.")
        datos["documento"] = normalizar_documento(datos["documento"])
        if error := error_documento(tipo, datos["documento"]):
            raise DatoInvalido(error)
        if datos["fecha_nacimiento"] > ahora.date():
            raise DatoInvalido("La fecha de nacimiento no puede ser futura.")
        edad = edad_en(datos["fecha_nacimiento"], ahora.date())
        if error := error_tipo_para_edad(tipo, edad):
            raise DatoInvalido(error)
        minima, maxima = convocatoria["edadMin"], convocatoria["edadMax"]
        if minima is not None and not minima <= edad <= maxima:
            raise DatoInvalido(
                f"Esta convocatoria es para el público {convocatoria['tipoPublico'].lower()} "
                f"({minima} a {maxima} años) y la persona tiene {edad}."
            )
        datos["telefono"] = _telefono(datos["telefono"])
        datos["email"] = datos["email"].strip().lower()
        datos["experiencia"] = " ".join((datos.get("experiencia") or "").split()) or None

        # Convocatoria de una sede: esa sede. De todas: la que elija la persona
        if convocatoria["idSede"] is not None:
            datos["idSede"] = convocatoria["idSede"]
        elif not datos.get("idSede"):
            raise DatoInvalido("Elige la sede en la que quieres estudiar.")
        sede = self.repositorio.sede_publica(datos["idSede"])
        if not sede:
            raise DatoInvalido("La sede no existe o no está activa.")
        if datos.get("idEstilo") and datos["idEstilo"] not in {e["idEstilo"] for e in self.repositorio.estilos_activos()}:
            raise DatoInvalido("El estilo no existe o no está activo.")
        if datos.get("idPlan") and datos["idPlan"] not in {p["idPlan"] for p in self.repositorio.planes()}:
            raise DatoInvalido("El plan no existe o no está activo.")
        self._acudiente(datos, edad)

        if self.repositorio.preinscripcion_existe(convocatoria["idConvocatoria"], datos["documento"]):
            raise Conflicto(
                "Ya recibimos una preinscripción con ese documento en esta convocatoria. "
                "Revisa tu correo o comunícate con la sede."
            )
        publica = _convocatoria_publica(convocatoria)
        en_espera = publica["listaEspera"]
        token = None if en_espera else secrets.token_urlsafe(32)
        datos.update(
            terminos_version=TERMINOS_VERSION,
            token_hash=hash_token(token) if token else None,
            token_expira=ahora + timedelta(hours=HORAS_CONFIRMAR_PREINSCRIPCION) if token else None,
            idEstado=self.repositorio.id_estado(
                PREINSCRIPCION_EN_ESPERA if en_espera else PREINSCRIPCION_POR_CONFIRMAR, CATEGORIA_PREINSCRIPCION
            ),
        )
        creada = self.repositorio.crear_preinscripcion(datos)
        posicion = (
            self.repositorio.en_espera_antes(convocatoria["idConvocatoria"], creada["idPreinscripcion"])
            if en_espera else None
        )
        enviado = self._avisar(datos, creada, convocatoria, token, posicion) if self.correo else False
        return {
            "idPreinscripcion": creada["idPreinscripcion"],
            "estado": creada["estado"],
            "correoEnviado": enviado,
            "email": datos["email"],
            "convocatoria": convocatoria["nombre"],
            "listaEspera": en_espera,
            "posicionEspera": posicion,
        }

    def _avisar(self, datos, creada, convocatoria, token, posicion) -> bool:
        detalles = [
            ("Convocatoria", convocatoria["nombre"]),
            ("Periodo", convocatoria["periodo"]),
            ("Sede", creada["sede"]),
            ("Número de preinscripción", str(creada["idPreinscripcion"])),
        ]
        if posicion is not None:
            return self.correo.enviar(
                datos["email"],
                "Estás en lista de espera · F&A Dance Company",
                f"Hola {datos['nombre']}:\n\nRecibimos tu preinscripción a {convocatoria['nombre']}, pero los cupos "
                f"ya están completos. Quedaste de {posicion} en la lista de espera. Si se libera un cupo, te "
                "escribiremos a este correo.\n",
                titulo="Lista de espera",
                etiqueta="Preinscripción",
                saludo=f"Hola, {datos['nombre']}",
                parrafos=[
                    f"Recibimos tu preinscripción a {convocatoria['nombre']}, pero los cupos ya están completos.",
                    "Te guardamos el lugar en la lista de espera. Si se libera un cupo, te escribimos a este correo "
                    "para que termines la inscripción en la sede.",
                ],
                detalles=[("Tu lugar en la lista", f"#{posicion}"), *detalles],
                nota="No tienes que hacer nada más por ahora. Si ya no te interesa, responde a la sede para liberar tu lugar.",
            )
        enlace = f"{self.frontend_url}/confirmar-preinscripcion?token={token}"
        return self.correo.enviar(
            datos["email"],
            "Confirma tu correo · Preinscripción F&A Dance Company",
            f"Hola {datos['nombre']}:\n\nRecibimos tu preinscripción a {convocatoria['nombre']} en la sede "
            f"{creada['sede']}.\nConfirma tu correo con este enlace (vence en {HORAS_CONFIRMAR_PREINSCRIPCION} "
            f"horas):\n\n{enlace}\n\nDespués la sede te contactará para terminar la inscripción en persona.\n"
            "Si no hiciste esta solicitud, ignora este correo.\n",
            titulo="Ya casi estás dentro",
            etiqueta="Preinscripción",
            saludo=f"Hola, {datos['nombre']}",
            parrafos=[
                f"Recibimos tu preinscripción a {convocatoria['nombre']}. Confirma tu correo para apartar tu cupo.",
                "Después la sede te contactará para terminar la inscripción en persona.",
            ],
            detalles=detalles,
            boton=("Confirmar mi correo", enlace),
            nota=f"El enlace vence en {HORAS_CONFIRMAR_PREINSCRIPCION} horas. Si no hiciste esta solicitud, ignora este correo.",
        )

    def confirmar(self, token: str, ahora: datetime | None = None):
        id_preinscripcion = self.repositorio.confirmar_preinscripcion(
            hash_token(token),
            ahora or ahora_colombia(),
            self.repositorio.id_estado(PREINSCRIPCION_POR_CONFIRMAR, CATEGORIA_PREINSCRIPCION),
            self.repositorio.id_estado(PREINSCRIPCION_CONFIRMADA, CATEGORIA_PREINSCRIPCION),
        )
        if not id_preinscripcion:
            raise DatoInvalido("El enlace no es válido, ya se usó o venció.")
        return {"mensaje": "Tu correo quedó confirmado. La sede te contactará para terminar la inscripción."}


class GestionarPeriodos:
    def __init__(self, repositorio):
        self.repositorio = repositorio

    def listar(self, estado, buscar, pagina, tamano):
        datos, total = self.repositorio.listar_periodos(estado, buscar, pagina, tamano)
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def disponibles(self):
        return self.repositorio.periodos_disponibles()

    def obtener(self, identificador):
        periodo = self.repositorio.periodo(identificador)
        if not periodo:
            raise NoEncontrado("periodo", "Periodo no encontrado.")
        return periodo

    def _validar(self, datos, identificador=None):
        if datos["fecha_fin"] <= datos["fecha_inicio"]:
            raise DatoInvalido("El cierre debe ser posterior a la apertura.")
        cruzado = self.repositorio.periodo_cruzado(datos["fecha_inicio"], datos["fecha_fin"], identificador)
        if cruzado:
            raise Conflicto(f"Las fechas se cruzan con el periodo activo «{cruzado}».")

    def crear(self, datos):
        self._validar(datos)
        return self.repositorio.crear_periodo(datos)

    def actualizar(self, identificador, datos):
        self.obtener(identificador)
        self._validar(datos, identificador)
        return self.repositorio.actualizar_periodo(identificador, datos)

    def cambiar_estado(self, identificador, id_estado):
        periodo = self.obtener(identificador)
        if id_estado not in (ESTADO_ACTIVO, ESTADO_INACTIVO):
            raise DatoInvalido("El estado debe ser Activo o Inactivo.")
        if id_estado == ESTADO_ACTIVO:
            self._validar(periodo, identificador)
        return self.repositorio.cambiar_estado_periodo(identificador, id_estado)


class GestionarPlanes:
    def __init__(self, repositorio):
        self.repositorio = repositorio

    def listar(self, estado=None):
        planes = self.repositorio.planes(solo_activos=False)
        return [p for p in planes if estado is None or p["idEstado"] == estado]

    def obtener(self, identificador):
        plan = self.repositorio.plan(identificador)
        if not plan:
            raise NoEncontrado("plan", "Plan no encontrado.")
        return plan

    @staticmethod
    def _validar_cuotas(datos):
        if datos["meses"] % datos["cuotas"] != 0:
            raise DatoInvalido(
                f"Las cuotas deben repartir los {datos['meses']} meses por igual "
                f"(por ejemplo {', '.join(map(str, cuotas_permitidas(datos['meses'], datos['meses'])[:4]))})."
            )

    def crear(self, datos):
        self._validar_cuotas(datos)
        if self.repositorio.plan_nombre_existe(datos["nombre"]):
            raise Conflicto("Ya existe un plan con ese nombre.")
        return self.repositorio.crear_plan(datos)

    def actualizar(self, identificador, datos):
        self.obtener(identificador)
        self._validar_cuotas(datos)
        if self.repositorio.plan_nombre_existe(datos["nombre"], identificador):
            raise Conflicto("Ya existe un plan con ese nombre.")
        return self.repositorio.actualizar_plan(identificador, datos)

    def cambiar_estado(self, identificador, id_estado):
        self.obtener(identificador)
        if id_estado not in (ESTADO_ACTIVO, ESTADO_INACTIVO):
            raise DatoInvalido("El estado debe ser Activo o Inactivo.")
        return self.repositorio.cambiar_estado_plan(identificador, id_estado)


class GestionarPreinscripciones:
    """Panel: lista, filtros y cambio de estado. Cada cambio queda con su fecha y se avisa por correo."""

    MENSAJES = {
        PREINSCRIPCION_CONFIRMADA: (
            "Se liberó un cupo",
            "Buenas noticias: se liberó un cupo en {convocatoria} y tu preinscripción quedó confirmada.",
            "La sede {sede} te contactará para terminar la inscripción en persona.",
        ),
        PREINSCRIPCION_ATENDIDA: (
            "Tu preinscripción avanzó",
            "La sede {sede} ya atendió tu preinscripción a {convocatoria}.",
            "Si todavía no terminaste la inscripción, acércate a la sede con tu documento.",
        ),
        PREINSCRIPCION_DESCARTADA: (
            "Sobre tu preinscripción",
            "Esta vez no pudimos continuar con tu preinscripción a {convocatoria}.",
            "Puedes preinscribirte de nuevo en otra convocatoria o escribir a la sede {sede} si tienes dudas.",
        ),
        PREINSCRIPCION_EN_ESPERA: (
            "Lista de espera",
            "Tu preinscripción a {convocatoria} pasó a la lista de espera porque los cupos están completos.",
            "Si se libera un cupo te escribiremos a este correo.",
        ),
    }

    def __init__(self, repositorio, correo=None):
        self.repositorio = repositorio
        self.correo = correo

    def listar(self, estado, buscar, pagina, tamano, filtros=None):
        datos, total = self.repositorio.listar_preinscripciones(estado, buscar, pagina, tamano, filtros or {})
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def obtener(self, identificador):
        registro = self.repositorio.preinscripcion(identificador)
        if not registro:
            raise NoEncontrado("preinscripcion", "Preinscripción no encontrada.")
        return registro

    def cambiar_estado(self, identificador, id_estado):
        actual = self.obtener(identificador)
        if self.repositorio.categoria_de_estado(id_estado) != CATEGORIA_PREINSCRIPCION:
            raise DatoInvalido("El estado indicado no es un estado de preinscripción.")
        if actual["idEstado"] == id_estado:
            return actual
        if actual["idEstudiante"] is not None:
            raise Conflicto("Esta preinscripción ya se convirtió en una inscripción: no cambia de estado.")
        actualizada = self.repositorio.cambiar_estado_preinscripcion(identificador, id_estado)
        self._notificar(actualizada)
        return actualizada

    def _notificar(self, registro) -> bool:
        mensaje = self.MENSAJES.get(registro["estado"])
        if not mensaje or not self.correo:
            return False
        titulo, primero, segundo = (t.format(convocatoria=registro["convocatoria"], sede=registro["sede"]) for t in mensaje)
        return self.correo.enviar(
            registro["email"],
            f"{titulo} · F&A Dance Company",
            f"Hola {registro['nombre']}:\n\n{primero}\n{segundo}\n",
            titulo=titulo,
            etiqueta="Preinscripción",
            saludo=f"Hola, {registro['nombre']}",
            parrafos=[primero, segundo],
            detalles=[("Estado", registro["estado"]), ("Convocatoria", registro["convocatoria"]),
                      ("Sede", registro["sede"])],
        )


class GestionarSolicitudes:
    def __init__(self, repositorio, correo=None):
        self.repositorio = repositorio
        self.solicitar = SolicitarEspacio(repositorio, correo)

    def listar(self, estado, buscar, pagina, tamano, sede=None, fecha=None):
        datos, total = self.repositorio.listar_solicitudes(estado, buscar, pagina, tamano, sede, fecha)
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def obtener(self, identificador):
        registro = self.repositorio.solicitud(identificador)
        if not registro:
            raise NoEncontrado("solicitud", "Solicitud no encontrada.")
        return registro

    def cambiar_estado(self, identificador, id_estado):
        registro = self.obtener(identificador)
        aprobada = self.repositorio.id_estado(SOLICITUD_APROBADA, CATEGORIA_SOLICITUD)
        rechazada = self.repositorio.id_estado(SOLICITUD_RECHAZADA, CATEGORIA_SOLICITUD)
        if id_estado not in (aprobada, rechazada):
            raise DatoInvalido("Una solicitud solo se puede aprobar o rechazar.")
        return self.solicitar.decidir(registro["idSolicitud"], id_estado == aprobada)
