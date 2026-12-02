from fastapi import APIRouter, Depends, Query, status

from app.aplicacion.dtos.comun_dto import CambioEstadoSolicitud, ListaRespuesta
from app.aplicacion.dtos.matriculas_dto import (
    AcademiaRespuesta,
    AcademiaSolicitud,
    EstadoCuentaRespuesta,
    MatriculaCreateDto,
    MatriculaOpcion,
    MatriculaRespuesta,
    MatriculaUpdateDto,
)
from app.presentacion.dependencias.administrativos import gestor_matriculas
from app.presentacion.dependencias.auth import requiere_permiso
from app.dominio.excepciones.errores import NoAutorizado
from app.presentacion.dependencias.auth import get_usuario_actual
from app.presentacion.dependencias.sede import alcance_sede, es_administrador_global, filtro_sede

router = APIRouter(prefix="/matriculas", tags=["Matrículas"])
permiso = [Depends(requiere_permiso("matriculas")), Depends(alcance_sede("matriculas"))]


@router.get("", response_model=ListaRespuesta[MatriculaRespuesta], dependencies=permiso)
def listar_matriculas(
    estado: int | None = Query(None, gt=0, description="Filtra por idEstado"),
    estudiante: int | None = Query(None, gt=0),
    grupo: int | None = Query(None, gt=0),
    sede: int | None = Depends(filtro_sede),
    buscar: str | None = Query(
        None, max_length=60, description="Busca por estudiante, documento o grupo"
    ),
    pagina: int = Query(1, ge=1),
    tamano: int = Query(20, ge=1, le=100),
    gestor=Depends(gestor_matriculas),
):
    filtros = {"estudiante": estudiante, "grupo": grupo, "sede": sede}
    return gestor.listar(estado, buscar, pagina, tamano, filtros)


# Solo activas, para selectores (mensualidades, pagos)
@router.get("/disponibles", response_model=list[MatriculaOpcion], dependencies=permiso)
def matriculas_disponibles(sede: int | None = Depends(filtro_sede), gestor=Depends(gestor_matriculas)):
    return gestor.disponibles(sede)


# Precio único de la matrícula y días de plazo de cada cuenta de cobro (toda la academia)
@router.get("/academia", response_model=AcademiaRespuesta, dependencies=[Depends(requiere_permiso("matriculas"))])
def datos_academia(gestor=Depends(gestor_matriculas)):
    return gestor.academia()


def solo_administracion_general(usuario: dict = Depends(get_usuario_actual)):
    # El precio es el mismo en todas las sedes: un administrador de sede no lo cambia
    if not es_administrador_global(usuario):
        raise NoAutorizado("Solo la administración general cambia el precio de la matrícula.")


@router.put(
    "/academia",
    response_model=AcademiaRespuesta,
    dependencies=[Depends(requiere_permiso("matriculas")), Depends(solo_administracion_general)],
)
def actualizar_academia(solicitud: AcademiaSolicitud, gestor=Depends(gestor_matriculas)):
    return gestor.actualizar_academia(solicitud.model_dump())


# Historial de cargos, pagos y saldos (se descarga o imprime desde el detalle de la matrícula)
@router.get("/{identificador}/estado-cuenta", response_model=EstadoCuentaRespuesta, dependencies=permiso)
def estado_cuenta(identificador: int, gestor=Depends(gestor_matriculas)):
    return gestor.estado_cuenta(identificador)


@router.get("/{identificador}", response_model=MatriculaRespuesta, dependencies=permiso)
def detalle_matricula(identificador: int, gestor=Depends(gestor_matriculas)):
    return gestor.obtener(identificador)


@router.post(
    "", response_model=MatriculaRespuesta, status_code=status.HTTP_201_CREATED, dependencies=permiso
)
def crear_matricula(solicitud: MatriculaCreateDto, gestor=Depends(gestor_matriculas)):
    return gestor.crear(solicitud.model_dump())


@router.put("/{identificador}", response_model=MatriculaRespuesta, dependencies=permiso)
def actualizar_matricula(
    identificador: int, solicitud: MatriculaUpdateDto, gestor=Depends(gestor_matriculas)
):
    return gestor.actualizar(identificador, solicitud.model_dump(exclude_none=True))


# Sin borrado físico: Inactivo conserva el historial (cambio de nivel o de grupo)
@router.patch("/{identificador}/estado", response_model=MatriculaRespuesta, dependencies=permiso)
def cambiar_estado_matricula(
    identificador: int, solicitud: CambioEstadoSolicitud, gestor=Depends(gestor_matriculas)
):
    return gestor.cambiar_estado(identificador, solicitud.idEstado)
