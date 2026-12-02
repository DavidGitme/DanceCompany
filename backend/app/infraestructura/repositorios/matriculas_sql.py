from sqlalchemy import text

from app.dominio.excepciones.errores import DatoInvalido
from app.dominio.reglas import CATEGORIA_MENSUALIDAD, ESTADO_ACTIVO, MENSUALIDAD_PENDIENTE
from app.dominio.repositorios.repositorio_matriculas import RepositorioMatriculas
from app.infraestructura.bd.consultas import RepositorioBaseSql, listar_paginado, sin_tildes
from app.infraestructura.repositorios.comun_sql import (
    NUMERO_COBRO,
    PAGADO_MATRICULA,
    PAGADO_MENSUALIDAD,
    SALDO_MATRICULA,
    SALDO_MENSUALIDAD,
    EstadoCategoriaSql,
    PagadorSql,
)

COLUMNAS = f"""
    m.idMatricula AS "idMatricula", m.idEstudiante AS "idEstudiante",
    p.nombre AS estudiante, p.documento,
    m.idGrupo AS "idGrupo", g.nombre AS grupo, g.idSede AS "idSede", s.nombre AS sede,
    n.nombre AS nivel, est.nombre AS estilo,
    m.fecha_matricula, m.valor_matricula,
    {PAGADO_MATRICULA} AS "valorPagado", {SALDO_MATRICULA} AS saldo,
    (SELECT COUNT(*) FROM mensualidad me WHERE me.idMatricula = m.idMatricula) AS mensualidades,
    m.idPlan AS "idPlan", pl.nombre AS plan, m.cuotas, m.terminos_version AS "terminosVersion",
    {SALDO_MATRICULA} + (SELECT COALESCE(SUM({SALDO_MENSUALIDAD}), 0) FROM mensualidad me
                         WHERE me.idMatricula = m.idMatricula) AS "saldoTotal",
    m.idEstado AS "idEstado", es.nombre AS estado
"""
ORIGEN = """
    FROM matricula m
    JOIN estudiante e ON e.idEstudiante = m.idEstudiante
    JOIN persona p ON p.idPersona = e.idPersona
    JOIN grupo g ON g.idGrupo = m.idGrupo
    JOIN sede s ON s.idSede = g.idSede
    JOIN nivel n ON n.idNivel = g.idNivel
    JOIN estilo est ON est.idEstilo = g.idEstilo
    JOIN estados es ON es.idEstado = m.idEstado
    LEFT JOIN plan pl ON pl.idPlan = m.idPlan
"""

FILTROS = {"estudiante": "m.idEstudiante", "grupo": "m.idGrupo", "sede": "g.idSede"}


