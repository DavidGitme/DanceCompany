import secrets
from datetime import date

from app.aplicacion.casos_uso.estudiantes.gestionar_estudiantes import GestionarEstudiantes
from app.aplicacion.casos_uso.matriculas.gestionar_matriculas import GestionarMatriculas
from app.aplicacion.servicios.seguridad import HasherClaves
from app.dominio.excepciones.errores import Conflicto, DatoInvalido, NoEncontrado
from app.dominio.reglas import (
    EDAD_ADULTO,
    TELEFONO_DIGITOS,
    edad_en,
    error_clave,
    error_nombre_persona,
    normalizar_documento,
    normalizar_telefono,
    telefono_valido,
)
from app.dominio.repositorios.repositorio_estudiantes import RepositorioInscripciones

CAMPOS_ESTUDIANTE = ("nombre", "idTipoDocumento", "documento", "telefono", "email", "fecha_nacimiento", "idSede")
MAX_ACUDIENTES = 1
MAX_RESPONSABLES_PAGO = 2
ERRORES_PREINSCRIPCION = {
    "no_existe": "La pre-matrícula no existe.",
    "ya_inscrita": "Esa pre-matrícula ya se convirtió en una inscripción.",
    "descartada": "La pre-matrícula está descartada: cámbiala de estado antes de inscribir.",
}
CAMPOS_PERSONA = ("nombre", "idTipoDocumento", "documento", "telefono", "email", "fecha_nacimiento")


def es_menor(fecha_nacimiento) -> bool:
    """Misma regla de mayoría de edad del proyecto (EDAD_ADULTO, dominio/reglas.py)."""
    return bool(fecha_nacimiento) and edad_en(fecha_nacimiento, date.today()) < EDAD_ADULTO


def puede_ser_acudiente(persona: dict, sede: int | None) -> bool:
    """Un administrador nunca es acudiente; un estudiante solo de su misma sede."""
    if persona.get("esAdministrador"):
        return False
    sede_estudiante = persona.get("sedeEstudiante")
    return sede is None or sede_estudiante is None or sede_estudiante == sede


