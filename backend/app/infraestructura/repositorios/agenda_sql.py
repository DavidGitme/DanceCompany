"""Agenda: clases (horario semanal), castings y sesiones de taller en una sola consulta.

Las clases se repiten cada semana: para un rango de fechas se cruza cada día con el
horario de ese día de la semana (generate_series). Los castings cancelados y los
talleres o grupos inactivos no ocupan el aula.
"""

from sqlalchemy import text

from app.dominio.reglas import CASTING_CANCELADO, CATEGORIA_CASTING, DIAS_SEMANA, ESTADO_ACTIVO
from app.dominio.repositorios.repositorio_agenda import RepositorioAgenda
from app.infraestructura.bd.consultas import RepositorioBaseSql

# Nombre del día como se guarda en horario.dia_semana (isodow: 1 = lunes)
DIA_DE_FECHA = "(ARRAY[{}]::text[])[extract(isodow from {{fecha}})::int]".format(
    ", ".join(f"'{dia}'" for dia in DIAS_SEMANA)
)

CLASES = f"""
    SELECT 'Clase' AS tipo, g.idGrupo AS "idReferencia", g.nombre AS titulo, d::date AS fecha,
           h.hora_inicio, h.hora_fin, g.idSede AS "idSede", s.nombre AS sede, g.idAula AS "idAula",
           g.idInstructor AS "idInstructor", p.nombre AS instructor,
           est.nombre || ' · ' || n.nombre AS detalle, 'Activo' AS estado
    FROM generate_series(CAST(:desde AS date), CAST(:hasta AS date), interval '1 day') d
    JOIN horario h ON h.dia_semana = {DIA_DE_FECHA.format(fecha='d')}
    JOIN grupo g ON g.idGrupo = h.idGrupo AND g.idEstado = :activo
    JOIN sede s ON s.idSede = g.idSede
    JOIN instructor i ON i.idInstructor = g.idInstructor
    JOIN persona p ON p.idPersona = i.idPersona
    JOIN estilo est ON est.idEstilo = g.idEstilo
    JOIN nivel n ON n.idNivel = g.idNivel
"""

CASTINGS = """
    SELECT 'Casting' AS tipo, c.idCasting AS "idReferencia", 'Casting ' || lower(c.tipo) AS titulo,
           c.fecha, c.hora_inicio, c.hora_fin, c.idSede AS "idSede", s.nombre AS sede,
           c.idAula AS "idAula", c.idInstructor AS "idInstructor", p.nombre AS instructor,
           est.nombre AS detalle, es.nombre AS estado
    FROM casting c
    JOIN estados es ON es.idEstado = c.idEstado
    JOIN sede s ON s.idSede = c.idSede
    JOIN instructor i ON i.idInstructor = c.idInstructor
    JOIN persona p ON p.idPersona = i.idPersona
    JOIN estilo est ON est.idEstilo = c.idEstilo
    WHERE NOT (es.categoria = :cat_casting AND es.nombre = :cancelado)
"""

TALLERES = """
    SELECT 'Taller' AS tipo, t.idTaller AS "idReferencia", t.descripcion AS titulo, ts.fecha,
           ts.hora_inicio, ts.hora_fin, t.idSede AS "idSede", s.nombre AS sede, t.idAula AS "idAula",
           t.idInstructor AS "idInstructor", p.nombre AS instructor, est.nombre AS detalle,
           'Activo' AS estado
    FROM taller_sesion ts
    JOIN taller t ON t.idTaller = ts.idTaller AND t.idEstado = :activo
    JOIN sede s ON s.idSede = t.idSede
    JOIN instructor i ON i.idInstructor = t.idInstructor
    JOIN persona p ON p.idPersona = i.idPersona
    LEFT JOIN estilo est ON est.idEstilo = t.idEstilo
"""

# Filtros opcionales: NULL = sin filtro
FILTRO_EVENTO = """
    WHERE e.fecha BETWEEN CAST(:desde AS date) AND CAST(:hasta AS date)
      AND (CAST(:sede AS INT) IS NULL OR e."idSede" = :sede)
      AND (CAST(:instructor AS INT) IS NULL OR e."idInstructor" = :instructor)
      AND (CAST(:aula AS INT) IS NULL OR e."idAula" = :aula)
"""


class RepositorioAgendaSql(RepositorioBaseSql, RepositorioAgenda):
    def _parametros(self, **extra):
        return {"activo": ESTADO_ACTIVO, "cat_casting": CATEGORIA_CASTING, "cancelado": CASTING_CANCELADO, **extra}

    def eventos(self, desde, hasta, sede=None, instructor=None, aula=None):
        sql = (
            f"SELECT * FROM ({CLASES} UNION ALL {CASTINGS} UNION ALL {TALLERES}) e {FILTRO_EVENTO} "
            "ORDER BY e.fecha, e.hora_inicio, e.titulo"
        )
        filas = self.sesion.execute(
            text(sql),
            self._parametros(desde=desde, hasta=hasta, sede=sede, instructor=instructor, aula=aula),
        ).mappings()
        return [dict(fila) for fila in filas]

    def eventos_fechados_desde(self, desde, dia_semana):
        sql = (
            f"SELECT * FROM ({CASTINGS} UNION ALL {TALLERES}) e "
            f"WHERE e.fecha >= CAST(:desde AS date) AND {DIA_DE_FECHA.format(fecha='e.fecha')} = :dia "
            "ORDER BY e.fecha, e.hora_inicio"
        )
        filas = self.sesion.execute(text(sql), self._parametros(desde=desde, dia=dia_semana)).mappings()
        return [dict(fila) for fila in filas]

    def horarios_del_dia(self, dia_semana):
        filas = self.sesion.execute(
            text(
                'SELECT h.idHorario AS "idHorario", g.idGrupo AS "idGrupo", g.nombre AS titulo, '
                'g.idAula AS "idAula", g.idInstructor AS "idInstructor", h.hora_inicio, h.hora_fin '
                "FROM horario h JOIN grupo g ON g.idGrupo = h.idGrupo "
                "WHERE h.dia_semana = :dia AND g.idEstado = :activo"
            ),
            {"dia": dia_semana, "activo": ESTADO_ACTIVO},
        ).mappings()
        return [dict(fila) for fila in filas]
