from app.aplicacion.casos_uso.convocatorias.gestionar_convocatorias import VIGENCIAS
from app.aplicacion.casos_uso.gestionar_con_estado_categoria import GestionarConEstadoPorCategoria
from app.dominio.excepciones.errores import Conflicto, DatoInvalido
from app.dominio.reglas import POSTULACION_POSTULADO
from app.dominio.repositorios.repositorio_convocatorias import RepositorioPostulaciones


class GestionarPostulaciones(GestionarConEstadoPorCategoria):
    """Estudiantes postulados a una convocatoria (tabla convocatoria_estudiante).

    Nace Postulado; luego cambia de estado (Postulado, Aceptado o Rechazado) con
    PATCH /estado o al editar. Al editar se puede cambiar todo: convocatoria,
    estudiante, beneficio y estado. Solo una postulación sin decidir se puede eliminar.
    """

    recurso = "postulación"
    mensaje_no_encontrado = "Postulación no encontrada"
    campos = ("idConvocatoria", "idEstudiante", "beneficio", "idEstado")
    estado_inicial = POSTULACION_POSTULADO
    mensaje_estado_invalido = "El estado indicado no es un estado de postulación."
    repositorio: RepositorioPostulaciones

    def listar(self, estado, buscar, pagina, tamano, filtros=None):
        datos, total = self.repositorio.listar(estado, buscar, pagina, tamano, filtros or {})
        return {"datos": datos, "total": total, "pagina": pagina, "tamano": tamano}

    def validar(self, datos, identificador=None):
        actual = self.obtener(identificador) if identificador else None
        if actual and not self.repositorio.estado_existe(datos["idEstado"]):
            raise DatoInvalido(self.mensaje_estado_invalido)
        cambia_convocatoria = not actual or datos["idConvocatoria"] != actual["idConvocatoria"]
        cambia_estudiante = not actual or datos["idEstudiante"] != actual["idEstudiante"]
        if not (cambia_convocatoria or cambia_estudiante):
            return  # solo cambian el beneficio o el estado
        convocatoria = self.repositorio.obtener_convocatoria(datos["idConvocatoria"])
        if not convocatoria:
            raise DatoInvalido("La convocatoria no existe.")
        # Solo se puede pasar a una convocatoria abierta (la que ya tenía puede estar cerrada)
        if cambia_convocatoria and convocatoria["vigencia"] != VIGENCIAS["abierta"]:
            raise DatoInvalido("La convocatoria no está abierta para postulaciones.")
        if cambia_estudiante and not self.repositorio.estudiante_activo(datos["idEstudiante"]):
            raise DatoInvalido("El estudiante no existe o está inactivo.")
        # Convocatoria de una sola sede: solo se postulan estudiantes de esa sede
        sede = convocatoria.get("idSede")
        if sede is not None and hasattr(self.repositorio, "sede_de_estudiante"):
            if self.repositorio.sede_de_estudiante(datos["idEstudiante"]) != sede:
                raise DatoInvalido(f"La convocatoria es solo para la sede {convocatoria['sede']}.")
        if self.repositorio.postulacion_existe(datos["idConvocatoria"], datos["idEstudiante"], identificador):
            raise Conflicto("El estudiante ya está postulado a esa convocatoria.")

    def eliminar(self, identificador: int) -> None:
        registro = self.obtener(identificador)
        if registro["estado"] != POSTULACION_POSTULADO:
            raise Conflicto("Solo se puede eliminar una postulación que aún no ha sido decidida.")
        self.repositorio.eliminar(identificador)