class InscribirEstudiante:
    """Inscripción presencial: el administrador registra al estudiante después de matricularlo.

    Todo pasa en una transacción: si un paso falla (acudiente, cupo, edad, cuenta) no se
    guarda nada. Reemplaza el autorregistro público, que ya no existe.
    """

    def __init__(
        self,
        estudiantes: GestionarEstudiantes,
        inscripciones: RepositorioInscripciones,
        matriculas: GestionarMatriculas,
        hasher: HasherClaves,
        correo=None,
    ):
        self.estudiantes = estudiantes
        self.inscripciones = inscripciones
        self.matriculas = matriculas
        self.hasher = hasher
        # RecuperarClave: envía la invitación o la bienvenida después de guardar
        self.correo = correo

    # ---------- Consulta de apoyo ----------
    def buscar_persona(self, documento: str, sede: int | None = None):
        """Para reutilizar a un acudiente. Devuelve lo mínimo para reconocerlo."""
        persona = self.inscripciones.buscar_persona(normalizar_documento(documento))
        if not persona or not puede_ser_acudiente(persona, sede):
            raise NoEncontrado("persona", "No hay ninguna persona registrada con ese documento.")
        return {
            "idPersona": persona["idPersona"],
            "nombre": persona["nombre"],
            "tipoDocumento": persona["tipoDocumento"],
            "documento": persona["documento"],
            "esAcudiente": persona["idAcudiente"] is not None,
        }

    # ---------- Inscripción ----------
    def ejecutar(self, solicitud: dict):
        datos = {campo: solicitud.get(campo) for campo in CAMPOS_ESTUDIANTE}
        # Mismas reglas que al editar un estudiante (normaliza documento, teléfono y correo)
        self.estudiantes.validar(datos)
        acudientes = solicitud.get("acudientes") or []
        if len(acudientes) > MAX_ACUDIENTES:
            raise DatoInvalido("El estudiante puede tener un solo acudiente.")
        responsables = solicitud.get("responsablesPago") or []
        if len(responsables) > MAX_RESPONSABLES_PAGO:
            raise DatoInvalido(f"Se pueden agregar hasta {MAX_RESPONSABLES_PAGO} responsables de pago más.")
        # Regla de negocio: el acudiente es solo para menores, y un menor no se registra sin él
        if acudientes and not es_menor(datos["fecha_nacimiento"]):
            raise DatoInvalido("El estudiante es mayor de edad: no se le registra acudiente.")
        if es_menor(datos["fecha_nacimiento"]) and not acudientes:
            raise DatoInvalido(
                "El estudiante es menor de edad: agrega un acudiente para poder registrarlo."
            )
        # Un menor no paga: si su acudiente no paga, otra persona debe hacerlo
        if es_menor(datos["fecha_nacimiento"]) and not responsables and not any(a.get("paga", True) for a in acudientes):
            raise DatoInvalido("El acudiente no paga: agrega al responsable de pago del estudiante.")

        clave = solicitud.get("clave")
        crear_cuenta = bool(clave) or bool(solicitud.get("crearCuenta"))
        if clave and (error := error_clave(clave)):
            raise DatoInvalido(error)
        if crear_cuenta and not clave and not datos.get("email"):
            raise DatoInvalido(
                "Para enviar la invitación el estudiante necesita correo. También puedes asignarle una contraseña."
            )
        id_rol = self.inscripciones.id_rol("Estudiante") if crear_cuenta else None
        if crear_cuenta and not id_rol:
            raise DatoInvalido("No existe el rol Estudiante activo.")

        try:
            id_persona = self.inscripciones.insertar_persona(
                {campo: datos[campo] for campo in CAMPOS_PERSONA}
            )
            id_estudiante = self.inscripciones.insertar_estudiante(id_persona, datos["idSede"])
            vistos = {datos["documento"]}
            for acudiente in acudientes:
                self._vincular(id_estudiante, acudiente, vistos, datos["idSede"], paga=acudiente.get("paga", True))
            for responsable in responsables:
                self._vincular(id_estudiante, responsable, vistos, datos["idSede"], es_acudiente=False)
            if solicitud.get("idPreinscripcion"):
                resultado = self.inscripciones.vincular_preinscripcion(solicitud["idPreinscripcion"], id_estudiante)
                if resultado != "ok":
                    raise Conflicto(ERRORES_PREINSCRIPCION[resultado])
            if crear_cuenta:
                # Sin clave, la cuenta queda con una clave aleatoria que nadie conoce
                # hasta que el estudiante crea la suya con el enlace del correo
                inicial = clave or secrets.token_urlsafe(32)
                self.inscripciones.crear_cuenta(datos["documento"], self.hasher.crear_hash(inicial), id_rol)

            id_matricula = None
            if solicitud.get("idGrupo"):
                # Valida sede, edad del nivel y cupo; al guardar confirma toda la transacción
                matricula = self.matriculas.crear({
                    "idEstudiante": id_estudiante,
                    "idGrupo": solicitud["idGrupo"],
                    "fecha_matricula": solicitud.get("fecha_matricula") or date.today(),
                    "valor_matricula": solicitud.get("valor_matricula"),
                    "idPlan": solicitud.get("idPlan"),
                    "cuotas": solicitud.get("cuotas") or 1,
                    "aceptaTerminos": solicitud.get("aceptaTerminos"),
                    "terminosVersion": solicitud.get("terminosVersion"),
                })
                id_matricula = matricula["idMatricula"]
            else:
                self.inscripciones.confirmar()
        except Exception:
            self.inscripciones.deshacer()
            raise

        correo_enviado, aviso = self._avisar(crear_cuenta, bool(clave), datos)
        return {
            "estudiante": self.estudiantes.obtener(id_estudiante),
            "acudientes": self.inscripciones.acudientes_de(id_estudiante),
            "idMatricula": id_matricula,
            "cuentaCreada": crear_cuenta,
            "correoEnviado": correo_enviado,
            "aviso": aviso,
        }

    def _avisar(self, crear_cuenta: bool, con_clave: bool, datos: dict):
        """El correo sale después de guardar: si falla, la inscripción no se pierde."""
        if not crear_cuenta or not datos.get("email") or not self.correo:
            return None, None
        if con_clave:
            enviado = self.correo.bienvenida(datos["documento"], datos["nombre"], datos["email"])
        else:
            enviado = self.correo.invitar(datos["documento"], datos["nombre"], datos["email"])
        if enviado:
            return True, None
        if con_clave:
            return False, "No se pudo enviar el correo de bienvenida. Entrégale sus datos de acceso en persona."
        return False, (
            "No se pudo enviar la invitación por correo. Asígnale una contraseña desde Seguridad > Usuarios "
            "o pídele que use \"¿Olvidaste tu contraseña?\" cuando el correo esté configurado."
        )

    # ---------- Acudientes de un estudiante ya registrado ----------
    def acudientes(self, id_estudiante: int):
        self.estudiantes.obtener(id_estudiante)
        return self.inscripciones.acudientes_de(id_estudiante)

    def agregar_acudiente(self, id_estudiante: int, acudiente: dict):
        estudiante = self.estudiantes.obtener(id_estudiante)
        vinculados = self.inscripciones.acudientes_de(id_estudiante)
        es_acudiente = acudiente.get("esAcudiente", True)
        if es_acudiente and not es_menor(estudiante.get("fecha_nacimiento")):
            raise DatoInvalido("El estudiante es mayor de edad: no se le registra acudiente.")
        if es_acudiente and sum(1 for a in vinculados if a.get("esAcudiente", True)) >= MAX_ACUDIENTES:
            raise Conflicto("El estudiante ya tiene un acudiente. Quítalo antes de agregar otro.")
        if not es_acudiente and sum(1 for a in vinculados if not a.get("esAcudiente", True)) >= MAX_RESPONSABLES_PAGO:
            raise Conflicto(f"El estudiante ya tiene {MAX_RESPONSABLES_PAGO} responsables de pago adicionales.")
        actuales = {a["documento"] for a in vinculados}
        try:
            self._vincular(
                id_estudiante, acudiente, {estudiante["documento"], *actuales}, estudiante["idSede"],
                es_acudiente=es_acudiente, paga=acudiente.get("paga", True) or not es_acudiente,
            )
            self.inscripciones.confirmar()
        except Exception:
            self.inscripciones.deshacer()
            raise
        return self.inscripciones.acudientes_de(id_estudiante)

    def quitar_acudiente(self, id_estudiante: int, id_acudiente: int):
        estudiante = self.estudiantes.obtener(id_estudiante)
        acudientes = self.inscripciones.acudientes_de(id_estudiante)
        quitado = next((a for a in acudientes if a["idAcudiente"] == id_acudiente), None)
        if not quitado:
            raise NoEncontrado("acudiente", "Ese acudiente no está asociado al estudiante.")
        legales = [a for a in acudientes if a.get("esAcudiente", True)]
        # Mientras sea menor de edad, el acudiente no se puede quitar
        if es_menor(estudiante.get("fecha_nacimiento")) and quitado.get("esAcudiente", True) and len(legales) <= 1:
            raise Conflicto(
                "No se puede quitar el acudiente: el estudiante es menor de edad y debe tener uno."
            )
        try:
            self.inscripciones.desvincular_acudiente(id_estudiante, id_acudiente)
            self.inscripciones.confirmar()
        except Exception:
            self.inscripciones.deshacer()
            raise
        return self.inscripciones.acudientes_de(id_estudiante)

    def editar_acudiente(self, id_estudiante: int, id_acudiente: int, cambios: dict):
        """Edita, desde la edición del estudiante, los datos de contacto del acudiente y el parentesco.

        El tipo y el número de documento no cambian: el documento es el usuario de su cuenta.
        El acudiente puede ser compartido por hermanos: el cambio se ve en todos.
        """
        self.estudiantes.obtener(id_estudiante)
        vinculado = next(
            (a for a in self.inscripciones.acudientes_de(id_estudiante) if a["idAcudiente"] == id_acudiente), None
        )
        if not vinculado:
            raise NoEncontrado("acudiente", "Ese acudiente no está asociado al estudiante.")
        if not self.inscripciones.parentesco_existe(cambios["idParentesco"]):
            raise DatoInvalido("El parentesco no existe.")

        nombre = (cambios.get("nombre") or "").strip()
        if len(nombre) < 2:
            raise DatoInvalido("Escribe el nombre completo del acudiente.")
        if error := error_nombre_persona(nombre):
            raise DatoInvalido(error)
        telefono = normalizar_telefono(cambios.get("telefono") or "")
        if len(telefono) > TELEFONO_DIGITOS:
            raise DatoInvalido(f"El teléfono admite máximo {TELEFONO_DIGITOS} dígitos (tiene {len(telefono)}).")
        if not telefono_valido(telefono):
            raise DatoInvalido("El teléfono debe tener exactamente 10 dígitos.")
        correo = (cambios.get("email") or "").strip().lower() or None
        # El correo puede repetirse entre estudiantes porque es la misma persona; solo choca
        # si pertenece a OTRA persona (la base de datos lo exige único por persona)
        if correo and self.inscripciones.email_existe(correo, vinculado["idPersona"]):
            raise Conflicto("Ese correo ya pertenece a otra persona registrada.")

        try:
            self.inscripciones.actualizar_acudiente(
                vinculado["idPersona"], {"nombre": nombre, "telefono": telefono, "email": correo}
            )
            self.inscripciones.cambiar_parentesco(id_estudiante, id_acudiente, cambios["idParentesco"])
            self.inscripciones.confirmar()
        except Exception:
            self.inscripciones.deshacer()
            raise
        return self.inscripciones.acudientes_de(id_estudiante)

    def _vincular(
        self, id_estudiante: int, acudiente: dict, vistos: set[str], sede: int,
        es_acudiente: bool = True, paga: bool = True,
    ):
        if not self.inscripciones.parentesco_existe(acudiente["idParentesco"]):
            raise DatoInvalido("El parentesco no existe.")
        if acudiente.get("idPersona"):
            persona = self.inscripciones.obtener_persona(acudiente["idPersona"])
            # Mismo mensaje si no existe o no se puede usar: no revela datos de otra sede
            if not persona or not puede_ser_acudiente(persona, sede):
                raise DatoInvalido("La persona indicada no puede ser acudiente.")
        else:
            persona = {campo: acudiente["persona"].get(campo) for campo in CAMPOS_PERSONA}
            existente = self.inscripciones.buscar_persona(normalizar_documento(persona["documento"] or ""))
            if existente:
                # Mismo documento = misma persona: se reutiliza (por ejemplo, el acudiente de un
                # hermano). Así su correo sirve para varios estudiantes sin duplicar personas.
                if not puede_ser_acudiente(existente, sede):
                    raise DatoInvalido("La persona indicada no puede ser acudiente.")
                persona = existente
            else:
                correo = (persona.get("email") or "").strip().lower()
                if correo and self.inscripciones.email_existe(correo):
                    raise Conflicto(
                        "Ese correo ya pertenece a otra persona registrada. Si es el mismo acudiente, "
                        "búscalo por su número de documento para reutilizarlo."
                    )
                # Se valida con las mismas reglas de documento, teléfono y duplicados
                self.estudiantes.validar_persona(persona)
                persona["idPersona"] = self.inscripciones.insertar_persona(persona)

        if persona["documento"] in vistos:
            raise DatoInvalido("El acudiente no puede ser el mismo estudiante ni repetirse.")
        nacimiento = persona.get("fecha_nacimiento")
        if nacimiento and edad_en(nacimiento, date.today()) < EDAD_ADULTO:
            rol = "acudiente" if es_acudiente else "responsable de pago"
            raise DatoInvalido(f"El {rol} {persona['nombre']} debe ser mayor de edad.")
        vistos.add(persona["documento"])
        id_acudiente = self.inscripciones.asegurar_acudiente(persona["idPersona"])
        self.inscripciones.vincular_acudiente(id_estudiante, id_acudiente, acudiente["idParentesco"], es_acudiente, paga)
