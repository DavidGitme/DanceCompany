"""Consultas de lugar que comparten castings y talleres: sede, aula, instructor y estilo."""

from sqlalchemy import text

from app.dominio.reglas import ESTADO_ACTIVO


class ReferenciasLugarSql:
    """Mixin: necesita self.sesion (RepositorioBaseSql)."""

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
