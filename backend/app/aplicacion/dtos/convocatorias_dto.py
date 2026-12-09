"""DTO de tipos de convocatoria, convocatorias y postulaciones (convocatoria_estudiante)."""

from datetime import date

from pydantic import BaseModel, Field

from app.aplicacion.dtos.comun_dto import Texto


# ---------- Tipos de convocatoria ----------
class TipoConvocatoriaCreateDto(BaseModel):
    nombre: Texto(30)


class TipoConvocatoriaUpdateDto(BaseModel):
    nombre: Texto(30) | None = None


class TipoConvocatoriaRespuesta(BaseModel):
    idTipoConvocatoria: int
    nombre: str
    registrosAsociados: int


class TipoConvocatoriaOpcion(BaseModel):
    idTipoConvocatoria: int
    nombre: str


# ---------- Convocatorias ----------
class ConvocatoriaCreateDto(BaseModel):
    nombre: Texto(50)
    fecha_inicio: date
    fecha_fin: date | None = None
    descripcion: Texto(300) | None = None
    idTipoConvocatoria: int = Field(gt=0)
    # Convocatoria de matrícula: su periodo. Vacío = competencia, beca o audición
    idPeriodo: int | None = Field(default=None, gt=0)
    # Vacío = todas las sedes
    idSede: int | None = Field(default=None, gt=0)
    # Vacío = sin límite; con cupos se reciben hasta el doble de pre-matrículas
    cupos: int | None = Field(default=None, gt=0, le=1000)
    # Vacío = todas las edades
    idTipoPublico: int | None = Field(default=None, gt=0)


class ConvocatoriaUpdateDto(BaseModel):
    nombre: Texto(50) | None = None
    fecha_inicio: date | None = None
    fecha_fin: date | None = None
    descripcion: Texto(300) | None = None
    idTipoConvocatoria: int | None = Field(default=None, gt=0)
    idPeriodo: int | None = Field(default=None, gt=0)
    idSede: int | None = Field(default=None, gt=0)
    cupos: int | None = Field(default=None, gt=0, le=1000)
    idTipoPublico: int | None = Field(default=None, gt=0)


class ConvocatoriaRespuesta(BaseModel):
    idConvocatoria: int
    nombre: str
    fecha_inicio: date
    fecha_fin: date | None
    descripcion: str | None
    idTipoConvocatoria: int
    tipoConvocatoria: str
    vigencia: str
    postulados: int
    aceptados: int
    idPeriodo: int | None = None
    periodo: str | None = None
    idSede: int | None = None
    sede: str
    cupos: int | None = None
    idTipoPublico: int | None = None
    tipoPublico: str | None = None
    preinscritos: int = 0
    enEspera: int = 0


class ConvocatoriaOpcion(BaseModel):
    idConvocatoria: int
    nombre: str
    tipoConvocatoria: str
    fecha_fin: date | None
    idSede: int | None = None


# ---------- Postulaciones (convocatoria_estudiante) ----------
class PostulacionCreateDto(BaseModel):
    idConvocatoria: int = Field(gt=0)
    idEstudiante: int = Field(gt=0)
    beneficio: Texto(50) | None = None


class PostulacionUpdateDto(BaseModel):
    """Al editar se puede cambiar todo; lo que no llega conserva su valor."""

    idConvocatoria: int | None = Field(default=None, gt=0)
    idEstudiante: int | None = Field(default=None, gt=0)
    beneficio: Texto(50) | None = None
    idEstado: int | None = Field(default=None, gt=0)


class PostulacionRespuesta(BaseModel):
    idPostulacion: int
    idConvocatoria: int
    convocatoria: str
    vigencia: str
    idEstudiante: int
    estudiante: str
    documento: str
    sede: str
    idEstado: int
    estado: str
    beneficio: str | None


# ---------- Grupos de competencia ----------
class GrupoCompetenciaCreateDto(BaseModel):
    idGrupo: int = Field(gt=0)
    idConvocatoria: int = Field(gt=0)
    estudiantes: list[int] = Field(default_factory=list, max_length=60)


class GrupoCompetenciaUpdateDto(BaseModel):
    idConvocatoria: int | None = Field(default=None, gt=0)
    estudiantes: list[int] | None = Field(default=None, max_length=60)


class IntegranteCompetencia(BaseModel):
    idEstudiante: int
    nombre: str
    documento: str


class GrupoCompetenciaRespuesta(BaseModel):
    idGrupoCompetencia: int
    idGrupo: int
    grupo: str
    idSede: int
    sede: str
    idConvocatoria: int
    convocatoria: str
    vigencia: str
    integrantes: int
    estudiantes: list[IntegranteCompetencia] = Field(default_factory=list)
