from datetime import date

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.aplicacion.casos_uso.portal_instructor.actualizar_cuenta_instructor import (
    ActualizarCuentaInstructor,
)
from app.aplicacion.casos_uso.portal_instructor.consultar_portal_instructor import (
    ConsultarPortalInstructor,
)
from app.aplicacion.dtos.portal_instructor_dto import (
    CambioClaveSolicitud,
    ContactoInstructorSolicitud,
    EstudianteInstructorRespuesta,
    GrupoInstructorRespuesta,
    PerfilInstructorRespuesta,
)
from app.aplicacion.dtos.castings_dto import (
    CastingInstructorRespuesta,
    EvaluacionSolicitud,
    EventoAgenda,
    ParticipanteRespuesta,
)
from app.dominio.reglas import ESTADO_ACTIVO
from app.infraestructura.bd.conexion import obtener_sesion
from app.infraestructura.repositorios.portal_instructor_sql import RepositorioPortalInstructorSql
from app.infraestructura.seguridad.hash_claves import HasherArgon2
from app.presentacion.dependencias.agenda import agenda, gestor_castings
from app.presentacion.dependencias.auth import requiere_rol

router = APIRouter(prefix="/portal-instructor", tags=["Portal del instructor"])


class NivelOpcionInstructor(BaseModel):
    idNivel: int
    nombre: str


def consulta(sesion: Session = Depends(obtener_sesion)):
    return ConsultarPortalInstructor(RepositorioPortalInstructorSql(sesion))


def cuenta(sesion: Session = Depends(obtener_sesion)):
    return ActualizarCuentaInstructor(RepositorioPortalInstructorSql(sesion), HasherArgon2())


# El instructor se identifica por el documento que viene en su token
@router.get("/perfil", response_model=PerfilInstructorRespuesta)
def mi_perfil(usuario: dict = Depends(requiere_rol("instructor")), caso=Depends(consulta)):
    return caso.perfil(usuario["sub"])


@router.get("/grupos", response_model=list[GrupoInstructorRespuesta])
def mis_grupos(usuario: dict = Depends(requiere_rol("instructor")), caso=Depends(consulta)):
    return caso.grupos(usuario["sub"])


@router.get("/estudiantes", response_model=list[EstudianteInstructorRespuesta])
def mis_estudiantes(usuario: dict = Depends(requiere_rol("instructor")), caso=Depends(consulta)):
    return caso.estudiantes(usuario["sub"])


# Solo cambia el contacto de su propia cuenta (correo y teléfono)
@router.put("/perfil", response_model=PerfilInstructorRespuesta)
def actualizar_mi_perfil(
    solicitud: ContactoInstructorSolicitud,
    usuario: dict = Depends(requiere_rol("instructor")),
    caso=Depends(cuenta),
):
    return caso.actualizar_contacto(usuario["sub"], solicitud.correo, solicitud.telefono)


@router.put("/clave", status_code=status.HTTP_204_NO_CONTENT)
def cambiar_mi_clave(
    solicitud: CambioClaveSolicitud,
    usuario: dict = Depends(requiere_rol("instructor")),
    caso=Depends(cuenta),
):
    caso.cambiar_clave(usuario["sub"], solicitud.actual, solicitud.nueva)


# ---------- Castings y agenda del instructor ----------
@router.get("/castings", response_model=list[CastingInstructorRespuesta])
def mis_castings(usuario: dict = Depends(requiere_rol("instructor")), gestor=Depends(gestor_castings)):
    return gestor.de_instructor(usuario["sub"])


# Resultado de una persona citada: Evaluado (calificación 0-5 y nivel) o No asistió
@router.put(
    "/castings/{identificador}/participantes/{id_participante}", response_model=ParticipanteRespuesta
)
def evaluar_participante(
    identificador: int,
    id_participante: int,
    solicitud: EvaluacionSolicitud,
    usuario: dict = Depends(requiere_rol("instructor")),
    gestor=Depends(gestor_castings),
):
    return gestor.evaluar(usuario["sub"], identificador, id_participante, solicitud.model_dump())


@router.get("/niveles", response_model=list[NivelOpcionInstructor])
def niveles_para_evaluar(_: dict = Depends(requiere_rol("instructor")), sesion: Session = Depends(obtener_sesion)):
    filas = sesion.execute(
        text('SELECT idNivel AS "idNivel", nombre FROM nivel WHERE idEstado = :activo ORDER BY orden'),
        {"activo": ESTADO_ACTIVO},
    ).mappings()
    return [dict(fila) for fila in filas]


@router.get("/agenda", response_model=list[EventoAgenda])
def mi_agenda(
    desde: date = Query(...),
    dias: int = Query(7, ge=1, le=31),
    usuario: dict = Depends(requiere_rol("instructor")),
    gestor=Depends(gestor_castings),
    caso_agenda=Depends(agenda),
):
    return caso_agenda.eventos(desde, dias, instructor=gestor.instructor_de(usuario["sub"]))
