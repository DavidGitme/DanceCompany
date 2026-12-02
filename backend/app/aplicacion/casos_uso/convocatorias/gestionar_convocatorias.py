from app.aplicacion.casos_uso.gestionar_registro import GestionarRegistro
from app.dominio.excepciones.errores import Conflicto, DatoInvalido
from app.dominio.repositorios.repositorio_convocatorias import RepositorioConvocatorias

# La tabla no tiene estado: la vigencia se calcula con las fechas
VIGENCIAS = {"proxima": "Próxima", "abierta": "Abierta", "cerrada": "Cerrada"}


class GestionarConvocatorias(GestionarRegistro):
    recurso = "convocatoria"
    mensaje_no_encontrado = "Convocatoria no encontrada"
    campos = (
        "nombre", "fecha_inicio", "fecha_fin", "descripcion", "idTipoConvocatoria",
        "idPeriodo", "idSede", "cupos", "idTipoPublico",
    )
    repositorio: RepositorioConvocatorias

    def disponibles(self):
        return self.repositorio.disponibles()

    def validar(self, datos, identificador=None):
        if datos["fecha_fin"] is not None and datos["fecha_fin"] < datos["fecha_inicio"]:
            raise DatoInvalido("La fecha de fin no puede ser anterior a la fecha de inicio.")
        if not self.repositorio.tipo_existe(datos["idTipoConvocatoria"]):
            raise DatoInvalido("El tipo de convocatoria no existe.")
        if self.repositorio.nombre_existe(datos["nombre"], identificador):
            raise Conflicto("Ya existe una convocatoria con ese nombre.")
        if datos.get("idSede") is not None and not self.repositorio.sede_activa(datos["idSede"]):
            raise DatoInvalido("La sede no existe o está inactiva.")
        if datos.get("idTipoPublico") is not None and not self.repositorio.tipo_publico_existe(datos["idTipoPublico"]):
            raise DatoInvalido("El tipo de público no existe.")
        if datos.get("idPeriodo") is not None:
            periodo = self.repositorio.periodo(datos["idPeriodo"])
            if not periodo:
                raise DatoInvalido("El periodo de matrícula no existe.")
            # La convocatoria vive dentro de su periodo de matrícula
            if datos["fecha_inicio"] < periodo["fecha_inicio"].date() or (
                datos["fecha_fin"] is not None and datos["fecha_fin"] > periodo["fecha_fin"].date()
            ):
                raise DatoInvalido(
                    f"Las fechas deben estar dentro del periodo «{periodo['nombre']}» "
                    f"({periodo['fecha_inicio']:%d/%m/%Y} a {periodo['fecha_fin']:%d/%m/%Y})."
                )

    def validar_eliminacion(self, registro):
        if registro.get("preinscritos"):
            raise Conflicto("No se puede eliminar: la convocatoria ya tiene preinscripciones.")
        if registro["postulados"]:
            raise Conflicto("No se puede eliminar: la convocatoria ya tiene estudiantes postulados.")
        if self.repositorio.tiene_grupo_competencia(registro["idConvocatoria"]):
            raise Conflicto("No se puede eliminar: la convocatoria tiene un grupo de competencia.")
