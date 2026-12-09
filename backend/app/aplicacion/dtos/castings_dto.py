"""DTO de castings (examen de nivelación) y de la agenda."""

from datetime import date, time
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.aplicacion.dtos.comun_dto import Texto


# ---------- Casting ----------
class CastingCreateDto(BaseModel):
    tipo: Literal["Individual", "Grupal"]
    fecha: date
    hora_inicio: time
    hora_fin: time
    idSede: int = Field(gt=0)
    idAula: int = Field(gt=0)
    idInstructor: int = Field(gt=0)
    idEstilo: int = Field(gt=0)
    cupos: int = Field(gt=0, le=60)
    observacion: Texto(300) | None = None


class CastingUpdateDto(BaseModel):
    tipo: Literal["Individual", "Grupal"] | None = None
    fecha: date | None = None
    hora_inicio: time | None = None
    hora_fin: time | None = None
    idSede: int | None = Field(default=None, gt=0)
    idAula: int | None = Field(default=None, gt=0)
    idInstructor: int | None = Field(default=None, gt=0)
    idEstilo: int | None = Field(default=None, gt=0)
    cupos: int | None = Field(default=None, gt=0, le=60)
    observacion: Texto(300) | None = None
    idEstado: int | None = Field(default=None, gt=0)


class CastingRespuesta(BaseModel):
    idCasting: int
    tipo: str
    fecha: date
    hora_inicio: time
    hora_fin: time
    idSede: int
    sede: str
    idAula: int
    idInstructor: int
    instructor: str
    idEstilo: int
    estilo: str
    cupos: int
    observacion: str | None = None
    idEstado: int
    estado: str
    citados: int
    evaluados: int


class EstadoCastingOpcion(BaseModel):
    idEstado: int
    nombre: str
    categoria: str


# ---------- Participantes ----------
class ParticipanteSolicitud(BaseModel):
    """Exactamente uno: el aspirante de una pre-matrícula o un estudiante."""

    idPreinscripcion: int | None = Field(default=None, gt=0)
    idEstudiante: int | None = Field(default=None, gt=0)


class EvaluacionSolicitud(BaseModel):
    resultado: Literal["Evaluado", "No asistio"]
    calificacion: Decimal | None = Field(default=None, ge=0, le=5, max_digits=2, decimal_places=1)
    idNivelAsignado: int | None = Field(default=None, gt=0)
    observacion: Texto(300) | None = None


class ParticipanteRespuesta(BaseModel):
    idParticipante: int
    idCasting: int
    idPreinscripcion: int | None = None
    idEstudiante: int | None = None
    nombre: str
    documento: str
    origen: str
    edad: int | None = None
    calificacion: Decimal | None = None
    idNivelAsignado: int | None = None
    nivelAsignado: str | None = None
    observacion: str | None = None
    idEstado: int
    estado: str


class CandidatoCasting(BaseModel):
    idPreinscripcion: int | None = None
    idEstudiante: int | None = None
    nombre: str
    documento: str
    origen: str
    edad: int | None = None


class CastingInstructorRespuesta(CastingRespuesta):
    participantes: list[ParticipanteRespuesta] = Field(default_factory=list)


# ---------- Agenda ----------
class EventoAgenda(BaseModel):
    tipo: str
    idReferencia: int
    titulo: str
    fecha: date
    hora_inicio: time
    hora_fin: time
    idSede: int | None = None
    sede: str | None = None
    idAula: int | None = None
    idInstructor: int | None = None
    instructor: str | None = None
    detalle: str | None = None
    estado: str | None = None


class CruceRespuesta(BaseModel):
    """Mensaje del cruce encontrado; None si la franja está libre."""

    cruce: str | None = None
