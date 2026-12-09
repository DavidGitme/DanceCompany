from sqlalchemy import text

from app.dominio.reglas import ESTADO_ACTIVO
from app.dominio.repositorios.repositorio_talleres import RepositorioTalleres
from app.infraestructura.bd.consultas import RepositorioBaseSql, buscar_en, listar_paginado
from app.infraestructura.repositorios.lugar_sql import ReferenciasLugarSql

# Sede, aula, instructor, estilo y cupos llegaron con bd/09: los talleres anteriores pueden
# tenerlos vacíos (LEFT JOIN) hasta que se editen.
COLUMNAS = """
    t.idTaller AS "idTaller", t.descripcion, t.valor, t.idEstado AS "idEstado", es.nombre AS estado,
    t.idSede AS "idSede", s.nombre AS sede, t.idAula AS "idAula",
    t.idInstructor AS "idInstructor", p.nombre AS instructor,
    t.idEstilo AS "idEstilo", est.nombre AS estilo, t.cupos,
    (SELECT COUNT(*) FROM inscripcion_talle it WHERE it.idTaller = t.idTaller) AS inscritos,
    COALESCE((SELECT json_agg(json_build_object(
                'idSesion', ts.idSesion, 'fecha', ts.fecha,
                'hora_inicio', to_char(ts.hora_inicio, 'HH24:MI'), 'hora_fin', to_char(ts.hora_fin, 'HH24:MI'))
              ORDER BY ts.fecha, ts.hora_inicio)
              FROM taller_sesion ts WHERE ts.idTaller = t.idTaller), '[]') AS sesiones
"""
ORIGEN = """
    FROM taller t
    JOIN estados es ON es.idEstado = t.idEstado
    LEFT JOIN sede s ON s.idSede = t.idSede
    LEFT JOIN instructor i ON i.idInstructor = t.idInstructor
    LEFT JOIN persona p ON p.idPersona = i.idPersona
    LEFT JOIN estilo est ON est.idEstilo = t.idEstilo
"""
CAMPOS_TALLER = "descripcion, valor, idSede, idAula, idInstructor, idEstilo, cupos"


class RepositorioTalleresSql(ReferenciasLugarSql, RepositorioBaseSql, RepositorioTalleres):
    def listar(self, estado, buscar, pagina, tamano, sede=None):
        filtros, parametros = [], {}
        if estado is not None:
            filtros.append("t.idEstado = :estado")
            parametros["estado"] = estado
        if sede is not None:
            filtros.append("t.idSede = :sede")
            parametros["sede"] = sede
        if buscar:
            filtros.append(
                buscar_en("t.descripcion", "t.valor", "es.nombre", "s.nombre", "p.nombre", "est.nombre")[:-1]
                + " OR EXISTS (SELECT 1 FROM taller_sesion tb WHERE tb.idTaller = t.idTaller AND "
                + buscar_en("tb.fecha") + "))"
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        return listar_paginado(
            self.sesion, COLUMNAS, ORIGEN, filtros, parametros, "t.descripcion", pagina, tamano
        )

    def disponibles(self):
        filas = self.sesion.execute(
            text(
                'SELECT idTaller AS "idTaller", descripcion, valor FROM taller '
                "WHERE idEstado = :activo ORDER BY descripcion"
            ),
            {"activo": ESTADO_ACTIVO},
        ).mappings()
        return [dict(fila) for fila in filas]

    def obtener(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {COLUMNAS} {ORIGEN} WHERE t.idTaller = :id"), {"id": identificador}
        ).mappings().first()
        return dict(fila) if fila else None

    def crear(self, datos):
        # Taller y sesiones en una sola transacción: o se guarda todo o nada
        try:
            nuevo_id = self.sesion.execute(
                text(
                    f"INSERT INTO taller ({CAMPOS_TALLER}, idEstado) VALUES (:descripcion, :valor, :idSede, "
                    ":idAula, :idInstructor, :idEstilo, :cupos, :idEstado) RETURNING idTaller"
                ),
                {campo: datos[campo] for campo in datos if campo != "sesiones"},
            ).scalar_one()
            self._reemplazar_sesiones(nuevo_id, datos["sesiones"])
            self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise
        return self.obtener(nuevo_id)

    def actualizar(self, identificador, datos):
        try:
            self.sesion.execute(
                text(
                    "UPDATE taller SET descripcion = :descripcion, valor = :valor, idSede = :idSede, "
                    "idAula = :idAula, idInstructor = :idInstructor, idEstilo = :idEstilo, cupos = :cupos "
                    "WHERE idTaller = :id"
                ),
                {**{c: v for c, v in datos.items() if c != "sesiones"}, "id": identificador},
            )
            self._reemplazar_sesiones(identificador, datos["sesiones"])
            self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise
        return self.obtener(identificador)

    def _reemplazar_sesiones(self, id_taller, sesiones):
        """Sin commit: lo confirma crear o actualizar. El caso de uso ya verificó que las
        sesiones pasadas llegan sin cambios."""
        self.sesion.execute(text("DELETE FROM taller_sesion WHERE idTaller = :id"), {"id": id_taller})
        for sesion in sesiones:
            self.sesion.execute(
                text(
                    "INSERT INTO taller_sesion (idTaller, fecha, hora_inicio, hora_fin) "
                    "VALUES (:idTaller, :fecha, :hora_inicio, :hora_fin)"
                ),
                {"idTaller": id_taller, "fecha": sesion["fecha"], "hora_inicio": sesion["hora_inicio"],
                 "hora_fin": sesion["hora_fin"]},
            )

    def cambiar_estado(self, identificador, id_estado):
        self._guardar(
            "UPDATE taller SET idEstado = :estado WHERE idTaller = :id",
            {"estado": id_estado, "id": identificador},
        )
        return self.obtener(identificador)
