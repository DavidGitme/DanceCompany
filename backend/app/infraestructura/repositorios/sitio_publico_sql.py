"""Consultas del sitio público (bd/07_sitio_publico.sql) y de sus módulos del panel.

Lo público solo devuelve lo necesario para elegir: aulas, capacidad y franjas
ocupadas. Nunca nombres de estudiantes, grupos ni datos de quien pidió un espacio.
"""

from sqlalchemy import text

from app.dominio.reglas import (
    CATEGORIA_PREINSCRIPCION,
    CATEGORIA_SOLICITUD,
    ESTADO_ACTIVO,
    PREINSCRIPCION_ATENDIDA,
    PREINSCRIPCION_CONFIRMADA,
    PREINSCRIPCION_EN_ESPERA,
    PREINSCRIPCION_POR_CONFIRMAR,
    SOLICITUD_APROBADA,
    SOLICITUD_PENDIENTE,
    ahora_colombia,
)
from app.infraestructura.bd.consultas import RepositorioBaseSql, buscar_en, listar_paginado, sin_tildes


def _filas(resultado):
    return [dict(fila) for fila in resultado.mappings()]


def _hora(valor):
    return valor.strftime("%H:%M") if valor is not None else None


class RepositorioSitioPublicoSql(RepositorioBaseSql):
    # ---------- Estados por categoría ----------
    def id_estado(self, nombre: str, categoria: str) -> int | None:
        return self.sesion.execute(
            text("SELECT idEstado FROM estados WHERE nombre = :n AND categoria = :c"),
            {"n": nombre, "c": categoria},
        ).scalar()

    def estados_de(self, categoria: str):
        return _filas(self.sesion.execute(
            text('SELECT idEstado AS "idEstado", nombre FROM estados WHERE categoria = :c ORDER BY orden'),
            {"c": categoria},
        ))

    # ---------- Catálogos públicos ----------
    def planes(self, solo_activos=True):
        filtro = "WHERE p.idEstado = :activo" if solo_activos else ""
        return _filas(self.sesion.execute(
            text(
                'SELECT p.idPlan AS "idPlan", p.nombre, p.meses, p.valor, p.cuotas, p.descripcion, '
                f'p.idEstado AS "idEstado", es.nombre AS estado FROM plan p '
                f"JOIN estados es ON es.idEstado = p.idEstado {filtro} ORDER BY p.meses"
            ),
            {"activo": ESTADO_ACTIVO},
        ))

    def plan(self, id_plan):
        return next((p for p in self.planes(False) if p["idPlan"] == id_plan), None)

    def actualizar_plan(self, id_plan, datos):
        self._guardar(
            "UPDATE plan SET nombre = :nombre, meses = :meses, valor = :valor, cuotas = :cuotas, "
            "descripcion = :descripcion "
            "WHERE idPlan = :id",
            {**datos, "id": id_plan},
        )
        return self.plan(id_plan)

    def crear_plan(self, datos):
        nuevo = self._guardar(
            "INSERT INTO plan (nombre, meses, valor, cuotas, descripcion) "
            "VALUES (:nombre, :meses, :valor, :cuotas, :descripcion) "
            "RETURNING idPlan",
            datos,
        ).scalar_one()
        return self.plan(nuevo)

    def cambiar_estado_plan(self, id_plan, id_estado):
        self._guardar("UPDATE plan SET idEstado = :e WHERE idPlan = :id", {"e": id_estado, "id": id_plan})
        return self.plan(id_plan)

    def plan_nombre_existe(self, nombre, excluir=None):
        return self.sesion.execute(
            text(f"SELECT 1 FROM plan WHERE {sin_tildes('nombre')} = {sin_tildes(':n')} AND idPlan <> :ex"),
            {"n": nombre, "ex": excluir or 0},
        ).first() is not None

    def sedes_publicas(self):
        filas = _filas(self.sesion.execute(
            text(
                'SELECT idSede AS "idSede", nombre, direccion, hora_apertura, hora_cierre FROM sede '
                "WHERE idEstado = :activo ORDER BY idSede"
            ),
            {"activo": ESTADO_ACTIVO},
        ))
        for fila in filas:
            fila["horaApertura"] = _hora(fila.pop("hora_apertura"))
            fila["horaCierre"] = _hora(fila.pop("hora_cierre"))
        return filas

    def sede_publica(self, id_sede):
        return next((s for s in self.sedes_publicas() if s["idSede"] == id_sede), None)

    def estilos_activos(self):
        return _filas(self.sesion.execute(
            text('SELECT idEstilo AS "idEstilo", nombre FROM estilo WHERE idEstado = :a ORDER BY nombre'),
            {"a": ESTADO_ACTIVO},
        ))

    def tipos_documento(self):
        return _filas(self.sesion.execute(
            text('SELECT idTipoDocumento AS id, nombre FROM tipo_documento ORDER BY idTipoDocumento')
        ))

    def nombre_tipo_documento(self, id_tipo):
        return self.sesion.execute(
            text("SELECT nombre FROM tipo_documento WHERE idTipoDocumento = :id"), {"id": id_tipo}
        ).scalar()

    # ---------- Disponibilidad de aulas ----------
    def aulas_de_sede(self, id_sede):
        return _filas(self.sesion.execute(
            text(
                'SELECT idAula AS "idAula", capacidad FROM aula '
                "WHERE idSede = :sede AND idEstado = :activo ORDER BY idAula"
            ),
            {"sede": id_sede, "activo": ESTADO_ACTIVO},
        ))

    def aula_activa(self, id_aula):
        fila = self.sesion.execute(
            text(
                'SELECT a.idAula AS "idAula", a.capacidad, a.idSede AS "idSede", s.nombre AS sede '
                "FROM aula a JOIN sede s ON s.idSede = a.idSede "
                "WHERE a.idAula = :id AND a.idEstado = :activo AND s.idEstado = :activo"
            ),
            {"id": id_aula, "activo": ESTADO_ACTIVO},
        ).mappings().first()
        return dict(fila) if fila else None

    def clases_del_dia(self, aulas: list[int], dia: str):
        """Bloques semanales de grupos activos en esas aulas ese día de la semana."""
        if not aulas:
            return []
        return _filas(self.sesion.execute(
            text(
                'SELECT g.idAula AS "idAula", h.hora_inicio, h.hora_fin FROM horario h '
                "JOIN grupo g ON g.idGrupo = h.idGrupo "
                "WHERE g.idAula = ANY(:aulas) AND g.idEstado = :activo AND h.dia_semana = :dia "
                "ORDER BY h.hora_inicio"
            ),
            {"aulas": aulas, "activo": ESTADO_ACTIVO, "dia": dia},
        ))

    def clases_publicas_del_dia(self, dia: str):
        """Clases de grupos activos ese día de la semana en sedes activas: estilo, nivel, edades,
        sede, aula y cupos. Sin nombres de grupos, instructores ni estudiantes."""
        return _filas(self.sesion.execute(
            text(
                'SELECT s.idSede AS "idSede", s.nombre AS sede, g.idAula AS "idAula", '
                "est.nombre AS estilo, n.nombre AS nivel, n.edad_minima, n.edad_maxima, "
                "h.hora_inicio, h.hora_fin, g.capacidad, "
                "(SELECT COUNT(*) FROM matricula m JOIN estudiante e ON e.idEstudiante = m.idEstudiante "
                "  WHERE m.idGrupo = g.idGrupo AND m.idEstado = :activo AND e.idEstado = :activo) AS inscritos "
                "FROM horario h "
                "JOIN grupo g ON g.idGrupo = h.idGrupo "
                "JOIN sede s ON s.idSede = g.idSede "
                "JOIN estilo est ON est.idEstilo = g.idEstilo "
                "JOIN nivel n ON n.idNivel = g.idNivel "
                "WHERE g.idEstado = :activo AND s.idEstado = :activo AND h.dia_semana = :dia "
                "ORDER BY h.hora_inicio, s.idSede"
            ),
            {"activo": ESTADO_ACTIVO, "dia": dia},
        ))

    def reservas_del_dia(self, aulas: list[int], fecha, excluir=None):
        """Solicitudes aprobadas o en revisión de esas aulas en esa fecha."""
        if not aulas:
            return []
        return _filas(self.sesion.execute(
            text(
                'SELECT s.idAula AS "idAula", s.hora_inicio, s.hora_fin, es.nombre AS estado '
                "FROM solicitud_espacio s JOIN estados es ON es.idEstado = s.idEstado "
                "WHERE s.idAula = ANY(:aulas) AND s.fecha = :fecha AND es.categoria = :cat "
                "AND es.nombre IN (:aprobada, :pendiente) AND s.idSolicitud <> :excluir "
                "ORDER BY s.hora_inicio"
            ),
            {
                "aulas": aulas, "fecha": fecha, "cat": CATEGORIA_SOLICITUD, "excluir": excluir or 0,
                "aprobada": SOLICITUD_APROBADA, "pendiente": SOLICITUD_PENDIENTE,
            },
        ))

    # ---------- Solicitudes de espacio ----------
    COLUMNAS_SOLICITUD = """
        s.idSolicitud AS "idSolicitud", s.nombre, s.email, s.telefono, s.idAula AS "idAula",
        a.idSede AS "idSede", se.nombre AS sede, a.capacidad, s.fecha,
        to_char(s.hora_inicio, 'HH24:MI') AS "horaInicio", to_char(s.hora_fin, 'HH24:MI') AS "horaFin",
        s.personas, s.mensaje, s.creado, s.idEstado AS "idEstado", es.nombre AS estado
    """
    ORIGEN_SOLICITUD = """
        FROM solicitud_espacio s
        JOIN aula a ON a.idAula = s.idAula
        JOIN sede se ON se.idSede = a.idSede
        JOIN estados es ON es.idEstado = s.idEstado
    """

    def crear_solicitud(self, datos):
        nuevo = self._guardar(
            "INSERT INTO solicitud_espacio (nombre, email, telefono, idAula, fecha, hora_inicio, hora_fin, "
            "personas, mensaje, idEstado) VALUES (:nombre, :email, :telefono, :idAula, :fecha, :hora_inicio, "
            ":hora_fin, :personas, :mensaje, :idEstado) RETURNING idSolicitud",
            datos,
        ).scalar_one()
        return self.solicitud(nuevo)

    def solicitud(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {self.COLUMNAS_SOLICITUD} {self.ORIGEN_SOLICITUD} WHERE s.idSolicitud = :id"),
            {"id": identificador},
        ).mappings().first()
        if not fila:
            return None
        datos = dict(fila)
        datos["hora_inicio"], datos["hora_fin"] = datos["horaInicio"], datos["horaFin"]
        return datos

    def listar_solicitudes(self, estado, buscar, pagina, tamano, sede=None, fecha=None):
        filtros, parametros = [], {}
        if estado is not None:
            filtros.append("s.idEstado = :estado")
            parametros["estado"] = estado
        if sede is not None:
            filtros.append("a.idSede = :sede")
            parametros["sede"] = sede
        if fecha is not None:
            filtros.append("s.fecha = :fecha")
            parametros["fecha"] = fecha
        if buscar:
            filtros.append(
                buscar_en("s.nombre", "s.email", "s.telefono", "se.nombre", "s.idAula", "s.fecha", "es.nombre")
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        return listar_paginado(
            self.sesion, self.COLUMNAS_SOLICITUD, self.ORIGEN_SOLICITUD, filtros, parametros,
            "s.fecha DESC, s.hora_inicio", pagina, tamano,
        )

    def cambiar_estado_solicitud(self, identificador, id_estado):
        self._guardar("UPDATE solicitud_espacio SET idEstado = :e WHERE idSolicitud = :id",
                      {"e": id_estado, "id": identificador})
        return self.solicitud(identificador)

    # ---------- Periodos de matrícula ----------
    # La vigencia y si la inscripción está abierta se calculan con la hora de Colombia (:ahora)
    COLUMNAS_PERIODO = """
        pm.idPeriodo AS "idPeriodo", pm.nombre, pm.fecha_inicio, pm.fecha_fin, pm.foto_url AS "fotoUrl",
        pm.idEstado AS "idEstado", es.nombre AS estado,
        CASE WHEN :ahora < pm.fecha_inicio THEN 'Próximo'
             WHEN :ahora > pm.fecha_fin THEN 'Cerrado' ELSE 'Abierto' END AS vigencia,
        (pm.idEstado = :activo AND :ahora BETWEEN pm.fecha_inicio AND pm.fecha_fin) AS "inscripcionAbierta",
        (SELECT COUNT(*) FROM convocatoria c WHERE c.idPeriodo = pm.idPeriodo) AS convocatorias,
        (SELECT COUNT(*) FROM preinscripcion pr JOIN convocatoria c ON c.idConvocatoria = pr.idConvocatoria
          WHERE c.idPeriodo = pm.idPeriodo) AS preinscripciones,
        -- Sedes donde está disponible: las de sus convocatorias (sin sede = todas las sedes activas)
        COALESCE((SELECT array_agg(s.nombre ORDER BY s.idSede) FROM sede s
                   WHERE s.idEstado = :activo AND EXISTS (
                     SELECT 1 FROM convocatoria c WHERE c.idPeriodo = pm.idPeriodo
                        AND (c.idSede IS NULL OR c.idSede = s.idSede))), '{}') AS sedes
    """
    ORIGEN_PERIODO = "FROM periodo_matricula pm JOIN estados es ON es.idEstado = pm.idEstado"

    def _p(self, **extra):
        return {"ahora": ahora_colombia(), "activo": ESTADO_ACTIVO, **extra}

    def listar_periodos(self, estado, buscar, pagina, tamano):
        filtros, parametros = [], self._p()
        if estado is not None:
            filtros.append("pm.idEstado = :estado")
            parametros["estado"] = estado
        if buscar:
            filtros.append(buscar_en("pm.nombre", "es.nombre", "pm.fecha_inicio"))
            parametros["buscar"] = f"%{buscar.strip()}%"
        return listar_paginado(
            self.sesion, self.COLUMNAS_PERIODO, self.ORIGEN_PERIODO, filtros, parametros,
            "pm.fecha_inicio DESC", pagina, tamano,
        )

    def periodo(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {self.COLUMNAS_PERIODO} {self.ORIGEN_PERIODO} WHERE pm.idPeriodo = :id"),
            self._p(id=identificador),
        ).mappings().first()
        return dict(fila) if fila else None

    def periodos_disponibles(self):
        """Periodos activos, para elegirlos en una convocatoria."""
        return _filas(self.sesion.execute(
            text(
                'SELECT idPeriodo AS "idPeriodo", nombre, fecha_inicio, fecha_fin FROM periodo_matricula '
                "WHERE idEstado = :activo ORDER BY fecha_inicio DESC"
            ),
            {"activo": ESTADO_ACTIVO},
        ))

    def periodos_publicos(self):
        """Periodos activos abiertos o por abrir, para el sitio (los cerrados no se muestran)."""
        return _filas(self.sesion.execute(
            text(
                f"SELECT {self.COLUMNAS_PERIODO} {self.ORIGEN_PERIODO} "
                "WHERE pm.idEstado = :activo AND pm.fecha_fin >= :ahora ORDER BY pm.fecha_inicio"
            ),
            self._p(),
        ))

    def periodo_cruzado(self, inicio, fin, excluir=None):
        """Otro periodo activo que se cruza con esas fechas."""
        return self.sesion.execute(
            text(
                "SELECT nombre FROM periodo_matricula WHERE idEstado = :activo AND idPeriodo <> :ex "
                "AND fecha_inicio <= :fin AND fecha_fin >= :inicio LIMIT 1"
            ),
            {"activo": ESTADO_ACTIVO, "ex": excluir or 0, "inicio": inicio, "fin": fin},
        ).scalar()

    def crear_periodo(self, datos):
        nuevo = self._guardar(
            "INSERT INTO periodo_matricula (nombre, fecha_inicio, fecha_fin, foto_url) "
            "VALUES (:nombre, :fecha_inicio, :fecha_fin, :foto_url) RETURNING idPeriodo",
            datos,
        ).scalar_one()
        return self.periodo(nuevo)

    def actualizar_periodo(self, identificador, datos):
        self._guardar(
            "UPDATE periodo_matricula SET nombre = :nombre, fecha_inicio = :fecha_inicio, fecha_fin = :fecha_fin, "
            "foto_url = :foto_url WHERE idPeriodo = :id",
            {**datos, "id": identificador},
        )
        return self.periodo(identificador)

    def cambiar_estado_periodo(self, identificador, id_estado):
        self._guardar("UPDATE periodo_matricula SET idEstado = :e WHERE idPeriodo = :id",
                      {"e": id_estado, "id": identificador})
        return self.periodo(identificador)

    # ---------- Convocatorias de matrícula (públicas) ----------
    # Ocupan cupo de pre-matrícula las confirmadas, las atendidas y las que esperan
    # confirmar el correo con el enlace todavía vigente.
    OCUPADOS = """(SELECT COUNT(*) FROM preinscripcion pr JOIN estados ep ON ep.idEstado = pr.idEstado
                    WHERE pr.idConvocatoria = c.idConvocatoria AND ep.categoria = :cat_pre
                      AND (ep.nombre IN (:confirmada, :atendida)
                           OR (ep.nombre = :por_confirmar AND pr.token_expira >= :ahora)))"""
    COLUMNAS_CONVOCATORIA_PUBLICA = f"""
        c.idConvocatoria AS "idConvocatoria", c.nombre, c.descripcion, c.fecha_inicio, c.fecha_fin,
        c.idPeriodo AS "idPeriodo", c.idSede AS "idSede", COALESCE(s.nombre, 'Todas las sedes') AS sede,
        c.idTipoPublico AS "idTipoPublico", tp.nombre AS "tipoPublico",
        tp.edad_minima AS "edadMin", tp.edad_maxima AS "edadMax", c.cupos,
        {OCUPADOS} AS ocupados
    """
    ORIGEN_CONVOCATORIA_PUBLICA = """
        FROM convocatoria c
        JOIN periodo_matricula pm ON pm.idPeriodo = c.idPeriodo
        LEFT JOIN sede s ON s.idSede = c.idSede
        LEFT JOIN tipo_publico tp ON tp.idTipoPublico = c.idTipoPublico
    """

    def _p_cupos(self, **extra):
        return self._p(
            cat_pre=CATEGORIA_PREINSCRIPCION, confirmada=PREINSCRIPCION_CONFIRMADA,
            atendida=PREINSCRIPCION_ATENDIDA, por_confirmar=PREINSCRIPCION_POR_CONFIRMAR, **extra,
        )

    def convocatorias_de_periodos(self, ids_periodo: list[int]):
        """Convocatorias vigentes de esos periodos (por fechas de la convocatoria)."""
        if not ids_periodo:
            return []
        return _filas(self.sesion.execute(
            text(
                f"SELECT {self.COLUMNAS_CONVOCATORIA_PUBLICA} {self.ORIGEN_CONVOCATORIA_PUBLICA} "
                "WHERE c.idPeriodo = ANY(:periodos) AND (c.fecha_fin IS NULL OR c.fecha_fin >= CAST(:ahora AS date)) "
                "ORDER BY tp.edad_minima NULLS FIRST, c.nombre"
            ),
            self._p_cupos(periodos=ids_periodo),
        ))

    def convocatoria_para_preinscribir(self, id_convocatoria):
        """Bloquea la fila de la convocatoria: dos personas no toman el último cupo a la vez."""
        fila = self.sesion.execute(
            text(
                f"SELECT {self.COLUMNAS_CONVOCATORIA_PUBLICA}, pm.nombre AS periodo, "
                '(pm.idEstado = :activo AND :ahora BETWEEN pm.fecha_inicio AND pm.fecha_fin) AS "periodoAbierto" '
                f"{self.ORIGEN_CONVOCATORIA_PUBLICA} WHERE c.idConvocatoria = :id FOR UPDATE OF c"
            ),
            self._p_cupos(id=id_convocatoria),
        ).mappings().first()
        return dict(fila) if fila else None

    def en_espera_antes(self, id_convocatoria, id_preinscripcion):
        """Posición en la lista de espera (cuántas hay antes + 1)."""
        return self.sesion.execute(
            text(
                "SELECT COUNT(*) + 1 FROM preinscripcion pr JOIN estados ep ON ep.idEstado = pr.idEstado "
                "WHERE pr.idConvocatoria = :c AND ep.nombre = :espera AND ep.categoria = :cat "
                "AND pr.idPreinscripcion < :id"
            ),
            {"c": id_convocatoria, "espera": PREINSCRIPCION_EN_ESPERA, "cat": CATEGORIA_PREINSCRIPCION,
             "id": id_preinscripcion},
        ).scalar_one()

    # ---------- Pre-matrículas ----------
    COLUMNAS_PREINSCRIPCION = """
        pr.idPreinscripcion AS "idPreinscripcion", pr.idConvocatoria AS "idConvocatoria", c.nombre AS convocatoria,
        c.idPeriodo AS "idPeriodo", pm.nombre AS periodo,
        pr.nombre, pr.idTipoDocumento AS "idTipoDocumento", td.nombre AS "tipoDocumento", pr.documento,
        pr.fecha_nacimiento, date_part('year', age(CAST(:ahora AS date), pr.fecha_nacimiento))::int AS edad,
        pr.telefono, pr.email, pr.idSede AS "idSede", se.nombre AS sede,
        pr.idEstilo AS "idEstilo", est.nombre AS estilo, pr.idPlan AS "idPlan", pl.nombre AS plan,
        pr.experiencia,
        pr.nombre_acudiente AS "nombreAcudiente", pr.idTipoDocAcudiente AS "idTipoDocAcudiente",
        tda.nombre AS "tipoDocAcudiente", pr.documento_acudiente AS "documentoAcudiente",
        pr.telefono_acudiente AS "telefonoAcudiente", pr.email_acudiente AS "emailAcudiente",
        pr.autoriza_datos AS "autorizaDatos",
        pr.fecha_confirmacion AS "fechaConfirmacion", pr.creado, pr.fecha_estado AS "fechaEstado",
        pr.idEstudiante AS "idEstudiante", pr.idEstado AS "idEstado", es.nombre AS estado,
        (SELECT cp.idNivelAsignado FROM casting_participante cp JOIN casting ca ON ca.idCasting = cp.idCasting
          WHERE cp.idPreinscripcion = pr.idPreinscripcion AND cp.idNivelAsignado IS NOT NULL
          ORDER BY ca.fecha DESC LIMIT 1) AS "idNivelSugerido",
        (SELECT n.nombre FROM casting_participante cp JOIN casting ca ON ca.idCasting = cp.idCasting
          JOIN nivel n ON n.idNivel = cp.idNivelAsignado
          WHERE cp.idPreinscripcion = pr.idPreinscripcion ORDER BY ca.fecha DESC LIMIT 1) AS "nivelSugerido"
    """
    ORIGEN_PREINSCRIPCION = """
        FROM preinscripcion pr
        JOIN convocatoria c ON c.idConvocatoria = pr.idConvocatoria
        LEFT JOIN periodo_matricula pm ON pm.idPeriodo = c.idPeriodo
        JOIN tipo_documento td ON td.idTipoDocumento = pr.idTipoDocumento
        LEFT JOIN tipo_documento tda ON tda.idTipoDocumento = pr.idTipoDocAcudiente
        JOIN sede se ON se.idSede = pr.idSede
        LEFT JOIN estilo est ON est.idEstilo = pr.idEstilo
        LEFT JOIN plan pl ON pl.idPlan = pr.idPlan
        JOIN estados es ON es.idEstado = pr.idEstado
    """

    def preinscripcion(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {self.COLUMNAS_PREINSCRIPCION} {self.ORIGEN_PREINSCRIPCION} WHERE pr.idPreinscripcion = :id"),
            self._p(id=identificador),
        ).mappings().first()
        return dict(fila) if fila else None

    def listar_preinscripciones(self, estado, buscar, pagina, tamano, filtros=None):
        condiciones, parametros = [], self._p()
        columnas = {"estado": "pr.idEstado", "sede": "pr.idSede", "convocatoria": "pr.idConvocatoria",
                    "periodo": "c.idPeriodo"}
        for clave, valor in {"estado": estado, **(filtros or {})}.items():
            if valor is None:
                continue
            if clave == "publico":
                # Rango de edad del tipo de público (Infantil, Juvenil, Adultos)
                condiciones.append(
                    "date_part('year', age(CAST(:ahora AS date), pr.fecha_nacimiento)) BETWEEN "
                    "(SELECT edad_minima FROM tipo_publico WHERE idTipoPublico = :publico) AND "
                    "(SELECT edad_maxima FROM tipo_publico WHERE idTipoPublico = :publico)"
                )
            else:
                condiciones.append(f"{columnas[clave]} = :{clave}")
            parametros[clave] = valor
        if buscar:
            condiciones.append(
                buscar_en("pr.nombre", "pr.documento", "pr.email", "pr.telefono", "c.nombre", "se.nombre",
                          "est.nombre", "pl.nombre", "(SELECT nombre FROM estados WHERE idEstado = pr.idEstado)")
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        return listar_paginado(
            self.sesion, self.COLUMNAS_PREINSCRIPCION, self.ORIGEN_PREINSCRIPCION, condiciones, parametros,
            "pr.creado DESC", pagina, tamano,
        )

    def preinscripcion_existe(self, id_convocatoria, documento):
        return self.sesion.execute(
            text("SELECT 1 FROM preinscripcion WHERE idConvocatoria = :c AND documento = :d"),
            {"c": id_convocatoria, "d": documento},
        ).first() is not None

    def crear_preinscripcion(self, datos):
        nuevo = self._guardar(
            "INSERT INTO preinscripcion (idConvocatoria, nombre, idTipoDocumento, documento, fecha_nacimiento, "
            "telefono, email, idSede, idEstilo, idPlan, experiencia, nombre_acudiente, idTipoDocAcudiente, "
            "documento_acudiente, telefono_acudiente, email_acudiente, autoriza_datos, terminos_version, "
            "token_hash, token_expira, idEstado, creado, fecha_estado) "
            "VALUES (:idConvocatoria, :nombre, :idTipoDocumento, :documento, :fecha_nacimiento, :telefono, :email, "
            ":idSede, :idEstilo, :idPlan, :experiencia, :nombre_acudiente, :idTipoDocAcudiente, "
            ":documento_acudiente, :telefono_acudiente, :email_acudiente, :autoriza_datos, :terminos_version, "
            ":token_hash, :token_expira, :idEstado, :ahora, :ahora) RETURNING idPreinscripcion",
            {**datos, "ahora": ahora_colombia()},
        ).scalar_one()
        return self.preinscripcion(nuevo)

    def confirmar_preinscripcion(self, token_hash, ahora, id_por_confirmar, id_confirmada):
        """Marca Confirmada la pre-matrícula del enlace si está vigente. Devuelve su id o None."""
        return self._guardar(
            "UPDATE preinscripcion SET idEstado = :confirmada, fecha_confirmacion = :ahora, fecha_estado = :ahora, "
            "token_hash = NULL WHERE token_hash = :token AND token_expira >= :ahora AND idEstado = :por_confirmar "
            "RETURNING idPreinscripcion",
            {"token": token_hash, "ahora": ahora, "confirmada": id_confirmada, "por_confirmar": id_por_confirmar},
        ).scalar()

    def cambiar_estado_preinscripcion(self, identificador, id_estado):
        self._guardar(
            "UPDATE preinscripcion SET idEstado = :e, fecha_estado = :ahora WHERE idPreinscripcion = :id",
            {"e": id_estado, "id": identificador, "ahora": ahora_colombia()},
        )
        return self.preinscripcion(identificador)

    def tipos_publico(self):
        return _filas(self.sesion.execute(
            text(
                'SELECT idTipoPublico AS "idTipoPublico", nombre, edad_minima AS "edadMin", '
                'edad_maxima AS "edadMax" FROM tipo_publico ORDER BY edad_minima'
            )
        ))

    def categoria_de_estado(self, id_estado):
        return self.sesion.execute(
            text("SELECT categoria FROM estados WHERE idEstado = :id"), {"id": id_estado}
        ).scalar()


CATEGORIAS = {"preinscripcion": CATEGORIA_PREINSCRIPCION, "solicitud": CATEGORIA_SOLICITUD}
