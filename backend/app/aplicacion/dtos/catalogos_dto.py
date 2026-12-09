"""DTO de sedes, estilos, niveles y talleres."""

from datetime import date, time
from decimal import Decimal

from pydantic import BaseModel, Field

from app.aplicacion.dtos.comun_dto import Texto


# ---------- Estilos ----------
class EstiloCreateDto(BaseModel):
    nombre: Texto(50)


class EstiloUpdateDto(BaseModel):
    nombre: Texto(50) | None = None


class EstiloRespuesta(BaseModel):
    idEstilo: int
    nombre: str
    idEstado: int
    estado: str
    gruposActivos: int


class EstiloOpcion(BaseModel):
    idEstilo: int
    nombre: str


# ---------- Sedes ----------
class SedeCreateDto(BaseModel):
    nombre: Texto(30)
    direccion: Texto(50) | None = None


class SedeUpdateDto(BaseModel):
    nombre: Texto(30) | None = None
    direccion: Texto(50) | None = None


class SedeRespuesta(BaseModel):
    idSede: int
    nombre: str
    direccion: str | None
    idEstado: int
    estado: str
    gruposActivos: int
    estudiantesActivos: int


class SedeOpcion(BaseModel):
    idSede: int
    nombre: str
    direccion: str | None


# ---------- Niveles ----------
class NivelCreateDto(BaseModel):
    nombre: Texto(30)
    orden: int = Field(gt=0)
    edadMin: int = Field(ge=0, le=99)
    edadMax: int = Field(ge=0, le=99)


class NivelUpdateDto(BaseModel):
    nombre: Texto(30) | None = None
    orden: int | None = Field(default=None, gt=0)
    edadMin: int | None = Field(default=None, ge=0, le=99)
    edadMax: int | None = Field(default=None, ge=0, le=99)


class NivelRespuesta(BaseModel):
    idNivel: int
    nombre: str
    orden: int
    edadMin: int | None
    edadMax: int | None
    idEstado: int
    estado: str
    gruposActivos: int


class NivelOpcion(BaseModel):
    idNivel: int
    nombre: str
    orden: int
    edadMin: int | None
    edadMax: int | None


# ---------- Talleres ----------
class SesionTaller(BaseModel):
    """Una fecha en que se dicta el taller."""

    fecha: date
    hora_inicio: time
    hora_fin: time


class SesionTallerRespuesta(SesionTaller):
    idSesion: int | None = None


class TallerCreateDto(BaseModel):
    descripcion: Texto(50)
    valor: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    idSede: int = Field(gt=0)
    idAula: int = Field(gt=0)
    idInstructor: int = Field(gt=0)
    idEstilo: int = Field(gt=0)
    cupos: int = Field(gt=0, le=200)
    sesiones: list[SesionTaller] = Field(min_length=1, max_length=20)


class TallerUpdateDto(BaseModel):
    descripcion: Texto(50) | None = None
    valor: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    idSede: int | None = Field(default=None, gt=0)
    idAula: int | None = Field(default=None, gt=0)
    idInstructor: int | None = Field(default=None, gt=0)
    idEstilo: int | None = Field(default=None, gt=0)
    cupos: int | None = Field(default=None, gt=0, le=200)
    sesiones: list[SesionTaller] | None = Field(default=None, min_length=1, max_length=20)


class TallerRespuesta(BaseModel):
    idTaller: int
    descripcion: str
    valor: Decimal
    idEstado: int
    estado: str
    # Vacíos solo en talleres creados antes de bd/09 que aún no se han editado
    idSede: int | None = None
    sede: str | None = None
    idAula: int | None = None
    idInstructor: int | None = None
    instructor: str | None = None
    idEstilo: int | None = None
    estilo: str | None = None
    cupos: int | None = None
    inscritos: int = 0
    sesiones: list[SesionTallerRespuesta] = Field(default_factory=list)


class TallerOpcion(BaseModel):
    idTaller: int
    descripcion: str
    valor: Decimal
