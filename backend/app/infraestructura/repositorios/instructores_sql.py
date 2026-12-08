from sqlalchemy import text

from app.dominio.reglas import ESTADO_ACTIVO
from app.dominio.repositorios.repositorio_instructores import RepositorioInstructores
from app.infraestructura.bd.consultas import buscar_en, listar_paginado
from app.infraestructura.repositorios.persona_sql import (
    COLUMNAS_PERSONA,
    PersonaSql,
)

COLUMNAS = f"""
    i.idInstructor AS "idInstructor", {COLUMNAS_PERSONA},
    i.descripcion, i.idEstado AS "idEstado", es.nombre AS estado,
    COALESCE((SELECT json_agg(json_build_object('idSede', s.idSede, 'nombre', s.nombre) ORDER BY s.nombre)
                FROM instructor_Sede ins JOIN sede s ON s.idSede = ins.idSede
               WHERE ins.idInstructor = i.idInstructor), '[]') AS sedes,
    (SELECT COUNT(*) FROM grupo g
      WHERE g.idInstructor = i.idInstructor AND g.idEstado = :activo) AS "gruposActivos",
    EXISTS (SELECT 1 FROM usuarios u WHERE u.documento = p.documento) AS "tieneCuenta"
"""
ORIGEN = """
    FROM instructor i
    JOIN persona p ON p.idPersona = i.idPersona
    JOIN tipo_documento td ON td.idTipoDocumento = p.idTipoDocumento
    JOIN estados es ON es.idEstado = i.idEstado
"""


class RepositorioInstructoresSql(PersonaSql, RepositorioInstructores):
    def listar(self, estado, buscar, pagina, tamano, sede=None):
        filtros, parametros = [], {"activo": ESTADO_ACTIVO}
        if estado is not None:
            filtros.append("i.idEstado = :estado")
            parametros["estado"] = estado
        if buscar:
            # Columnas del listado + nombres de sus sedes
            filtros.append(
                buscar_en("p.nombre", "p.documento", "p.email", "p.telefono", "td.nombre", "es.nombre", "i.descripcion")[:-1]
                + " OR EXISTS (SELECT 1 FROM instructor_Sede ib JOIN sede sb ON sb.idSede = ib.idSede "
                "WHERE ib.idInstructor = i.idInstructor AND " + buscar_en("sb.nombre") + "))"
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        if sede is not None:
            filtros.append(
                "EXISTS (SELECT 1 FROM instructor_Sede ins "
                "WHERE ins.idInstructor = i.idInstructor AND ins.idSede = :sede)"
            )
            parametros["sede"] = sede
        return listar_paginado(
            self.sesion, COLUMNAS, ORIGEN, filtros, parametros, "p.nombre", pagina, tamano
        )

    def disponibles(self):
        filas = self.sesion.execute(
            text(
                'SELECT i.idInstructor AS "idInstructor", p.nombre FROM instructor i '
                "JOIN persona p ON p.idPersona = i.idPersona "
                "WHERE i.idEstado = :activo ORDER BY p.nombre"
            ),
            {"activo": ESTADO_ACTIVO},
        ).mappings()
        return [dict(fila) for fila in filas]

    def obtener(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {COLUMNAS} {ORIGEN} WHERE i.idInstructor = :id"),
            {"id": identificador, "activo": ESTADO_ACTIVO},
        ).mappings().first()
        return dict(fila) if fila else None

    def sedes_con_grupos_activos(self, id_instructor):
        filas = self.sesion.execute(
            text("SELECT DISTINCT idSede FROM grupo WHERE idInstructor = :id AND idEstado = :activo"),
            {"id": id_instructor, "activo": ESTADO_ACTIVO},
        ).scalars()
        return set(filas)

    def crear(self, datos):
        # persona + instructor + sedes en una sola transacción
        try:
            id_persona = self._insertar_persona(datos)
            id_instructor = self.sesion.execute(
                text(
                    "INSERT INTO instructor (idPersona, descripcion, idEstado) "
                    "VALUES (:idPersona, COALESCE(:descripcion, ''), :idEstado) RETURNING idInstructor"
                ),
                {**datos, "idPersona": id_persona},
            ).scalar_one()
            self._guardar_sedes(id_instructor, datos["sedes"])
            self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise
        return self.obtener(id_instructor)

    def actualizar(self, identificador, datos):
        try:
            id_persona = self.sesion.execute(
                text("SELECT idPersona FROM instructor WHERE idInstructor = :id"),
                {"id": identificador},
            ).scalar_one()
            self._actualizar_persona(id_persona, datos)
            self.sesion.execute(
                text(
                    "UPDATE instructor SET descripcion = COALESCE(:descripcion, '') "
                    "WHERE idInstructor = :id"
                ),
                {"descripcion": datos["descripcion"], "id": identificador},
            )
            self._guardar_sedes(identificador, datos["sedes"])
            self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise
        return self.obtener(identificador)

    def cambiar_estado(self, identificador, id_estado):
        self._guardar(
            "UPDATE instructor SET idEstado = :estado WHERE idInstructor = :id",
            {"estado": id_estado, "id": identificador},
        )
        return self.obtener(identificador)

    def tiene_cuenta(self, documento):
        return self.sesion.execute(
            text("SELECT 1 FROM usuarios WHERE documento = :documento"), {"documento": documento}
        ).first() is not None

    def id_rol_por_nombre(self, nombre):
        return self.sesion.execute(
            text("SELECT idRol FROM roles WHERE lower(nombre) = lower(:nombre)"), {"nombre": nombre}
        ).scalar()

    def crear_cuenta(self, documento, password_hash, id_rol):
        # usuario + rol en una sola transacción; el usuario es el mismo documento de la persona
        try:
            self.sesion.execute(
                text(
                    "INSERT INTO usuarios (documento, password_hash, idEstado) "
                    "VALUES (:documento, :hash, :activo)"
                ),
                {"documento": documento, "hash": password_hash, "activo": ESTADO_ACTIVO},
            )
            self.sesion.execute(
                text("INSERT INTO usuarios_roles (documento, idRol) VALUES (:documento, :rol)"),
                {"documento": documento, "rol": id_rol},
            )
            self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise

    def _guardar_sedes(self, id_instructor, sedes):
        """Reemplaza las sedes del instructor por las recibidas."""
        self.sesion.execute(
            text("DELETE FROM instructor_Sede WHERE idInstructor = :id AND NOT (idSede = ANY(:sedes))"),
            {"id": id_instructor, "sedes": list(sedes)},
        )
        for id_sede in set(sedes):
            self.sesion.execute(
                text(
                    "INSERT INTO instructor_Sede (idInstructor, idSede) VALUES (:id, :sede) "
                    "ON CONFLICT (idInstructor, idSede) DO NOTHING"
                ),
                {"id": id_instructor, "sede": id_sede},
            )
