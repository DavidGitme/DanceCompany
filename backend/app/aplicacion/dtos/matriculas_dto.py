"""DTO de matrículas e inscripciones a talleres."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field

DINERO = {"ge": 0, "max_digits": 10, "decimal_places": 2}


# ---------- Matrículas ----------
class MatriculaCreateDto(BaseModel):
    idEstudiante: int = Field(gt=0)
    idGrupo: int = Field(gt=0)
    fecha_matricula: date | None = Field(default=None, description="Por defecto, hoy")
    valor_matricula: Decimal | None = Field(
        default=None, description="Por defecto, el precio único de la academia", **DINERO
    )
    # Plan de pago y en cuántas cuotas: al guardar se generan sus cuentas de cobro
    idPlan: int = Field(gt=0)
    cuotas: int = Field(default=1, gt=0, le=12)
    # El estudiante (o su acudiente) acepta los términos vigentes en la sede
    aceptaTerminos: bool
    terminosVersion: str = Field(max_length=10)


class MatriculaUpdateDto(BaseModel):
    idEstudiante: int | None = Field(default=None, gt=0)
    idGrupo: int | None = Field(default=None, gt=0)
    fecha_matricula: date | None = None
    valor_matricula: Decimal | None = Field(default=None, **DINERO)


class MatriculaRespuesta(BaseModel):
    idMatricula: int
    idEstudiante: int
    estudiante: str
    documento: str
    idGrupo: int
    grupo: str
    idSede: int
    sede: str
    nivel: str
    estilo: str
    fecha_matricula: date
    valor_matricula: Decimal
    valorPagado: Decimal
    saldo: Decimal
    mensualidades: int
    idPlan: int | None = None
    plan: str | None = None
    cuotas: int | None = None
    terminosVersion: str | None = None
    # Total pendiente de la matrícula y de todos sus cobros
    saldoTotal: Decimal = Decimal(0)
    idEstado: int
    estado: str


class MovimientoCuenta(BaseModel):
    fecha: date
    tipo: str  # cargo | pago
    concepto: str
    numero: str | None = None
    cargo: Decimal = Decimal(0)
    abono: Decimal = Decimal(0)
    saldo: Decimal
    detalle: str | None = None


class CobroCuenta(BaseModel):
    numero: str
    fecha_pago: date
    fecha_limite: date
    valor_pagar: Decimal
    valorPagado: Decimal
    saldo: Decimal
    estado: str


class EstadoCuentaRespuesta(BaseModel):
    matricula: MatriculaRespuesta
    responsablesPago: list[str]
    cobros: list[CobroCuenta]
    movimientos: list[MovimientoCuenta]
    totalCargos: Decimal
    totalPagado: Decimal
    saldo: Decimal
    generado: datetime


class AcademiaRespuesta(BaseModel):
    nombre: str
    valor_matricula: Decimal
    dias_plazo: int


class AcademiaSolicitud(BaseModel):
    valor_matricula: Decimal = Field(**DINERO)
    dias_plazo: int = Field(ge=0, le=60)


class MatriculaOpcion(BaseModel):
    idMatricula: int
    idEstudiante: int
    estudiante: str
    grupo: str
    valor_matricula: Decimal
    saldo: Decimal


# ---------- Inscripciones a talleres ----------
class InscripcionTallerCreateDto(BaseModel):
    idEstudiante: int = Field(gt=0)
    idTaller: int = Field(gt=0)
    fecha_inscripcion: date | None = Field(default=None, description="Por defecto, hoy")
    idMetodo: int = Field(gt=0)
    idPagador: int | None = Field(
        default=None, gt=0,
        description="idPersona de quien paga. Vacío = el propio estudiante (debe ser mayor de edad)",
    )


class InscripcionTallerUpdateDto(BaseModel):
    fecha_inscripcion: date | None = None
    idMetodo: int | None = Field(default=None, gt=0)


class InscripcionTallerRespuesta(BaseModel):
    idInscripcion: int
    idEstudiante: int
    estudiante: str
    documento: str
    idTaller: int
    taller: str
    fecha_inscripcion: date
    idPago: int
    monto: Decimal
    idMetodo: int
    metodo: str
    idPagador: int
    pagador: str