class RepositorioMatriculasSql(EstadoCategoriaSql, PagadorSql, RepositorioBaseSql, RepositorioMatriculas):
    def listar(self, estado, buscar, pagina, tamano, filtros=None):
        condiciones, parametros = [], {}
        if estado is not None:
            condiciones.append("m.idEstado = :estado")
            parametros["estado"] = estado
        if buscar:
            condiciones.append(
                f"({sin_tildes('p.nombre')} LIKE {sin_tildes(':buscar')} "
                f"OR p.documento LIKE :buscar OR {sin_tildes('g.nombre')} LIKE {sin_tildes(':buscar')})"
            )
            parametros["buscar"] = f"%{buscar.strip()}%"
        for nombre, valor in (filtros or {}).items():
            if valor is not None:
                condiciones.append(f"{FILTROS[nombre]} = :{nombre}")
                parametros[nombre] = valor
        return listar_paginado(
            self.sesion, COLUMNAS, ORIGEN, condiciones, parametros,
            "m.fecha_matricula DESC, p.nombre", pagina, tamano,
        )

    def disponibles(self, sede=None):
        filtro_sede = "AND g.idSede = :sede" if sede is not None else ""
        filas = self.sesion.execute(
            text(
                'SELECT m.idMatricula AS "idMatricula", m.idEstudiante AS "idEstudiante", '
                f"p.nombre AS estudiante, g.nombre AS grupo, m.valor_matricula, {SALDO_MATRICULA} AS saldo "
                f"{ORIGEN} WHERE m.idEstado = :activo {filtro_sede} ORDER BY p.nombre, g.nombre"
            ),
            {"activo": ESTADO_ACTIVO, "sede": sede},
        ).mappings()
        return [dict(fila) for fila in filas]

    def obtener(self, identificador):
        fila = self.sesion.execute(
            text(f"SELECT {COLUMNAS} {ORIGEN} WHERE m.idMatricula = :id"), {"id": identificador}
        ).mappings().first()
        return dict(fila) if fila else None

    def obtener_grupo(self, id_grupo):
        fila = self.sesion.execute(
            text(
                'SELECT g.idGrupo AS "idGrupo", g.idSede AS "idSede", g.idEstado AS "idEstado", '
                'g.capacidad, n.edad_minima AS "edadMin", n.edad_maxima AS "edadMax", '
                "(SELECT COUNT(*) FROM matricula m WHERE m.idGrupo = g.idGrupo "
                ' AND m.idEstado = :activo) AS "matriculasActivas" '
                "FROM grupo g JOIN nivel n ON n.idNivel = g.idNivel WHERE g.idGrupo = :id"
            ),
            {"id": id_grupo, "activo": ESTADO_ACTIVO},
        ).mappings().first()
        return dict(fila) if fila else None

    def matricula_activa_en_grupo(self, id_estudiante, id_grupo, excluir_id=None):
        return self.sesion.execute(
            text(
                "SELECT 1 FROM matricula WHERE idEstudiante = :estudiante AND idGrupo = :grupo "
                "AND idEstado = :activo AND idMatricula <> :excluir"
            ),
            {
                "estudiante": id_estudiante, "grupo": id_grupo,
                "activo": ESTADO_ACTIVO, "excluir": excluir_id or 0,
            },
        ).first() is not None

    def tiene_movimientos(self, id_matricula):
        return self.sesion.execute(
            text(
                "SELECT 1 WHERE EXISTS (SELECT 1 FROM mensualidad WHERE idMatricula = :id) "
                "OR EXISTS (SELECT 1 FROM pago WHERE idMatricula = :id)"
            ),
            {"id": id_matricula},
        ).first() is not None

    def crear(self, datos):
        nuevo_id = self._guardar(
            "INSERT INTO matricula (idEstudiante, idGrupo, fecha_matricula, valor_matricula, idEstado) "
            "VALUES (:idEstudiante, :idGrupo, :fecha_matricula, :valor_matricula, :idEstado) "
            "RETURNING idMatricula",
            datos,
        ).scalar_one()
        return self.obtener(nuevo_id)

    def actualizar(self, identificador, datos):
        self._guardar(
            "UPDATE matricula SET idEstudiante = :idEstudiante, idGrupo = :idGrupo, "
            "fecha_matricula = :fecha_matricula, valor_matricula = :valor_matricula "
            "WHERE idMatricula = :id",
            {**datos, "id": identificador},
        )
        return self.obtener(identificador)

    def cambiar_estado(self, identificador, id_estado):
        self._guardar(
            "UPDATE matricula SET idEstado = :estado WHERE idMatricula = :id",
            {"estado": id_estado, "id": identificador},
        )
        return self.obtener(identificador)

    # ---------- Plan, precio y cuentas de cobro (bd/08) ----------
    def academia(self):
        fila = self.sesion.execute(
            text("SELECT nombre, valor_matricula, dias_plazo FROM academia ORDER BY idAcademia LIMIT 1")
        ).mappings().first()
        if not fila:
            raise DatoInvalido("Falta registrar el precio de la matrícula (tabla academia, bd/08).")
        return dict(fila)

    def actualizar_academia(self, datos):
        self._guardar(
            "UPDATE academia SET valor_matricula = :valor_matricula, dias_plazo = :dias_plazo "
            "WHERE idAcademia = (SELECT MIN(idAcademia) FROM academia)",
            datos,
        )
        return self.academia()

    def plan_activo(self, id_plan):
        fila = self.sesion.execute(
            text(
                'SELECT idPlan AS "idPlan", nombre, meses, valor, cuotas FROM plan '
                "WHERE idPlan = :id AND idEstado = :activo"
            ),
            {"id": id_plan, "activo": ESTADO_ACTIVO},
        ).mappings().first()
        return dict(fila) if fila else None

    def crear_con_cobros(self, datos, cobros, confirmar=True):
        """Inserta la matrícula y sus cuentas de cobro (Pendiente). Todo o nada."""
        try:
            nuevo_id = self.sesion.execute(
                text(
                    "INSERT INTO matricula (idEstudiante, idGrupo, fecha_matricula, valor_matricula, idEstado, "
                    "idPlan, cuotas, terminos_version) VALUES (:idEstudiante, :idGrupo, :fecha_matricula, "
                    ":valor_matricula, :idEstado, :idPlan, :cuotas, :terminos_version) RETURNING idMatricula"
                ),
                datos,
            ).scalar_one()
            pendiente = self.sesion.execute(
                text("SELECT idEstado FROM estados WHERE nombre = :n AND categoria = :c"),
                {"n": MENSUALIDAD_PENDIENTE, "c": CATEGORIA_MENSUALIDAD},
            ).scalar_one()
            for cobro in cobros:
                self.sesion.execute(
                    text(
                        "INSERT INTO mensualidad (idMatricula, fecha_pago, valor_pagar, fecha_limite, idEstado, "
                        "fecha_estado) VALUES (:id, :fecha_pago, :valor_pagar, :fecha_limite, :estado, (now() AT TIME ZONE 'America/Bogota'))"
                    ),
                    {**cobro, "id": nuevo_id, "estado": pendiente},
                )
            if confirmar:
                self.sesion.commit()
        except Exception:
            self.sesion.rollback()
            raise
        return self.obtener(nuevo_id)

    def cobros_de(self, id_matricula):
        filas = self.sesion.execute(
            text(
                f'SELECT {NUMERO_COBRO} AS numero, me.fecha_pago, me.fecha_limite, me.valor_pagar, '
                f'{PAGADO_MENSUALIDAD} AS "valorPagado", {SALDO_MENSUALIDAD} AS saldo, es.nombre AS estado '
                "FROM mensualidad me JOIN estados es ON es.idEstado = me.idEstado "
                "WHERE me.idMatricula = :id ORDER BY me.fecha_pago"
            ),
            {"id": id_matricula},
        ).mappings()
        return [dict(fila) for fila in filas]

    def pagos_de(self, id_matricula):
        """Pagos de la matrícula y de sus cuentas de cobro."""
        filas = self.sesion.execute(
            text(
                f"""
                SELECT pg.fecha_pago, pg.monto, mp.nombre AS metodo, pa.nombre AS pagador,
                       CASE WHEN pg.idMensualidad IS NULL THEN NULL ELSE {NUMERO_COBRO} END AS numero,
                       CASE WHEN pg.idMensualidad IS NULL THEN 'Pago de la matrícula'
                            ELSE 'Pago de ' || {NUMERO_COBRO} END AS concepto
                  FROM pago pg
                  JOIN metodo_pago mp ON mp.idMetodo = pg.idMetodo
                  JOIN persona pa ON pa.idPersona = pg.idPersona
                  LEFT JOIN mensualidad me ON me.idMensualidad = pg.idMensualidad
                 WHERE pg.idMatricula = :id OR me.idMatricula = :id
                 ORDER BY pg.fecha_pago, pg.idPago
                """
            ),
            {"id": id_matricula},
        ).mappings()
        return [dict(fila) for fila in filas]

    def responsables_pago(self, id_estudiante):
        nombres = [
            f"{fila.nombre} ({fila.parentesco})"
            for fila in self.sesion.execute(
                text(
                    "SELECT p.nombre, pa.nombre AS parentesco FROM estudiante_responsable r "
                    "JOIN acudiente a ON a.idAcudiente = r.idAcudiente JOIN persona p ON p.idPersona = a.idPersona "
                    "JOIN parentesco pa ON pa.idParentesco = r.idParentesco "
                    "WHERE r.idEstudiante = :id AND r.paga ORDER BY p.nombre"
                ),
                {"id": id_estudiante},
            )
        ]
        return nombres or ["El propio estudiante"]

