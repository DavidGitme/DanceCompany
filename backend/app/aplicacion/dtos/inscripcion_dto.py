"""DTO de la inscripción presencial del estudiante (la hace el administrador de la sede)."""

from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator

from app.aplicacion.dtos.comun_dto import Correo, NombrePersona, Texto
from app.aplicacion.dtos.personas_rol_dto import EstudianteRespuesta

DINERO = {"ge": 0, "max_digits": 10, "decimal_places": 2}


class PersonaNueva(BaseModel):
    nombre: NombrePersona
    idTipoDocumento: int = Field(gt=0)
    documento: Texto(20, minimo=5)
    telefono: Texto(20, minimo=7)
    email: Correo | None = None
    fecha_nacimiento: date | None = None


class AcudienteInscripcion(BaseModel):
    """Una persona ya registrada (idPersona, buscada por documento) o los datos de una nueva."""

    idPersona: int | None = Field(default=None, gt=0)
    persona: PersonaNueva | None = None
    idParentesco: int = Field(gt=0)
    # El acudiente también responde por los pagos (por defecto sí)
    paga: bool = True

    @model_validator(mode="after")
    def una_sola_fuente(self):
        if (self.idPersona is None) == (self.persona is None):
            raise ValueError("Indica una persona registrada o los datos de una nueva, no ambos.")
        return self


class InscripcionSolicitud(BaseModel):
    # Datos del estudiante: teléfono y fecha de nacimiento son obligatorios
    nombre: NombrePersona
    idTipoDocumento: int = Field(gt=0)
    documento: Texto(20, minimo=5)
    telefono: Texto(20, minimo=7)
    email: Correo | None = None
    fecha_nacimiento: date
    idSede: int = Field(gt=0)
    # Acudiente opcional (uno como máximo)
    acudientes: list[AcudienteInscripcion] = Field(default_factory=list, max_length=1)
    # Otras personas que pagan (cuando el acudiente no paga o comparte el pago)
    responsablesPago: list[AcudienteInscripcion] = Field(default_factory=list, max_length=2)
    # Matrícula opcional en un grupo de la misma sede: plan, cuotas y términos
    idGrupo: int | None = Field(default=None, gt=0)
    valor_matricula: Decimal | None = Field(default=None, description="Por defecto, el precio único", **DINERO)
    fecha_matricula: date | None = None
    idPlan: int | None = Field(default=None, gt=0)
    cuotas: int = Field(default=1, gt=0, le=12)
    aceptaTerminos: bool = False
    terminosVersion: str | None = Field(default=None, max_length=10)
    # Preinscripción del sitio de la que sale esta inscripción
    idPreinscripcion: int | None = Field(default=None, gt=0)
    # Cuenta para el portal del estudiante: su usuario es el número de documento.
    # Con clave, la sede se la entrega en persona; sin clave, le llega un enlace al correo
    # para que la cree él mismo.
    crearCuenta: bool = False
    clave: str | None = Field(default=None, min_length=8, max_length=128)

    @model_validator(mode="after")
    def matricula_completa(self):
        if self.idGrupo is not None and self.idPlan is None:
            raise ValueError("Elige el plan de pago de la matrícula.")
        return self


class AcudienteRespuesta(BaseModel):
    idAcudiente: int
    idPersona: int
    nombre: str
    tipoDocumento: str
    documento: str
    telefono: str | None
    email: str | None
    idParentesco: int
    parentesco: str
    esAcudiente: bool = True
    paga: bool = True


class InscripcionRespuesta(BaseModel):
    estudiante: EstudianteRespuesta
    acudientes: list[AcudienteRespuesta]
    idMatricula: int | None
    cuentaCreada: bool
    # None = no había correo que enviar
    correoEnviado: bool | None = None
    aviso: str | None = None


class PersonaEncontrada(BaseModel):
    # Lo mínimo para reconocer al acudiente; sin contacto ni datos de otra sede
    idPersona: int
    nombre: str
    tipoDocumento: str
    documento: str
    esAcudiente: bool


class VincularAcudienteSolicitud(AcudienteInscripcion):
    # False = solo responsable de pago (no es el acudiente legal)
    esAcudiente: bool = True


class EditarAcudienteSolicitud(BaseModel):
    """Datos del acudiente que se editan desde la edición del estudiante (el documento no cambia)."""

    nombre: NombrePersona
    telefono: Texto(20, minimo=7)
    email: Correo | None = None
    idParentesco: int = Field(gt=0)
