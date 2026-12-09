"""DTO del sitio público (bd/07_sitio_publico.sql) y de sus módulos del panel."""

from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, Field

from app.aplicacion.dtos.comun_dto import Correo, NombrePersona, Texto


class PlanRespuesta(BaseModel):
    idPlan: int
    nombre: str
    meses: int
    valor: Decimal
    # Máximo de cuotas; las cuotas reparten los meses por igual
    cuotas: int = 1
    descripcion: str | None = None
    idEstado: int
    estado: str


class PlanSolicitud(BaseModel):
    nombre: Texto(30, minimo=2)
    meses: int = Field(gt=0, le=60)
    cuotas: int = Field(default=1, gt=0, le=12)
    valor: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    descripcion: Texto(150) | None = None


class SedePublica(BaseModel):
    idSede: int
    nombre: str
    direccion: str | None = None
    horaApertura: str | None = None
    horaCierre: str | None = None


class TipoDocumentoPublico(BaseModel):
    id: int
    nombre: str


class EstiloPublico(BaseModel):
    idEstilo: int
    nombre: str


class FranjaOcupada(BaseModel):
    horaInicio: str
    horaFin: str
    motivo: str


class ClasePublica(BaseModel):
    idSede: int
    sede: str
    aula: str
    estilo: str
    nivel: str
    edadMin: int | None = None
    edadMax: int | None = None
    horaInicio: str
    horaFin: str
    cuposLibres: int | None = None


class AulaDisponibilidad(BaseModel):
    idAula: int
    nombre: str
    capacidad: int
    ocupado: list[FranjaOcupada]


class DisponibilidadRespuesta(BaseModel):
    idSede: int
    sede: str
    fecha: date
    dia: str
    abierta: bool
    horaApertura: str | None = None
    horaCierre: str | None = None
    aulas: list[AulaDisponibilidad]


class SolicitudEspacioSolicitud(BaseModel):
    nombre: NombrePersona
    email: Correo
    telefono: Texto(20, minimo=7)
    idAula: int = Field(gt=0)
    fecha: date
    hora_inicio: time
    hora_fin: time
    personas: int = Field(gt=0, le=500)
    mensaje: Texto(300) | None = None


class SolicitudCreadaRespuesta(BaseModel):
    idSolicitud: int
    estado: str
    correoEnviado: bool


class SolicitudRespuesta(BaseModel):
    idSolicitud: int
    nombre: str
    email: str
    telefono: str
    idAula: int
    idSede: int
    sede: str
    capacidad: int
    fecha: date
    horaInicio: str
    horaFin: str
    personas: int
    mensaje: str | None = None
    creado: datetime
    idEstado: int
    estado: str


class PeriodoSolicitud(BaseModel):
    nombre: Texto(50, minimo=3)
    # Hora de Colombia
    fecha_inicio: datetime
    fecha_fin: datetime
    # Foto del sitio: URL pública (Vercel Blob) o vacía
    foto_url: Texto(300) | None = Field(default=None, pattern=r"^https://")


class PeriodoRespuesta(BaseModel):
    idPeriodo: int
    nombre: str
    fecha_inicio: datetime
    fecha_fin: datetime
    fotoUrl: str | None = None
    idEstado: int
    estado: str
    vigencia: str
    inscripcionAbierta: bool
    sedes: list[str]
    convocatorias: int
    preinscripciones: int


class PeriodoOpcion(BaseModel):
    idPeriodo: int
    nombre: str
    fecha_inicio: datetime
    fecha_fin: datetime


class TipoPublicoOpcion(BaseModel):
    idTipoPublico: int
    nombre: str
    edadMin: int
    edadMax: int


class ConvocatoriaPublica(BaseModel):
    idConvocatoria: int
    nombre: str
    descripcion: str | None = None
    idSede: int | None = None
    sede: str
    idTipoPublico: int | None = None
    tipoPublico: str | None = None
    edadMin: int | None = None
    edadMax: int | None = None
    cupos: int | None = None
    # Pre-matrículas que se reciben antes de pasar a la lista de espera (el doble de los cupos)
    limitePreinscripcion: int | None = None
    disponibles: int | None = None
    listaEspera: bool = False


class PeriodoPublico(BaseModel):
    idPeriodo: int
    nombre: str
    fecha_inicio: datetime
    fecha_fin: datetime
    fotoUrl: str | None = None
    inscripcionAbierta: bool
    sedes: list[str]
    convocatorias: list[ConvocatoriaPublica]


class EstadoPreinscripcionPublico(BaseModel):
    abierta: bool
    # Abiertos y próximos, en orden de apertura
    periodos: list[PeriodoPublico]
    terminosVersion: str


class AcudientePreinscripcion(BaseModel):
    nombre: NombrePersona
    idTipoDocumento: int = Field(gt=0)
    documento: Texto(20, minimo=5)
    telefono: Texto(20, minimo=7)
    email: Correo


class PreinscripcionSolicitud(BaseModel):
    idConvocatoria: int = Field(gt=0)
    nombre: NombrePersona
    idTipoDocumento: int = Field(gt=0)
    documento: Texto(20, minimo=5)
    fecha_nacimiento: date
    telefono: Texto(20, minimo=7)
    email: Correo
    # Obligatoria si la convocatoria es para todas las sedes
    idSede: int | None = Field(default=None, gt=0)
    idEstilo: int | None = Field(default=None, gt=0)
    idPlan: int | None = Field(default=None, gt=0)
    experiencia: Texto(300) | None = None
    # Menores de edad: acudiente completo y su autorización para tratar los datos del menor
    acudiente: AcudientePreinscripcion | None = None
    autorizaDatos: bool = False
    aceptaTerminos: bool
    terminosVersion: Texto(10)


class PreinscripcionCreadaRespuesta(BaseModel):
    idPreinscripcion: int
    estado: str
    correoEnviado: bool
    email: str
    convocatoria: str
    listaEspera: bool
    posicionEspera: int | None = None


class ConfirmarPreinscripcionSolicitud(BaseModel):
    token: Texto(200, minimo=20)


class MensajeRespuesta(BaseModel):
    mensaje: str


class PreinscripcionRespuesta(BaseModel):
    idPreinscripcion: int
    idConvocatoria: int
    convocatoria: str
    idPeriodo: int | None = None
    periodo: str | None = None
    nombre: str
    idTipoDocumento: int
    tipoDocumento: str
    documento: str
    fecha_nacimiento: date
    edad: int
    telefono: str
    email: str
    idSede: int
    sede: str
    idEstilo: int | None = None
    estilo: str | None = None
    idPlan: int | None = None
    plan: str | None = None
    experiencia: str | None = None
    nombreAcudiente: str | None = None
    idTipoDocAcudiente: int | None = None
    tipoDocAcudiente: str | None = None
    documentoAcudiente: str | None = None
    telefonoAcudiente: str | None = None
    emailAcudiente: str | None = None
    autorizaDatos: bool
    fechaConfirmacion: datetime | None = None
    creado: datetime
    fechaEstado: datetime
    idEstudiante: int | None = None
    idEstado: int
    estado: str
    # Nivel asignado en el último casting (sugerencia al inscribir)
    idNivelSugerido: int | None = None
    nivelSugerido: str | None = None


class EstadoOpcion(BaseModel):
    idEstado: int
    nombre: str
