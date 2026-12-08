from sqlalchemy import text

from app.dominio.excepciones.errores import DatoInvalido
from app.dominio.reglas import (
    CATEGORIA_CASTING,
    CATEGORIA_PARTICIPANTE,
    CATEGORIA_PREINSCRIPCION,
    ESTADO_ACTIVO,
    PARTICIPANTE_EVALUADO,
    PREINSCRIPCION_ATENDIDA,
    PREINSCRIPCION_CONFIRMADA,
)
from app.dominio.repositorios.repositorio_castings import RepositorioCastings
from app.infraestructura.bd.consultas import RepositorioBaseSql, buscar_en, listar_paginado

COLUMNAS = """
    c.idCasting AS "idCasting", c.tipo, c.fecha, c.hora_inicio, c.hora_fin,
    c.idSede AS "idSede", s.nombre AS sede, c.idAula AS "idAula",
    c.idInstructor AS "idInstructor", p.nombre AS instructor,
    c.idEstilo AS "idEstilo", est.nombre AS estilo, c.cupos, c.observacion,
    c.idEstado AS "idEstado", es.nombre AS estado,
    (SELECT COUNT(*) FROM casting_participante cp WHERE cp.idCasting = c.idCasting) AS citados,
    (SELECT COUNT(*) FROM casting_participante cp JOIN estados ep ON ep.idEstado = cp.idEstado
      WHERE cp.idCasting = c.idCasting AND ep.nombre = :evaluado) AS evaluados
"""
ORIGEN = """
    FROM casting c
    JOIN sede s ON s.idSede = c.idSede
    JOIN instructor i ON i.idInstructor = c.idInstructor
    JOIN persona p ON p.idPersona = i.idPersona
    JOIN estilo est ON est.idEstilo = c.idEstilo
    JOIN estados es ON es.idEstado = c.idEstado
"""
FILTROS = {
    "sede": "c.idSede = :sede",
    "instructor": "c.idInstructor = :instructor",
    "estado": "c.idEstado = :estado",
    "desde": "c.fecha >= :desde",
    "hasta": "c.fecha <= :hasta",
}

# Participante: un estudiante (persona) o un aspirante de pre-matrícula
COLUMNAS_PARTICIPANTE = """
    cp.idParticipante AS "idParticipante", cp.idCasting AS "idCasting",
    cp.idPreinscripcion AS "idPreinscripcion", cp.idEstudiante AS "idEstudiante",
    COALESCE(pe.nombre, pr.nombre) AS nombre, COALESCE(pe.documento, pr.documento) AS documento,
    CASE WHEN cp.idEstudiante IS NULL THEN 'Pre-matrícula' ELSE 'Estudiante' END AS origen,
    date_part('year', age(CURRENT_DATE, COALESCE(pe.fecha_nacimiento, pr.fecha_nacimiento)))::int AS edad,
    cp.calificacion, cp.idNivelAsignado AS "idNivelAsignado", n.nombre AS "nivelAsignado",
    cp.observacion, cp.idEstado AS "idEstado", es.nombre AS estado
"""
ORIGEN_PARTICIPANTE = """
    FROM casting_participante cp
    LEFT JOIN estudiante e ON e.idEstudiante = cp.idEstudiante
    LEFT JOIN persona pe ON pe.idPersona = e.idPersona
    LEFT JOIN preinscripcion pr ON pr.idPreinscripcion = cp.idPreinscripcion
    LEFT JOIN nivel n ON n.idNivel = cp.idNivelAsignado
    JOIN estados es ON es.idEstado = cp.idEstado
"""


