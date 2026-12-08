"""Castings (examen de nivelación). El administrador los programa y cita a las personas;
el instructor asignado los evalúa desde su portal (/portal-instructor/castings)."""

from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status

from app.aplicacion.dtos.castings_dto import (
    CandidatoCasting,
    CastingCreateDto,
    CastingRespuesta,
    CastingUpdateDto,
    EstadoCastingOpcion,
    ParticipanteRespuesta,
    ParticipanteSolicitud,
)
from app.aplicacion.dtos.comun_dto import CambioEstadoSolicitud, ListaRespuesta
from app.presentacion.dependencias.agenda import gestor_castings
from app.presentacion.dependencias.auth import requiere_permiso
from app.presentacion.dependencias.sede import alcance_sede, filtro_sede

router = APIRouter(prefix="/castings", tags=["Castings"])
permiso = [Depends(requiere_permiso("castings")), Depends(alcance_sede("castings"))]


@router.get("", response_model=ListaRespuesta[CastingRespuesta], dependencies=permiso)
def listar_castings(
    estado: int | None = Query(None, gt=0),
    sede: int | None = Depends(filtro_sede),
    instructor: int | None = Query(None, gt=0),
    desde: date | None = Query(None),
    hasta: date | None = Query(None),
    buscar: str | None = Query(None, max_length=60),
    pagina: int = Query(1, ge=1),
    tamano: int = Query(10, ge=1, le=100),
    gestor=Depends(gestor_castings),
):
    filtros = {"estado": estado, "sede": sede, "instructor": instructor, "desde": desde, "hasta": hasta}
    return gestor.listar(buscar, pagina, tamano, filtros)


@router.get("/estados", response_model=list[EstadoCastingOpcion], dependencies=permiso)
def estados_casting(gestor=Depends(gestor_castings)):
    return gestor.estados()


@router.get("/{identificador}", response_model=CastingRespuesta, dependencies=permiso)
def detalle_casting(identificador: int, gestor=Depends(gestor_castings)):
    return gestor.obtener(identificador)


@router.post("", response_model=CastingRespuesta, status_code=status.HTTP_201_CREATED, dependencies=permiso)
def crear_casting(solicitud: CastingCreateDto, gestor=Depends(gestor_castings)):
    return gestor.crear(solicitud.model_dump())


@router.put("/{identificador}", response_model=CastingRespuesta, dependencies=permiso)
def actualizar_casting(identificador: int, solicitud: CastingUpdateDto, gestor=Depends(gestor_castings)):
    return gestor.actualizar(identificador, solicitud.model_dump(exclude_unset=True))


# Programado -> Realizado o Cancelado
@router.patch("/{identificador}/estado", response_model=CastingRespuesta, dependencies=permiso)
def cambiar_estado_casting(identificador: int, solicitud: CambioEstadoSolicitud, gestor=Depends(gestor_castings)):
    return gestor.cambiar_estado(identificador, solicitud.idEstado)


# ---------- Personas citadas ----------
@router.get("/{identificador}/participantes", response_model=list[ParticipanteRespuesta], dependencies=permiso)
def participantes(identificador: int, gestor=Depends(gestor_castings)):
    return gestor.participantes(identificador)


@router.get("/{identificador}/candidatos", response_model=list[CandidatoCasting], dependencies=permiso)
def candidatos(identificador: int, gestor=Depends(gestor_castings)):
    return gestor.candidatos(identificador)


@router.post(
    "/{identificador}/participantes", response_model=ParticipanteRespuesta,
    status_code=status.HTTP_201_CREATED, dependencies=permiso,
)
def citar(identificador: int, solicitud: ParticipanteSolicitud, gestor=Depends(gestor_castings)):
    return gestor.citar(identificador, solicitud.model_dump())


@router.delete(
    "/{identificador}/participantes/{id_participante}", status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response, dependencies=permiso,
)
def quitar(identificador: int, id_participante: int, gestor=Depends(gestor_castings)):
    gestor.quitar(identificador, id_participante)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
