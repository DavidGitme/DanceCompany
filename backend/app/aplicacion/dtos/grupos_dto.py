from pydantic import BaseModel, Field

from app.aplicacion.dtos.comun_dto import Texto


class IntegranteGrupo(BaseModel):
    idEstudiante: int
    nombre: str
    documento: str


class AceptadosGrupo(BaseModel):
    """Estudiantes aceptados en una convocatoria que se matriculan en el grupo nuevo."""

    idConvocatoria: int = Field(gt=0)
    estudiantes: list[int] = Field(min_length=1, max_length=200)
    # Plan de quien no eligió uno en la preinscripción
    idPlan: int = Field(gt=0)
    # Los estudiantes (o sus acudientes) aceptaron los términos en la sede
    aceptaTerminos: bool
    terminosVersion: str = Field(max_length=10)


class CandidatoGrupo(BaseModel):
    idEstudiante: int
    nombre: str
    documento: str
    edad: int | None = None
    idPlan: int | None = None


class GrupoCompetenciaNuevoDto(BaseModel):
    """Grupo de competencia: datos del grupo + convocatoria e integrantes aceptados."""

    nombre: Texto(50)
    idNivel: int = Field(gt=0)
    idEstilo: int = Field(gt=0)
    idInstructor: int = Field(gt=0)
    idSede: int = Field(gt=0)
    idAula: int = Field(gt=0)
    capacidad: int = Field(gt=0, le=200)
    idConvocatoria: int = Field(gt=0)
    estudiantes: list[int] = Field(default_factory=list, max_length=60)


class GrupoCreateDto(BaseModel):
    nombre: Texto(50)
    idNivel: int = Field(gt=0)
    idEstilo: int = Field(gt=0)
    idInstructor: int = Field(gt=0)
    idSede: int = Field(gt=0)
    idAula: int = Field(gt=0)
    idTipoGrupo: int = Field(gt=0)
    capacidad: int = Field(gt=0, le=200)
    aceptados: AceptadosGrupo | None = None


class GrupoUpdateDto(BaseModel):
    nombre: Texto(50) | None = None
    idNivel: int | None = Field(default=None, gt=0)
    idEstilo: int | None = Field(default=None, gt=0)
    idInstructor: int | None = Field(default=None, gt=0)
    idSede: int | None = Field(default=None, gt=0)
    idAula: int | None = Field(default=None, gt=0)
    idTipoGrupo: int | None = Field(default=None, gt=0)
    capacidad: int | None = Field(default=None, gt=0, le=200)


class GrupoRespuesta(BaseModel):
    idGrupo: int
    nombre: str
    idNivel: int
    nivel: str
    idEstilo: int
    estilo: str
    idInstructor: int
    instructor: str
    idSede: int
    sede: str
    idAula: int
    idTipoGrupo: int
    tipoGrupo: str
    capacidad: int
    matriculados: int
    idEstado: int
    estado: str
    # Grupo de competencia: su convocatoria e integrantes
    idGrupoCompetencia: int | None = None
    idConvocatoria: int | None = None
    convocatoria: str | None = None
    integrantes: list[IntegranteGrupo] = Field(default_factory=list)
    # Matrículas de aceptados que no se pudieron crear (al crear un grupo regular)
    avisos: list[str] = Field(default_factory=list)


class GrupoOpcion(BaseModel):
    idGrupo: int
    nombre: str
    sede: str
    estilo: str
    nivel: str


class TipoGrupoRespuesta(BaseModel):
    idTipoGrupo: int
    nombre: str


class AulaOpcion(BaseModel):
    idAula: int
    capacidad: int