class RepositorioCastingsSql(RepositorioBaseSql, RepositorioCastings):
    def _filas(self, sql, parametros=None):
        return [dict(fila) for fila in self.sesion.execute(text(sql), parametros or {}).mappings()]

    # ---------- Casting ----------
    def listar(self, buscar, pagina, tamano, filtros):
        condiciones, parametros = [], {"evaluado": PARTICIPANTE_EVALUADO}
        if buscar:
            condiciones.append(
                buscar_en("c.tipo", "c.fecha", "s.nombre", "'Aula ' || c.idAula", "p.nombre", "est.nombre", "es.nombre")[:-1]
                + " OR EXISTS (SELECT 1 FROM casting_participante cb "
                "LEFT JOIN estudiante eb ON eb.idEstudiante = cb.idEstudiante "
                "LEFT JOIN persona pb ON pb.idPersona = eb.idPersona "
                "LEFT JOIN preinscripcion prb ON prb.idPreinscripcion = cb.idPreinscripcion "
                "WHERE cb.idCasting = c.idCasting AND "
                + buscar_en("pb.nombre", "pb.documento", "prb.nombre", "prb.documento") + "))"
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        for nombre, valor in (filtros or {}).items():
            if valor is not None:
                condiciones.append(FILTROS[nombre])
                parametros[nombre] = valor
        return listar_paginado(
            self.sesion, COLUMNAS, ORIGEN, condiciones, parametros, "c.fecha DESC, c.hora_inicio", pagina, tamano
        )

    def obtener(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {COLUMNAS} {ORIGEN} WHERE c.idCasting = :id"),
            {"id": identificador, "evaluado": PARTICIPANTE_EVALUADO},
        ).mappings().first()
        return dict(fila) if fila else None

    def crear(self, datos):
        nuevo = self._guardar(
            "INSERT INTO casting (tipo, fecha, hora_inicio, hora_fin, idSede, idAula, idInstructor, "
            "idEstilo, cupos, observacion, idEstado) VALUES (:tipo, :fecha, :hora_inicio, :hora_fin, "
            ":idSede, :idAula, :idInstructor, :idEstilo, :cupos, :observacion, :idEstado) RETURNING idCasting",
            datos,
        ).scalar_one()
        return self.obtener(nuevo)

    def actualizar(self, identificador, datos):
        self._guardar(
            "UPDATE casting SET tipo = :tipo, fecha = :fecha, hora_inicio = :hora_inicio, hora_fin = :hora_fin, "
            "idSede = :idSede, idAula = :idAula, idInstructor = :idInstructor, idEstilo = :idEstilo, "
            "cupos = :cupos, observacion = :observacion WHERE idCasting = :id",
            {**datos, "id": identificador},
        )
        return self.obtener(identificador)

    def cambiar_estado(self, identificador, id_estado):
        self._guardar(
            "UPDATE casting SET idEstado = :estado WHERE idCasting = :id", {"estado": id_estado, "id": identificador}
        )
        return self.obtener(identificador)

    def de_instructor(self, id_instructor):
        return self._filas(
            f"SELECT {COLUMNAS} {ORIGEN} WHERE c.idInstructor = :instructor ORDER BY c.fecha DESC, c.hora_inicio",
            {"instructor": id_instructor, "evaluado": PARTICIPANTE_EVALUADO},
        )

    # ---------- Estados ----------
    def id_estado(self, nombre, categoria):
        id_estado = self.sesion.execute(
            text("SELECT idEstado FROM estados WHERE nombre = :nombre AND categoria = :categoria"),
            {"nombre": nombre, "categoria": categoria},
        ).scalar()
        if id_estado is None:
            raise DatoInvalido(f"Falta el estado '{nombre}' ({categoria}): ejecute la migración 09.")
        return id_estado

    def estado(self, id_estado):
        fila = self.sesion.execute(
            text("SELECT nombre, categoria FROM estados WHERE idEstado = :id"), {"id": id_estado}
        ).mappings().first()
        return dict(fila) if fila else None

    def estados(self):
        return self._filas(
            'SELECT idEstado AS "idEstado", nombre, categoria FROM estados '
            "WHERE categoria IN (:casting, :participante) ORDER BY categoria, orden",
            {"casting": CATEGORIA_CASTING, "participante": CATEGORIA_PARTICIPANTE},
        )

    # ---------- Referencias ----------
    def sede(self, id_sede):
        fila = self.sesion.execute(
            text('SELECT idEstado AS "idEstado", hora_apertura, hora_cierre FROM sede WHERE idSede = :id'),
            {"id": id_sede},
        ).mappings().first()
        return dict(fila) if fila else None

    def aula(self, id_aula):
        fila = self.sesion.execute(
            text('SELECT idSede AS "idSede", capacidad, idEstado AS "idEstado" FROM aula WHERE idAula = :id'),
            {"id": id_aula},
        ).mappings().first()
        return dict(fila) if fila else None

    def instructor_activo_en_sede(self, id_instructor, id_sede):
        return self.sesion.execute(
            text(
                "SELECT 1 FROM instructor i JOIN instructor_Sede ins ON ins.idInstructor = i.idInstructor "
                "WHERE i.idInstructor = :instructor AND ins.idSede = :sede AND i.idEstado = :activo"
            ),
            {"instructor": id_instructor, "sede": id_sede, "activo": ESTADO_ACTIVO},
        ).first() is not None

    def estilo_activo(self, id_estilo):
        return self.sesion.execute(
            text("SELECT 1 FROM estilo WHERE idEstilo = :id AND idEstado = :activo"),
            {"id": id_estilo, "activo": ESTADO_ACTIVO},
        ).first() is not None

    def nivel_activo(self, id_nivel):
        return self.sesion.execute(
            text("SELECT 1 FROM nivel WHERE idNivel = :id AND idEstado = :activo"),
            {"id": id_nivel, "activo": ESTADO_ACTIVO},
        ).first() is not None

    def instructor_por_documento(self, documento):
        return self.sesion.execute(
            text(
                "SELECT i.idInstructor FROM instructor i JOIN persona p ON p.idPersona = i.idPersona "
                "WHERE p.documento = :documento AND i.idEstado = :activo"
            ),
            {"documento": documento, "activo": ESTADO_ACTIVO},
        ).scalar()

    # ---------- Participantes ----------
    def participantes(self, id_casting):
        return self._filas(
            f"SELECT {COLUMNAS_PARTICIPANTE} {ORIGEN_PARTICIPANTE} WHERE cp.idCasting = :casting "
            "ORDER BY COALESCE(pe.nombre, pr.nombre)",
            {"casting": id_casting},
        )

    def participante(self, id_participante):
        fila = self.sesion.execute(
            text(f"SELECT {COLUMNAS_PARTICIPANTE} {ORIGEN_PARTICIPANTE} WHERE cp.idParticipante = :id"),
            {"id": id_participante},
        ).mappings().first()
        return dict(fila) if fila else None

    def preinscripcion(self, id_preinscripcion):
        fila = self.sesion.execute(
            text(
                'SELECT pr.idSede AS "idSede", es.nombre AS estado, pr.idEstudiante AS "idEstudiante" '
                "FROM preinscripcion pr JOIN estados es ON es.idEstado = pr.idEstado "
                "WHERE pr.idPreinscripcion = :id"
            ),
            {"id": id_preinscripcion},
        ).mappings().first()
        return dict(fila) if fila else None

    def estudiante(self, id_estudiante):
        fila = self.sesion.execute(
            text('SELECT idSede AS "idSede", idEstado AS "idEstado" FROM estudiante WHERE idEstudiante = :id'),
            {"id": id_estudiante},
        ).mappings().first()
        return dict(fila) if fila else None

    def candidatos(self, id_casting, id_sede):
        """Pre-matrículas confirmadas o atendidas que aún no son estudiantes, y estudiantes
        activos de la sede, que todavía no están citados a este casting."""
        return self._filas(
            'SELECT pr.idPreinscripcion AS "idPreinscripcion", NULL::int AS "idEstudiante", pr.nombre, '
            "pr.documento, 'Pre-matrícula' AS origen, "
            "date_part('year', age(CURRENT_DATE, pr.fecha_nacimiento))::int AS edad "
            "FROM preinscripcion pr JOIN estados es ON es.idEstado = pr.idEstado "
            "WHERE pr.idSede = :sede AND pr.idEstudiante IS NULL AND es.categoria = :cat_pre "
            "AND es.nombre IN (:confirmada, :atendida) AND NOT EXISTS (SELECT 1 FROM casting_participante cp "
            "WHERE cp.idCasting = :casting AND cp.idPreinscripcion = pr.idPreinscripcion) "
            "UNION ALL "
            'SELECT NULL::int, e.idEstudiante, p.nombre, p.documento, \'Estudiante\', '
            "date_part('year', age(CURRENT_DATE, p.fecha_nacimiento))::int "
            "FROM estudiante e JOIN persona p ON p.idPersona = e.idPersona "
            "WHERE e.idSede = :sede AND e.idEstado = :activo AND NOT EXISTS (SELECT 1 FROM casting_participante cp "
            "WHERE cp.idCasting = :casting AND cp.idEstudiante = e.idEstudiante) "
            "ORDER BY 3",
            {
                "sede": id_sede, "casting": id_casting, "activo": ESTADO_ACTIVO, "cat_pre": CATEGORIA_PREINSCRIPCION,
                "confirmada": PREINSCRIPCION_CONFIRMADA, "atendida": PREINSCRIPCION_ATENDIDA,
            },
        )

    def agregar_participante(self, datos):
        return self._guardar(
            "INSERT INTO casting_participante (idCasting, idPreinscripcion, idEstudiante, idEstado) "
            "VALUES (:idCasting, :idPreinscripcion, :idEstudiante, :idEstado) RETURNING idParticipante",
            datos,
        ).scalar_one()

    def quitar_participante(self, id_participante):
        self._guardar("DELETE FROM casting_participante WHERE idParticipante = :id", {"id": id_participante})

    def evaluar(self, id_participante, datos):
        self._guardar(
            "UPDATE casting_participante SET calificacion = :calificacion, idNivelAsignado = :idNivelAsignado, "
            "observacion = :observacion, idEstado = :idEstado WHERE idParticipante = :id",
            {**datos, "id": id_participante},
        )
